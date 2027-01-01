<script lang="ts">
import {
    BarController,
    BarElement,
    CategoryScale,
    Chart,
    LinearScale,
    LineController,
    LineElement,
    PointElement,
} from 'chart.js';

// Module scope, beside the other charts' registrations: it runs once, never per mount, and the
// combo chart can be imported without the bar or the line chart.
Chart.register(
    BarController,
    BarElement,
    LineController,
    LineElement,
    PointElement,
    CategoryScale,
    LinearScale,
);
</script>

<script setup lang="ts">
import { chartFillFloor, CHART_LABELS, carryEscapeGuard, formatLabel } from '@noix-dev/brix-core';
import type { ChartData, ChartOptions, Plugin, ScriptableContext } from 'chart.js';
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue';
import { Bar } from 'vue-chartjs';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    LEGEND_BUTTON,
    READOUT,
    READOUT_HEADING,
    READOUT_ROW,
    READOUT_SWATCH,
    READOUT_VALUE,
} from '../../lib/chartReadout';
import { useAppearanceRevision } from './appearanceRevision';
import { barAt, readoutPlace, type BarHit } from './barReadout';
import {
    BAR_PLOT,
    CHART_FILL_PLOT,
    CHART_FILL_ROOT,
    COMBO_CHART_GLYPH,
    COMBO_CHART_KEY,
    COMBO_CHART_LEGEND,
    COMBO_CHART_PLOT,
    COMBO_CHART_READOUT_NOTE,
} from './chartClasses';
import { readRoleColor, SERIES_ROLES } from './chartColor';
import {
    BAR_RADIUS,
    comboRole,
    INCOMPLETE_EDGE,
    INCOMPLETE_TINT,
    incompleteCorners,
    incompleteSet,
    incompleteSwatch,
    keepCurrentLabel,
    type LabelledScale,
} from './comboParts';
import { casingPlugin, washOf, type CasingOptions } from './lineChartPlugins';
import type { ComboChartProps } from './props';

/**
 * Bars and lines over the same categories, on one shared value axis: grouped bars, never stacked,
 * and lines drawn over them, each series in a colour role of the theme. Upright only, with no
 * second axis.
 *
 * A category in `incomplete`, a period that is not over yet, draws every bar as a 10% tint of its
 * role inside a 1.5px edge in it, and says "Incomplete" in words wherever it is read: the readout's
 * note, the status line, the description and a key after the legend's buttons. Its lines are drawn
 * as they are. A line is always cased in the ground and has a point at every value, ringed in the
 * ground; a `null` breaks it and is never bridged.
 *
 * Where the category labels do not all fit, the last incomplete category keeps its own, or else the
 * last category, and the others are left out at even distances from it.
 *
 * `label` names the plot, which is one tab stop, `role="img"`, described by `summary` or, left
 * out, by every category with every series in order, bars first, joined by semicolons:
 * `"December (incomplete): Repairs €7,600, Service plans €3,850"`. It describes the data, so it
 * names every series, also one the legend hides.
 *
 * THE READOUT. The pointer anywhere in a category reads it: the category, its note when it is
 * incomplete, and a row per shown series, bars then lines, each with its mark, name and value; a
 * missing value is a dash. A tap shows it and a press outside the plot hides it.
 *
 * KEYBOARD. ArrowRight and ArrowLeft go to the next and the previous category, Home and End to
 * the first and the last, all clamped; from nothing read, ArrowRight and Home go to the first and
 * ArrowLeft and End to the last. While keys drive it the readout's text is said through a polite
 * status line. Escape hides the readout and is hidden from a dialog or a panel around the chart
 * (core's `carryEscapeGuard`); with nothing read the Escape is theirs. A readout the keys set
 * goes with the focus. An arrow, Home or End with Alt, Ctrl or Meta is the browser's.
 *
 * FILL. With `fill` the chart takes its parent's height, 160px at the least, in place of the
 * fixed 256px: the root becomes a column, and the plot takes what the legend leaves,
 * never under 96px. The parent needs a definite height (a dashboard grid's widget gives one). A
 * height in `class`, which lands on the plot, is taken instead, as far as the box has room for it.
 * On paper the chart is as tall as its content; a box of a fixed height round it needs
 * `print:h-auto`.
 * `minHeight` sets another floor than the 160px, and the plot's 96px gives
 * way with it.
 *
 * Known limit: with no document the chart draws nothing but its wrapper, its description and its
 * legend, as the other charts of the door.
 */
const props = withDefaults(defineProps<ComboChartProps & /* @vue-ignore */ ElementPassThrough>(), {
    lines: () => [],
    incomplete: () => [],
    summary: undefined,
    formatValue: undefined,
    valueSuffix: undefined,
    locale: undefined,
    yDomain: undefined,
    hiddenSeries: undefined,
    legend: true,
    ground: '--card',
    fill: false,
    minHeight: undefined,
    class: undefined,
});
/** The floors `minHeight` asks for; `null` keeps those of the classes. */
const floor = computed(() => (props.fill ? chartFillFloor(props.minHeight) : null));

