import {
    HEATMAP_DAY_RADIUS,
    HEATMAP_DAY_SIZE,
    HEATMAP_GAP,
    HEATMAP_LABELS,
    HEATMAP_RING_OFFSET,
    HEATMAP_TOP,
    calendarHeatmapKeyAction,
    calendarHeatmapWeeks,
    createNumberFormat,
    formatLabel,
    heatmapStep,
    heatmapStepRange,
    heatmapSteps,
} from '@noix-dev/brix-core';
import type { CalendarHeatmapDay } from '@noix-dev/brix-core';
import { memo, useCallback, useId, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import {
    CHART_MARK_FOCUS,
    READOUT,
    READOUT_HEADING,
    READOUT_ROW,
    READOUT_SWATCH,
    READOUT_VALUE,
} from '../../lib/chartReadout';
import { useFamilyLabels } from '../../lib/familyLabels';
import { EmptyState } from '../empty-state';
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
import {
    HEATMAP,
    HEATMAP_BODY,
    HEATMAP_BOX,
    HEATMAP_CELLS,
    HEATMAP_COLUMN_NAME,
    HEATMAP_DAY,
    HEATMAP_ERROR,
    HEATMAP_HATCH_GROUND,
    HEATMAP_HATCH_STRIPE,
    HEATMAP_HEAD,
    HEATMAP_KEY,
    HEATMAP_KEY_NO_DATA,
    HEATMAP_KEY_SWATCH,
    HEATMAP_LOADING_CELL,
    HEATMAP_NO_DATA_SWATCH,
    HEATMAP_NUMBER,
    HEATMAP_NUMBER_HEAD,
    HEATMAP_PLOT,
    HEATMAP_PRINT_HIDDEN,
    HEATMAP_READOUT_STEP,
    HEATMAP_RING,
    HEATMAP_RETRY,
    HEATMAP_ROW_NAME,
    HEATMAP_ROW_NAMES,
    HEATMAP_SCROLL,
    HEATMAP_STEP_FILL,
    HEATMAP_STEP_SWATCH,
    HEATMAP_SVG,
    HEATMAP_TABLE_BUTTON,
    HEATMAP_TABLE_HIDDEN,
    HEATMAP_TABLE_PRINT,
} from './heatmapClasses';
import {
    heatmapLength,
    heatmapNamesWidth,
    heatmapPatternId,
    heatmapRingStyle,
} from './heatmapPlace';
import type { CalendarHeatmapDays } from './heatmapTypes';
import { useHeatmapMarks } from './useHeatmapMarks';

export type CalendarHeatmapProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: ReactNode;
    /** The chart's name, which the grid, the table's caption and the summary carry. */
    label: string;
    /** Each day's value, 'YYYY-MM-DD' to a number or `null` (no data). */
    days: CalendarHeatmapDays;
    /** The range's first day, 'YYYY-MM-DD', drawn. */
    start: string;
    /** The range's last day, 'YYYY-MM-DD', drawn: the newest week is scrolled into view. */
    end: string;
    /** The weekday of the first row, 0 Sunday to 6 Saturday; 1, Monday, when not given. */
    weekStart?: number;
    /** Three rising upper bounds of the first three steps; equal ranges when not given. */
    thresholds?: number[];
    /** Turns a value into text; the number in `locale` when not given. */
    formatValue?: (value: number) => string;
    /** The value's name, in the readout and the table's head; "Value" when not given. */
    valueLabel?: string;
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
     * The locale dates and numbers are written in; the provided language (`UiLanguageProvider`)
     * when not given, else the runtime's own.
     */
    locale?: string;
    /** A day was pressed, by Enter, Space or a click: its date and its value, `null` for no data. */
    onDayPress?: (date: string, value: number | null) => void;
    /** The error's "Try again" was pressed; without it the error draws no button. */
    onRetry?: () => void;
};

const utc = (date: string): Date => new Date(`${date}T00:00:00Z`);
const has = (days: CalendarHeatmapDays, date: string): boolean =>
    Object.prototype.hasOwnProperty.call(days, date);

