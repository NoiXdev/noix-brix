import type { ChartData, ChartOptions, Plugin } from 'chart.js';
import { Chart, LinearScale, LineElement, PointElement, ScatterController } from 'chart.js';
import {
    chartFillFloor,
    CHART_LABELS,
    SCATTER_POINT_SIZE,
    SERIES_SHAPES,
    bubbleRadius,
    carryEscapeGuard,
    createNumberFormat,
    formatLabel,
    scatterKeyAction,
    seriesShapePath,
    type CarryEscapeGuard,
    type ScatterPlace,
} from '@noix-dev/brix-core';
import {
    type ComponentProps,
    type CSSProperties,
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import {
    LEGEND_BUTTON,
    READOUT,
    READOUT_HEADING,
    READOUT_ROW,
    READOUT_VALUE,
} from '../../lib/chartReadout';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
import { EmptyState, Skeleton } from '../empty-state';
import { SegmentedChoice } from '../segmented-choice';
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '../table';
import { useAppearanceRevision } from './appearanceRevision';
import {
    BAR_PLOT,
    SCATTER_CHART,
    SCATTER_CHART_EMPTY,
    SCATTER_CHART_ERROR,
    SCATTER_CHART_HEAD,
    SCATTER_CHART_KEY,
    SCATTER_CHART_KEY_RING,
    SCATTER_CHART_KEY_RINGS,
    SCATTER_CHART_LEGEND,
    SCATTER_CHART_LOADING,
    SCATTER_CHART_LOADING_BAR,
    SCATTER_CHART_NUMBER,
    SCATTER_CHART_NUMBER_HEAD,
    SCATTER_CHART_PLOT,
    SCATTER_CHART_POINT,
    SCATTER_CHART_POINT_CROSS,
    SCATTER_CHART_PRINT_HIDDEN,
    SCATTER_CHART_RETRY,
    SCATTER_CHART_SHAPE,
    SCATTER_CHART_SHAPE_OFF,
    SCATTER_CHART_TABLE_HIDDEN,
    SCATTER_CHART_TABLE_PRINT,
    SCATTER_CHART_TABLE_FILL,
    CHART_FILL_BOX,
    CHART_FILL_PLOT,
    CHART_FILL_ROOT,
} from './chartClasses';
import { readRoleColor, SERIES_ROLES } from './chartColor';
import {
    createScatterPlugin,
    nearestMark,
    type ScatterMark,
    type ScatterPaint,
} from './scatterChartPlugins';
import { useChartInstance } from './useChartInstance';

// Module scope, beside the other kinds' registration: it runs once, never per mount.
Chart.register(ScatterController, PointElement, LineElement, LinearScale);

/** One point of a scatter chart. */
export interface ScatterPoint {
    x: number;
    y: number;
    /**
     * The point's size: given on any point, the chart is a bubble chart, each bubble's area in
     * proportion to its size against the largest drawn. A size that is not a number above 0 is
     * drawn at the smallest bubble and reads as a dash.
     */
    size?: number;
    /** The point's own name, before its series' in the readout, the status line and the table. */
    label?: string;
}

/** One series of a scatter chart. */
export interface ScatterSeries {
    /** What the legend and the hidden list know it by. */
    id: string;
    /** Its name in the legend, the readout and the table. */
    label: string;
    /** Its points; one whose `x` or `y` is not a finite number is left out. */
    points: ScatterPoint[];
    /** A colour role by its custom property name, in place of its series role. */
    role?: string;
}

export type ScatterChartProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: ReactNode;
    /** The series, in order; only the first five are drawn, one per series colour and shape. */
    series: ScatterSeries[];
    /** The chart's name. */
    label: string;
    /** The horizontal axis' name, under it, in the readout and in the table's head. */
    xLabel: string;
    /** The vertical axis' name, beside it, in the readout and in the table's head. */
    yLabel: string;
    /** A fixed `[low, high]` for the x axis; automatic from the shown points otherwise. */
    xDomain?: [number, number];
    /** A fixed `[low, high]` for the y axis; automatic from the shown points otherwise. */
    yDomain?: [number, number];
    /** Writes an x value, for the ticks, the readout and the table. */
    formatX?: (value: number) => string;
    /** Writes a y value, for the ticks, the readout and the table. */
    formatY?: (value: number) => string;
    /** The size's name in the size key, the readout and the table; "Size" when not given. */
    sizeLabel?: string;
    /** Writes a size, for the size key, the readout and the table. */
    formatSize?: (value: number) => string;
    /** The ids of the series that are hidden. */
    hiddenSeries?: string[];
    /** A legend press asks for this list of hidden series ids. */
    onHiddenSeriesChange?: (ids: string[]) => void;
    /** The hidden series' ids at first, while `hiddenSeries` is not given. */
    defaultHiddenSeries?: string[];
    /** Draw the legend of toggle buttons below the plot. */
    legend?: boolean;
    /** The opaque role the chart sits on, which the canvas colours are read against. */
    ground?: string;
    /** Replaces the computed description ("Points: 39, series: 3"). */
    summary?: string;
    /** The locale of the values; the provided language, else the runtime's own, when not given. */
    locale?: string;
    /** `toggle` adds the Chart and Table choice; the table is always behind the plot. */
    table?: 'hidden' | 'toggle';
    /** Prints the data table under the plot. */
    printTable?: boolean;
    /** Draws the loading look; the chart is busy. */
    loading?: boolean;
    /** Draws the chart's error in its place, the caller's words. */
    error?: string;
    /** The error's "Try again" was pressed; without it the error draws no button. */
    onRetry?: () => void;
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

type ScatterPoints = { x: number; y: number }[];
type LiveScatterChart = Chart<'scatter', ScatterPoints>;

const ROLE = /^--[\w-]+$/;
const NO_IDS: string[] = [];
const finite = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value);
const inside = (value: number, domain: [number, number] | undefined) =>
    domain === undefined || (value >= domain[0] && value <= domain[1]);