const emit = defineEmits<{
    /** A legend press asks for this list of hidden series ids. */
    'update:hiddenSeries': [ids: string[]];
}>();

const words = useFamilyLabels(CHART_LABELS);

const own = ref<string[]>([]);
const hidden = computed(() => props.hiddenSeries ?? own.value);

function toggle(id: string): void {
    const next = hidden.value.includes(id)
        ? hidden.value.filter((entry) => entry !== id)
        : [...hidden.value, id];
    if (props.hiddenSeries === undefined) own.value = next;
    emit('update:hiddenSeries', next);
}

/** Every series, bars first and then lines, with its role and whether the legend shows it. */
const series = computed(() => {
    const shut = new Set(hidden.value);
    return [
        ...props.bars.map((entry) => ({ ...entry, kind: 'bar' as const })),
        ...props.lines.map((entry) => ({ ...entry, kind: 'line' as const })),
    ].map((entry, position) => ({
        id: entry.id,
        label: entry.label,
        values: entry.values,
        kind: entry.kind,
        role: comboRole(entry.role, position, SERIES_ROLES),
        shown: !shut.has(entry.id),
    }));
});

const incomplete = computed(() => incompleteSet(props.incomplete, props.labels.length));

const numberFormatter = computed(() => new Intl.NumberFormat(props.locale));
/** A value as the chart writes it, with the suffix; a missing value is a dash, with none. */
function valueText(value: number | null | undefined): string {
    if (value === null || value === undefined || !Number.isFinite(value)) return '–';
    const text = props.formatValue ? props.formatValue(value) : numberFormatter.value.format(value);
    return text + (props.valueSuffix ?? '');
}

/** A category's name in words: its label, said to be incomplete where it is. */
function categoryName(index: number): string {
    const label = props.labels[index] ?? '';
    if (!incomplete.value.has(index)) return label;
    return formatLabel(words.value.comboChartIncompleteCategory, { label });
}

/**
 * One category as words: `"{category}: {series} {value}, …"`, bars first, over every series or
 * only the shown ones. The description takes every series; the status line the shown ones.
 */
function clause(index: number, onlyShown: boolean): string {
    const values = series.value
        .filter((entry) => !onlyShown || entry.shown)
        .map((entry) => `${entry.label} ${valueText(entry.values[index])}`);
    const name = categoryName(index);
    return values.length === 0 ? name : `${name}: ${values.join(', ')}`;
}

const summaryId = useId();
const description = computed(
    () => props.summary ?? props.labels.map((_, index) => clause(index, false)).join('; '),
);

/*
 * Chart.js paints a <canvas>, so it can't pick up a role from CSS the way the rest of the
 * package does: each role is read out of the stylesheet and resolved to a hex, and read again
 * whenever the appearance changes. A role that is not declared throws, uncaught.
 */
const hasDocument = typeof document !== 'undefined';
const revision = useAppearanceRevision();
const colours = computed(() => {
    void revision.value;
    const read = (role: string) => readRoleColor(role, props.ground);
    return {
        series: series.value.map((entry) => read(entry.role)),
        ground: read(props.ground),
        grid: read('--border'),
        tick: read('--muted-foreground'),
    };
});

const chartRef = ref<{ chart: Chart<'bar'> | null } | null>(null);
const plotRef = ref<HTMLElement | null>(null);
/** The category the readout reads, or `null` while it is hidden. */
const hit = ref<BarHit | null>(null);
/** The keys drive the readout, so the status line says it. */
const keyed = ref(false);
/** A tap showed the readout, so a press outside the plot hides it. */
const tapped = ref(false);
/** The plot holds the focus, so an Escape there is the chart's while it reads a category. */
const focusInside = ref(false);