// A range that cannot be read still loads as a grid: 26 weeks, the matrix's 6 by 11 restated.
const LOADING_LAYOUT = calendarHeatmapWeeks('1970-01-04', '1970-07-04', 0)!;

/** A day as drawn: its place, its value, its step and its words. */
interface CalendarCellData {
    day: CalendarHeatmapDay;
    value: number | null;
    step: number;
    date: string;
    text: string;
    name: string;
}

/**
 * A weekday's row of days, drawn again only with its data, or where the held day or the tab stop
 * is in it, so a pointer moving over the weeks draws one or two rows, never every day.
 */
const CalendarRowDays = memo(function CalendarRowDays({
    cells,
    rowIndex,
    active,
    stop,
    hatchId,
    attach,
    onFocus,
    onPointerEnter,
    onClick,
}: {
    cells: CalendarCellData[];
    rowIndex: number;
    /** The held day and the tab stop where they are in this row, else -1. */
    active: number;
    stop: number;
    hatchId: string;
    attach: (index: number) => ((element: SVGElement | null) => void) | undefined;
    onFocus: (index: number) => void;
    onPointerEnter: (index: number) => void;
    onClick: (index: number) => void;
}) {
    return (
        <g role="row" aria-rowindex={rowIndex + 1}>
            {cells.map((cell) => (
                <rect
                    key={cell.day.date}
                    ref={attach(cell.day.index)}
                    data-slot="heatmap-cell"
                    data-step={cell.step}
                    data-active={cell.day.index === active ? '' : undefined}
                    role="gridcell"
                    aria-colindex={cell.day.column + 1}
                    aria-label={cell.name}
                    tabIndex={cell.day.index === stop ? 0 : -1}
                    x={cell.day.x}
                    y={cell.day.y}
                    width={HEATMAP_DAY_SIZE}
                    height={HEATMAP_DAY_SIZE}
                    style={cell.step < 0 ? { fill: `url(#${hatchId})` } : undefined}
                    className={cn(HEATMAP_DAY, cell.step >= 0 && HEATMAP_STEP_FILL[cell.step])}
                    onFocus={() => onFocus(cell.day.index)}
                    onPointerEnter={() => onPointerEnter(cell.day.index)}
                    onClick={() => onClick(cell.day.index)}
                />
            ))}
        </g>
    );
});

