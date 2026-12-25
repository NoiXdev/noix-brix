<script lang="ts">
import {
    BarController,
    BarElement,
    CategoryScale,
    Chart,
    Legend,
    LinearScale,
    Tooltip,
} from 'chart.js';

// A plain (non-setup) <script> block runs once when the module is first
// evaluated — true module scope. Registering inside <script setup> instead
// would compile into the per-instance setup() body and re-run on every mount.
Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };
</script>

<script setup lang="ts">
import { CHART_LABELS } from '@noix-dev/brix-core';
import type { ChartData, ChartOptions, LegendElement, LegendOptions } from 'chart.js';
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { Bar } from 'vue-chartjs';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useAppearanceRevision } from './appearanceRevision';
import { barAt, readoutPlace, type BarHit } from './barReadout';
import { BAR_PLOT } from './chartClasses';
import {
    READOUT,
    READOUT_HEADING,
    READOUT_ROW,
    READOUT_SWATCH,
    READOUT_TOTAL,
    READOUT_TOTAL_VALUE,
    READOUT_VALUE,
} from '../../lib/chartReadout';
import { readRoleColor, SERIES_ROLES } from './chartColor';

interface StackDataset {
    label: string;
    values: number[];
    /**
     * The colour role this series takes, as the custom property's own name. Left out, the
     * series takes the palette role at its own position: `--series-1` for the first, up to
     * `--series-5`. A role and never a value.
     */
    color?: string;
}

/**
 * A column chart of several series stacked on each other, one column per label, each series in
 * a colour role of the theme.
 *
 * `label` names the canvas and `summary` describes it, through a visually hidden element the
 * canvas points at. Left out, the description is computed from the data once the chart has a
 * `label`: each column with every series and its total, `"Week 1: Brakes 3, Tyres 5, Total 8"`,
 * the columns joined by semicolons. It describes the data, so it names every series, also one
 * whose legend entry is switched off. With neither, the canvas is an image with no name, as it
 * always was. An `aria-label` given as an attribute lands on the root.
 *
 * THE READOUT. Pointing at a segment shows it in a panel beside its column, the line chart's
 * readout drawn in place: the column's label, a row with the series' swatch, name and value. With
 * `tooltip="column"` the pointer anywhere in a column reads the whole column, a row per shown
 * series in series order (bottom first) and their total under a rule. A series the legend hides
 * leaves the rows and the total. A tap shows the readout and a press outside the plot hides it. A
 * value that is not a finite number is written as a dash.
 *
 * KEYBOARD. With `tooltip="column"` and a `label`, the box round the canvas is one tab stop,
 * `role="img"`, named by `label` and described as the canvas was: ArrowLeft and ArrowRight step
 * a column, Home and End go to the ends, Escape hides the readout, and while keys drive it the
 * readout's text is said through a polite status line. The pointer says nothing. Without a
 * `label` the plot is not a tab stop, and a development warning says so once.
 *
 * Known limit: with no document the chart draws nothing, only its wrapper. A server-rendered page
 * will therefore log a hydration mismatch when the client adds the canvas. A consumer who minds
 * should wrap the chart in a client-only boundary. Server rendering is not otherwise supported.
 */
const props = withDefaults(
    defineProps<
        {
            /** The category of each column, in order. */
            labels: string[];
            /**
             * The series stacked in each column, bottom first: a `label`, one value per column and an
             * optional colour role.
             */
            datasets: StackDataset[];
            /** The opaque role the grid is composited over: name what the chart sits on. */
            ground?: string;
            /**
             * Text appended to a value in the readout and in the computed description, such as a
             * unit; never on a tick. Nothing when not given.
             */
            valueSuffix?: string;
            /**
             * The locale the numbers are grouped in. Left out, `Intl.NumberFormat` takes the
             * runtime's own locale, as in the other numeric families.
             */
            locale?: string;
            /** The chart's name, written on the canvas. */
            label?: string;
            /** Replaces the computed description, which lists each column's series and total. */
            summary?: string;
            /**
             * Writes a value, for the value axis' ticks, the readout and the description. It is
             * called while the chart renders, so it must return a string and must not throw: a throw
             * takes the chart down with it. A value that is not a finite number is written as a
             * dash and never reaches it.
             */
            formatValue?: (value: number) => string;
            /**
             * What the readout shows: the segment under the pointer (the default), or the whole
             * `column`, every shown series in series order and their total. With `column` and a
             * `label` the plot is one tab stop: ArrowLeft and ArrowRight step a column, Home and End
             * go to the ends, Escape hides the readout, and a polite status line says it.
             */
            tooltip?: 'segment' | 'column';
            class?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        ground: '--card',
        valueSuffix: undefined,
        locale: undefined,
        label: undefined,
        summary: undefined,
        formatValue: undefined,
        tooltip: 'segment',
        class: undefined,
    },
);

