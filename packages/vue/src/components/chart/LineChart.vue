<script lang="ts">
import { Chart, LinearScale, LineController, LineElement, PointElement } from 'chart.js';

// Module scope, beside the bar charts' registration: it runs once, never per mount.
Chart.register(LineController, LineElement, PointElement, LinearScale);

/** One line of a line chart. */
export interface LineSeries {
    /** What the legend and the hidden list know it by. */
    id: string;
    /** Its name in the legend and the readout. */
    label: string;
    /** One value per timestamp; `null` is a gap. A shorter array is padded with gaps. */
    values: (number | null)[];
    /** A colour role by its custom property name, in place of its series role. */
    role?: string;
    /**
     * Fill the series: a 10% wash of its role from its line down to zero. A gap ends the area and a
     * value alone takes none. From the sixth series on it is ignored unless the series names its own
     * `role`. While a shown series has an area and `yDomain` is not given, the value axis includes 0.
     * Ignored while the series draws a `range`.
     */
    area?: boolean;
    /**
     * A band between a low and a high per timestamp, behind the line: a 14% wash of its role, two
     * arrays padded with gaps like `values`. A gap in either ends the band, and a timestamp alone
     * between gaps takes none. From the sixth series on it is ignored unless the series names its
     * own `role`. The readout says the low and the high under the value, and the value axis takes
     * them in.
     */
    range?: { low: (number | null)[]; high: (number | null)[] };
}

/** A level drawn across the chart as a line with a label. */
export interface LineThreshold {
    value: number;
    label: string;
    /**
     * `warning` and `danger` are alert levels in their state tone; `muted` is a reference level
     * (a target, a baseline, the value an alert clears at) in `--muted-foreground`, with no band.
     */
    tone: 'warning' | 'danger' | 'muted';
    /** An 8% band of the tone on the side of the line it names. Ignored for `muted`. */
    band?: 'above' | 'below';
    /**
     * The line's pattern, 1.5px in every style: `dashed` (6 on, 4 off; the default), `dotted`
     * (2 on, 3 off) or `solid`. Any other value is dashed.
     */
    lineStyle?: 'dashed' | 'dotted' | 'solid';
}
</script>

<script setup lang="ts">
import type { ChartData, ChartOptions, Plugin, Scale } from 'chart.js';
import { Filler } from 'chart.js';
import {
    CHART_LABELS,
    formatLabel,
    formatTimePoint,
    formatTimeTick,
    formatTimeTicks,
    formatTimeWindow,
    isolatedPoints,
    nearestIndex,
    thresholdRange,
    timeTicks,
    timeWindow,
} from '@noix-dev/brix-core';
import { computed, ref, useId, useSlots } from 'vue';
import { Line } from 'vue-chartjs';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import { hasContent } from '../../lib/slotContent';
import { useFamilyLabels } from '../../lib/familyLabels';
import EmptyState from '../empty-state/EmptyState.vue';
import { useAppearanceRevision } from './appearanceRevision';
import { readRoleColor, SERIES_ROLES } from './chartColor';
import {
    READOUT,
    READOUT_HEADING,
    READOUT_RANGE,
    READOUT_ROW,
    READOUT_VALUE,
} from './chartClasses';
import {
    casingPlugin,
    crosshairPlugin,
    rangePlugin,
    rangeRuns,
    thresholdDash,
    thresholdPlugin,
    thresholdRank,
    washOf,
    type CasingOptions,
    type CrosshairOptions,
    type RangeOptions,
    type ThresholdOptions,
} from './lineChartPlugins';

