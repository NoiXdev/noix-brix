import {
    PIE_CHART_LABELS,
    PIE_CHART_OTHER_INSET,
    PIE_CHART_RADIUS,
    PIE_CHART_RING_OFFSET,
    PIE_CHART_SIZE,
    carryEscapeGuard,
    chartMarkKey,
    createNumberFormat,
    formatLabel,
    formatShare,
    pieChartLayout,
    pieHoleRadius,
    pieReadoutAnchor,
    pieSliceLift,
    pieSlicePath,
    onNextKeydown,
} from '@noix-dev/brix-core';
import type { CarryEscapeGuard } from '@noix-dev/brix-core';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithRef, FocusEvent, KeyboardEvent, ReactNode } from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { CHART_MARK_FOCUS, READOUT, READOUT_HEADING, READOUT_VALUE } from '../../lib/chartReadout';
import { useFamilyLabels } from '../../lib/familyLabels';
import { EmptyState, Skeleton } from '../empty-state';
import { SegmentedChoice } from '../segmented-choice';
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
} from '../table';
import type { PieCentre, PieSlice } from './pieSlice';
import {
    PIE_CENTRE_CAPTION,
    PIE_CENTRE_VALUE,
    PIE_CHART,
    PIE_CHART_BODY,
    PIE_CHART_CENTRE_SLOT,
    PIE_CHART_ERROR,
    PIE_CHART_HEAD,
    PIE_CHART_LEGEND,
    PIE_CHART_LEGEND_ITEM,
    PIE_CHART_LEGEND_SHARE,
    PIE_CHART_LEGEND_VALUE,
    PIE_CHART_LOADING,
    PIE_CHART_LOADING_BAR,
    PIE_CHART_LOADING_BARS,
    PIE_CHART_LOADING_RING,
    PIE_CHART_NUMBER,
    PIE_CHART_NUMBER_HEAD,
    PIE_CHART_OTHER_HOLDS,
    PIE_CHART_PLOT,
    PIE_CHART_PRINT_HIDDEN,
    PIE_CHART_RETRY,
    PIE_CHART_SLICES,
    PIE_CHART_SVG,
    PIE_CHART_SWATCH,
    PIE_CHART_SWATCH_OTHER,
    PIE_CHART_TABLE_HIDDEN,
    PIE_CHART_TABLE_PRINT,
    PIE_HATCH_GROUND,
    PIE_HATCH_STRIPE,
    PIE_OTHER,
    PIE_SLICE,
} from './pieChartClasses';

export type PieChartProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: ReactNode;
    /** The parts, in the order they are drawn. */
    slices: PieSlice[];
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /** `true` draws a donut, a hole at 62 % of the radius; a number is its own share. */
    hole?: boolean | number;
    /** The most marks drawn, "Other" counted; between 2 and 6, and 6 when not given. */
    maxCategories?: number;
    /** Turns a value into text; the number in `locale` when not given. */
    formatValue?: (value: number) => string;
    /** The word under the total in a donut's hole; "Total" when not given. */
    caption?: string;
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
     * The locale numbers and shares are written in; the provided language (`UiLanguageProvider`)
     * when not given, else the runtime's own.
     */
    locale?: string;
    /** A slice was pressed, by Enter, Space or a click; "Other" hands back what it holds. */
    onSlicePress?: (slice: PieSlice | null, holds: PieSlice[]) => void;
    /** The error's "Try again" was pressed; without it the error draws no button. */
    onRetry?: () => void;
    /** The hole's words, in place of the total and the held slice. */
    centre?: (centre: PieCentre) => ReactNode;
};

const ROLE = /^--[\w-]+$/;
const HALF = PIE_CHART_SIZE / 2;

