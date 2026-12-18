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
</script>

<script setup lang="ts">
import { CHART_LABELS } from '@noix-dev/brix-core';
import type { ChartData, ChartOptions, TooltipItem } from 'chart.js';
import { computed, useId } from 'vue';
import { Bar } from 'vue-chartjs';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useAppearanceRevision } from './appearanceRevision';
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
             * Text appended to a value in the tooltip and in the computed description, such as a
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
             * Writes a value, for the value axis' ticks, the tooltip and the description. It is
             * called while the chart renders, so it must return a string and must not throw: a throw
             * takes the chart down with it. Without it, a value that is not a finite number is written
             * in the tooltip as `Intl.NumberFormat` writes it, as before; with it, as a dash.
             */
            formatValue?: (value: number) => string;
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
 * A tooltip's value. Without `formatValue` it is written as it always was, `NaN` and `∞` included;
 * with one, as the description writes it.
 */
function tooltipText(value: number): string {
    if (props.formatValue) return valueText(value);
    return numberFormatter.value.format(value) + (props.valueSuffix ?? '');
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
    return props.labels
        .map((column, index) => {
            let total = 0;
            const values = props.datasets.map((dataset) => {
                const value = dataset.values[index];
                if (value !== undefined && Number.isFinite(value)) total += value;
                return `${dataset.label} ${valueText(value)}`;
            });
            values.push(`${words.value.stackedBarChartTotal} ${valueText(total)}`);
            return `${column}: ${values.join(', ')}`;
        })
        .join('; ');
});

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
        },
        tooltip: {
            callbacks: {
                label: (ctx: TooltipItem<'bar'>) =>
                    // A missing value is still written 0 here, as it always was.
                    `${ctx.dataset.label}: ${tooltipText(ctx.parsed.y ?? 0)}`,
            },
        },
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
</script>

<template>
    <div :class="cn('h-64 w-full', props.class)">
        <Bar
            v-if="hasDocument"
            :data="chartData"
            :options="chartOptions"
            :aria-label="props.label"
            :aria-describedby="description === undefined ? undefined : summaryId"
        />
        <span v-if="description !== undefined" :id="summaryId" class="sr-only">{{
            description
        }}</span>
    </div>
</template>
