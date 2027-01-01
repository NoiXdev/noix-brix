import { chartFillFloor, CHART_LABELS, carryEscapeGuard, formatLabel } from '@noix-dev/brix-core';
import type { CarryEscapeGuard } from '@noix-dev/brix-core';
import type { ChartData, ChartOptions, Plugin, ScriptableContext } from 'chart.js';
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
import {
    type ComponentProps,
    type KeyboardEvent,
    type PointerEvent,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
} from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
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
import { useChartInstance } from './useChartInstance';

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

/** One series of a combo chart: its bars, or its line, over the chart's categories. */
export interface ComboSeries {
    /** What the legend and the hidden list know it by. */
    id: string;
    /** The series' name, in the legend, the readout and the description. */
    label: string;
    /**
     * One value per category, in the order of `labels`. `null` is no value: a bar is left out
     * and a line breaks there, never bridged.
     */
    values: (number | null)[];
    /**
     * The colour role this series takes, as the custom property's own name. Left out, the
     * series takes the palette role at its own position, bars first and then lines: with two
     * bar series and one line, `--series-1`, `--series-2` and `--series-3`. A role and never a
     * value; a series past `--series-5` must name one.
     */
    role?: string;
}

export type ComboChartProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** The categories, in order: one group of bars and one point of every line each. */
    labels: string[];
    /** The bar series, drawn side by side in each category, never stacked. */
    bars: ComboSeries[];
    /** The line series, drawn over the bars on the same value axis. */
    lines?: ComboSeries[];
    /**
     * The indexes of the categories whose period is not over yet. Every bar of such a category
     * is drawn as a 10% tint of its role inside a 1.5px edge in it, and the category is said
     * to be incomplete in the readout, the status line and the description; the lines are
     * drawn as they are. An index outside `labels` is ignored.
     */
    incomplete?: number[];
    /** The chart's name: the plot is a tab stop named by it. */
    label: string;
    /** Replaces the computed description, which lists every category with every series. */
    summary?: string;
    /**
     * Writes a value, for the value axis' ticks, the readout and the description. It is called
     * while the chart renders, so it must return a string and must not throw. A value that is
     * not a finite number is written as a dash and never reaches it.
     */
    formatValue?: (value: number) => string;
    /**
     * Text appended to a value in the readout and in the description, such as a unit; never
     * on a tick. Nothing when not given.
     */
    valueSuffix?: string;
    /**
     * The locale the numbers are grouped in. Left out, `Intl.NumberFormat` takes the runtime's
     * own locale, as in the other numeric families.
     */
    locale?: string;
    /** The value axis' range, `[min, max]`. Left out, it is fitted to the values and takes zero in. */
    yDomain?: [number, number];
    /** The ids of the series that are hidden, bars and lines alike. */
    hiddenSeries?: string[];
    /** A legend press asks for this list of hidden series ids. */
    onHiddenSeriesChange?: (ids: string[]) => void;
    /** The hidden series ids while the parent gives none. */
    defaultHiddenSeries?: string[];
    /** Draw the legend of toggle buttons below the plot. */
    legend?: boolean;
    /**
     * The opaque role the chart sits on: the grid, the lines' casing and the points' rings are
     * read over it. Name what the chart sits on.
     */
    ground?: string;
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
     * `legend` off.
     */
    minHeight?: number;
};

const NO_SERIES: ComboSeries[] = [];
const NO_INDEXES: number[] = [];
const NO_IDS: string[] = [];
// Made once: the chart is handed its plugins at construction. The casing is the line chart's own
// and never registered, so an application's own charts are unaffected.
const PLUGINS = [casingPlugin as unknown as Plugin<'bar'>];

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
 * height in `className`, which lands on the plot, is taken instead, as far as the box has room for it.
 * On paper the chart is as tall as its content; a box of a fixed height round it needs
 * `print:h-auto`.
 * `minHeight` sets another floor than the 160px, and the plot's 96px gives
 * way with it.
 *
 * Known limit: with no document the chart draws nothing but its wrapper, its description and its
 * legend, as the other charts of the door.
 */
