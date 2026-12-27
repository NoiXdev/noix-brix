import {
    RADAR_CHART_HEIGHT,
    RADAR_CHART_LABELS,
    RADAR_CHART_WIDTH,
    carryEscapeGuard,
    chartMarkKey,
    createNumberFormat,
    formatLabel,
    onNextKeydown,
    radarChartLayout,
    radarReadoutPlace,
    seriesShapePath,
} from '@noix-dev/brix-core';
import type { CarryEscapeGuard, RadarChartLabelPlace } from '@noix-dev/brix-core';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
    CSSProperties,
    ComponentPropsWithRef,
    FocusEvent,
    KeyboardEvent,
    ReactNode,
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
import type { RadarAxis, RadarSeries } from './radarTypes';
import {
    RADAR_AXIS,
    RADAR_CASING,
    RADAR_CHART,
    RADAR_CHART_BODY,
    RADAR_CHART_DRAWING,
    RADAR_CHART_ERROR,
    RADAR_CHART_HEAD,
    RADAR_CHART_LABEL,
    RADAR_CHART_LABEL_ABOVE,
    RADAR_CHART_LABEL_CENTRE,
    RADAR_CHART_LABEL_FOCUS,
    RADAR_CHART_LABEL_MIDDLE,
    RADAR_CHART_LEGEND,
    RADAR_CHART_LOADING,
    RADAR_CHART_LOADING_BAR,
    RADAR_CHART_NUMBER,
    RADAR_CHART_NUMBER_HEAD,
    RADAR_CHART_PLOT,
    RADAR_CHART_PRINT_HIDDEN,
    RADAR_CHART_READOUT_BOTTOM,
    RADAR_CHART_READOUT_TOP,
    RADAR_CHART_RETRY,
    RADAR_CHART_SHAPE,
    RADAR_CHART_SHAPE_OFF,
    RADAR_CHART_SVG,
    RADAR_CHART_TABLE_HIDDEN,
    RADAR_CHART_TABLE_PRINT,
    RADAR_JOIN,
    RADAR_LINE,
    RADAR_POINT,
    RADAR_POINT_CROSS,
    RADAR_RING,
    RADAR_SPOKE,
    RADAR_SPOKE_ACTIVE,
    RADAR_TINT,
} from './radarChartClasses';

export type RadarChartProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: ReactNode;
    /** The axes, clockwise from twelve in their order; fewer than three draw nothing. */
    axes: RadarAxis[];
    /** The series, each a closed line over the axes; only the first five are drawn. */
    series: RadarSeries[];
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /** The ids of the series that are hidden. */
    hiddenSeries?: string[];
    /** A legend press asks for this list of hidden series ids. */
    onHiddenSeriesChange?: (ids: string[]) => void;
    /** The hidden series ids while the parent gives none. */
    defaultHiddenSeries?: string[];
    /** Turns a value into text; the number in `locale` when not given. */
    formatValue?: (value: number) => string;
    /** `toggle` adds the Chart and Table choice; the table is always behind the drawing. */
    table?: 'hidden' | 'toggle';
    /** Prints the data table under the drawing. */
    printTable?: boolean;
    /** Draws the loading look; the chart is busy. */
    loading?: boolean;
    /** Draws the chart's error in its place, the caller's words. */
    error?: string;
    /** The summary a screen reader hears, in place of the one the chart computes. */
    summary?: string;
    /**
     * The locale numbers are written in; the provided language (`UiLanguageProvider`) when not
     * given, else the runtime's own.
     */
    locale?: string;
    /** The error's "Try again" was pressed; without it the error draws no button. */
    onRetry?: () => void;
};

const ROLE = /^--[\w-]+$/;
const NO_IDS: string[] = [];

const markStyle = (stroked: boolean, colour: string): CSSProperties =>
    stroked ? { stroke: colour } : { fill: colour };

function labelStyle(place: RadarChartLabelPlace): CSSProperties {
    const along =
        place.side === 'start'
            ? { insetInlineEnd: `${(1 - place.x) * 100}%` }
            : { insetInlineStart: `${place.x * 100}%` };
    return { ...along, top: `${place.y * 100}%` };
}

function labelClass(place: RadarChartLabelPlace, ringed: boolean): string {
    return cn(
        RADAR_CHART_LABEL,
        ringed && RADAR_CHART_LABEL_FOCUS,
        place.side === 'middle' && RADAR_CHART_LABEL_MIDDLE,
        place.place === 'above' && RADAR_CHART_LABEL_ABOVE,
        place.place === 'centre' && RADAR_CHART_LABEL_CENTRE,
    );
}