/**
 * A time series: one line per series over shared timestamps, on a linear axis of epoch
 * milliseconds with ticks on wall-clock boundaries of `timeZone` (core's `timeTicks`), and no date
 * library. A `null` is a gap and is never bridged; a value alone between gaps is drawn as a point.
 *
 * COLOUR. Series `i` takes the `i % 5`th series role, dashed from the sixth on; a series' `role`
 * replaces the colour. A series keeps its slot when another is hidden, so colours never move.
 * Grid in `--border`, ticks and crosshair in `--muted-foreground`, thresholds in `--warning` or
 * `--destructive` with their labels in the tone's on-wash ink, a `muted` one line and label in
 * `--muted-foreground`, all read for the canvas over
 * `ground` and again whenever the appearance changes.
 *
 * READING. The plot is one tab stop, `role="img"` named by `label` and described by `summary`
 * (computed: "06:00 to 22:00, 3 series"). ArrowLeft and ArrowRight move the crosshair one
 * timestamp, Home and End to the ends, Escape hides it; while keys drive it the readout's text is
 * said through a polite status line. A pointer moves it too and says nothing. The legend below is a
 * group of toggle buttons (`aria-pressed`, pressed = shown); a hidden series is an empty ring.
 *
 * The crosshair stands on a timestamp: points appended keep it where it is, and it hides when its
 * timestamp leaves the data. The keys move it by position, so a repeated timestamp is two stops.
 *
 * TIME. `timestamps` are ascending; a repeated one is a second point at the same x. A number is
 * epoch ms; a string is read by `Date.parse`, so one without an offset is read in the runtime's
 * zone (a date alone, `2026-12-09`, as UTC). A timestamp that is not a time is left out with its
 * values. One timestamp is drawn as a point in the middle of a minute-wide window (core's
 * `timeWindow`). Over a window across days of `timeZone`, the summary dates its ends and a step
 * under a day dates the first tick of each day (core's `formatTimeWindow`, `formatTimeTicks`).
 *
 * AREA. A series with `area` fills down to zero in a 10% wash of its role, drawn first, under the
 * grid. While a shown series has one, every line drawn over a wash runs in a casing of `ground`
 * (a series 5px under its 2px line, a threshold 4.5px under 1.5px, the crosshair 4px under 1px)
 * and each threshold label sits on a plate of its own ground, so each keeps the ground its
 * contrast entry measures. chart.js's filler is handed to this chart alone, never registered, so a
 * chart.js chart of the application's own is unaffected.
 *
 * RANGE. A series with `range` draws a band between its low and its high in a 14% wash of its
 * role, drawn first, under the grid, with no edge: the line carries the series. While a shown
 * series has one, the lines, thresholds and crosshair run in the area's casing and the labels sit
 * on their plates, so the line keeps the ground the `series` entry measures; the value axis takes
 * every shown low and high in, and no zero. A range beside `area` wins, and the area is ignored.
 * Hiding the series hides its band. The legend's swatch draws the band behind the line; the
 * readout writes the low and the high on a second line under the value ("19.8 to 24.9 °C", the
 * unit once), the status line says them after the value, and the computed summary ends with the
 * shown series that have one ("; a range is shown for Front bay"), joined in the locale's list
 * format. A `summary` of the caller's replaces all of it.
 *
 * VALUE AXIS. Automatic from the shown series and their ranges, or `yDomain`. Thresholds are
 * always inside it: the outermost one gets a third of the range past it for its band and label
 * (core's `thresholdRange`). A band of a threshold outside a fixed `yDomain` is clamped to the plot.
 *
 * Known limits: with no document the chart draws nothing but its box (as the bar charts). Inside
 * a `Card`, the plot's outset focus ring is clipped by the card's `overflow-hidden`.
 *
 * `class` lands on the plot (default `h-64`); the other attributes on the root around the plot,
 * the legend and the status line.
 *
 * @slot empty - - What the box shows when there is no data; an empty state by default.
 */
const props = withDefaults(
    defineProps<
        {
            /** The x position of every value, shared by every series, ascending. */
            timestamps: (number | string | Date)[];
            /** The lines, in order. */
            series: LineSeries[];
            /** The chart's name. */
            label: string;
            /** Replaces the computed description ("06:00 to 22:00, 3 series"). */
            summary?: string;
            /** The zone the axis and the readout are written in; the runtime's own when not given. */
            timeZone?: string;
            /** The locale of the times and the values; the runtime's own when not given. */
            locale?: string;
            /** The caller's own x ticks, in epoch ms, in place of the computed ones. */
            ticks?: number[];
            /** Writes a time, for the ticks and the readout alike. */
            formatTime?: (ms: number) => string;
            /** Text after every value in the readout, such as a unit. */
            yUnit?: string;
            /** Writes a value, for the y ticks and the readout. */
            formatValue?: (value: number) => string;
            /** A fixed `[low, high]` for the y axis; automatic from the shown series otherwise. */
            yDomain?: [number, number];
            /**
             * Levels drawn across the chart, each a line with a label. A `tone` of `warning` or `danger`
             * is an alert level and can take a band above or below its line; `muted` is a reference
             * level with no band. `lineStyle` is `dashed` (the default), `dotted` or `solid`.
             */
            thresholds?: LineThreshold[];
            /** The ids of the series that are hidden. */
            hiddenSeries?: string[];
            /** Draw the legend of toggle buttons below the plot. */
            legend?: boolean;
            /** The opaque role the chart sits on, which the canvas colours are read against. */
            ground?: string;
            class?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        summary: undefined,
        timeZone: undefined,
        locale: undefined,
        ticks: undefined,
        formatTime: undefined,
        yUnit: undefined,
        formatValue: undefined,
        yDomain: undefined,
        thresholds: () => [],
        hiddenSeries: undefined,
        legend: true,
        ground: '--card',
        class: undefined,
    },
);