const chartData = computed(() => {
    const read = hit.value?.index ?? -1;
    const marked = incomplete.value;
    const isMarked = (context: ScriptableContext<'bar'>) => marked.has(context.dataIndex);
    return {
        labels: props.labels,
        datasets: series.value.map((entry, index) => {
            const colour = colours.value.series[index]!;
            if (entry.kind === 'bar') {
                return {
                    type: 'bar' as const,
                    label: entry.label,
                    data: entry.values,
                    hidden: !entry.shown,
                    // The lowest order is drawn last: every line lies over every bar.
                    order: 1,
                    backgroundColor: props.labels.map((_, at) =>
                        marked.has(at) ? washOf(colour, INCOMPLETE_TINT) : colour,
                    ),
                    borderColor: colour,
                    borderWidth: props.labels.map((_, at) =>
                        marked.has(at) ? INCOMPLETE_EDGE : 0,
                    ),
                    // An incomplete bar's edge is closed on all four sides.
                    borderSkipped: (context: ScriptableContext<'bar'>) =>
                        isMarked(context) ? false : ('start' as const),
                    borderRadius: (context: ScriptableContext<'bar'>) =>
                        isMarked(context) ? incompleteCorners(context.raw) : BAR_RADIUS,
                    maxBarThickness: 28,
                };
            }
            return {
                type: 'line' as const,
                label: entry.label,
                data: entry.values,
                hidden: !entry.shown,
                order: 0,
                borderColor: colour,
                backgroundColor: colour,
                borderWidth: 2,
                borderCapStyle: 'round' as const,
                borderJoinStyle: 'round' as const,
                spanGaps: false,
                tension: 0,
                fill: false,
                // A point at every value, the read category's grown to 4px.
                pointRadius: props.labels.map((_, at) => (at === read ? 4 : 3.5)),
                pointHoverRadius: 0,
                pointBackgroundColor: colour,
                pointBorderColor: colours.value.ground,
                pointBorderWidth: 2,
            };
        }),
    } as unknown as ChartData<'bar'>;
});

/**
 * The value axis' ticks. A tick takes the caller's formatter and no suffix, as the other charts'
 * do; with no formatter there is no callback, and chart.js writes its own tick text.
 */
function valueTicks(tick: string) {
    const format = props.formatValue;
    return format
        ? { color: tick, callback: (value: number | string) => format(Number(value)) }
        : { color: tick };
}

const chartOptions = computed<ChartOptions<'bar'>>(() => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    // The component reads the pointer itself; chart.js listens to nothing and lights no bar.
    events: [],
    plugins: {
        legend: { display: false },
        tooltip: { enabled: false },
        brixCasing: { color: colours.value.ground } satisfies CasingOptions,
    } as ChartOptions<'bar'>['plugins'],
    scales: {
        x: {
            grid: { display: false },
            ticks: { color: colours.value.tick, maxRotation: 0, autoSkip: true },
            // The first hook after chart.js has left out the labels that do not fit.
            beforeFit: (scale) =>
                keepCurrentLabel(
                    scale as unknown as LabelledScale,
                    props.labels.length,
                    incomplete.value,
                ),
        },
        y: {
            ...(props.yDomain
                ? { min: props.yDomain[0], max: props.yDomain[1] }
                : { beginAtZero: true }),
            grid: { color: colours.value.grid },
            ticks: valueTicks(colours.value.tick),
        },
    },
}));

// vue-chartjs hands plugins over once. The casing is the line chart's own and never registered,
// so an application's own charts are unaffected.
const plugins = [casingPlugin as unknown as Plugin<'bar'>];

/** The readout's content: the category, its note, and a row per shown series. */
const readout = computed(() => {
    const at = hit.value;
    if (at === null || at.index >= props.labels.length) return null;
    const marked = incomplete.value.has(at.index);
    return {
        heading: props.labels[at.index]!,
        incomplete: marked,
        rows: series.value
            .filter((entry) => entry.shown)
            .map((entry) => ({
                key: entry.id,
                mark: entry.kind === 'line' ? 'line' : marked ? 'incomplete' : 'bar',
                role: entry.role,
                label: entry.label,
                text: valueText(entry.values[at.index]),
            })),
    };
});

const status = computed(() => {
    const at = hit.value;
    if (!keyed.value || readout.value === null || at === null) return '';
    return clause(at.index, true);
});

/** The role of the incomplete key's swatch: the first shown bar's, while a category is marked. */
const keyRole = computed(() => {
    if (incomplete.value.size === 0) return null;
    return series.value.find((entry) => entry.kind === 'bar' && entry.shown)?.role ?? null;
});

/** Where the readout sits: beside the column, on the side with more room, inside the plot. */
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
    return barAt(chart, event.clientX - box.left, event.clientY - box.top, 'column');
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