/**
 * A radar: series of values over three or more axes, the axes clockwise from twelve in the caller's
 * order, every series a 2px closed line in its colour over its 10% tint, in a casing of the card so
 * each line keeps its ground, with a point of the series' shape (core's `SERIES_SHAPES`) at every
 * axis. The rings and the spokes are the grid's `--border`, the axis names the secondary ink.
 *
 * At most five series are drawn (one per series colour; the rest are ignored), and a series'
 * `role` replaces its colour. Every axis is on one scale, from 0 to the largest `max` (or the
 * largest value where no axis names one), and the readout reads a value against its own axis's top
 * ("3 of 5"). The legend's toggle buttons hide and show a series (`hiddenSeries`,
 * `onHiddenSeriesChange`, `defaultHiddenSeries`); the scale never moves when one is hidden.
 *
 * The chart is one tab stop with a roving `tabIndex` on its axes: the arrows move between them in
 * order and clamp at the ends (ArrowRight and ArrowDown to the next, ArrowLeft and ArrowUp to the
 * one before), Home and End go to the first and the last. The held axis's spoke turns the secondary
 * ink, and the readout beside the drawing lists every shown series at it; a polite status line says
 * it as the keyboard reaches it. While the keyboard holds the focus, the focused axis's name takes
 * a focus ring (`--ring`, 2px out from the name), never for a pointer's and not on paper. Escape lets the held axis go and is hidden from a dialog or a panel
 * around the chart (core's `carryEscapeGuard`); the next Escape is theirs. A pointer over an axis's
 * wedge holds that axis, while no axis holds the focus.
 *
 * Behind the drawing a data table holds the axes and the shown series for a screen reader;
 * `table="toggle"` adds a Chart and Table choice that draws the table in the chart's place, and
 * `printTable` prints the table under the drawing. On paper the chart keeps its colours and leaves
 * off the readout and the choice. `loading`, `error` and a chart with fewer than three axes or no
 * series draw their own states; `onRetry` adds "Try again" to the error. Right to left the axes run
 * anticlockwise; the names are never mirrored. Nothing moves.
 */