const emit = defineEmits<{
    /** A legend press asks for this list of hidden series ids. */
    'update:hiddenSeries': [ids: string[]];
}>();

const slots = useSlots();
const labels = useFamilyLabels(CHART_LABELS);
const summaryId = useId();

const own = ref<string[]>([]);
const hidden = computed(() => props.hiddenSeries ?? own.value);
const hiddenSet = computed(() => new Set(hidden.value));

function toggle(id: string): void {
    const next = hiddenSet.value.has(id)
        ? hidden.value.filter((entry) => entry !== id)
        : [...hidden.value, id];
    if (props.hiddenSeries === undefined) own.value = next;
    emit('update:hiddenSeries', next);
}

function toMs(value: number | string | Date): number {
    if (typeof value === 'number') return value;
    if (value instanceof Date) return value.getTime();
    return Date.parse(value);
}

/** The positions whose timestamp is a time: one that is not is left out with its values. */
const kept = computed(() =>
    props.timestamps
        .map((value, at) => ({ ms: toMs(value), at }))
        .filter((entry) => Number.isFinite(entry.ms)),
);
const stamps = computed(() => kept.value.map((entry) => entry.ms));
const ROLE = /^--[\w-]+$/;

/** An array of values padded to the kept timestamps, anything that is not a number a gap. */
function padded(list: readonly (number | null)[] | undefined): (number | null)[] {
    return kept.value.map(({ at }) => {
        const value = list?.[at];
        return typeof value === 'number' && Number.isFinite(value) ? value : null;
    });
}

/** Each series with its slot's role, its dash and its values padded to the timestamps. */
const lines = computed(() =>
    props.series.map((series, index) => {
        const ownRole = series.role !== undefined && ROLE.test(series.role);
        // Past the fifth slot a role repeats, so only a series that names its own fills.
        const fills = index < SERIES_ROLES.length || ownRole;
        const low = padded(series.range?.low);
        const high = padded(series.range?.high);
        // A range is drawn where it has a band to draw, and then wins over an area.
        const range =
            series.range !== undefined && fills && rangeRuns(low, high).length > 0
                ? { low, high }
                : undefined;
        return {
            ...series,
            values: padded(series.values),
            range,
            role: ownRole ? series.role! : SERIES_ROLES[index % SERIES_ROLES.length]!,
            dashed: index >= SERIES_ROLES.length,
            shown: !hiddenSet.value.has(series.id),
            area: series.area === true && fills && range === undefined,
        };
    }),
);

/** Some series fills: chart.js is handed the filler's options. */
const anyArea = computed(() => lines.value.some((line) => line.area));
/** Some shown series fills: the axis takes zero. */
const filled = computed(() => lines.value.some((line) => line.area && line.shown));
/** The shown series that draw a range. */
const ranged = computed(() => lines.value.filter((line) => line.range && line.shown));
/** Some shown series draws a wash: the lines are cased and the labels plated. */
const cased = computed(() => filled.value || ranged.value.length > 0);

const empty = computed(
    () =>
        stamps.value.length === 0 ||
        lines.value.every(
            (line) => line.range === undefined && line.values.every((value) => value === null),
        ),
);