/**
 * A pie, or a donut with `hole`: the parts of one whole as slices, clockwise from twelve in the
 * caller's order, each in a series colour, with a legend beside it and a data table behind it.
 *
 * At most five parts take a colour of their own; with more than `maxCategories` marks (six by
 * default, "Other" counted), the largest keep their colour and the rest fold into one "Other", always
 * last, drawn hatched inside a 1.5px ring of the secondary ink (core's `pieChartLayout`). A part at
 * 0 or under, or not a finite number, is left out and said in the summary. The shares add up to
 * exactly 100 %.
 *
 * The chart is one tab stop with a roving `tabIndex` on its slices: the arrows move between them in
 * order and clamp at the ends (ArrowRight and ArrowDown to the next, ArrowLeft and ArrowUp to the
 * one before), Home and End go to the first and the last, and Enter or Space calls `onSlicePress`
 * where it is given (and is otherwise left to the page). Escape lets the held slice go and is hidden
 * from a dialog or a panel around the chart (core's `carryEscapeGuard`); the next Escape is theirs,
 * and the focused slice keeps its ring, from which the arrows go on. A polite status line says the
 * slice the keyboard reaches; the held slice moves 4px out, and the focused one takes a ring past a
 * 1px gap, drawn over every slice; a pointer that moves over another slice lifts that one and leaves
 * the ring where the focus is; the keys act on the focused slice, never the one the pointer lifted.
 * A donut's hole says the total at rest and the held slice's share and value; a pie draws the
 * readout beside the slice instead, on the slice's side. "Other" says what it holds in its name, on
 * a second line of its legend entry (pie and donut alike, and so on paper), in the readout and in
 * the table. `centre` replaces the hole's words.
 *
 * Behind the drawing a data table holds the same list for a screen reader (the legend is hidden
 * from it); `table="toggle"` adds a Chart and Table choice that draws the table in the chart's place,
 * and `printTable` prints the table under the drawing. On paper the chart keeps its colours and
 * leaves off the readout, the focus ring and the choice. `loading`, `error` and a chart with
 * nothing above 0 draw their own states; `onRetry` adds "Try again" to the error. Right to left the
 * slices run anticlockwise and the legend sits on the inline end, as always. Nothing moves: the lift
 * is not animated.
 */