const words = useFamilyLabels(CHART_LABELS);

const numberFormatter = computed(() => new Intl.NumberFormat(props.locale));
/** A value as the chart writes it, with the suffix; a missing value is a dash, with none. */
function valueText(value: number | null | undefined): string {
    if (value === null || value === undefined || !Number.isFinite(value)) return '–';
    const text = props.formatValue ? props.formatValue(value) : numberFormatter.value.format(value);
    return text + (props.valueSuffix ?? '');
}

/**
 * The value axis' ticks. A tick takes the caller's formatter and no suffix, as the line chart's
 * do; with no formatter there is no callback, and chart.js writes its own tick text.
 */
function valueTicks(tick: string) {
    const format = props.formatValue;
    return format
        ? {
              color: tick,
              precision: 0,
              callback: (value: number | string) => format(Number(value)),
          }
        : { color: tick, precision: 0 };
}

const summaryId = useId();
/**
 * The canvas's description: `summary`, or once the chart has a name each column with every
 * series and the column's total, which adds the finite values.
 */
const description = computed(() => {
    if (props.summary !== undefined) return props.summary;
    if (props.label === undefined) return undefined;
    return props.labels.map((_, index) => columnClause(index, () => true)).join('; ');
});

/** The total of a column's series that `shown` takes: the sum of their finite values. */
function columnTotal(index: number, shown: (series: number) => boolean): number {
    let total = 0;
    props.datasets.forEach((dataset, series) => {
        const value = dataset.values[index];
        if (shown(series) && value !== undefined && Number.isFinite(value)) total += value;
    });
    return total;
}

/**
 * One column as words: `"{column}: {series} {value}, …, {Total} {sum}"`, over the series `shown`
 * takes. The description takes every series; the status line the shown ones.
 */
function columnClause(index: number, shown: (series: number) => boolean): string {
    const values = props.datasets
        .filter((_, series) => shown(series))
        .map((dataset) => `${dataset.label} ${valueText(dataset.values[index])}`);
    values.push(`${words.value.stackedBarChartTotal} ${valueText(columnTotal(index, shown))}`);
    return `${props.labels[index]}: ${values.join(', ')}`;
}

/**
 * The role a series paints with. A series past the palette's last role has no default, and
 * wrapping round would give two series one colour in silence, so it must name its own.
 */
function seriesRole(dataset: StackDataset, index: number): string {
    const role = dataset.color ?? SERIES_ROLES[index];
    if (role === undefined) {
        throw new Error(
            `cannot paint a chart: series ${index + 1} names no colour and the palette has ` +
                `${SERIES_ROLES.length} roles (${SERIES_ROLES[0]} to ${SERIES_ROLES.at(-1)}); ` +
                'give it a role in its color',
        );
    }
    return role;
}

/*
 * Chart.js paints a <canvas>, so it can't pick up a role from CSS the way the rest of the
 * package does: each role is read out of the stylesheet and resolved to a hex, and read
 * again whenever the appearance changes. A role that is not declared throws, uncaught.
 */
// Without a document there is no canvas to paint and nothing to read a role from, so the chart
// draws nothing; reading roles is left to the client. This is a different condition from a role
// that no theme declares, which `readRoleColor` still refuses on the client.
const hasDocument = typeof document !== 'undefined';
const revision = useAppearanceRevision();
const colours = computed(() => {
    void revision.value;
    return {
        series: props.datasets.map((dataset, index) =>
            readRoleColor(seriesRole(dataset, index), props.ground),
        ),
        grid: readRoleColor('--border', props.ground),
        tick: readRoleColor('--muted-foreground', props.ground),
    };
});