const span = computed(() => {
    const list = stamps.value;
    return list.length === 0 ? null : { min: list[0]!, max: list[list.length - 1]! };
});
/** The x axis' window: the data's span, or a minute around a single timestamp. */
const xWindow = computed(() => timeWindow(stamps.value));
const axis = computed(() => {
    const range = xWindow.value;
    if (range === null) return { ticks: [] as number[], step: 'hour' as const };
    const computedTicks = timeTicks(range.min, range.max, { timeZone: props.timeZone });
    return { ticks: props.ticks ?? computedTicks.ticks, step: computedTicks.step };
});
/** Each tick's text: the first tick of each day is dated over a window across days. */
const tickTexts = computed(() => {
    const range = xWindow.value;
    const { ticks, step } = axis.value;
    const texts = formatTimeTicks(ticks, step, {
        locale: props.locale,
        timeZone: props.timeZone,
        window: range === null ? undefined : [range.min, range.max],
    });
    return new Map(ticks.map((tick, at) => [tick, texts[at]!]));
});

function tickText(ms: number): string {
    if (props.formatTime) return props.formatTime(ms);
    return (
        tickTexts.value.get(ms) ??
        formatTimeTick(ms, axis.value.step, { locale: props.locale, timeZone: props.timeZone })
    );
}
function pointText(ms: number): string {
    if (props.formatTime) return props.formatTime(ms);
    return formatTimePoint(ms, { locale: props.locale, timeZone: props.timeZone });
}
const numberFormat = computed(() => new Intl.NumberFormat(props.locale));
function numberText(value: number): string {
    return props.formatValue ? props.formatValue(value) : numberFormat.value.format(value);
}
function withUnit(text: string): string {
    return props.yUnit ? `${text}\u00a0${props.yUnit}` : text;
}
function valueText(value: number | null): string {
    return value === null ? '–' : withUnit(numberText(value));
}
/** The low and the high at a place, the unit once after both; none where either is a gap. */
function rangeText(low: number | null, high: number | null): string | null {
    if (low === null || high === null) return null;
    return withUnit(
        formatLabel(labels.value.lineChartRange, { low: numberText(low), high: numberText(high) }),
    );
}
const listFormat = computed(() => new Intl.ListFormat(props.locale, { type: 'conjunction' }));

const description = computed(() => {
    if (props.summary !== undefined) return props.summary;
    const range = span.value;
    if (range === null) return '';
    const ends = props.formatTime
        ? { start: props.formatTime(range.min), end: props.formatTime(range.max) }
        : formatTimeWindow(range.min, range.max, axis.value.step, {
              locale: props.locale,
              timeZone: props.timeZone,
          });
    const summary = formatLabel(labels.value.lineChartSummary, {
        ...ends,
        count: props.series.length,
    });
    if (ranged.value.length === 0) return summary;
    return formatLabel(labels.value.lineChartSummaryRange, {
        summary,
        series: listFormat.value.format(ranged.value.map((line) => line.label)),
    });
});

/*
 * The canvas cannot take a role from CSS: each is read out of the stylesheet as a value it can
 * paint, and read again whenever the appearance changes. A role no theme declares throws.
 */
const hasDocument = typeof document !== 'undefined';
const revision = useAppearanceRevision();
const colours = computed(() => {
    void revision.value;
    const read = (role: string) => readRoleColor(role, props.ground);
    const tones = new Set(props.thresholds.map((threshold) => threshold.tone));
    return {
        series: lines.value.map((line) => read(line.role)),
        ground: read(props.ground),
        grid: read('--border'),
        tick: read('--muted-foreground'),
        warning: tones.has('warning')
            ? { line: read('--warning'), ink: read('--warning-on-wash') }
            : null,
        danger: tones.has('danger')
            ? { line: read('--destructive'), ink: read('--destructive-on-wash') }
            : null,
    };
});

const chartData = computed<ChartData<'line', { x: number; y: number | null }[]>>(() => ({
    datasets: lines.value.map((line, index) => {
        const colour = colours.value.series[index]!;
        const alone = isolatedPoints(line.values);
        return {
            label: line.label,
            data: line.values.map((value, at) => ({ x: stamps.value[at]!, y: value })),
            hidden: !line.shown,
            borderColor: colour,
            backgroundColor: line.area ? washOf(colour, 0.1) : colour,
            borderWidth: 2,
            borderDash: line.dashed ? [5, 4] : [],
            borderCapStyle: 'round',
            borderJoinStyle: 'round',
            spanGaps: false,
            tension: 0,
            fill: line.area ? 'origin' : false,
            pointRadius: alone.map((single) => (single ? 3.5 : 0)),
            pointHoverRadius: 0,
            pointBackgroundColor: colour,
            pointBorderColor: colours.value.ground,
            pointBorderWidth: 2,
        };
    }),
}));