/**
 * The canvas and its chart, mounted only where there is a document, so the chart's lifetime is the
 * canvas's own.
 */
function ScatterCanvas({
    data,
    options,
    plugins,
    onChart,
}: {
    data: ChartData<'scatter', ScatterPoints>;
    options: ChartOptions<'scatter'>;
    plugins: Plugin<'scatter'>[];
    onChart: (chart: LiveScatterChart | null) => void;
}) {
    const canvasRef = useChartInstance(data, options, { type: 'scatter', plugins, onChart });
    return (
        <canvas ref={canvasRef} data-slot="scatter-chart-canvas" role="img">
            <p />
        </canvas>
    );
}

/**
 * A scatter chart: points over two value axes, each series in its colour role and its own shape
 * (circle, square, triangle, diamond, cross: core's `SERIES_SHAPES`), every point in a 1px casing
 * of the ground. A point with a `size` makes it a bubble chart: each bubble is its series' 10% tint
 * inside a 1.5px edge in its role, its area in proportion to its size, the largest drawn first, with
 * a size key under the legend. At most five series are drawn; a series' `role` replaces its colour.
 *
 * The plot is one tab stop, an image named by `label` and described by its summary. ArrowLeft and
 * ArrowRight move to the point before or after in x within the active series, ArrowDown and ArrowUp
 * to the nearest point in x of the next and the previous shown series, Home and End to the series'
 * ends, all clamping (core's `scatterKeyAction`). The held point is ringed in `--ring`, the readout
 * beside it says its values, and a polite status line says them as the keyboard reaches it. Escape
 * lets the point go, whether the keys or the pointer hold it, and is hidden from a dialog or a panel
 * around the chart (core's `carryEscapeGuard`); the next Escape is theirs. A pointer over the plot
 * holds the nearest point. The canvas holds no focusable point, so the keys read through the status
 * line only. A hold whose point leaves the series, or whose series is hidden, is let go.
 *
 * A given `xDomain` or `yDomain` fixes an axis: a point outside it is not drawn, walked, pointed at
 * or listed, and every mark is clipped to the plot area.
 *
 * Behind the plot a data table lists every drawn point of the shown series for a screen reader; `table="toggle"` adds a
 * Chart and Table choice, and `printTable` prints the table under the plot. `loading`, `error` and a
 * chart with no point draw their own states; `onRetry` adds "Try again" to the error.
 *
 * FILL. With `fill` the chart takes its parent's height, 160px at the least, in place of the
 * fixed 256px: the root becomes a column, and the plot takes what the head, the legend and the
 * size key leave, never under 96px. The loading, error and empty states take the same box, so
 * the chart does not jump between them, and the table view takes the rest of the box and scrolls
 * inside it. The parent needs a definite height (a dashboard grid's widget gives one). A height
 * in `className`, which lands on the plot and on the states' boxes, is taken instead, as far as the box
 * has room for it. On paper the chart is as tall as its content, its table whole; a box of a fixed
 * height round it needs `print:h-auto`.
 * `minHeight` sets another floor than the 160px, and the plot's 96px gives
 * way with it.
 *
 * Known limit: with no document the chart draws its box only, as the line chart does.
 */