export function ComboChart({
    labels,
    bars,
    lines = NO_SERIES,
    incomplete: incompleteIndexes = NO_INDEXES,
    label,
    summary,
    formatValue,
    valueSuffix,
    locale,
    yDomain,
    hiddenSeries,
    onHiddenSeriesChange,
    defaultHiddenSeries = NO_IDS,
    legend = true,
    ground = '--card',
    fill = false,
    minHeight,
    className,
    ...rest
}: ComboChartProps) {
    /** The floors `minHeight` asks for; `null` keeps those of the classes. */
    const floor = fill ? chartFillFloor(minHeight) : null;
    const words = useFamilyLabels(CHART_LABELS);
    const summaryId = useId();
    const [hidden, setHidden] = useControllableState({
        value: hiddenSeries,
        defaultValue: defaultHiddenSeries,
        onChange: onHiddenSeriesChange,
    });
    const toggle = (id: string) =>
        setHidden(hidden.includes(id) ? hidden.filter((entry) => entry !== id) : [...hidden, id]);

    /** Every series, bars first and then lines, with its role and whether the legend shows it. */
    const series = useMemo(() => {
        const shut = new Set(hidden);
        return [
            ...bars.map((entry) => ({ ...entry, kind: 'bar' as const })),
            ...lines.map((entry) => ({ ...entry, kind: 'line' as const })),
        ].map((entry, position) => ({
            id: entry.id,
            label: entry.label,
            values: entry.values,
            kind: entry.kind,
            role: comboRole(entry.role, position, SERIES_ROLES),
            shown: !shut.has(entry.id),
        }));
    }, [bars, lines, hidden]);

    const incomplete = useMemo(
        () => incompleteSet(incompleteIndexes, labels.length),
        [incompleteIndexes, labels.length],
    );

    const numberFormatter = useMemo(() => new Intl.NumberFormat(locale), [locale]);
    /** A value as the chart writes it, with the suffix; a missing value is a dash, with none. */
    const valueText = (value: number | null | undefined): string => {
        if (value === null || value === undefined || !Number.isFinite(value)) return '–';
        const text = formatValue ? formatValue(value) : numberFormatter.format(value);
        return text + (valueSuffix ?? '');
    };
    /** A category's name in words: its label, said to be incomplete where it is. */
    const categoryName = (index: number): string => {
        const name = labels[index] ?? '';
        if (!incomplete.has(index)) return name;
        return formatLabel(words.comboChartIncompleteCategory, { label: name });
    };
    /**
     * One category as words: `"{category}: {series} {value}, …"`, bars first, over every series
     * or only the shown ones. The description takes every series; the status line the shown ones.
     */
    const clause = (index: number, onlyShown: boolean): string => {
        const values = series
            .filter((entry) => !onlyShown || entry.shown)
            .map((entry) => `${entry.label} ${valueText(entry.values[index])}`);
        const name = categoryName(index);
        return values.length === 0 ? name : `${name}: ${values.join(', ')}`;
    };
    const description = summary ?? labels.map((_, index) => clause(index, false)).join('; ');

    /*
     * Chart.js paints a <canvas>, so it can't pick up a role from CSS the way the rest of the
     * package does: each role is read out of the stylesheet and resolved to a hex, and read
     * again whenever the appearance changes. A role that is not declared throws, uncaught.
     */
    const hasDocument = typeof document !== 'undefined';
    const revision = useAppearanceRevision();
    const colours = useMemo(() => {
        void revision;
        if (!hasDocument) return null;
        const read = (role: string) => readRoleColor(role, ground);
        return {
            series: series.map((entry) => read(entry.role)),
            ground: read(ground),
            grid: read('--border'),
            tick: read('--muted-foreground'),
        };
    }, [hasDocument, revision, series, ground]);

    // The category the readout reads, or `null` while it is hidden; whether the keys drive it, so
    // the status line says it; whether a tap showed it, so a press outside the plot hides it; and
    // whether the plot holds the focus, so an Escape there is the chart's while it reads.
    const [hit, setHit] = useState<BarHit | null>(null);
    const [keyed, setKeyed] = useState(false);
    const [tapped, setTapped] = useState(false);
    const [focusInside, setFocusInside] = useState(false);
    const readIndex = hit?.index ?? -1;

    const chartData = useMemo(() => {
        const isMarked = (context: ScriptableContext<'bar'>) => incomplete.has(context.dataIndex);
        return {
            // Copies: chart.js instruments the arrays it is given, and these are the consumer's.
            labels: [...labels],
            datasets: series.map((entry, index) => {
                const colour = colours?.series[index];
                if (entry.kind === 'bar') {
                    return {
                        type: 'bar' as const,
                        label: entry.label,
                        data: [...entry.values],
                        hidden: !entry.shown,
                        // The lowest order is drawn last: every line lies over every bar.
                        order: 1,
                        backgroundColor: labels.map((_, at) =>
                            incomplete.has(at) && colour ? washOf(colour, INCOMPLETE_TINT) : colour,
                        ),
                        borderColor: colour,
                        borderWidth: labels.map((_, at) =>
                            incomplete.has(at) ? INCOMPLETE_EDGE : 0,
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
                    data: [...entry.values],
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
                    pointRadius: labels.map((_, at) => (at === readIndex ? 4 : 3.5)),
                    pointHoverRadius: 0,
                    pointBackgroundColor: colour,
                    pointBorderColor: colours?.ground,
                    pointBorderWidth: 2,
                };
            }),
        } as unknown as ChartData<'bar'>;
    }, [labels, series, colours, incomplete, readIndex]);

    const chartOptions = useMemo<ChartOptions<'bar'>>(
        () => ({
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            // The component reads the pointer itself; chart.js listens to nothing and lights no bar.
            events: [],
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false },
                brixCasing: { color: colours?.ground } satisfies CasingOptions,
            } as ChartOptions<'bar'>['plugins'],
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: colours?.tick, maxRotation: 0, autoSkip: true },
                    // The first hook after chart.js has left out the labels that do not fit.
                    beforeFit: (scale) =>
                        keepCurrentLabel(
                            scale as unknown as LabelledScale,
                            labels.length,
                            incomplete,
                        ),
                },
                y: {
                    ...(yDomain ? { min: yDomain[0], max: yDomain[1] } : { beginAtZero: true }),
                    grid: { color: colours?.grid },
                    // A tick takes the caller's formatter and no suffix, as the other charts' do;
                    // with no formatter there is no callback, and chart.js writes its own text.
                    ticks: formatValue
                        ? {
                              color: colours?.tick,
                              callback: (value: number | string) => formatValue(Number(value)),
                          }
                        : { color: colours?.tick },
                },
            },
        }),
        [formatValue, colours, yDomain, labels.length, incomplete],
    );

    // The live chart, kept as state so the readout can ask it during render.
    const [chart, setChart] = useState<Chart<'bar'> | null>(null);
    const canvasRef = useChartInstance(chartData, chartOptions, {
        plugins: PLUGINS,
        onChart: setChart,
    });
    const plotRef = useRef<HTMLDivElement>(null);

    const hide = () => {
        setHit(null);
        setKeyed(false);
        setTapped(false);
    };

    // A tap's readout stays until a press outside the plot, heard on the document while it shows.
    useEffect(() => {
        if (!tapped) return;
        const onOutside = (event: globalThis.PointerEvent) => {
            if (plotRef.current?.contains(event.target as Node)) return;
            setHit(null);
            setKeyed(false);
            setTapped(false);
        };
        document.addEventListener('pointerdown', onOutside, true);
        return () => document.removeEventListener('pointerdown', onOutside, true);
    }, [tapped]);

    // While the plot holds the focus and reads a category, an Escape hides the readout and is
    // hidden from a dialog or a panel around the chart; with nothing read the Escape is theirs.
    // The release names only state setters, which React keeps the same, so the guard made once
    // calls the current one.
    const guard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => plotRef.current,
            () => {
                setHit(null);
                setKeyed(false);
                setTapped(false);
            },
        );
        guard.current = made;
        return () => {
            made.dispose();
            guard.current = null;
        };
    }, []);
    const holding = focusInside && hit !== null;
    useEffect(() => {
        if (holding) guard.current?.arm();
        else guard.current?.disarm();
    }, [holding]);

    // The readout's content: the category, its note, and a row per shown series.
    const readout = (() => {
        if (hit === null || hit.index >= labels.length) return null;
        const marked = incomplete.has(hit.index);
        return {
            heading: labels[hit.index]!,
            incomplete: marked,
            rows: series
                .filter((entry) => entry.shown)
                .map((entry) => ({
                    key: entry.id,
                    mark: entry.kind === 'line' ? 'line' : marked ? 'incomplete' : 'bar',
                    role: entry.role,
                    label: entry.label,
                    text: valueText(entry.values[hit.index]),
                })),
        };
    })();
    const status = keyed && readout !== null && hit !== null ? clause(hit.index, true) : '';
    // The role of the incomplete key's swatch: the first shown bar's, while a category is marked.
    const keyRole =
        incomplete.size === 0
            ? null
            : (series.find((entry) => entry.kind === 'bar' && entry.shown)?.role ?? null);
    // Where the readout sits: beside the column, on the side with more room, inside the plot.
    // Read again on the appearance revision, as the colours are.
    void revision;
    const place = chart && hit !== null ? readoutPlace(chart, hit) : { left: '0px', top: '0px' };

    const read = (event: PointerEvent<HTMLDivElement>): BarHit | null => {
        if (!chart) return null;
        const box = chart.canvas.getBoundingClientRect();
        return barAt(chart, event.clientX - box.left, event.clientY - box.top, 'column');
    };
    const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType !== 'mouse') return;
        setHit(read(event));
        setKeyed(false);
        // The mouse takes the readout over, so a tapped one gives up its outside-press listener.
        setTapped(false);
    };
    const onPointerLeave = (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType !== 'mouse' || keyed) return;
        setHit(null);
        setTapped(false);
    };
    // A press that is not a mouse's reads where it lands, and stays until a press outside.
    const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
        if (event.pointerType === 'mouse') return;
        const next = read(event);
        setHit(next);
        setKeyed(false);
        setTapped(next !== null);
    };
    const move = (next: number) => {
        if (labels.length === 0) return;
        setHit({ index: Math.max(0, Math.min(labels.length - 1, next)), dataset: null });
        setKeyed(true);
        setTapped(false);
    };
    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        // With nothing to move to, every key is the page's, as on the other chart kinds.
        if (event.altKey || event.ctrlKey || event.metaKey || labels.length === 0) return;
        const last = labels.length - 1;
        const index = hit === null ? -1 : hit.index;
        if (event.key === 'ArrowRight') move(index === -1 ? 0 : index + 1);
        else if (event.key === 'ArrowLeft') move(index === -1 ? last : index - 1);
        else if (event.key === 'Home') move(0);
        else if (event.key === 'End') move(last);
        else return;
        event.preventDefault();
    };
    // A readout the keys set goes with the focus, so it does not stay over the plot.
    const onBlur = () => {
        setFocusInside(false);
        if (keyed) hide();
    };

    return (
        <div
            {...rest}
            data-slot="combo-chart"
            className={cn('w-full', fill && CHART_FILL_ROOT)}
            style={floor ? { ...floor.box, ...rest.style } : rest.style}
        >
            <div
                ref={plotRef}
                data-slot="combo-chart-plot"
                role="img"
                tabIndex={0}
                aria-label={label}
                aria-describedby={summaryId}
                className={cn(BAR_PLOT, COMBO_CHART_PLOT, fill && CHART_FILL_PLOT, className)}
                style={floor?.plot}
                onKeyDown={onKeyDown}
                onPointerMove={onPointerMove}
                onPointerLeave={onPointerLeave}
                onPointerDown={onPointerDown}
                onFocus={() => setFocusInside(true)}
                onBlur={onBlur}
            >
                {/* The canvas the Vue wrapper renders (probed): an image role and an empty
                    fallback paragraph. */}
                {hasDocument ? (
                    <canvas ref={canvasRef} data-slot="combo-chart-canvas" role="img">
                        <p />
                    </canvas>
                ) : null}
                {readout ? (
                    <div
                        data-slot="combo-chart-readout"
                        aria-hidden="true"
                        className={READOUT}
                        style={place}
                    >
                        <span className={READOUT_HEADING}>{readout.heading}</span>
                        {readout.incomplete ? (
                            <span
                                data-slot="combo-chart-readout-note"
                                className={COMBO_CHART_READOUT_NOTE}
                            >
                                {words.comboChartIncomplete}
                            </span>
                        ) : null}
                        {readout.rows.map((row) => (
                            <span key={row.key} data-mark={row.mark} className={READOUT_ROW}>
                                {row.mark === 'line' ? (
                                    <svg
                                        viewBox="0 0 14 10"
                                        className={COMBO_CHART_GLYPH}
                                        aria-hidden="true"
                                    >
                                        <line
                                            x1="1"
                                            x2="13"
                                            y1="5"
                                            y2="5"
                                            strokeWidth="2.5"
                                            strokeLinecap="round"
                                            style={{ stroke: `var(${row.role})` }}
                                        />
                                    </svg>
                                ) : (
                                    <span
                                        className={READOUT_SWATCH}
                                        style={
                                            row.mark === 'incomplete'
                                                ? incompleteSwatch(row.role, '--popover')
                                                : { background: `var(${row.role})` }
                                        }
                                    />
                                )}
                                <span>{row.label}</span>
                                <span className={READOUT_VALUE}>{row.text}</span>
                            </span>
                        ))}
                    </div>
                ) : null}
            </div>
            <span id={summaryId} className="sr-only">
                {description}
            </span>
            {legend ? (
                <div
                    data-slot="combo-chart-legend"
                    role="group"
                    aria-label={words.lineChartSeries}
                    className={COMBO_CHART_LEGEND}
                >
                    {series.map((entry) => (
                        <button
                            key={entry.id}
                            type="button"
                            data-slot="combo-chart-series"
                            data-series={entry.id}
                            aria-pressed={entry.shown ? 'true' : 'false'}
                            className={LEGEND_BUTTON}
                            onClick={() => toggle(entry.id)}
                        >
                            {entry.shown && entry.kind === 'bar' ? (
                                <span
                                    className={READOUT_SWATCH}
                                    style={{ background: `var(${entry.role})` }}
                                />
                            ) : (
                                <svg
                                    viewBox="0 0 14 10"
                                    className={COMBO_CHART_GLYPH}
                                    aria-hidden="true"
                                >
                                    {entry.shown ? (
                                        <line
                                            x1="1"
                                            x2="13"
                                            y1="5"
                                            y2="5"
                                            strokeWidth="2.5"
                                            strokeLinecap="round"
                                            style={{ stroke: `var(${entry.role})` }}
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
                            )}
                            {entry.label}
                        </button>
                    ))}
                    {keyRole !== null ? (
                        <span data-slot="combo-chart-key" className={COMBO_CHART_KEY}>
                            <span
                                className={READOUT_SWATCH}
                                style={incompleteSwatch(keyRole, ground)}
                            />
                            {words.comboChartIncomplete}
                        </span>
                    ) : null}
                </div>
            ) : null}
            <span
                data-slot="combo-chart-status"
                role="status"
                aria-live="polite"
                className="sr-only"
            >
                {status}
            </span>
        </div>
    );
}