/**
 * The crosshair's place: its position and its timestamp. It stays on the position while that still
 * holds the timestamp (a repeated timestamp is two places), follows the timestamp when the data
 * moves under it, and hides when the timestamp leaves the data.
 */
const active = ref<{ index: number; stamp: number } | null>(null);
const activeIndex = computed(() => {
    const place = active.value;
    if (place === null) return -1;
    return stamps.value[place.index] === place.stamp
        ? place.index
        : stamps.value.indexOf(place.stamp);
});
const keyed = ref(false);

/** A series' lows and highs, the values its band reaches; none while it draws no range. */
function bounds(line: { range?: { low: (number | null)[]; high: (number | null)[] } }) {
    return line.range ? [...line.range.low, ...line.range.high] : [];
}

/**
 * The automatic axis widened to every shown low and high: chart.js reads only the lines' values,
 * so the band's reach is handed to it as suggested ends.
 */
function withRanges(
    axis: { suggestedMin?: number; suggestedMax?: number },
    reach: (number | null)[],
): { suggestedMin?: number; suggestedMax?: number } {
    // A loop rather than a spread, so a long series cannot overrun the argument limit.
    let min = Infinity;
    let max = -Infinity;
    for (const value of reach) {
        if (value === null) continue;
        if (value < min) min = value;
        if (value > max) max = value;
    }
    if (min === Infinity) return axis;
    return {
        suggestedMin: Math.min(axis.suggestedMin ?? Infinity, min),
        suggestedMax: Math.max(axis.suggestedMax ?? -Infinity, max),
    };
}

const chartOptions = computed<ChartOptions<'line'>>(() => {
    const thresholdLines = props.thresholds.map((threshold) => {
        const muted = threshold.tone === 'muted';
        const tone = muted
            ? { line: colours.value.tick, ink: colours.value.tick }
            : threshold.tone === 'danger'
              ? colours.value.danger!
              : colours.value.warning!;
        return {
            value: threshold.value,
            label: threshold.label,
            // A muted level is a reference, not a region to avoid: it takes no band.
            band: muted ? undefined : threshold.band,
            line: tone.line,
            dash: thresholdDash(threshold.lineStyle),
            ink: tone.ink,
            wash: washOf(tone.line, 0.08),
            rank: thresholdRank(threshold.tone),
        };
    });
    const levels = props.thresholds.map((threshold) => threshold.value);
    const range = xWindow.value;
    const tickValues = axis.value.ticks;
    const y = props.yDomain
        ? { min: props.yDomain[0], max: props.yDomain[1] }
        : {
              ...withRanges(
                  thresholdRange(
                      lines.value
                          .filter((line) => line.shown)
                          .flatMap((line) => [...line.values, ...bounds(line)]),
                      levels,
                  ),
                  ranged.value.flatMap(bounds),
              ),
              // An area fills to zero, so the automatic axis takes zero in while one is shown.
              ...(filled.value ? { beginAtZero: true } : {}),
          };
    // While an area or a range is shown, every line drawn over a wash runs in a casing of the
    // ground.
    const casing = cased.value ? { casing: colours.value.ground } : {};
    const bands = ranged.value.map((line) => ({
        x: stamps.value,
        low: line.range!.low,
        high: line.range!.high,
        wash: washOf(colours.value.series[lines.value.indexOf(line)]!, 0.14),
    }));
    return {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        // The component reads the pointer itself; chart.js listens to nothing.
        events: [],
        plugins: {
            legend: { display: false },
            tooltip: { enabled: false },
            brixCrosshair: {
                timestamp: activeIndex.value === -1 ? null : stamps.value[activeIndex.value]!,
                index: activeIndex.value === -1 ? null : activeIndex.value,
                color: colours.value.tick,
                ground: colours.value.ground,
                ...casing,
            } satisfies CrosshairOptions,
            brixThresholds: { lines: thresholdLines, ...casing } satisfies ThresholdOptions,
            ...(cased.value
                ? { brixCasing: { color: colours.value.ground } satisfies CasingOptions }
                : {}),
            // The range bands are drawn first, under the grid, as the washes are.
            ...(bands.length > 0 ? { brixRange: { bands } satisfies RangeOptions } : {}),
            // The washes are drawn first, under the grid, each to zero on its own.
            ...(anyArea.value ? { filler: { drawTime: 'beforeDraw', propagate: false } } : {}),
        } as ChartOptions<'line'>['plugins'],
        scales: {
            x: {
                type: 'linear',
                min: range?.min,
                max: range?.max,
                grid: { display: false },
                border: { color: colours.value.grid },
                afterBuildTicks: (scale: Scale) => {
                    scale.ticks = tickValues.map((value) => ({ value }));
                },
                ticks: {
                    color: colours.value.tick,
                    autoSkip: false,
                    maxRotation: 0,
                    callback: (value: number | string) => tickText(Number(value)),
                },
            },
            y: {
                ...y,
                grid: { color: colours.value.grid },
                border: { display: false },
                ticks: {
                    color: colours.value.tick,
                    callback: (value: number | string) =>
                        props.formatValue
                            ? props.formatValue(Number(value))
                            : numberFormat.value.format(Number(value)),
                },
            },
        },
    };
});