const chartData = computed<ChartData<'bar'>>(() => ({
    labels: props.labels,
    datasets: props.datasets.map((dataset, index) => ({
        label: dataset.label,
        data: dataset.values,
        backgroundColor: colours.value.series[index],
        borderRadius: 4,
        maxBarThickness: 26,
        stack: 'stack',
    })),
}));

const chartOptions = computed<ChartOptions<'bar'>>(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            display: true,
            position: 'bottom',
            labels: { color: colours.value.tick, boxWidth: 12, boxHeight: 12 },
            // chart.js's own toggle, then a refresh, so an open readout drops or regains the
            // series at once.
            onClick(this: LegendElement<'bar'>, event, item, legend) {
                (Legend.defaults as LegendOptions<'bar'>).onClick.call(this, event, item, legend);
                shownRevision.value += 1;
            },
        },
        // The readout is the component's own panel; chart.js draws no box.
        tooltip: { enabled: false },
    },
    scales: {
        x: {
            stacked: true,
            grid: { display: false },
            ticks: { color: colours.value.tick },
        },
        y: {
            stacked: true,
            beginAtZero: true,
            grid: { color: colours.value.grid },
            ticks: valueTicks(colours.value.tick),
        },
    },
}));

const chartRef = ref<{ chart: Chart<'bar'> | null } | null>(null);
const plotRef = ref<HTMLElement | null>(null);
/** What the readout reads, or `null` while it is hidden. */
const hit = ref<BarHit | null>(null);
/** The keys drive the readout, so the status line says it. */
const keyed = ref(false);
/** A tap showed the readout, so a press outside the plot hides it. */
const tapped = ref(false);
/** Raised when the legend shows or hides a series, which chart.js keeps to itself. */
const shownRevision = ref(0);

/** The plot is a tab stop only for a column readout that has a name to say. */
const tabStop = computed(() => props.tooltip === 'column' && props.label !== undefined);

function shownSeries(): (series: number) => boolean {
    void shownRevision.value;
    const chart = chartRef.value?.chart;
    return (series) => (chart ? chart.isDatasetVisible(series) : true);
}

/** The readout's content: the column's label, its rows and, for a column, the total. */
const readout = computed(() => {
    const at = hit.value;
    if (at === null || at.index >= props.labels.length) return null;
    const shown = shownSeries();
    const series =
        at.dataset === null
            ? props.datasets.map((_, index) => index).filter(shown)
            : shown(at.dataset) && at.dataset < props.datasets.length
              ? [at.dataset]
              : [];
    if (series.length === 0 && at.dataset !== null) return null;
    return {
        heading: props.labels[at.index]!,
        rows: series.map((index) => {
            const dataset = props.datasets[index]!;
            return {
                key: index,
                role: seriesRole(dataset, index),
                label: dataset.label,
                text: valueText(dataset.values[at.index]),
            };
        }),
        total: at.dataset === null ? valueText(columnTotal(at.index, shown)) : null,
    };
});

const status = computed(() => {
    const at = hit.value;
    if (!tabStop.value || !keyed.value || readout.value === null || at === null) return '';
    return columnClause(at.index, shownSeries());
});

/** Where the readout sits: beside the column, on the side with more room. */
const place = computed(() => {
    void revision.value;
    const chart = chartRef.value?.chart;
    if (!chart || hit.value === null) return { left: '0px', top: '0px' };
    return readoutPlace(chart, hit.value);
});

function hide(): void {
    hit.value = null;
    keyed.value = false;
    tapped.value = false;
}

function read(event: PointerEvent): BarHit | null {
    const chart = chartRef.value?.chart;
    if (!chart) return null;
    const box = chart.canvas.getBoundingClientRect();
    return barAt(chart, event.clientX - box.left, event.clientY - box.top, props.tooltip);
}