export function RadarChart({
    axes,
    series,
    label,
    hiddenSeries,
    onHiddenSeriesChange,
    defaultHiddenSeries = NO_IDS,
    formatValue,
    table = 'hidden',
    printTable = false,
    loading = false,
    error,
    summary,
    locale: localeProp,
    onRetry,
    empty: emptyNode,
    className,
    ...rest
}: RadarChartProps) {
    const labels = useFamilyLabels(RADAR_CHART_LABELS);
    const provided = useUiLanguage();
    const locale = localeProp ?? provided;
    const summaryId = `${useId()}-summary`;

    const [view, setView] = useState<'chart' | 'table'>('chart');
    // The axis the keyboard or the pointer holds, its spoke lit and read out, and the axis that
    // holds the focus; `-1` for none. After Escape the pointer leaving puts nothing back.
    const [active, setActive] = useState(-1);
    const [focused, setFocused] = useState(-1);
    const [rover, setRover] = useState(0);
    const [focusInside, setFocusInside] = useState(false);
    // A pointer went down on the axes: the focused name takes no ring until the next key, a Tab
    // back into the chart included (`onNextKeydown`).
    const [byPointer, setByPointer] = useState(false);
    const disarmKey = useRef<() => void>(() => {});
    useEffect(() => () => disarmKey.current(), []);
    const onPointerDown = (): void => {
        setByPointer(true);
        disarmKey.current();
        disarmKey.current = onNextKeydown(() => setByPointer(false));
    };
    const [status, setStatus] = useState('');
    const axisEls = useRef<Array<SVGPathElement | null>>([]);
    const axesEl = useRef<SVGGElement | null>(null);

    const [hidden, setHidden] = useControllableState({
        value: hiddenSeries,
        defaultValue: defaultHiddenSeries,
        onChange: onHiddenSeriesChange,
    });
    const hiddenSet = useMemo(() => new Set(hidden), [hidden]);
    const toggle = (id: string) =>
        setHidden(hiddenSet.has(id) ? hidden.filter((entry) => entry !== id) : [...hidden, id]);

    const layout = useMemo(() => radarChartLayout(axes, series), [axes, series]);

    const valueText = (value: number | undefined): string => {
        if (typeof value !== 'number' || !Number.isFinite(value)) return '–';
        return formatValue ? formatValue(value) : createNumberFormat(locale).format(value);
    };

    // Every series drawn, shown or hidden, with its colour and its shape.
    const lines = layout.series.map((line) => {
        const role =
            line.series.role !== undefined && ROLE.test(line.series.role)
                ? line.series.role
                : `--series-${line.slot + 1}`;
        return {
            ...line,
            id: line.series.id,
            label: line.series.label,
            colour: `var(${role})`,
            tint: `color-mix(in srgb, var(${role}) 10%, var(--card))`,
            shown: !hiddenSet.has(line.series.id),
            marks: line.points.map((point) => seriesShapePath(line.shape, point.x, point.y, 3.4)),
            swatch: seriesShapePath(line.shape, 6, 6, 4.5),
        };
    });
    const shownLines = lines.filter((line) => line.shown);

    const axisMarks = layout.axes.map((entry, index) => {
        const max = valueText(entry.max);
        const rows = shownLines.map((line) => ({
            id: line.id,
            label: line.label,
            colour: line.colour,
            swatch: line.swatch,
            text: formatLabel(labels.radarChartOf, {
                value: valueText(line.series.values[index]),
                max,
            }),
        }));
        const said = formatLabel(labels.radarChartAxis, {
            axis: entry.axis.label,
            values: rows.map((row) => `${row.label} ${row.text}`).join(', '),
        });
        const position = formatLabel(labels.chartMarkPosition, {
            index: index + 1,
            count: layout.axes.length,
        });
        return { ...entry, rows, said, name: `${said}, ${position}` };
    });

    const empty = layout.axes.length === 0 || layout.series.length === 0;
    const summaryText =
        summary ??
        formatLabel(labels.radarChartSummary, {
            axes: layout.axes.length,
            count: shownLines.length,
        });

    const held = axisMarks[active] ?? null;
    const stop = Math.min(rover, axisMarks.length - 1);
    // Whether an axis's spoke is lit: the held one, and the one that holds the focus.
    const lit = (index: number): boolean => index === active || (focusInside && index === focused);

    const release = (): void => {
        setActive(-1);
        setStatus('');
    };
    // While the focused axis is held, an Escape lets it go and is hidden from a dialog or a panel
    // around the chart; with nothing held the Escape is theirs. The release names only state
    // setters, which React keeps the same, so the guard made once calls the current one.
    const guard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => axesEl.current,
            () => {
                setActive(-1);
                setStatus('');
            },
        );
        guard.current = made;
        return () => {
            made.dispose();
            guard.current = null;
        };
    }, []);
    const holding = focusInside && active >= 0;
    useEffect(() => {
        if (holding) guard.current?.arm();
        else guard.current?.disarm();
    }, [holding]);

    const hold = (index: number): void => {
        setActive(index);
        setRover(index);
    };

    const onKeyDown = (event: KeyboardEvent<SVGGElement>): void => {
        const from = focused >= 0 ? focused : active;
        const action = chartMarkKey(event, from, axisMarks.length);
        // An axis has no press: Enter and Space stay the page's.
        if (action === null || action.kind === 'press' || action.kind === 'held') return;
        if (action.kind === 'release') {
            if (active < 0) return;
            event.preventDefault();
            release();
            return;
        }
        event.preventDefault();
        setByPointer(false);
        hold(action.index);
        setStatus(axisMarks[action.index]!.said);
        axisEls.current[action.index]?.focus();
    };

    const onBlur = (event: FocusEvent<SVGGElement>): void => {
        const next = event.relatedTarget as Node | null;
        if (next && event.currentTarget.contains(next)) return;
        setFocusInside(false);
        setFocused(-1);
        setByPointer(false);
        setActive(-1);
    };

    // The axis whose name takes the focus ring: the focused one, while the keyboard holds it.
    const ringed = focusInside && !byPointer ? focused : -1;

    // The readout sits in the corner diagonally across from the held axis's name, clear of the
    // name and its focus ring, whether the keys or the pointer hold the axis.
    const readoutPlace = held ? radarReadoutPlace(held.label) : null;
    const readoutStyle: CSSProperties | undefined = readoutPlace
        ? readoutPlace.inline === 'start'
            ? { insetInlineStart: '0' }
            : { insetInlineEnd: '0' }
        : undefined;

    let body: ReactNode;
    if (loading) {
        body = (
            <div data-slot="radar-chart-loading" className={RADAR_CHART_LOADING}>
                <span role="status" className="sr-only">
                    {labels.chartLoading}
                </span>
                <Skeleton shape="block" className={cn(RADAR_CHART_LOADING_BAR, 'w-[80%]')} />
                <Skeleton shape="block" className={cn(RADAR_CHART_LOADING_BAR, 'w-[65%]')} />
                <Skeleton shape="block" className={cn(RADAR_CHART_LOADING_BAR, 'w-[50%]')} />
            </div>
        );
    } else if (error) {
        body = (
            <div data-slot="radar-chart-error" role="alert" className={RADAR_CHART_ERROR}>
                <span>{error}</span>
                {onRetry ? (
                    <button type="button" className={RADAR_CHART_RETRY} onClick={() => onRetry()}>
                        {labels.statTileRetry}
                    </button>
                ) : null}
            </div>
        );
    } else if (empty) {
        body = nodeOr(emptyNode, <EmptyState title={labels.chartEmptyTitle} />);
    } else {
        body = (
            <>
                <p id={summaryId} data-slot="radar-chart-summary" className="sr-only">
                    {summaryText}
                </p>
                <span
                    data-slot="radar-chart-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {status}
                </span>
                {view === 'chart' ? (
                    <div data-slot="radar-chart-body" className={RADAR_CHART_BODY}>
                        <div data-slot="radar-chart-plot" className={RADAR_CHART_PLOT}>
                            <svg
                                viewBox={`0 0 ${RADAR_CHART_WIDTH} ${RADAR_CHART_HEIGHT}`}
                                className={RADAR_CHART_SVG}
                            >
                                <g className={RADAR_CHART_DRAWING}>
                                    {layout.rings.map((ring, index) => (
                                        <path
                                            key={`ring-${index}`}
                                            data-slot="radar-chart-ring"
                                            aria-hidden="true"
                                            d={ring}
                                            className={RADAR_RING}
                                        />
                                    ))}
                                    {axisMarks.map((axis, index) => (
                                        <path
                                            key={`spoke-${axis.axis.id}`}
                                            data-slot="radar-chart-spoke"
                                            data-active={lit(index) ? '' : undefined}
                                            aria-hidden="true"
                                            d={axis.spoke}
                                            className={
                                                lit(index) ? RADAR_SPOKE_ACTIVE : RADAR_SPOKE
                                            }
                                        />
                                    ))}
                                    {shownLines.map((line) => (
                                        <path
                                            key={`tint-${line.id}`}
                                            data-slot="radar-chart-tint"
                                            aria-hidden="true"
                                            d={line.path}
                                            style={{ fill: line.tint }}
                                            className={RADAR_TINT}
                                        />
                                    ))}
                                    {shownLines.map((line) => (
                                        <g
                                            key={`line-${line.id}`}
                                            data-slot="radar-chart-series"
                                            data-series={line.id}
                                            aria-hidden="true"
                                        >
                                            <path
                                                d={line.path}
                                                className={cn(RADAR_CASING, RADAR_JOIN)}
                                            />
                                            <path
                                                data-slot="radar-chart-line"
                                                d={line.path}
                                                style={{ stroke: line.colour }}
                                                className={cn(RADAR_LINE, RADAR_JOIN)}
                                            />
                                            {line.marks.map((mark, at) => (
                                                <path
                                                    key={at}
                                                    data-slot="radar-chart-point"
                                                    d={mark.d}
                                                    style={markStyle(mark.stroked, line.colour)}
                                                    className={
                                                        mark.stroked
                                                            ? RADAR_POINT_CROSS
                                                            : RADAR_POINT
                                                    }
                                                />
                                            ))}
                                        </g>
                                    ))}
                                    <g
                                        ref={axesEl}
                                        data-slot="radar-chart-axes"
                                        onKeyDown={onKeyDown}
                                        onBlur={onBlur}
                                        onPointerDown={onPointerDown}
                                        // While an axis holds the focus the pointer lights no
                                        // spoke, so the readout and the status line read one axis.
                                        onPointerLeave={() => {
                                            if (!focusInside) setActive(-1);
                                        }}
                                    >
                                        {axisMarks.map((axis, index) => (
                                            <path
                                                key={axis.axis.id}
                                                ref={(element) => {
                                                    axisEls.current[index] = element;
                                                }}
                                                data-slot="radar-chart-axis"
                                                data-active={index === active ? '' : undefined}
                                                role="img"
                                                aria-label={axis.name}
                                                tabIndex={index === stop ? 0 : -1}
                                                d={axis.wedge}
                                                className={RADAR_AXIS}
                                                onFocus={() => {
                                                    setFocusInside(true);
                                                    setFocused(index);
                                                    hold(index);
                                                }}
                                                onPointerEnter={() => {
                                                    if (!focusInside) setActive(index);
                                                }}
                                            />
                                        ))}
                                    </g>
                                </g>
                            </svg>
                            {axisMarks.map((axis, index) => (
                                <span
                                    key={`name-${axis.axis.id}`}
                                    data-slot="radar-chart-axis-name"
                                    data-focus={index === ringed ? '' : undefined}
                                    aria-hidden="true"
                                    className={labelClass(axis.label, index === ringed)}
                                    style={labelStyle(axis.label)}
                                >
                                    {axis.axis.label}
                                </span>
                            ))}
                            {held ? (
                                <div
                                    data-slot="radar-chart-readout"
                                    aria-hidden="true"
                                    className={cn(
                                        READOUT,
                                        readoutPlace?.block === 'top'
                                            ? RADAR_CHART_READOUT_TOP
                                            : RADAR_CHART_READOUT_BOTTOM,
                                        RADAR_CHART_PRINT_HIDDEN,
                                    )}
                                    style={readoutStyle}
                                >
                                    <span className={READOUT_HEADING}>{held.axis.label}</span>
                                    {held.rows.map((row) => (
                                        <span key={row.id} className={READOUT_ROW}>
                                            <svg
                                                viewBox="0 0 12 12"
                                                aria-hidden="true"
                                                className={RADAR_CHART_SHAPE}
                                            >
                                                <path
                                                    d={row.swatch.d}
                                                    style={markStyle(
                                                        row.swatch.stroked,
                                                        row.colour,
                                                    )}
                                                    className={
                                                        row.swatch.stroked
                                                            ? RADAR_POINT_CROSS
                                                            : RADAR_POINT
                                                    }
                                                />
                                            </svg>
                                            <span>{row.label}</span>
                                            <span className={READOUT_VALUE}>{row.text}</span>
                                        </span>
                                    ))}
                                </div>
                            ) : null}
                        </div>
                        <div
                            data-slot="radar-chart-legend"
                            role="group"
                            aria-label={labels.radarChartSeries}
                            className={RADAR_CHART_LEGEND}
                        >
                            {lines.map((line) => (
                                <button
                                    key={line.id}
                                    type="button"
                                    data-slot="radar-chart-legend-series"
                                    data-series={line.id}
                                    aria-pressed={line.shown ? 'true' : 'false'}
                                    className={LEGEND_BUTTON}
                                    onClick={() => toggle(line.id)}
                                >
                                    <svg
                                        viewBox="0 0 12 12"
                                        aria-hidden="true"
                                        className={RADAR_CHART_SHAPE}
                                    >
                                        {line.shown ? (
                                            <path
                                                d={line.swatch.d}
                                                style={markStyle(line.swatch.stroked, line.colour)}
                                                className={
                                                    line.swatch.stroked
                                                        ? RADAR_POINT_CROSS
                                                        : RADAR_POINT
                                                }
                                            />
                                        ) : (
                                            <circle
                                                cx="6"
                                                cy="6"
                                                r="3.5"
                                                className={RADAR_CHART_SHAPE_OFF}
                                            />
                                        )}
                                    </svg>
                                    {line.label}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : null}
                <Table
                    containerClass={cn(
                        view === 'chart' && RADAR_CHART_TABLE_HIDDEN,
                        view === 'chart' && printTable && RADAR_CHART_TABLE_PRINT,
                    )}
                >
                    <TableCaption>{formatLabel(labels.chartTableCaption, { label })}</TableCaption>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{labels.radarChartAxisHead}</TableHead>
                            {shownLines.map((line) => (
                                <TableHead key={line.id} className={RADAR_CHART_NUMBER_HEAD}>
                                    {line.label}
                                </TableHead>
                            ))}
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {axisMarks.map((axis) => (
                            <TableRow key={axis.axis.id}>
                                <TableCell>{axis.axis.label}</TableCell>
                                {axis.rows.map((row) => (
                                    <TableCell key={row.id} className={RADAR_CHART_NUMBER}>
                                        {row.text}
                                    </TableCell>
                                ))}
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </>
        );
    }

    return (
        <div
            {...rest}
            data-slot="radar-chart"
            role="group"
            aria-label={label}
            aria-describedby={loading || error || empty ? undefined : summaryId}
            aria-busy={loading ? 'true' : undefined}
            className={cn(RADAR_CHART, className)}
        >
            {table === 'toggle' && !loading && !error && !empty ? (
                <div data-slot="radar-chart-head" className={RADAR_CHART_HEAD}>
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