// chart.js's filler is this chart's own, never registered, so an application's own charts are
// unaffected. vue-chartjs hands plugins over once, so it is always there; it draws nothing while no
// series fills.
const plugins = [
    rangePlugin,
    crosshairPlugin,
    thresholdPlugin,
    casingPlugin,
    Filler as Plugin<'line'>,
];
const chartRef = ref<{ chart: Chart<'line'> | null } | null>(null);

/** The shown series' values at the crosshair, for the readout and the status line. */
const readout = computed(() => {
    const index = activeIndex.value;
    if (index === -1) return null;
    return {
        time: pointText(stamps.value[index]!),
        rows: lines.value
            .filter((line) => line.shown)
            .map((line) => ({
                ...line,
                text: valueText(line.values[index] ?? null),
                rangeText: line.range
                    ? rangeText(line.range.low[index] ?? null, line.range.high[index] ?? null)
                    : null,
            })),
    };
});
const status = computed(() => {
    if (!keyed.value || readout.value === null) return '';
    return formatLabel(labels.value.lineChartReadout, {
        time: readout.value.time,
        values: readout.value.rows
            .map((row) =>
                row.rangeText === null
                    ? `${row.label} ${row.text}`
                    : formatLabel(labels.value.lineChartReadoutRange, {
                          label: row.label,
                          value: row.text,
                          range: row.rangeText,
                      }),
            )
            .join(', '),
    });
});

/** Where the readout sits: beside the crosshair, on the side with more room. */
const readoutStyle = computed(() => {
    void revision.value;
    const chart = chartRef.value?.chart;
    const index = activeIndex.value;
    if (!chart || index === -1) return { left: '0px', top: '0px' };
    const x = chart.scales.x?.getPixelForValue(stamps.value[index]!) ?? 0;
    const top = `${chart.chartArea.top + 8}px`;
    if (x > chart.width / 2) return { right: `${chart.width - x + 14}px`, top };
    return { left: `${x + 14}px`, top };
});

function move(next: number): void {
    const list = stamps.value;
    if (list.length === 0) return;
    const index = Math.max(0, Math.min(list.length - 1, next));
    active.value = { index, stamp: list[index]! };
    keyed.value = true;
}