function onPointermove(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') return;
    hit.value = read(event);
    keyed.value = false;
    // The mouse takes the readout over, so a tapped one gives up its outside-press listener.
    tapped.value = false;
}

function onPointerleave(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || keyed.value) return;
    hit.value = null;
    tapped.value = false;
}

/** A press that is not a mouse's reads where it lands, and stays until a press outside. */
function onPointerdown(event: PointerEvent): void {
    if (event.pointerType === 'mouse') return;
    hit.value = read(event);
    keyed.value = false;
    tapped.value = hit.value !== null;
}

function onOutside(event: PointerEvent): void {
    if (plotRef.value?.contains(event.target as Node)) return;
    hide();
}

watch(tapped, (open) => {
    if (open) document.addEventListener('pointerdown', onOutside, true);
    else document.removeEventListener('pointerdown', onOutside, true);
});
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutside, true));

function move(next: number): void {
    const count = props.labels.length;
    if (count === 0) return;
    hit.value = { index: Math.max(0, Math.min(count - 1, next)), dataset: null };
    keyed.value = true;
    tapped.value = false;
}

function onKeydown(event: KeyboardEvent): void {
    if (!tabStop.value || event.altKey || event.ctrlKey || event.metaKey) return;
    const last = props.labels.length - 1;
    const index = hit.value === null ? -1 : hit.value.index;
    if (event.key === 'ArrowRight') move(index === -1 ? 0 : index + 1);
    else if (event.key === 'ArrowLeft') move(index === -1 ? last : index - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(last);
    else if (event.key === 'Escape' && hit.value !== null) hide();
    else return;
    event.preventDefault();
}

/** A readout the keys set goes with the focus, so it does not stay over the plot. */
function onFocusout(): void {
    if (keyed.value) hide();
}

onMounted(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (props.tooltip === 'column' && props.label === undefined) {
        console.warn(
            'StackedBarChart: tooltip="column" needs a label; without one the plot is not a tab ' +
                'stop and the column readout is read by pointer only.',
        );
    }
});
</script>

<template>
    <div :class="cn('h-64 w-full', props.class)">
        <div
            ref="plotRef"
            data-slot="stacked-bar-chart-plot"
            :class="BAR_PLOT"
            :role="tabStop ? 'img' : undefined"
            :tabindex="tabStop ? 0 : undefined"
            :aria-label="tabStop ? props.label : undefined"
            :aria-describedby="tabStop && description !== undefined ? summaryId : undefined"
            @keydown="onKeydown"
            @pointermove="onPointermove"
            @pointerleave="onPointerleave"
            @pointerdown="onPointerdown"
            @focusout="onFocusout"
        >
            <Bar
                v-if="hasDocument"
                ref="chartRef"
                :data="chartData"
                :options="chartOptions"
                :aria-label="tabStop ? undefined : props.label"
                :aria-describedby="tabStop || description === undefined ? undefined : summaryId"
            />
            <div
                v-if="readout"
                data-slot="stacked-bar-chart-readout"
                aria-hidden="true"
                :class="READOUT"
                :style="place"
            >
                <span :class="READOUT_HEADING">{{ readout.heading }}</span>
                <span v-for="row in readout.rows" :key="row.key" :class="READOUT_ROW">
                    <span :class="READOUT_SWATCH" :style="{ background: `var(${row.role})` }" />
                    <span>{{ row.label }}</span>
                    <span :class="READOUT_VALUE">{{ row.text }}</span>
                </span>
                <span v-if="readout.total !== null" :class="cn(READOUT_ROW, READOUT_TOTAL)">
                    <span />
                    <span>{{ words.stackedBarChartTotal }}</span>
                    <span :class="READOUT_TOTAL_VALUE">{{ readout.total }}</span>
                </span>
            </div>
        </div>
        <span v-if="description !== undefined" :id="summaryId" class="sr-only">{{
            description
        }}</span>
        <span
            v-if="tabStop"
            data-slot="stacked-bar-chart-status"
            role="status"
            aria-live="polite"
            class="sr-only"
            >{{ status }}</span
        >
    </div>
</template>