export function PieChart({
    slices,
    label,
    hole = false,
    maxCategories = 6,
    formatValue,
    caption,
    table = 'hidden',
    printTable = false,
    loading = false,
    error,
    summary,
    locale: localeProp,
    onSlicePress,
    onRetry,
    centre: centreSlot,
    empty: emptyNode,
    className,
    ...rest
}: PieChartProps) {
    const labels = useFamilyLabels(PIE_CHART_LABELS);
    const provided = useUiLanguage();
    const locale = localeProp ?? provided;
    // A url(#…) reference reads the id as a fragment, so the characters React writes round it go.
    const id = `pie-${useId().replace(/[^\w-]/g, '')}`;
    const hatchId = `${id}-hatch`;
    const summaryId = `${id}-summary`;

    const [view, setView] = useState<'chart' | 'table'>('chart');
    // The slice the keyboard or the pointer holds, lifted and read out, and the slice that holds the
    // focus, which takes the ring; `-1` for none. After Escape the pointer leaving puts nothing back.
    const [active, setActive] = useState(-1);
    const [focused, setFocused] = useState(-1);
    const [released, setReleased] = useState(false);
    const [rover, setRover] = useState(0);
    const [focusInside, setFocusInside] = useState(false);
    const [byPointer, setByPointer] = useState(false);
    const disarmKey = useRef<() => void>(() => {});
    useEffect(() => () => disarmKey.current(), []);
    // A pointer going down hides the ring until the next key, a Tab back in included.
    const onPointerDown = (): void => {
        setByPointer(true);
        disarmKey.current();
        disarmKey.current = onNextKeydown(() => setByPointer(false));
    };
    const [status, setStatus] = useState('');
    const sliceEls = useRef<Array<SVGPathElement | null>>([]);
    const slicesEl = useRef<SVGGElement | null>(null);

    const layout = useMemo(() => pieChartLayout(slices, maxCategories), [slices, maxCategories]);
    const inner = pieHoleRadius(hole);

    const valueText = (value: number): string =>
        formatValue ? formatValue(value) : createNumberFormat(locale).format(value);

    const marks = layout.parts.map((part, index) => {
        const other = part.slice === null;
        const name = part.slice?.label ?? labels.chartOther;
        const role =
            part.slice?.role !== undefined && ROLE.test(part.slice.role) ? part.slice.role : null;
        const fill = other ? `url(#${hatchId})` : `var(${role ?? `--series-${(index % 5) + 1}`})`;
        const shape = {
            cx: HALF,
            cy: HALF,
            radius: PIE_CHART_RADIUS,
            inner,
            start: part.start,
            end: part.end,
        };
        const value = valueText(part.value);
        const share = formatShare(part.share, locale);
        const named = formatLabel(labels.pieChartSlice, { label: name, value, share });
        const position = formatLabel(labels.chartMarkPosition, {
            index: index + 1,
            count: layout.parts.length,
        });
        // "Other" names what it holds: in its name, so the status line says it too, and on a
        // second line of its legend entry, its readout and its table row.
        const holds = other ? part.holds.map((slice) => slice.label).join(', ') : '';
        const said = other
            ? `. ${formatLabel(labels.pieChartOtherIncludes, { labels: holds })}`
            : '';
        return {
            part,
            key: part.slice?.id ?? '\u0000other',
            other,
            label: name,
            fill,
            value,
            share,
            holds,
            name: `${named}, ${position}${said}`,
            path: pieSlicePath(shape) ?? '',
            ring: pieSlicePath(shape, PIE_CHART_RING_OFFSET),
            inset: other ? pieSlicePath(shape, -PIE_CHART_OTHER_INSET) : null,
            lift: pieSliceLift(part.start, part.end),
            anchor: pieReadoutAnchor(part.start, part.end),
        };
    });

    const totalText = valueText(layout.total);

    let summaryText = summary;
    if (summaryText === undefined) {
        const said = [
            formatLabel(labels.pieChartSummary, {
                count: layout.parts.length,
                total: totalText,
            }),
        ];
        const otherPart = layout.parts.find((part) => part.slice === null);
        if (otherPart) {
            said.push(
                formatLabel(labels.pieChartOtherHolds, {
                    labels: otherPart.holds.map((slice) => slice.label).join(', '),
                }),
            );
        }
        if (layout.left.length > 0) {
            said.push(
                formatLabel(labels.pieChartLeftOut, {
                    labels: layout.left.map((slice) => slice.label).join(', '),
                }),
            );
        }
        summaryText = said.join('. ');
    }

    const held = marks[active] ?? null;
    const centre: PieCentre = {
        total: totalText,
        active: held
            ? { label: held.label, value: held.value, share: held.share, other: held.other }
            : null,
    };
    const liftOf = (index: number): string | undefined => {
        const mark = marks[index];
        return index === active && mark ? `translate(${mark.lift.dx} ${mark.lift.dy})` : undefined;
    };
    // The focused slice's ring, drawn after every slice, with the slice's lift when it is held.
    const ringMark = focusInside && !byPointer ? (marks[focused] ?? null) : null;
    const stop = Math.min(rover, marks.length - 1);

    const release = (): void => {
        setActive(-1);
        setReleased(true);
        setStatus('');
    };
    // While the focused slice is held, an Escape lets it go and is hidden from a dialog or a panel
    // around the chart; with nothing held the Escape is theirs. The release names only state
    // setters, which React keeps the same, so the guard made once calls the current one.
    const guard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => slicesEl.current,
            () => {
                setActive(-1);
                setReleased(true);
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

    const press = (index: number): void => {
        const mark = marks[index];
        if (!mark || !onSlicePress) return;
        onSlicePress(mark.part.slice, mark.part.holds);
    };

    const onKeyDown = (event: KeyboardEvent<SVGGElement>): void => {
        // The keys act on the focused slice, whatever the pointer has lifted, and on the held one
        // only where nothing holds the focus.
        const from = focused >= 0 ? focused : active;
        const action = chartMarkKey(event, from, marks.length);
        if (action === null) return;
        if (action.kind === 'release') {
            if (active < 0) return;
            event.preventDefault();
            release();
            return;
        }
        // Enter and Space press nothing where `onSlicePress` is not given: they stay the page's.
        if ((action.kind === 'press' || action.kind === 'held') && !onSlicePress) return;
        event.preventDefault();
        setByPointer(false);
        if (action.kind === 'move') {
            setReleased(false);
            hold(action.index);
            setStatus(marks[action.index]!.name);
            sliceEls.current[action.index]?.focus();
        } else if (action.kind === 'press') {
            press(from);
        }
    };

    const onBlur = (event: FocusEvent<SVGGElement>): void => {
        const next = event.relatedTarget as Node | null;
        if (next && event.currentTarget.contains(next)) return;
        setFocusInside(false);
        setFocused(-1);
        setByPointer(false);
        setActive(-1);
    };

    // Beside the slice's outer edge, on the slice's side. The anchor is a share of the drawing in the
    // reading direction (the slices are mirrored right to left), so an end-side readout starts at it
    // and a start-side one ends at it, and neither covers the pie.
    const readoutStyle = held
        ? {
              ...(held.anchor.side === 'end'
                  ? { insetInlineStart: `${held.anchor.x * 100}%` }
                  : { insetInlineEnd: `${(1 - held.anchor.x) * 100}%` }),
              top: `${held.anchor.y * 100}%`,
              transform: 'translateY(-50%)',
          }
        : undefined;

    let body: ReactNode;
    if (loading) {
        body = (
            <div data-slot="pie-chart-loading" className={PIE_CHART_LOADING}>
                <span role="status" className="sr-only">
                    {labels.chartLoading}
                </span>
                <svg
                    viewBox={`0 0 ${PIE_CHART_SIZE} ${PIE_CHART_SIZE}`}
                    aria-hidden="true"
                    className={PIE_CHART_LOADING_RING}
                >
                    <circle cx={HALF} cy={HALF} r="74.5" />
                </svg>
                <span className={PIE_CHART_LOADING_BARS}>
                    <Skeleton shape="block" className={cn(PIE_CHART_LOADING_BAR, 'w-[80%]')} />
                    <Skeleton shape="block" className={cn(PIE_CHART_LOADING_BAR, 'w-[65%]')} />
                    <Skeleton shape="block" className={cn(PIE_CHART_LOADING_BAR, 'w-[50%]')} />
                </span>
            </div>
        );
    } else if (error) {
        body = (
            <div data-slot="pie-chart-error" role="alert" className={PIE_CHART_ERROR}>
                <span>{error}</span>
                {onRetry ? (
                    <button type="button" className={PIE_CHART_RETRY} onClick={() => onRetry()}>
                        {labels.statTileRetry}
                    </button>
                ) : null}
            </div>
        );
    } else if (marks.length === 0) {
        body = nodeOr(emptyNode, <EmptyState title={labels.chartEmptyTitle} />);
    } else {
        body = (
            <>
                <p id={summaryId} data-slot="pie-chart-summary" className="sr-only">
                    {summaryText}
                </p>
                <span
                    data-slot="pie-chart-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {status}
                </span>
                {view === 'chart' ? (
                    <div data-slot="pie-chart-body" className={PIE_CHART_BODY}>
                        <div data-slot="pie-chart-plot" className={PIE_CHART_PLOT}>
                            <svg
                                viewBox={`0 0 ${PIE_CHART_SIZE} ${PIE_CHART_SIZE}`}
                                className={PIE_CHART_SVG}
                            >
                                <defs>
                                    <pattern
                                        id={hatchId}
                                        width="6"
                                        height="6"
                                        patternUnits="userSpaceOnUse"
                                        patternTransform="rotate(45)"
                                    >
                                        <rect width="6" height="6" className={PIE_HATCH_GROUND} />
                                        <rect
                                            width="2.4"
                                            height="6"
                                            fillOpacity="0.35"
                                            className={PIE_HATCH_STRIPE}
                                        />
                                    </pattern>
                                </defs>
                                <g
                                    ref={slicesEl}
                                    data-slot="pie-chart-slices"
                                    className={PIE_CHART_SLICES}
                                    onKeyDown={onKeyDown}
                                    onBlur={onBlur}
                                    onPointerDown={onPointerDown}
                                    onPointerLeave={() =>
                                        setActive(focusInside && !released ? focused : -1)
                                    }
                                >
                                    {marks.map((mark, index) => (
                                        <g key={mark.key} transform={liftOf(index)}>
                                            <path
                                                ref={(element) => {
                                                    sliceEls.current[index] = element;
                                                }}
                                                data-slot="pie-chart-slice"
                                                data-other={mark.other ? '' : undefined}
                                                data-active={index === active ? '' : undefined}
                                                role="img"
                                                aria-label={mark.name}
                                                tabIndex={index === stop ? 0 : -1}
                                                d={mark.path}
                                                style={{ fill: mark.fill }}
                                                className={PIE_SLICE}
                                                onFocus={() => {
                                                    setFocusInside(true);
                                                    setFocused(index);
                                                    setReleased(false);
                                                    hold(index);
                                                }}
                                                onPointerEnter={() => setActive(index)}
                                                onClick={() => press(index)}
                                            />
                                            {mark.inset ? (
                                                <path
                                                    data-slot="pie-chart-other-ring"
                                                    aria-hidden="true"
                                                    d={mark.inset}
                                                    className={PIE_OTHER}
                                                />
                                            ) : null}
                                        </g>
                                    ))}
                                    {ringMark?.ring ? (
                                        <path
                                            data-slot="pie-chart-focus"
                                            aria-hidden="true"
                                            d={ringMark.ring}
                                            transform={liftOf(focused)}
                                            className={cn(CHART_MARK_FOCUS, PIE_CHART_PRINT_HIDDEN)}
                                        />
                                    ) : null}
                                </g>
                                {inner > 0 ? (
                                    <g data-slot="pie-chart-centre" aria-hidden="true">
                                        {centreSlot ? null : (
                                            <>
                                                <text
                                                    x={HALF}
                                                    y={HALF + 3}
                                                    textAnchor="middle"
                                                    className={PIE_CENTRE_VALUE}
                                                >
                                                    {held ? held.share : totalText}
                                                </text>
                                                <text
                                                    x={HALF}
                                                    y={HALF + 21}
                                                    textAnchor="middle"
                                                    className={PIE_CENTRE_CAPTION}
                                                >
                                                    {held
                                                        ? `${held.label} · ${held.value}`
                                                        : (caption ?? labels.pieChartTotal)}
                                                </text>
                                            </>
                                        )}
                                    </g>
                                ) : null}
                            </svg>
                            {inner > 0 && centreSlot ? (
                                <div
                                    data-slot="pie-chart-centre-slot"
                                    aria-hidden="true"
                                    className={PIE_CHART_CENTRE_SLOT}
                                >
                                    {centreSlot(centre)}
                                </div>
                            ) : null}
                            {inner === 0 && held ? (
                                <div
                                    data-slot="pie-chart-readout"
                                    aria-hidden="true"
                                    className={cn(READOUT, PIE_CHART_PRINT_HIDDEN)}
                                    style={readoutStyle}
                                >
                                    <span className={READOUT_HEADING}>{held.label}</span>
                                    <span className={READOUT_VALUE}>
                                        {held.value} · {held.share}
                                    </span>
                                    {held.other ? (
                                        <span
                                            data-slot="pie-chart-other-holds"
                                            className={PIE_CHART_OTHER_HOLDS}
                                        >
                                            {held.holds}
                                        </span>
                                    ) : null}
                                </div>
                            ) : null}
                        </div>
                        <ul
                            data-slot="pie-chart-legend"
                            aria-hidden="true"
                            className={PIE_CHART_LEGEND}
                        >
                            {marks.map((mark) => (
                                <li key={mark.key} className={PIE_CHART_LEGEND_ITEM}>
                                    <span
                                        className={cn(
                                            PIE_CHART_SWATCH,
                                            mark.other && PIE_CHART_SWATCH_OTHER,
                                        )}
                                        style={mark.other ? undefined : { background: mark.fill }}
                                    />
                                    <span>
                                        {mark.label}
                                        {mark.other ? (
                                            <span
                                                data-slot="pie-chart-other-holds"
                                                className={PIE_CHART_OTHER_HOLDS}
                                            >
                                                {mark.holds}
                                            </span>
                                        ) : null}
                                    </span>
                                    <span className={PIE_CHART_LEGEND_VALUE}>
                                        {mark.value} ·{' '}
                                        <span className={PIE_CHART_LEGEND_SHARE}>{mark.share}</span>
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}
                <Table
                    containerClass={cn(
                        view === 'chart' && PIE_CHART_TABLE_HIDDEN,
                        view === 'chart' && printTable && PIE_CHART_TABLE_PRINT,
                    )}
                >
                    <TableCaption>{formatLabel(labels.chartTableCaption, { label })}</TableCaption>
                    <TableHeader>
                        <TableRow>
                            <TableHead>{labels.pieChartPart}</TableHead>
                            <TableHead className={PIE_CHART_NUMBER_HEAD}>
                                {labels.pieChartValue}
                            </TableHead>
                            <TableHead className={PIE_CHART_NUMBER_HEAD}>
                                {labels.pieChartShare}
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {marks.map((mark) => (
                            <TableRow key={mark.key}>
                                <TableCell>
                                    {mark.label}
                                    {mark.other ? (
                                        <span
                                            data-slot="pie-chart-other-holds"
                                            className={PIE_CHART_OTHER_HOLDS}
                                        >
                                            {mark.holds}
                                        </span>
                                    ) : null}
                                </TableCell>
                                <TableCell className={PIE_CHART_NUMBER}>{mark.value}</TableCell>
                                <TableCell className={PIE_CHART_NUMBER}>{mark.share}</TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                    <TableFooter>
                        <TableRow>
                            <TableCell>{labels.pieChartTotal}</TableCell>
                            <TableCell className={PIE_CHART_NUMBER}>{totalText}</TableCell>
                            <TableCell className={PIE_CHART_NUMBER}>
                                {formatShare(1000, locale)}
                            </TableCell>
                        </TableRow>
                    </TableFooter>
                </Table>
            </>
        );
    }

    return (
        <div
            {...rest}
            data-slot="pie-chart"
            role="group"
            aria-label={label}
            aria-describedby={loading || error || marks.length === 0 ? undefined : summaryId}
            aria-busy={loading ? 'true' : undefined}
            className={cn(PIE_CHART, className)}
        >
            {table === 'toggle' && !loading && !error && marks.length > 0 ? (
                <div data-slot="pie-chart-head" className={PIE_CHART_HEAD}>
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