/** The data table, drawn again only with the data and the view, never while a pointer moves. */
const CalendarTable = memo(function CalendarTable({
    caption,
    dateHeading,
    valueHeading,
    cells,
    view,
    printTable,
    onDayPress,
}: {
    caption: string;
    dateHeading: string;
    valueHeading: string;
    cells: CalendarCellData[];
    view: 'chart' | 'table';
    printTable: boolean;
    onDayPress: CalendarHeatmapProps['onDayPress'];
}) {
    return (
        <Table
            containerClass={cn(
                view === 'chart' && HEATMAP_TABLE_HIDDEN,
                view === 'chart' && printTable && HEATMAP_TABLE_PRINT,
            )}
        >
            <TableCaption>{caption}</TableCaption>
            <TableHeader>
                <TableRow>
                    <TableHead>{dateHeading}</TableHead>
                    <TableHead className={HEATMAP_NUMBER_HEAD}>{valueHeading}</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {cells.map((cell) => (
                    <TableRow key={cell.day.date}>
                        <TableCell>
                            {onDayPress ? (
                                <button
                                    type="button"
                                    tabIndex={view === 'chart' ? -1 : undefined}
                                    className={HEATMAP_TABLE_BUTTON}
                                    onClick={() => onDayPress(cell.day.date, cell.value)}
                                >
                                    {cell.date}
                                </button>
                            ) : (
                                cell.date
                            )}
                        </TableCell>
                        <TableCell className={HEATMAP_NUMBER}>{cell.text}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
});

/**
 * A calendar heatmap: a number for each day from `start` to `end`, drawn as weeks (the columns, in
 * the reading direction) of weekdays (the rows, from `weekStart`), the months named above, on its
 * own card box. Each day takes a step of the sequential scale: zero is `--muted`, the four steps
 * above it `--sequential` at 30, 53, 77 and 100 % over the card (a theme's `--primary`, unless it
 * binds that optional role), as equal ranges of the largest value
 * or by the caller's three `thresholds` (core's `heatmapSteps`); a day given as `null` has no data
 * and is drawn hatched, and a day of the range that is missing is zero. No day carries text; the
 * key under the drawing reads Less, the five steps, More and No data.
 *
 * The days are one tab stop, a grid with a roving `tabIndex`: ArrowUp and ArrowDown move a day
 * within its week, ArrowLeft and ArrowRight a week in the reading direction, PageUp and PageDown a
 * month, Home and End to the range's first and last day, all clamping (core's
 * `calendarHeatmapKeyAction`); Enter or Space calls `onDayPress` once, where it is given, and is
 * otherwise left to the page. Escape lets the held day go and is hidden from a dialog or a panel
 * round the chart; the next Escape is theirs. The tab stop starts on the range's last day. A polite
 * status line says the day the keyboard reaches ("Thursday, 24 October 2026: 7"); the held day's
 * readout opens beside it with its value and its step ("Step: 5 to 6 of 9"), and the focused day
 * takes a 2px ring past a 1px gap of the card, drawn over every day. A pointer reads a day out and
 * says nothing. At the touch size the days are 24px, the weeks scroll sideways with the newest in
 * view and the weekday names stay put.
 *
 * Behind the drawing a data table lists every day for a screen reader; where `onDayPress` is
 * given, each day in it is a button, out of the tab order while the table is hidden.
 * `table="toggle"` adds a Chart and Table choice that draws the table in the chart's place, and
 * `printTable` prints it under the drawing. On paper the chart keeps its colours and leaves off the
 * readout, the ring and the choice. `loading`, `error` and a range with no value given draw their
 * own states; `onRetry` adds "Try again" to the error. Nothing moves.
 *
 * Give `days`, `thresholds` and `formatValue` as stable references (state, a memo or a module
 * constant): the chart draws a weekday's row again only when its data changes, and an inline
 * object or function is new data on every render of the parent, which draws every row again.
 */
export function CalendarHeatmap({
    label,
    days,
    start,
    end,
    weekStart = 1,
    thresholds,
    formatValue,
    valueLabel,
    table = 'hidden',
    printTable = false,
    loading = false,
    error,
    summary,
    locale: localeProp,
    onDayPress,
    onRetry,
    empty: emptyNode,
    className,
    ...rest
}: CalendarHeatmapProps) {
    const labels = useFamilyLabels(HEATMAP_LABELS);
    const provided = useUiLanguage();
    const locale = localeProp ?? provided;
    const hatchId = heatmapPatternId(useId());
    const summaryId = `${hatchId}-summary`;

    const [view, setView] = useState<'chart' | 'table'>('chart');
    const grid = useRef<SVGGElement | null>(null);
    const boxEl = useRef<HTMLDivElement | null>(null);

    const layout = useMemo(
        () => calendarHeatmapWeeks(start, end, weekStart),
        [start, end, weekStart],
    );
    const numbers = useMemo(() => createNumberFormat(locale), [locale]);
    const formats = useMemo(
        () => ({
            long: new Intl.DateTimeFormat(locale, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                timeZone: 'UTC',
            }),
            plain: new Intl.DateTimeFormat(locale, {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                timeZone: 'UTC',
            }),
            month: new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }),
            weekday: new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }),
        }),
        [locale],
    );

    /** A day's value: its number, `null` for no data, and 0 for a day that is missing. */
    const valueOf = (date: string): number | null => {
        if (!has(days, date)) return 0;
        const value = days[date];
        return typeof value === 'number' && Number.isFinite(value) ? value : null;
    };

    // The data is worked out once for each change of it, never while a pointer moves.
    const { scale, given, cells, rows } = useMemo(() => {
        const read = (date: string): number | null => {
            if (!has(days, date)) return 0;
            const value = days[date];
            return typeof value === 'number' && Number.isFinite(value) ? value : null;
        };
        const textOf = (value: number | null): string => {
            if (value === null) return labels.heatmapNoData;
            return formatValue ? formatValue(value) : numbers.format(value);
        };
        const all = layout?.days ?? [];
        const values = all.map((day) => read(day.date));
        const steps = heatmapSteps(values, thresholds);
        const drawn: CalendarCellData[] = all.map((day, index) => {
            const value = values[index]!;
            const date = formats.long.format(utc(day.date));
            const text = textOf(value);
            return {
                day,
                value,
                step: heatmapStep(value, steps),
                date,
                text,
                name: formatLabel(labels.heatmapDay, { date, value: text }),
            };
        });
        /** The days grouped by weekday, the grid's rows, each in week order. */
        const grouped: CalendarCellData[][] = Array.from({ length: 7 }, () => []);
        for (const cell of drawn) grouped[cell.day.row]!.push(cell);
        return {
            scale: steps,
            given: all.filter((day) => has(days, day.date)),
            cells: drawn,
            rows: grouped,
        };
    }, [layout, days, thresholds, labels, formatValue, numbers, formats]);

    // A Sunday in January 1970 is the 4th; the week's names in order from the first row.
    const weekdayNames = layout
        ? layout.weekdays.map((weekday, row) => ({
              row,
              name: formats.weekday.format(utc(`1970-01-${String(4 + weekday).padStart(2, '0')}`)),
              // The middle of the row's days, as a share of the drawing's height.
              top: `${((HEATMAP_TOP + row * (HEATMAP_DAY_SIZE + HEATMAP_GAP) + HEATMAP_DAY_SIZE / 2) / layout.height) * 100}%`,
          }))
        : [];

    const marks = useHeatmapMarks({
        count: cells.length,
        initial: cells.length - 1,
        keyAction: (event, from, rtl) =>
            layout ? calendarHeatmapKeyAction(event, from, layout, rtl) : null,
        nameOf: (index) => cells[index]?.name ?? '',
        press: onDayPress
            ? (index) => {
                  const cell = cells[index];
                  if (cell) onDayPress(cell.day.date, cell.value);
              }
            : undefined,
        grid,
        box: boxEl,
    });

    // The newest week is scrolled into view whenever the drawing is drawn: at mount, once a load
    // ends, back from the table, and when the range or the week start moves, which makes this a
    // new ref. A range wider than its box starts at its end.
    const { attachScroller } = marks;
    const scroller = useCallback(
        (element: HTMLDivElement | null) => {
            attachScroller(element);
            if (!element || !layout) return;
            const rtl = getComputedStyle(element).direction === 'rtl';
            element.scrollLeft = rtl ? -element.scrollWidth : element.scrollWidth;
        },
        [attachScroller, layout],
    );

    const empty = layout === null || given.length === 0;
    // Formatted only for a range that is drawn: an unreadable date has nothing to format.
    const summaryText = (): string =>
        summary !== undefined
            ? summary
            : formatLabel(labels.heatmapSummary, {
                  start: formats.plain.format(utc(start)),
                  end: formats.plain.format(utc(end)),
                  count: given.filter((day) => valueOf(day.date) !== null).length,
              });

    const held = cells[marks.active] ?? null;
    const heldRange = held && held.step >= 1 ? heatmapStepRange(held.step, scale) : null;
    const heldStep = heldRange
        ? formatLabel(labels.heatmapStep, {
              from: numbers.format(heldRange.from),
              to: numbers.format(heldRange.to),
              max: numbers.format(scale.max),
          })
        : null;
    const ringCell = cells[marks.ring] ?? null;

    let body: ReactNode;
    if (loading) {
        const shown = layout ?? LOADING_LAYOUT;
        body = (
            <div data-slot="heatmap-loading" className={HEATMAP_BOX}>
                <span role="status" className="sr-only">
                    {labels.chartLoading}
                </span>
                <svg
                    viewBox={`0 0 ${shown.width} ${shown.height}`}
                    aria-hidden="true"
                    className={HEATMAP_SVG}
                    style={{
                        width: heatmapLength(shown.width),
                        height: heatmapLength(shown.height),
                    }}
                >
                    {shown.days.map((day) => (
                        <rect
                            key={day.date}
                            x={day.x}
                            y={day.y}
                            width={HEATMAP_DAY_SIZE}
                            height={HEATMAP_DAY_SIZE}
                            className={cn(HEATMAP_DAY, HEATMAP_LOADING_CELL)}
                        />
                    ))}
                </svg>
            </div>
        );
    } else if (error) {
        body = (
            <div data-slot="heatmap-error" role="alert" className={cn(HEATMAP_BOX, HEATMAP_ERROR)}>
                <span>{error}</span>
                {onRetry ? (
                    <button type="button" className={HEATMAP_RETRY} onClick={() => onRetry()}>
                        {labels.statTileRetry}
                    </button>
                ) : null}
            </div>
        );
    } else if (empty || !layout) {
        body = nodeOr(emptyNode, <EmptyState title={labels.chartEmptyTitle} />);
    } else {
        body = (
            <>
                <p id={summaryId} data-slot="heatmap-summary" className="sr-only">
                    {summaryText()}
                </p>
                <span
                    data-slot="heatmap-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {marks.status}
                </span>
                {view === 'chart' ? (
                    <div ref={boxEl} data-slot="heatmap-box" className={HEATMAP_BOX}>
                        <div className={HEATMAP_BODY}>
                            <div
                                data-slot="heatmap-row-names"
                                aria-hidden="true"
                                className={HEATMAP_ROW_NAMES}
                                style={{
                                    width: heatmapNamesWidth(
                                        weekdayNames.map((weekday) => weekday.name),
                                    ),
                                    height: heatmapLength(layout.height),
                                }}
                            >
                                {weekdayNames.map((weekday) =>
                                    weekday.row % 2 === 0 && weekday.row < 6 ? (
                                        <span
                                            key={weekday.row}
                                            className={HEATMAP_ROW_NAME}
                                            style={{ top: weekday.top }}
                                        >
                                            {weekday.name}
                                        </span>
                                    ) : null,
                                )}
                            </div>
                            <div
                                ref={scroller}
                                data-slot="heatmap-scroll"
                                className={HEATMAP_SCROLL}
                            >
                                <div
                                    data-slot="heatmap-plot"
                                    className={HEATMAP_PLOT}
                                    style={{
                                        width: heatmapLength(layout.width),
                                        height: heatmapLength(layout.height),
                                    }}
                                >
                                    {layout.months.map((month) => (
                                        <span
                                            key={`${month.year}-${month.month}`}
                                            aria-hidden="true"
                                            className={HEATMAP_COLUMN_NAME}
                                            style={{
                                                insetInlineStart: `${(month.x / layout.width) * 100}%`,
                                            }}
                                        >
                                            {formats.month.format(
                                                new Date(Date.UTC(month.year, month.month, 1)),
                                            )}
                                        </span>
                                    ))}
                                    <svg
                                        viewBox={`0 0 ${layout.width} ${layout.height}`}
                                        className={HEATMAP_SVG}
                                    >
                                        <defs>
                                            <pattern
                                                id={hatchId}
                                                width="6"
                                                height="6"
                                                patternUnits="userSpaceOnUse"
                                                patternTransform="rotate(45)"
                                            >
                                                <rect
                                                    width="6"
                                                    height="6"
                                                    className={HEATMAP_HATCH_GROUND}
                                                />
                                                <rect
                                                    width="2.4"
                                                    height="6"
                                                    fillOpacity="0.35"
                                                    className={HEATMAP_HATCH_STRIPE}
                                                />
                                            </pattern>
                                        </defs>
                                        <g className={HEATMAP_CELLS}>
                                            <g
                                                ref={grid}
                                                data-slot="heatmap-grid"
                                                role="grid"
                                                aria-label={label}
                                                aria-rowcount={7}
                                                aria-colcount={layout.weeks}
                                                onKeyDown={marks.onKeyDown}
                                                onBlur={marks.onBlur}
                                                onPointerDown={marks.onPointerDown}
                                                onPointerLeave={marks.onPointerLeave}
                                            >
                                                {rows.map((row, rowIndex) => {
                                                    const inRow = (index: number) =>
                                                        cells[index]?.day.row === rowIndex
                                                            ? index
                                                            : -1;
                                                    return (
                                                        <CalendarRowDays
                                                            key={rowIndex}
                                                            cells={row}
                                                            rowIndex={rowIndex}
                                                            active={inRow(marks.active)}
                                                            stop={inRow(marks.stop)}
                                                            hatchId={hatchId}
                                                            attach={marks.markRef}
                                                            onFocus={marks.onFocus}
                                                            onPointerEnter={marks.onPointerEnter}
                                                            onClick={marks.onClick}
                                                        />
                                                    );
                                                })}
                                            </g>
                                            {ringCell ? (
                                                <rect
                                                    data-slot="heatmap-focus"
                                                    aria-hidden="true"
                                                    x={ringCell.day.x - HEATMAP_RING_OFFSET}
                                                    y={ringCell.day.y - HEATMAP_RING_OFFSET}
                                                    width={
                                                        HEATMAP_DAY_SIZE + HEATMAP_RING_OFFSET * 2
                                                    }
                                                    height={
                                                        HEATMAP_DAY_SIZE + HEATMAP_RING_OFFSET * 2
                                                    }
                                                    rx="3.5"
                                                    style={heatmapRingStyle(
                                                        {
                                                            x: ringCell.day.x,
                                                            y: ringCell.day.y,
                                                            width: HEATMAP_DAY_SIZE,
                                                            height: HEATMAP_DAY_SIZE,
                                                        },
                                                        HEATMAP_RING_OFFSET,
                                                        HEATMAP_DAY_RADIUS,
                                                        3.5,
                                                    )}
                                                    className={cn(
                                                        CHART_MARK_FOCUS,
                                                        HEATMAP_RING,
                                                        HEATMAP_PRINT_HIDDEN,
                                                    )}
                                                />
                                            ) : null}
                                        </g>
                                    </svg>
                                </div>
                            </div>
                        </div>
                        {held ? (
                            <div
                                data-slot="heatmap-readout"
                                aria-hidden="true"
                                className={cn(READOUT, HEATMAP_PRINT_HIDDEN)}
                                style={marks.readoutStyle}
                            >
                                <span className={READOUT_HEADING}>{held.date}</span>
                                <span className={READOUT_ROW}>
                                    <span
                                        className={cn(
                                            READOUT_SWATCH,
                                            held.step >= 0
                                                ? HEATMAP_STEP_SWATCH[held.step]
                                                : HEATMAP_NO_DATA_SWATCH,
                                        )}
                                    />
                                    <span>{valueLabel ?? labels.heatmapValue}</span>
                                    <span className={READOUT_VALUE}>{held.text}</span>
                                </span>
                                {heldStep ? (
                                    <span className={HEATMAP_READOUT_STEP}>{heldStep}</span>
                                ) : null}
                            </div>
                        ) : null}
                        <div data-slot="heatmap-key" aria-hidden="true" className={HEATMAP_KEY}>
                            <span>{labels.heatmapLess}</span>
                            {HEATMAP_STEP_SWATCH.map((swatch, step) => (
                                <span key={step} className={cn(HEATMAP_KEY_SWATCH, swatch)} />
                            ))}
                            <span>{labels.heatmapMore}</span>
                            <span
                                className={cn(
                                    HEATMAP_KEY_SWATCH,
                                    HEATMAP_NO_DATA_SWATCH,
                                    HEATMAP_KEY_NO_DATA,
                                )}
                            />
                            <span>{labels.heatmapNoData}</span>
                        </div>
                    </div>
                ) : null}
                <CalendarTable
                    caption={formatLabel(labels.chartTableCaption, { label })}
                    dateHeading={labels.heatmapDate}
                    valueHeading={valueLabel ?? labels.heatmapValue}
                    cells={cells}
                    view={view}
                    printTable={printTable}
                    onDayPress={onDayPress}
                />
            </>
        );
    }

    return (
        <div
            {...rest}
            data-slot="calendar-heatmap"
            role="group"
            aria-label={label}
            aria-describedby={loading || error || empty ? undefined : summaryId}
            aria-busy={loading ? 'true' : undefined}
            className={cn(HEATMAP, className)}
        >
            {table === 'toggle' && !loading && !error && !empty ? (
                <div data-slot="heatmap-head" className={HEATMAP_HEAD}>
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