function onKeydown(event: KeyboardEvent): void {
    if (empty.value || event.altKey || event.ctrlKey || event.metaKey) return;
    const last = stamps.value.length - 1;
    const index = activeIndex.value;
    if (event.key === 'ArrowRight') move(index === -1 ? 0 : index + 1);
    else if (event.key === 'ArrowLeft') move(index === -1 ? last : index - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(last);
    else if (event.key === 'Escape' && active.value !== null) {
        active.value = null;
        keyed.value = false;
    } else return;
    event.preventDefault();
}

function onPointermove(event: PointerEvent): void {
    const chart = chartRef.value?.chart;
    if (!chart || empty.value) return;
    const box = chart.canvas.getBoundingClientRect();
    const value = chart.scales.x?.getValueForPixel(event.clientX - box.left);
    if (value === undefined) return;
    const index = nearestIndex(stamps.value, value);
    if (index === -1) return;
    active.value = { index, stamp: stamps.value[index]! };
    keyed.value = false;
}

function onPointerleave(): void {
    if (keyed.value) return;
    active.value = null;
}

/** A crosshair the keys set goes with the focus, so the readout does not stay over the plot. */
function onFocusout(): void {
    if (!keyed.value) return;
    active.value = null;
    keyed.value = false;
}

const showEmptySlot = computed(() => hasContent(slots.empty));

const PLOT =
    'relative h-64 w-full rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const LEGEND_BUTTON =
    'inline-flex items-center gap-[7px] rounded-md px-2 py-[3px] text-[12.5px] text-foreground hover:bg-muted aria-[pressed=false]:text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
</script>

<template>
    <div data-slot="line-chart" class="w-full">
        <div
            v-if="empty"
            data-slot="line-chart-plot"
            role="group"
            :aria-label="props.label"
            :class="cn('relative h-64 w-full grid place-items-center', props.class)"
        >
            <slot v-if="showEmptySlot" name="empty" />
            <EmptyState v-else :title="labels.lineChartEmptyTitle" />
        </div>
        <div
            v-else
            data-slot="line-chart-plot"
            role="img"
            tabindex="0"
            :aria-label="props.label"
            :aria-describedby="summaryId"
            :class="cn(PLOT, props.class)"
            @keydown="onKeydown"
            @pointermove="onPointermove"
            @pointerleave="onPointerleave"
            @focusout="onFocusout"
        >
            <Line
                v-if="hasDocument"
                ref="chartRef"
                data-slot="line-chart-canvas"
                :data="chartData"
                :options="chartOptions"
                :plugins="plugins"
            />
            <div
                v-if="readout"
                data-slot="line-chart-readout"
                aria-hidden="true"
                :class="READOUT"
                :style="readoutStyle"
            >
                <span :class="READOUT_HEADING">{{ readout.time }}</span>
                <span v-for="row in readout.rows" :key="row.id" :class="READOUT_ROW">
                    <svg viewBox="0 0 14 10" class="block h-2.5 w-3.5" aria-hidden="true">
                        <line
                            x1="1"
                            x2="13"
                            y1="5"
                            y2="5"
                            stroke-width="2.5"
                            :stroke-linecap="row.dashed ? 'butt' : 'round'"
                            :stroke-dasharray="row.dashed ? '3 2.5' : undefined"
                            :style="{ stroke: `var(${row.role})` }"
                        />
                    </svg>
                    <span>{{ row.label }}</span>
                    <span :class="READOUT_VALUE">{{ row.text }}</span>
                    <span
                        v-if="row.rangeText !== null"
                        data-slot="line-chart-readout-range"
                        :class="READOUT_RANGE"
                        >{{ row.rangeText }}</span
                    >
                </span>
            </div>
        </div>
        <span :id="summaryId" class="sr-only">{{ description }}</span>
        <div
            v-if="props.legend && !empty"
            data-slot="line-chart-legend"
            role="group"
            :aria-label="labels.lineChartSeries"
            class="mt-2.5 flex flex-wrap gap-x-1.5 gap-y-1"
        >
            <button
                v-for="line in lines"
                :key="line.id"
                type="button"
                data-slot="line-chart-series"
                :data-series="line.id"
                :aria-pressed="line.shown ? 'true' : 'false'"
                :class="LEGEND_BUTTON"
                @click="toggle(line.id)"
            >
                <svg viewBox="0 0 14 10" class="block h-2.5 w-3.5" aria-hidden="true">
                    <rect
                        v-if="line.shown && line.range"
                        data-slot="line-chart-series-range"
                        x="0"
                        y="1"
                        width="14"
                        height="8"
                        rx="2"
                        :style="{ fill: `color-mix(in srgb, var(${line.role}) 14%, transparent)` }"
                    />
                    <line
                        v-if="line.shown"
                        x1="1"
                        x2="13"
                        y1="5"
                        y2="5"
                        stroke-width="2.5"
                        :stroke-linecap="line.dashed ? 'butt' : 'round'"
                        :stroke-dasharray="line.dashed ? '3 2.5' : undefined"
                        :style="{ stroke: `var(${line.role})` }"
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
                {{ line.label }}
            </button>
        </div>
        <span data-slot="line-chart-status" role="status" aria-live="polite" class="sr-only">{{
            status
        }}</span>
    </div>
</template>
