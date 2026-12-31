import type { ChartData, ChartOptions, Plugin, Scale } from 'chart.js';
import { Chart, Filler, LinearScale, LineController, LineElement, PointElement } from 'chart.js';
import {
    chartFillFloor,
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
import {
    type ComponentProps,
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
    useId,
    useMemo,
    useState,
} from 'react';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { useFamilyLabels } from '../../lib/familyLabels';
import { EmptyState } from '../empty-state';
import { useAppearanceRevision } from './appearanceRevision';
import { readRoleColor, SERIES_ROLES } from './chartColor';
import {
    LEGEND_BUTTON,
    READOUT,
    READOUT_HEADING,
    READOUT_RANGE,
    READOUT_ROW,
    READOUT_VALUE,
} from '../../lib/chartReadout';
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
import { CHART_FILL_BOX, CHART_FILL_PLOT, CHART_FILL_ROOT } from './chartClasses';
import { useChartInstance } from './useChartInstance';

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

export type LineChartProps = Omit<ComponentProps<'div'>, 'children'> & {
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
    /** A legend press asks for this list of hidden series ids. */
    onHiddenSeriesChange?: (ids: string[]) => void;
    /** The hidden series ids while the parent gives none. */
    defaultHiddenSeries?: string[];
    /** Draw the legend of toggle buttons below the plot. */
    legend?: boolean;
    /** The opaque role the chart sits on, which the canvas colours are read against. */
    ground?: string;
    /** What the box shows when there is no data; an empty state by default. */
    empty?: ReactNode;
    /**
     * Takes the height of its parent, 160px at the least, in place of the fixed 256px
     * (`h-64`). The parent needs a definite height, such as a dashboard grid's widget; one
     * sized by its content gives it none, and the chart does not grow. A flex or grid parent
     * that is itself an item needs `min-h-0`, or it is held open at the chart's drawn height.
     * A height in `className`, which lands on the plot, is taken
     * instead, as far as the box has room for it. On paper the chart is as tall as its
     * content, so a box of a fixed height round it needs `print:h-auto`.
     */
    fill?: boolean;
    /**
     * The least height a chart with `fill` keeps, in pixels, in place of 160: a tile with less
     * room than that passes what it has. A height in `className` is held to it too. Without `fill`
     * it does nothing; 0 is no floor, and a negative value or one that is not finite keeps the
     * 160px. The plot keeps 96px of it, or 72px less than this where that is less, which
     * leaves room for one row of legend; a small box with more than that beside the plot wants
     * `legend` off. The default empty state is about 170px tall, so a smaller box wants an
     * `empty` of its own.
     */
    minHeight?: number;
};

const ROLE = /^--[\w-]+$/;
const NO_THRESHOLDS: LineThreshold[] = [];
const NO_IDS: string[] = [];

function toMs(value: number | string | Date): number {
    if (typeof value === 'number') return value;
    if (value instanceof Date) return value.getTime();
    return Date.parse(value);
}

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

type LinePoints = { x: number; y: number | null }[];
type LiveLineChart = Chart<'line', LinePoints>;

/**
 * The canvas and its chart: rendered only while there is something to draw, so the chart's
 * lifetime is the canvas's own. It is built when this mounts, with the canvas there, and destroyed
 * when it unmounts with the canvas.
 */
function LineCanvas({
    data,
    options,
    plugins,
    onChart,
}: {
    data: ChartData<'line', LinePoints>;
    options: ChartOptions<'line'>;
    plugins: Plugin<'line'>[];
    onChart: (chart: LiveLineChart | null) => void;
}) {
    const canvasRef = useChartInstance(data, options, { type: 'line', plugins, onChart });
    // The canvas the Vue wrapper renders: an image role with no name, and an empty fallback
    // paragraph.
    return (
        <canvas ref={canvasRef} data-slot="line-chart-canvas" role="img">
            <p />
        </canvas>
    );
}

const PLOT =
    'relative h-64 w-full rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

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
 * The chart is built whenever its canvas is in the document and destroyed when the canvas leaves
 * it, so a chart that mounts with no data, or passes through an empty window, gets one live chart
 * on the canvas it shows.
 *
 * FILL. With `fill` the chart takes its parent's height, 160px at the least, in place of the
 * fixed 256px: the root becomes a column, and the plot (or the empty box) takes what the legend
 * leaves, never under 96px. The parent needs a definite height (a dashboard grid's widget gives
 * one). A height in `className`, which lands on the plot, is taken instead, as far as the box has room
 * for it. On paper the chart is as tall as its content; a box of a fixed height round it needs
 * `print:h-auto`.
 * `minHeight` sets another floor than the 160px, and the plot's 96px gives
 * way with it.
 *
 * Known limits: with no document the chart draws nothing but its box (as the bar charts). Inside
 * a `Card`, the plot's outset focus ring is clipped by the card's `overflow-hidden`.
 *
 * `className` lands on the plot (default `h-64`); the other props on the root around the plot,
 * the legend and the status line.
 */
export function LineChart({
    timestamps,
    series,
    label,
    summary,
    timeZone,
    locale,
    ticks,
    formatTime,
    yUnit,
    formatValue,
    yDomain,
    thresholds = NO_THRESHOLDS,
    hiddenSeries,
    onHiddenSeriesChange,
    defaultHiddenSeries = NO_IDS,
    legend = true,
    ground = '--card',
    empty: emptyNode,
    fill = false,
    minHeight,
    className,
    ...rest
}: LineChartProps) {
    /** The floors `minHeight` asks for; `null` keeps those of the classes. */
    const floor = fill ? chartFillFloor(minHeight) : null;
    const labels = useFamilyLabels(CHART_LABELS);
    const summaryId = useId();
    const [hidden, setHidden] = useControllableState({
        value: hiddenSeries,
        defaultValue: defaultHiddenSeries,
        onChange: onHiddenSeriesChange,
    });
    const hiddenSet = useMemo(() => new Set(hidden), [hidden]);
    const toggle = (id: string) =>
        setHidden(hiddenSet.has(id) ? hidden.filter((entry) => entry !== id) : [...hidden, id]);

    /** The positions whose timestamp is a time: one that is not is left out with its values. */
    const kept = useMemo(
        () =>
            timestamps
                .map((value, at) => ({ ms: toMs(value), at }))
                .filter((entry) => Number.isFinite(entry.ms)),
        [timestamps],
    );
    const stamps = useMemo(() => kept.map((entry) => entry.ms), [kept]);

    /** Each series with its slot's role, its dash and its values padded to the timestamps. */
    const lines = useMemo(() => {
        /** An array padded to the kept timestamps, anything that is not a number a gap. */
        const padded = (list: readonly (number | null)[] | undefined) =>
            kept.map(({ at }) => {
                const value = list?.[at];
                return typeof value === 'number' && Number.isFinite(value) ? value : null;
            });
        return series.map((line, index) => {
            const ownRole = line.role !== undefined && ROLE.test(line.role);
            // Past the fifth slot a role repeats, so only a series that names its own fills.
            const fills = index < SERIES_ROLES.length || ownRole;
            const low = padded(line.range?.low);
            const high = padded(line.range?.high);
            // A range is drawn where it has a band to draw, and then wins over an area.
            const range =
                line.range !== undefined && fills && rangeRuns(low, high).length > 0
                    ? { low, high }
                    : undefined;
            return {
                ...line,
                values: padded(line.values),
                range,
                role: ownRole ? line.role! : SERIES_ROLES[index % SERIES_ROLES.length]!,
                dashed: index >= SERIES_ROLES.length,
                shown: !hiddenSet.has(line.id),
                area: line.area === true && fills && range === undefined,
            };
        });
    }, [series, kept, hiddenSet]);

    // Some series fills: chart.js is handed the filler's options. Some shown series fills: the
    // axis takes zero. Some shown series draws a wash, an area or a range: the lines are cased and
    // the labels plated.
    const anyArea = lines.some((line) => line.area);
    const filled = lines.some((line) => line.area && line.shown);
    const ranged = useMemo(() => lines.filter((line) => line.range && line.shown), [lines]);
    const cased = filled || ranged.length > 0;

    const empty =
        stamps.length === 0 ||
        lines.every(
            (line) => line.range === undefined && line.values.every((value) => value === null),
        );
    const span = useMemo(
        () => (stamps.length === 0 ? null : { min: stamps[0]!, max: stamps[stamps.length - 1]! }),
        [stamps],
    );

    /** The x axis' window: the data's span, or a minute around a single timestamp. */
    const xWindow = useMemo(() => timeWindow(stamps), [stamps]);
    const axis = useMemo(() => {
        if (xWindow === null) return { ticks: [] as number[], step: 'hour' as const };
        const computed = timeTicks(xWindow.min, xWindow.max, { timeZone });
        return { ticks: ticks ?? computed.ticks, step: computed.step };
    }, [xWindow, timeZone, ticks]);
    /** Each tick's text: the first tick of each day is dated over a window across days. */
    const tickTexts = useMemo(() => {
        const texts = formatTimeTicks(axis.ticks, axis.step, {
            locale,
            timeZone,
            window: xWindow === null ? undefined : [xWindow.min, xWindow.max],
        });
        return new Map(axis.ticks.map((tick, at) => [tick, texts[at]!]));
    }, [axis, xWindow, locale, timeZone]);
    const pointText = (ms: number) =>
        formatTime ? formatTime(ms) : formatTimePoint(ms, { locale, timeZone });
    const numberFormat = useMemo(() => new Intl.NumberFormat(locale), [locale]);
    const numberText = (value: number) =>
        formatValue ? formatValue(value) : numberFormat.format(value);
    const withUnit = (text: string) => (yUnit ? `${text}\u00a0${yUnit}` : text);
    const valueText = (value: number | null) =>
        value === null ? '–' : withUnit(numberText(value));
    /** The low and the high at a place, the unit once after both; none where either is a gap. */
    const rangeText = (low: number | null, high: number | null) =>
        low === null || high === null
            ? null
            : withUnit(
                  formatLabel(labels.lineChartRange, {
                      low: numberText(low),
                      high: numberText(high),
                  }),
              );
    const listFormat = useMemo(
        () => new Intl.ListFormat(locale, { type: 'conjunction' }),
        [locale],
    );

    const computedSummary =
        span === null
            ? ''
            : formatLabel(labels.lineChartSummary, {
                  ...(formatTime
                      ? { start: formatTime(span.min), end: formatTime(span.max) }
                      : formatTimeWindow(span.min, span.max, axis.step, { locale, timeZone })),
                  count: series.length,
              });
    const description =
        summary ??
        (span === null || ranged.length === 0
            ? computedSummary
            : formatLabel(labels.lineChartSummaryRange, {
                  summary: computedSummary,
                  series: listFormat.format(ranged.map((line) => line.label)),
              }));

    /*
     * The canvas cannot take a role from CSS: each is read out of the stylesheet as a value it can
     * paint, and read again whenever the appearance changes. A role no theme declares throws, from
     * the render, as the Vue family's does from its computed.
     */
    const hasDocument = typeof document !== 'undefined';
    const revision = useAppearanceRevision();
    const roles = lines.map((line) => line.role).join(' ');
    const tones = thresholds.map((threshold) => threshold.tone).join(' ');
    const colours = useMemo(() => {
        void revision;
        if (!hasDocument || empty) return null;
        const read = (role: string) => readRoleColor(role, ground);
        const named = new Set(tones.split(' '));
        return {
            series: roles.split(' ').map(read),
            ground: read(ground),
            grid: read('--border'),
            tick: read('--muted-foreground'),
            warning: named.has('warning')
                ? { line: read('--warning'), ink: read('--warning-on-wash') }
                : null,
            danger: named.has('danger')
                ? { line: read('--destructive'), ink: read('--destructive-on-wash') }
                : null,
        };
    }, [hasDocument, empty, revision, roles, tones, ground]);

    /**
     * The crosshair's place: its position and its timestamp. It stays on the position while that
     * still holds the timestamp (a repeated timestamp is two places), follows the timestamp when
     * the data moves under it, and hides when the timestamp leaves the data.
     */
    const [active, setActive] = useState<{ index: number; stamp: number } | null>(null);
    const [keyed, setKeyed] = useState(false);
    const activeIndex =
        active === null
            ? -1
            : stamps[active.index] === active.stamp
              ? active.index
              : stamps.indexOf(active.stamp);

    const chartData = useMemo<ChartData<'line', { x: number; y: number | null }[]>>(
        () => ({
            datasets: lines.map((line, index) => {
                const colour = colours?.series[index];
                const alone = isolatedPoints(line.values);
                return {
                    label: line.label,
                    data: line.values.map((value, at) => ({ x: stamps[at]!, y: value })),
                    hidden: !line.shown,
                    borderColor: colour,
                    backgroundColor:
                        line.area && colour !== undefined ? washOf(colour, 0.1) : colour,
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
                    pointBorderColor: colours?.ground,
                    pointBorderWidth: 2,
                };
            }),
        }),
        [lines, stamps, colours],
    );

    const crosshairAt = activeIndex === -1 ? null : stamps[activeIndex]!;
    const crosshairIndex = activeIndex === -1 ? null : activeIndex;
    const chartOptions = useMemo<ChartOptions<'line'>>(() => {
        const thresholdLines = thresholds.flatMap((threshold) => {
            const muted = threshold.tone === 'muted';
            const tone = muted
                ? colours && { line: colours.tick, ink: colours.tick }
                : threshold.tone === 'danger'
                  ? colours?.danger
                  : colours?.warning;
            if (!tone) return [];
            return [
                {
                    value: threshold.value,
                    label: threshold.label,
                    // A muted level is a reference, not a region to avoid: it takes no band.
                    band: muted ? undefined : threshold.band,
                    line: tone.line,
                    dash: thresholdDash(threshold.lineStyle),
                    ink: tone.ink,
                    wash: washOf(tone.line, 0.08),
                    rank: thresholdRank(threshold.tone),
                },
            ];
        });
        const levels = thresholds.map((threshold) => threshold.value);
        const y = yDomain
            ? { min: yDomain[0], max: yDomain[1] }
            : {
                  ...withRanges(
                      thresholdRange(
                          lines
                              .filter((line) => line.shown)
                              .flatMap((line) => [...line.values, ...bounds(line)]),
                          levels,
                      ),
                      ranged.flatMap(bounds),
                  ),
                  // An area fills to zero, so the automatic axis takes zero in while one is shown.
                  ...(filled ? { beginAtZero: true } : {}),
              };
        // While an area or a range is shown, every line drawn over a wash runs in a casing of the
        // ground.
        const casing = cased ? { casing: colours?.ground ?? '' } : {};
        const bands = colours
            ? lines.flatMap((line, index) =>
                  line.range && line.shown
                      ? [
                            {
                                x: stamps,
                                low: line.range.low,
                                high: line.range.high,
                                wash: washOf(colours.series[index]!, 0.14),
                            },
                        ]
                      : [],
              )
            : [];
        const tickValues = axis.ticks;
        const xTick = (ms: number) =>
            formatTime
                ? formatTime(ms)
                : (tickTexts.get(ms) ?? formatTimeTick(ms, axis.step, { locale, timeZone }));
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
                    timestamp: crosshairAt,
                    index: crosshairIndex,
                    color: colours?.tick ?? '',
                    ground: colours?.ground ?? '',
                    ...casing,
                } satisfies CrosshairOptions,
                brixThresholds: { lines: thresholdLines, ...casing } satisfies ThresholdOptions,
                ...(cased
                    ? { brixCasing: { color: colours?.ground ?? '' } satisfies CasingOptions }
                    : {}),
                // The range bands are drawn first, under the grid, as the washes are.
                ...(bands.length > 0 ? { brixRange: { bands } satisfies RangeOptions } : {}),
                // The washes are drawn first, under the grid, each to zero on its own.
                ...(anyArea ? { filler: { drawTime: 'beforeDraw', propagate: false } } : {}),
            } as ChartOptions<'line'>['plugins'],
            scales: {
                x: {
                    type: 'linear',
                    min: xWindow?.min,
                    max: xWindow?.max,
                    grid: { display: false },
                    border: { color: colours?.grid },
                    afterBuildTicks: (scale: Scale) => {
                        scale.ticks = tickValues.map((value) => ({ value }));
                    },
                    ticks: {
                        color: colours?.tick,
                        autoSkip: false,
                        maxRotation: 0,
                        callback: (value: number | string) => xTick(Number(value)),
                    },
                },
                y: {
                    ...y,
                    grid: { color: colours?.grid },
                    border: { display: false },
                    ticks: {
                        color: colours?.tick,
                        callback: (value: number | string) =>
                            formatValue
                                ? formatValue(Number(value))
                                : numberFormat.format(Number(value)),
                    },
                },
            },
        };
    }, [
        thresholds,
        colours,
        yDomain,
        axis,
        formatTime,
        locale,
        timeZone,
        crosshairAt,
        crosshairIndex,
        xWindow,
        tickTexts,
        lines,
        formatValue,
        numberFormat,
        filled,
        cased,
        anyArea,
        stamps,
        ranged,
    ]);

    // The live chart, kept as state so the readout's position can ask it during render.
    const [chart, setChart] = useState<LiveLineChart | null>(null);
    // chart.js's filler is this chart's own, never registered, so an application's own charts are
    // unaffected. The plugins are handed over once, so it is always there; it draws nothing while
    // no series fills.
    const plugins = useMemo<Plugin<'line'>[]>(
        () => [
            rangePlugin,
            crosshairPlugin,
            thresholdPlugin,
            casingPlugin,
            Filler as Plugin<'line'>,
        ],
        [],
    );

    /** The shown series' values at the crosshair, for the readout and the status line. */
    const readout =
        activeIndex === -1
            ? null
            : {
                  time: pointText(stamps[activeIndex]!),
                  rows: lines
                      .filter((line) => line.shown)
                      .map((line) => ({
                          ...line,
                          text: valueText(line.values[activeIndex] ?? null),
                          rangeText: line.range
                              ? rangeText(
                                    line.range.low[activeIndex] ?? null,
                                    line.range.high[activeIndex] ?? null,
                                )
                              : null,
                      })),
              };
    const status =
        keyed && readout !== null
            ? formatLabel(labels.lineChartReadout, {
                  time: readout.time,
                  values: readout.rows
                      .map((row) =>
                          row.rangeText === null
                              ? `${row.label} ${row.text}`
                              : formatLabel(labels.lineChartReadoutRange, {
                                    label: row.label,
                                    value: row.text,
                                    range: row.rangeText,
                                }),
                      )
                      .join(', '),
              })
            : '';

    /** Where the readout sits: beside the crosshair, on the side with more room. */
    const readoutStyle = (() => {
        if (!chart || activeIndex === -1) return { left: '0px', top: '0px' };
        const x = chart.scales.x?.getPixelForValue(stamps[activeIndex]!) ?? 0;
        const top = `${chart.chartArea.top + 8}px`;
        if (x > chart.width / 2) return { right: `${chart.width - x + 14}px`, top };
        return { left: `${x + 14}px`, top };
    })();

    const move = (next: number) => {
        if (stamps.length === 0) return;
        const index = Math.max(0, Math.min(stamps.length - 1, next));
        setActive({ index, stamp: stamps[index]! });
        setKeyed(true);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (empty || event.altKey || event.ctrlKey || event.metaKey) return;
        const last = stamps.length - 1;
        if (event.key === 'ArrowRight') move(activeIndex === -1 ? 0 : activeIndex + 1);
        else if (event.key === 'ArrowLeft') move(activeIndex === -1 ? last : activeIndex - 1);
        else if (event.key === 'Home') move(0);
        else if (event.key === 'End') move(last);
        else if (event.key === 'Escape' && active !== null) {
            setActive(null);
            setKeyed(false);
        } else return;
        event.preventDefault();
    };

    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (!chart || empty) return;
        const box = chart.canvas.getBoundingClientRect();
        const value = chart.scales.x?.getValueForPixel(event.clientX - box.left);
        if (value === undefined) return;
        const index = nearestIndex(stamps, value);
        if (index === -1) return;
        setActive({ index, stamp: stamps[index]! });
        setKeyed(false);
    };

    const onPointerLeave = () => {
        if (!keyed) setActive(null);
    };

    /** A crosshair the keys set goes with the focus, so the readout does not stay over the plot. */
    const onBlur = () => {
        if (!keyed) return;
        setActive(null);
        setKeyed(false);
    };

    return (
        <div
            {...rest}
            data-slot="line-chart"
            className={cn('w-full', fill && CHART_FILL_ROOT)}
            style={floor ? { ...floor.box, ...rest.style } : rest.style}
        >
            {empty ? (
                <div
                    data-slot="line-chart-plot"
                    role="group"
                    aria-label={label}
                    className={cn(
                        'relative h-64 w-full grid place-items-center',
                        fill && CHART_FILL_BOX,
                        className,
                    )}
                    style={floor?.box}
                >
                    {nodeOr(emptyNode, <EmptyState title={labels.lineChartEmptyTitle} />)}
                </div>
            ) : (
                <div
                    data-slot="line-chart-plot"
                    role="img"
                    tabIndex={0}
                    aria-label={label}
                    aria-describedby={summaryId}
                    className={cn(PLOT, fill && CHART_FILL_PLOT, className)}
                    style={floor?.plot}
                    onKeyDown={onKeyDown}
                    onPointerMove={onPointerMove}
                    onPointerLeave={onPointerLeave}
                    onBlur={onBlur}
                >
                    {hasDocument ? (
                        <LineCanvas
                            data={chartData}
                            options={chartOptions}
                            plugins={plugins}
                            onChart={setChart}
                        />
                    ) : null}
                    {readout ? (
                        <div
                            data-slot="line-chart-readout"
                            aria-hidden="true"
                            className={READOUT}
                            style={readoutStyle}
                        >
                            <span className={READOUT_HEADING}>{readout.time}</span>
                            {readout.rows.map((row) => (
                                <span key={row.id} className={READOUT_ROW}>
                                    <svg
                                        viewBox="0 0 14 10"
                                        className="block h-2.5 w-3.5"
                                        aria-hidden="true"
                                    >
                                        <line
                                            x1="1"
                                            x2="13"
                                            y1="5"
                                            y2="5"
                                            strokeWidth="2.5"
                                            strokeLinecap={row.dashed ? 'butt' : 'round'}
                                            strokeDasharray={row.dashed ? '3 2.5' : undefined}
                                            style={{ stroke: `var(${row.role})` }}
                                        />
                                    </svg>
                                    <span>{row.label}</span>
                                    <span className={READOUT_VALUE}>{row.text}</span>
                                    {row.rangeText !== null ? (
                                        <span
                                            data-slot="line-chart-readout-range"
                                            className={READOUT_RANGE}
                                        >
                                            {row.rangeText}
                                        </span>
                                    ) : null}
                                </span>
                            ))}
                        </div>
                    ) : null}
                </div>
            )}
            <span id={summaryId} className="sr-only">
                {description}
            </span>
            {legend && !empty ? (
                <div
                    data-slot="line-chart-legend"
                    role="group"
                    aria-label={labels.lineChartSeries}
                    className="mt-2.5 flex flex-wrap gap-x-1.5 gap-y-1"
                >
                    {lines.map((line) => (
                        <button
                            key={line.id}
                            type="button"
                            data-slot="line-chart-series"
                            data-series={line.id}
                            aria-pressed={line.shown ? 'true' : 'false'}
                            className={LEGEND_BUTTON}
                            onClick={() => toggle(line.id)}
                        >
                            <svg
                                viewBox="0 0 14 10"
                                className="block h-2.5 w-3.5"
                                aria-hidden="true"
                            >
                                {line.shown && line.range ? (
                                    <rect
                                        data-slot="line-chart-series-range"
                                        x="0"
                                        y="1"
                                        width="14"
                                        height="8"
                                        rx="2"
                                        style={{
                                            fill: `color-mix(in srgb, var(${line.role}) 14%, transparent)`,
                                        }}
                                    />
                                ) : null}
                                {line.shown ? (
                                    <line
                                        x1="1"
                                        x2="13"
                                        y1="5"
                                        y2="5"
                                        strokeWidth="2.5"
                                        strokeLinecap={line.dashed ? 'butt' : 'round'}
                                        strokeDasharray={line.dashed ? '3 2.5' : undefined}
                                        style={{ stroke: `var(${line.role})` }}
                                    />
                                ) : (
                                    <circle
                                        cx="7"
                                        cy="5"
                                        r="3.5"
                                        strokeWidth="1.5"
                                        className="fill-none stroke-muted-foreground"
                                    />
                                )}
                            </svg>
                            {line.label}
                        </button>
                    ))}
                </div>
            ) : null}
            <span
                data-slot="line-chart-status"
                role="status"
                aria-live="polite"
                className="sr-only"
            >
                {status}
            </span>
        </div>
    );
}