// While the plot holds the focus and reads a category, an Escape hides the readout and is hidden
// from a dialog or a panel around the chart; with nothing read the Escape is theirs.
const guard = carryEscapeGuard(
    () => plotRef.value,
    () => hide(),
);
watch(
    () => focusInside.value && hit.value !== null,
    (holding) => (holding ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => {
    guard.dispose();
    document.removeEventListener('pointerdown', onOutside, true);
});

function move(next: number): void {
    const count = props.labels.length;
    if (count === 0) return;
    hit.value = { index: Math.max(0, Math.min(count - 1, next)), dataset: null };
    keyed.value = true;
    tapped.value = false;
}

function onKeydown(event: KeyboardEvent): void {
    // With nothing to move to, every key is the page's, as on the other chart kinds.
    if (event.altKey || event.ctrlKey || event.metaKey || props.labels.length === 0) return;
    const last = props.labels.length - 1;
    const index = hit.value === null ? -1 : hit.value.index;
    if (event.key === 'ArrowRight') move(index === -1 ? 0 : index + 1);
    else if (event.key === 'ArrowLeft') move(index === -1 ? last : index - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(last);
    else return;
    event.preventDefault();
}

function onFocusin(): void {
    focusInside.value = true;
}

/** A readout the keys set goes with the focus, so it does not stay over the plot. */
function onFocusout(): void {
    focusInside.value = false;
    if (keyed.value) hide();
}
</script>

<template>
    <div
        data-slot="combo-chart"
        :class="cn('w-full', props.fill && CHART_FILL_ROOT)"
        :style="floor?.box"
    >
        <div
            ref="plotRef"
            data-slot="combo-chart-plot"
            role="img"
            tabindex="0"
            :aria-label="props.label"
            :aria-describedby="summaryId"
            :class="cn(BAR_PLOT, COMBO_CHART_PLOT, props.fill && CHART_FILL_PLOT, props.class)"
            :style="floor?.plot"
            @keydown="onKeydown"
            @pointermove="onPointermove"
            @pointerleave="onPointerleave"
            @pointerdown="onPointerdown"
            @focusin="onFocusin"
            @focusout="onFocusout"
        >
            <Bar
                v-if="hasDocument"
                ref="chartRef"
                data-slot="combo-chart-canvas"
                :data="chartData"
                :options="chartOptions"
                :plugins="plugins"
            />
            <div
                v-if="readout"
                data-slot="combo-chart-readout"
                aria-hidden="true"
                :class="READOUT"
                :style="place"
            >
                <span :class="READOUT_HEADING">{{ readout.heading }}</span>
                <span
                    v-if="readout.incomplete"
                    data-slot="combo-chart-readout-note"
                    :class="COMBO_CHART_READOUT_NOTE"
                    >{{ words.comboChartIncomplete }}</span
                >
                <span
                    v-for="row in readout.rows"
                    :key="row.key"
                    :data-mark="row.mark"
                    :class="READOUT_ROW"
                >
                    <svg
                        v-if="row.mark === 'line'"
                        viewBox="0 0 14 10"
                        :class="COMBO_CHART_GLYPH"
                        aria-hidden="true"
                    >
                        <line
                            x1="1"
                            x2="13"
                            y1="5"
                            y2="5"
                            stroke-width="2.5"
                            stroke-linecap="round"
                            :style="{ stroke: `var(${row.role})` }"
                        />
                    </svg>
                    <span
                        v-else
                        :class="READOUT_SWATCH"
                        :style="
                            row.mark === 'incomplete'
                                ? incompleteSwatch(row.role, '--popover')
                                : { background: `var(${row.role})` }
                        "
                    />
                    <span>{{ row.label }}</span>
                    <span :class="READOUT_VALUE">{{ row.text }}</span>
                </span>
            </div>
        </div>
        <span :id="summaryId" class="sr-only">{{ description }}</span>
        <div
            v-if="props.legend"
            data-slot="combo-chart-legend"
            role="group"
            :aria-label="words.lineChartSeries"
            :class="COMBO_CHART_LEGEND"
        >
            <button
                v-for="entry in series"
                :key="entry.id"
                type="button"
                data-slot="combo-chart-series"
                :data-series="entry.id"
                :aria-pressed="entry.shown ? 'true' : 'false'"
                :class="LEGEND_BUTTON"
                @click="toggle(entry.id)"
            >
                <span
                    v-if="entry.shown && entry.kind === 'bar'"
                    :class="READOUT_SWATCH"
                    :style="{ background: `var(${entry.role})` }"
                />
                <svg v-else viewBox="0 0 14 10" :class="COMBO_CHART_GLYPH" aria-hidden="true">
                    <line
                        v-if="entry.shown"
                        x1="1"
                        x2="13"
                        y1="5"
                        y2="5"
                        stroke-width="2.5"
                        stroke-linecap="round"
                        :style="{ stroke: `var(${entry.role})` }"
                    />
                    <circle
                        v-else
                        cx="7"
                        cy="5"
                        r="3.5"
                        stroke-width="1.5"
                        class="fill-none stroke-muted-foreground"
                    />
                </svg>
                {{ entry.label }}
            </button>
            <span v-if="keyRole !== null" data-slot="combo-chart-key" :class="COMBO_CHART_KEY">
                <span :class="READOUT_SWATCH" :style="incompleteSwatch(keyRole, props.ground)" />
                {{ words.comboChartIncomplete }}
            </span>
        </div>
        <span data-slot="combo-chart-status" role="status" aria-live="polite" class="sr-only">{{
            status
        }}</span>
    </div>
</template>