export function ScatterChart({
    series,
    label,
    xLabel,
    yLabel,
    xDomain,
    yDomain,
    formatX,
    formatY,
    sizeLabel,
    formatSize,
    hiddenSeries,
    onHiddenSeriesChange,
    defaultHiddenSeries = NO_IDS,
    legend = true,
    ground = '--card',
    summary,
    locale: localeProp,
    table = 'hidden',
    printTable = false,
    loading = false,
    error,
    onRetry,
    empty: emptyNode,
    fill = false,
    minHeight,
    className,
    ...rest
}: ScatterChartProps) {
    /** The floors `minHeight` asks for; `null` keeps those of the classes. */
    const floor = fill ? chartFillFloor(minHeight) : null;
    const labels = useFamilyLabels(CHART_LABELS);
    const language = useUiLanguage();
    const summaryId = useId();
    const [hidden, setHidden] = useControllableState({
        value: hiddenSeries,
        defaultValue: defaultHiddenSeries,
        onChange: onHiddenSeriesChange,
    });
    const hiddenSet = useMemo(() => new Set(hidden), [hidden]);
    const toggle = (id: string) =>
        setHidden(hiddenSet.has(id) ? hidden.filter((entry) => entry !== id) : [...hidden, id]);

    const [view, setView] = useState<'chart' | 'table'>('chart');
    const [active, setActive] = useState<ScatterPlace | null>(null);
    const [keyed, setKeyed] = useState(false);
    const [focusInside, setFocusInside] = useState(false);
    const plotEl = useRef<HTMLDivElement>(null);

    const locale = localeProp ?? language;
    const numberFormat = useMemo(() => createNumberFormat(locale), [locale]);
    const xText = (value: number) => (formatX ? formatX(value) : numberFormat.format(value));
    const yText = (value: number) => (formatY ? formatY(value) : numberFormat.format(value));
    const sizeText = (value: number | undefined): string => {
        if (!finite(value) || value <= 0) return '–';
        return formatSize ? formatSize(value) : numberFormat.format(value);
    };

    /**
     * The series drawn: the first five, each with its role, its shape and its finite points inside
     * the given domains.
     */
    const drawn = useMemo(
        () =>
            series.slice(0, SERIES_ROLES.length).map((entry, slot) => ({
                id: entry.id,
                label: entry.label,
                role:
                    entry.role !== undefined && ROLE.test(entry.role)
                        ? entry.role
                        : SERIES_ROLES[slot]!,
                shape: SERIES_SHAPES[slot]!,
                shown: !hiddenSet.has(entry.id),
                points: entry.points.filter(
                    (point) =>
                        finite(point.x) &&
                        finite(point.y) &&
                        inside(point.x, xDomain) &&
                        inside(point.y, yDomain),
                ),
                swatch: seriesShapePath(SERIES_SHAPES[slot]!, 6, 6, 4.5),
            })),
        // eslint-disable-next-line react-hooks/exhaustive-deps -- a domain is read by its values
        [series, hiddenSet, xDomain?.[0], xDomain?.[1], yDomain?.[0], yDomain?.[1]],
    );
    const shownSeries = drawn.filter((entry) => entry.shown);
    const bubble = drawn.some((entry) => entry.points.some((point) => point.size !== undefined));
    const sizes = drawn.flatMap((entry) =>
        entry.points.map((point) => point.size).filter((size) => finite(size) && size > 0),
    ) as number[];
    const largest = sizes.length === 0 ? 0 : Math.max(...sizes);
    const empty = drawn.every((entry) => entry.points.length === 0);
    const sizeName = sizeLabel ?? labels.scatterChartSize;

    const hasDocument = typeof document !== 'undefined';
    const revision = useAppearanceRevision();
    const colours = useMemo(() => {
        void revision;
        if (!hasDocument) return null;
        const read = (role: string) => readRoleColor(role, ground);
        return {
            series: drawn.map((entry) => read(entry.role)),
            ground: read(ground),
            grid: read('--border'),
            tick: read('--muted-foreground'),
            ring: read('--ring'),
        };
    }, [revision, hasDocument, drawn, ground]);

    /** Every mark, across the drawn series, in the order the data holds them. */
    const marks = useMemo<ScatterMark[]>(
        () =>
            colours === null
                ? []
                : drawn.flatMap((entry, dataset) =>
                      entry.points.map((point, index) => ({
                          dataset,
                          index,
                          x: point.x,
                          y: point.y,
                          colour: colours.series[dataset]!,
                          shape: entry.shape,
                          radius: bubble ? bubbleRadius(point.size, largest) : null,
                      })),
                  ),
        [colours, drawn, bubble, largest],
    );
    const activeMark = (() => {
        if (active === null) return null;
        const at = marks.findIndex(
            (mark) => mark.dataset === active.series && mark.index === active.point,
        );
        return at === -1 ? null : at;
    })();

    const chartData = useMemo<ChartData<'scatter', ScatterPoints>>(
        () => ({
            datasets: drawn.map((entry) => ({
                label: entry.label,
                data: entry.points.map((point) => ({ x: point.x, y: point.y })),
                hidden: !entry.shown,
                // The plugin draws every point; chart.js only lays out the scales.
                pointRadius: 0,
                pointHoverRadius: 0,
            })),
        }),
        [drawn],
    );

    const chartOptions = useMemo<ChartOptions<'scatter'>>(() => {
        const tint = colours ?? { grid: '', tick: '', ground: '', ring: '' };
        const axis = (
            title: string,
            domain: [number, number] | undefined,
            write: (value: number) => string,
            grid: boolean,
        ) => ({
            type: 'linear' as const,
            min: domain?.[0],
            max: domain?.[1],
            grace: bubble && domain === undefined ? '8%' : 0,
            grid: grid ? { color: tint.grid } : { display: false },
            border: grid ? { display: false } : { color: tint.grid },
            title: { display: true, text: title, color: tint.tick },
            ticks: {
                color: tint.tick,
                maxRotation: 0,
                callback: (value: number | string) => write(Number(value)),
            },
        });
        return {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            // The component reads the pointer itself; chart.js listens to nothing.
            events: [],
            layout: { padding: bubble ? 4 : 8 },
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false },
            },
            scales: {
                x: axis(xLabel, xDomain, xText, false),
                y: axis(yLabel, yDomain, yText, true),
            },
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the writers follow their props
    }, [colours, bubble, xLabel, yLabel, xDomain, yDomain, formatX, formatY, numberFormat]);

    // The live chart, kept as state so the readout's position can ask it during render.
    const [chart, setChart] = useState<LiveScatterChart | null>(null);
    /** What the plugin paints. It is read at each draw, never handed to chart.js's options. */
    const paint = useMemo<ScatterPaint | null>(
        () =>
            colours === null
                ? null
                : {
                      marks,
                      ground: colours.ground,
                      ring: colours.ring,
                      active: activeMark,
                      size: SCATTER_POINT_SIZE,
                  },
        [colours, marks, activeMark],
    );
    // What the plugin paints is read from a ref at each draw, so a new paint never hands chart.js a
    // new plugin or new options.
    const paintRef = useRef<ScatterPaint | null>(null);
    // eslint-disable-next-line react-hooks/refs -- the plugin reads the ref when chart.js draws, after the layout effect below has set it; nothing reads it in render
    const [plugins] = useState<Plugin<'scatter'>[]>(() => [
        createScatterPlugin(() => paintRef.current),
    ]);
    // A held point that moves repaints the canvas and lays nothing out again; a change of data or
    // colours updates the chart through its options as well. The layout effect runs before the
    // chart is built or updated, so its first draw already has the marks.
    useLayoutEffect(() => {
        paintRef.current = paint;
        chart?.draw();
    }, [paint, chart]);

    const held = (() => {
        if (active === null) return null;
        const entry = drawn[active.series];
        const point = entry?.points[active.point];
        if (!entry || !entry.shown || !point) return null;
        const rows = [
            { label: xLabel, text: xText(point.x) },
            { label: yLabel, text: yText(point.y) },
            ...(bubble ? [{ label: sizeName, text: sizeText(point.size) }] : []),
        ];
        const named = (template: string) =>
            point.label === undefined
                ? entry.label
                : formatLabel(template, { point: point.label, series: entry.label });
        return {
            heading: named(labels.scatterChartPointName),
            spoken: named(labels.scatterChartPointSpoken),
            rows,
        };
    })();

    const status = (() => {
        if (!keyed || held === null) return '';
        const said = held.rows.map((row) => `${row.label} ${row.text}`);
        return bubble
            ? formatLabel(labels.scatterChartPointSize, {
                  label: held.spoken,
                  x: said[0]!,
                  y: said[1]!,
                  size: said[2]!,
              })
            : formatLabel(labels.scatterChartPoint, {
                  label: held.spoken,
                  x: said[0]!,
                  y: said[1]!,
              });
    })();

    const summaryText =
        summary ??
        formatLabel(labels.scatterChartSummary, {
            count: numberFormat.format(
                shownSeries.reduce((sum, entry) => sum + entry.points.length, 0),
            ),
            series: shownSeries.length,
        });

    /** Where the readout sits: beside the held point, on the side with more room. */
    const readoutStyle = ((): CSSProperties => {
        if (!chart || activeMark === null) return { left: '0px', top: '0px' };
        const mark = marks[activeMark]!;
        const x = chart.scales.x?.getPixelForValue(mark.x) ?? 0;
        const y = chart.scales.y?.getPixelForValue(mark.y) ?? 0;
        const reach = (mark.radius ?? SCATTER_POINT_SIZE) + 12;
        const top = `${Math.max(0, y - 40)}px`;
        if (x > chart.width / 2) return { right: `${chart.width - x + reach}px`, top };
        return { left: `${x + reach}px`, top };
    })();

    const sizeKey =
        bubble && sizes.length > 0
            ? formatLabel(labels.scatterChartSizeRange, {
                  min: sizeText(Math.min(...sizes)),
                  max: sizeText(largest),
              })
            : null;

    /** The held point as the data names it, so a new `series` keeps the hold on the same point. */
    const heldKey = useRef<{ id: string; x: number; y: number } | null>(null);
    const hold = (place: ScatterPlace): void => {
        const entry = drawn[place.series];
        const point = entry?.points[place.point];
        heldKey.current = entry && point ? { id: entry.id, x: point.x, y: point.y } : null;
        setActive(place);
    };
    const release = (): void => {
        heldKey.current = null;
        setActive(null);
        setKeyed(false);
    };
    // A change of series finds the held point again by its series and its values, and lets it go
    // when it is gone or its series is hidden: a stale hold would swallow an Escape.
    useLayoutEffect(() => {
        const key = heldKey.current;
        if (key === null) return;
        const at = drawn.findIndex((entry) => entry.id === key.id);
        const entry = drawn[at];
        const point =
            entry && entry.shown
                ? entry.points.findIndex((each) => each.x === key.x && each.y === key.y)
                : -1;
        if (point === -1) {
            heldKey.current = null;
            setActive(null);
            setKeyed(false);
            return;
        }
        setActive((now) =>
            now !== null && now.series === at && now.point === point ? now : { series: at, point },
        );
    }, [drawn]);
    // While a point is held, by the keys or the pointer, with the focus on the plot, an Escape lets
    // it go and is hidden from a dialog or a panel around the chart; with nothing held it is
    // theirs. The release names only refs and state setters, which React keeps the same, so the
    // guard made once calls the current one.
    const guard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => plotEl.current,
            () => {
                heldKey.current = null;
                setActive(null);
                setKeyed(false);
            },
        );
        guard.current = made;
        return () => {
            made.dispose();
            guard.current = null;
        };
    }, []);
    const holding = focusInside && held !== null;
    useEffect(() => {
        if (holding) guard.current?.arm();
        else guard.current?.disarm();
    }, [holding]);

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const action = scatterKeyAction(
            event,
            active,
            drawn,
            drawn.map((entry) => entry.shown),
        );
        if (action === null) return;
        event.preventDefault();
        if (action.kind === 'release') {
            release();
            return;
        }
        hold(action.place);
        setKeyed(true);
    };
    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (!chart) return;
        const box = chart.canvas.getBoundingClientRect();
        const shown = marks.filter((mark) => drawn[mark.dataset]!.shown);
        const at = nearestMark(chart, shown, event.clientX - box.left, event.clientY - box.top);
        if (at === -1) return;
        hold({ series: shown[at]!.dataset, point: shown[at]!.index });
        setKeyed(false);
    };
    const onPointerLeave = () => {
        if (!keyed) release();
    };
    // A point the keys set goes with the focus, so the readout does not stay over the plot.
    const onBlur = () => {
        setFocusInside(false);
        if (keyed) release();
    };

    let body: ReactNode;
    if (loading) {
        body = (
            <div
                data-slot="scatter-chart-loading"
                className={cn(SCATTER_CHART_LOADING, fill && CHART_FILL_BOX, className)}
                style={floor?.box}
            >
                <span role="status" className="sr-only">
                    {labels.chartLoading}
                </span>
                <Skeleton shape="block" className={cn(SCATTER_CHART_LOADING_BAR, 'w-[80%]')} />
                <Skeleton shape="block" className={cn(SCATTER_CHART_LOADING_BAR, 'w-[65%]')} />
                <Skeleton shape="block" className={cn(SCATTER_CHART_LOADING_BAR, 'w-[50%]')} />
            </div>
        );
    } else if (error) {
        body = (
            <div
                data-slot="scatter-chart-error"
                role="alert"
                className={cn(SCATTER_CHART_ERROR, fill && CHART_FILL_BOX, fill && className)}
                style={floor?.box}
            >
                <span>{error}</span>
                {onRetry ? (
                    <button type="button" className={SCATTER_CHART_RETRY} onClick={onRetry}>
                        {labels.statTileRetry}
                    </button>
                ) : null}
            </div>
        );
    } else if (empty) {
        body = (
            <div
                data-slot="scatter-chart-plot"
                role="group"
                aria-label={label}
                className={cn(SCATTER_CHART_EMPTY, fill && CHART_FILL_BOX, className)}
                style={floor?.box}
            >
                {nodeOr(emptyNode, <EmptyState title={labels.chartEmptyTitle} />)}
            </div>
        );
    } else {
        body = (
            <>
                <p id={summaryId} data-slot="scatter-chart-summary" className="sr-only">
                    {summaryText}
                </p>
                <span
                    data-slot="scatter-chart-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {status}
                </span>
                {view === 'chart' ? (
                    <>
                        <div
                            ref={plotEl}
                            data-slot="scatter-chart-plot"
                            role="img"
                            tabIndex={0}
                            aria-label={label}
                            aria-describedby={summaryId}
                            className={cn(
                                BAR_PLOT,
                                SCATTER_CHART_PLOT,
                                fill && CHART_FILL_PLOT,
                                className,
                            )}
                            style={floor?.plot}
                            onKeyDown={onKeyDown}
                            onPointerMove={onPointerMove}
                            onPointerLeave={onPointerLeave}
                            onFocus={() => setFocusInside(true)}
                            onBlur={onBlur}
                        >
                            {hasDocument ? (
                                <ScatterCanvas
                                    data={chartData}
                                    options={chartOptions}
                                    plugins={plugins}
                                    onChart={setChart}
                                />
                            ) : null}
                            {held ? (
                                <div
                                    data-slot="scatter-chart-readout"
                                    aria-hidden="true"
                                    className={cn(READOUT, SCATTER_CHART_PRINT_HIDDEN)}
                                    style={readoutStyle}
                                >
                                    <span className={READOUT_HEADING}>{held.heading}</span>
                                    {held.rows.map((row) => (
                                        <span key={row.label} className={READOUT_ROW}>
                                            <span />
                                            <span>{row.label}</span>
                                            <span className={READOUT_VALUE}>{row.text}</span>
                                        </span>
                                    ))}
                                </div>
                            ) : null}
                        </div>
                        {legend ? (
                            <div
                                data-slot="scatter-chart-legend"
                                role="group"
                                aria-label={labels.lineChartSeries}
                                className={SCATTER_CHART_LEGEND}
                            >
                                {drawn.map((entry) => (
                                    <button
                                        key={entry.id}
                                        type="button"
                                        data-slot="scatter-chart-series"
                                        data-series={entry.id}
                                        aria-pressed={entry.shown ? 'true' : 'false'}
                                        className={LEGEND_BUTTON}
                                        onClick={() => toggle(entry.id)}
                                    >
                                        <svg
                                            viewBox="0 0 12 12"
                                            aria-hidden="true"
                                            className={SCATTER_CHART_SHAPE}
                                        >
                                            {entry.shown ? (
                                                <path
                                                    d={entry.swatch.d}
                                                    style={
                                                        entry.swatch.stroked
                                                            ? { stroke: `var(${entry.role})` }
                                                            : { fill: `var(${entry.role})` }
                                                    }
                                                    className={
                                                        entry.swatch.stroked
                                                            ? SCATTER_CHART_POINT_CROSS
                                                            : SCATTER_CHART_POINT
                                                    }
                                                />
                                            ) : (
                                                <circle
                                                    cx="6"
                                                    cy="6"
                                                    r="3.5"
                                                    className={SCATTER_CHART_SHAPE_OFF}
                                                />
                                            )}
                                        </svg>
                                        {entry.label}
                                    </button>
                                ))}
                            </div>
                        ) : null}
                        {sizeKey ? (
                            <div
                                data-slot="scatter-chart-key"
                                aria-hidden="true"
                                className={SCATTER_CHART_KEY}
                            >
                                <span>{sizeName}</span>
                                <svg
                                    viewBox="0 0 44 26"
                                    aria-hidden="true"
                                    className={SCATTER_CHART_KEY_RINGS}
                                >
                                    <circle
                                        cx="10"
                                        cy="15"
                                        r="7"
                                        className={SCATTER_CHART_KEY_RING}
                                    />
                                    <circle
                                        cx="33"
                                        cy="13"
                                        r="10"
                                        className={SCATTER_CHART_KEY_RING}
                                    />
                                </svg>
                                <span>{sizeKey}</span>
                            </div>
                        ) : null}
                    </>
                ) : null}
                <Table
                    containerClass={cn(
                        view === 'chart' && SCATTER_CHART_TABLE_HIDDEN,
                        view === 'chart' && printTable && SCATTER_CHART_TABLE_PRINT,
                        view !== 'chart' && fill && SCATTER_CHART_TABLE_FILL,
                    )}
                >
                    <TableCaption>{formatLabel(labels.chartTableCaption, { label })}</TableCaption>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{labels.lineChartSeries}</TableHead>
                            <TableHead>{labels.scatterChartPointHead}</TableHead>
                            <TableHead className={SCATTER_CHART_NUMBER_HEAD}>{xLabel}</TableHead>
                            <TableHead className={SCATTER_CHART_NUMBER_HEAD}>{yLabel}</TableHead>
                            {bubble ? (
                                <TableHead className={SCATTER_CHART_NUMBER_HEAD}>
                                    {sizeName}
                                </TableHead>
                            ) : null}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {shownSeries.flatMap((entry) =>
                            entry.points.map((point, index) => (
                                <TableRow key={`${entry.id}-${index}`}>
                                    <TableCell>{entry.label}</TableCell>
                                    <TableCell>{point.label ?? '–'}</TableCell>
                                    <TableCell className={SCATTER_CHART_NUMBER}>
                                        {xText(point.x)}
                                    </TableCell>
                                    <TableCell className={SCATTER_CHART_NUMBER}>
                                        {yText(point.y)}
                                    </TableCell>
                                    {bubble ? (
                                        <TableCell className={SCATTER_CHART_NUMBER}>
                                            {sizeText(point.size)}
                                        </TableCell>
                                    ) : null}
                                </TableRow>
                            )),
                        )}
                    </TableBody>
                </Table>
            </>
        );
    }

    return (
        <div
            {...rest}
            data-slot="scatter-chart"
            aria-busy={loading ? 'true' : undefined}
            className={cn(SCATTER_CHART, fill && CHART_FILL_ROOT)}
            style={floor ? { ...floor.box, ...rest.style } : rest.style}
        >
            {table === 'toggle' && !loading && !error && !empty ? (
                <div data-slot="scatter-chart-head" className={SCATTER_CHART_HEAD}>
                    <SegmentedChoice
                        value={view}
                        onValueChange={setView}
                        groupLabel={labels.chartViewLabel}
                        options={[
                            { value: 'chart', label: labels.chartShowChart },
                            { value: 'table', label: labels.chartShowTable },
                        ]}
                    />
                </div>
            ) : null}
            {body}
        </div>
    );
}
