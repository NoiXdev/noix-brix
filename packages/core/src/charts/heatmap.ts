import type { ChartMarkAction, ChartMarkKeyEvent } from './chartMarks';
import { ganttDate, ganttDayNumber, ganttWeekday } from '../calendar/ganttChart';

/**
 * The calendar heatmap's and the matrix heatmap's layout, framework-free and deterministic, so a
 * server and a client draw the same cells (stage 25, H). Every figure is in the drawing's own
 * units, the `viewBox`'s; a right-to-left heatmap mirrors the drawing, never these figures.
 */

/** A calendar day's side. */
export const HEATMAP_DAY_SIZE = 12;
/** A matrix cell's width. */
export const HEATMAP_CELL_WIDTH = 34;
/** A matrix cell's height. */
export const HEATMAP_CELL_HEIGHT = 26;
/** The ground left between two cells. */
export const HEATMAP_GAP = 3;
/** The room above the cells for the month or the column names. */
export const HEATMAP_TOP = 18;
/** The room round the cells for the focus ring: its 1px gap and its 2px stroke. */
export const HEATMAP_EDGE = 3;
/** The corner radius of a calendar day. */
export const HEATMAP_DAY_RADIUS = 2;
/** The corner radius of a matrix cell. */
export const HEATMAP_CELL_RADIUS = 3;
/** The focus ring's middle, past a cell's edge: the 1px gap and half of the 2px ring. */
export const HEATMAP_RING_OFFSET = 2;
/** The steps of the sequential scale above zero, the contract's `sequential` ramp. */
export const HEATMAP_STEPS = 4;

/** How a heatmap's values fall into the scale's steps. */
export interface HeatmapScale {
    /** The largest value above 0, or 0 when there is none. */
    max: number;
    /**
     * Each step's upper bound, inclusive, steps 1 to 4: the caller's three thresholds and the
     * largest value, or four equal ranges of the largest value.
     */
    bounds: [number, number, number, number];
    /** Every value is a whole number, so a step's range is written in whole numbers. */
    integers: boolean;
}

/** A value a heatmap draws: a number, or `null` (and anything not a finite number) for no data. */
export type HeatmapValue = number | null | undefined;

const finite = (value: HeatmapValue): value is number =>
    typeof value === 'number' && Number.isFinite(value);

/**
 * The scale's steps for `values` (stage 25, H-3 A). Zero stands apart; above it are four steps,
 * equal ranges of the largest value (with a largest value of 9: up to 2.25, 4.5, 6.75 and 9), or,
 * with `thresholds`, the caller's three upper bounds and then the largest value. Thresholds are
 * used only when there are exactly three, finite, above 0 and rising; otherwise the ranges are
 * equal. A bound is inclusive: with thresholds `[2, 4, 6]` a 2 is the first step and a 7 the
 * fourth.
 */
export function heatmapSteps(
    values: Iterable<HeatmapValue>,
    thresholds?: readonly number[],
): HeatmapScale {
    let max = 0;
    let integers = true;
    for (const value of values) {
        if (!finite(value)) continue;
        if (!Number.isInteger(value)) integers = false;
        if (value > max) max = value;
    }
    const given =
        thresholds !== undefined &&
        thresholds.length === 3 &&
        thresholds.every((bound) => Number.isFinite(bound) && bound > 0) &&
        thresholds[0]! < thresholds[1]! &&
        thresholds[1]! < thresholds[2]!;
    if (given) {
        if (!thresholds.every((bound) => Number.isInteger(bound))) integers = false;
        return {
            max,
            bounds: [thresholds[0]!, thresholds[1]!, thresholds[2]!, Math.max(max, thresholds[2]!)],
            integers,
        };
    }
    const quarter = (step: number): number => (max * step) / HEATMAP_STEPS;
    return { max, bounds: [quarter(1), quarter(2), quarter(3), max], integers };
}

/**
 * A value's step on `scale`: `-1` for no data (`null`, or anything not a finite number), `0` for
 * zero and under, and 1 to 4 above it, the first step whose bound the value does not pass.
 */
export function heatmapStep(value: HeatmapValue, scale: HeatmapScale): number {
    if (!finite(value)) return -1;
    if (value <= 0 || scale.max <= 0) return 0;
    for (let step = 1; step <= HEATMAP_STEPS; step += 1) {
        if (value <= scale.bounds[step - 1]!) return step;
    }
    return HEATMAP_STEPS;
}

/**
 * The values a step holds, as the readout prints them ("Step: 5 to 6 of 9"): above the bound
 * below it, up to its own. With whole numbers both ends are whole (the next number above the bound
 * below, and its own bound rounded down), so equal ranges of 9 read 1 to 2, 3 to 4, 5 to 6 and 7 to
 * 9; otherwise they are the bounds themselves. Neither end passes the largest value, so a
 * threshold above the data reads up to it ("Step: 1 to 1 of 1"). `null` for a step outside 1 to 4.
 */
export function heatmapStepRange(
    step: number,
    scale: HeatmapScale,
): { from: number; to: number } | null {
    if (!Number.isInteger(step) || step < 1 || step > HEATMAP_STEPS) return null;
    const below = step === 1 ? 0 : scale.bounds[step - 2]!;
    const own = Math.min(scale.bounds[step - 1]!, scale.max);
    if (!scale.integers) return { from: below, to: own };
    const from = Math.floor(below) + 1;
    return { from, to: Math.max(from, Math.floor(own)) };
}

/** One day of a calendar heatmap as laid out. */
export interface CalendarHeatmapDay {
    /** The day, 'YYYY-MM-DD'. */
    date: string;
    /** Its place in the range, from 0. */
    index: number;
    /** Its week, the column, from 0, and its weekday, the row, from 0 at `weekStart`. */
    column: number;
    row: number;
    /** Its weekday, 0 Sunday to 6 Saturday. */
    weekday: number;
    /** Its top-left corner in the drawing. */
    x: number;
    y: number;
}

/** A month's name above the calendar: the week it starts in. */
export interface CalendarHeatmapMonth {
    column: number;
    /** The month, 0 January to 11 December, and its year. */
    month: number;
    year: number;
    /** Where its name starts, along the drawing's width. */
    x: number;
}

/** A calendar heatmap's layout. */
export interface CalendarHeatmapLayout {
    days: CalendarHeatmapDay[];
    /** The number of weeks, the columns. */
    weeks: number;
    months: CalendarHeatmapMonth[];
    /** The weekday of each row, 0 Sunday to 6 Saturday, from `weekStart`. */
    weekdays: number[];
    /** The drawing's size. */
    width: number;
    height: number;
}

/** The weeks a month's name needs before the next can stand beside it. */
const MONTH_ROOM = 3;

/**
 * A calendar heatmap's days from `start` to `end`, both 'YYYY-MM-DD' and both inclusive, as weeks
 * (the columns) of weekdays (the rows), the first row at `weekStart` (0 Sunday to 6 Saturday, 1
 * when not a whole number in that range). A month is named above the week its first day falls in,
 * and the range's own first month above the first week, unless the next month's name would start
 * within three weeks of it. `null` when either end does not read as a real date or `start` is
 * after `end`. Day numbers are UTC, so a day is the same on every server and every client.
 */
export function calendarHeatmapWeeks(
    start: string,
    end: string,
    weekStart = 1,
): CalendarHeatmapLayout | null {
    const from = ganttDayNumber(start);
    const to = ganttDayNumber(end);
    if (from === null || to === null || from > to) return null;
    const first = Number.isInteger(weekStart) && weekStart >= 0 && weekStart <= 6 ? weekStart : 1;
    const lead = (ganttWeekday(from) - first + 7) % 7;
    const pitch = HEATMAP_DAY_SIZE + HEATMAP_GAP;
    const days: CalendarHeatmapDay[] = [];
    const months: CalendarHeatmapMonth[] = [];
    for (let day = from; day <= to; day += 1) {
        const index = day - from;
        const column = Math.floor((index + lead) / 7);
        const row = (index + lead) % 7;
        const date = ganttDate(day);
        const x = HEATMAP_EDGE + column * pitch;
        days.push({
            date,
            index,
            column,
            row,
            weekday: ganttWeekday(day),
            x,
            y: HEATMAP_TOP + row * pitch,
        });
        if (index === 0 || date.endsWith('-01')) {
            const named = {
                column,
                month: Number(date.slice(5, 7)) - 1,
                year: Number(date.slice(0, 4)),
                x,
            };
            const previous = months[months.length - 1];
            if (previous !== undefined && named.column - previous.column < MONTH_ROOM) {
                // Only the range's own first month can stand this close to the next one.
                months[months.length - 1] = named;
            } else if (previous?.column !== named.column) {
                months.push(named);
            }
        }
    }
    const weeks = Math.floor((to - from + lead) / 7) + 1;
    return {
        days,
        weeks,
        months,
        weekdays: Array.from({ length: 7 }, (_, row) => (first + row) % 7),
        width: HEATMAP_EDGE + weeks * pitch,
        height: HEATMAP_TOP + 7 * pitch,
    };
}

/** One cell of a matrix heatmap as laid out. */
export interface MatrixHeatmapCell {
    /** Its place, row-major: `row * columns + column`. */
    index: number;
    row: number;
    column: number;
    x: number;
    y: number;
}

/** A matrix heatmap's layout. */
export interface MatrixHeatmapLayout {
    cells: MatrixHeatmapCell[];
    width: number;
    height: number;
}

/** A matrix heatmap's cells, `rows` by `columns`, row-major, and the drawing's size. */
export function matrixHeatmapCells(rows: number, columns: number): MatrixHeatmapLayout {
    const across = Math.max(0, Math.floor(rows));
    const down = Math.max(0, Math.floor(columns));
    const cells: MatrixHeatmapCell[] = [];
    for (let row = 0; row < across; row += 1) {
        for (let column = 0; column < down; column += 1) {
            cells.push({
                index: row * down + column,
                row,
                column,
                x: HEATMAP_EDGE + column * (HEATMAP_CELL_WIDTH + HEATMAP_GAP),
                y: HEATMAP_TOP + row * (HEATMAP_CELL_HEIGHT + HEATMAP_GAP),
            });
        }
    }
    return {
        cells,
        width: HEATMAP_EDGE + down * (HEATMAP_CELL_WIDTH + HEATMAP_GAP),
        height: HEATMAP_TOP + across * (HEATMAP_CELL_HEIGHT + HEATMAP_GAP),
    };
}

/**
 * Every how many columns a matrix names one, so that its names do not run into each other: the
 * longest name's width estimated from its characters (never measured, so a server and a client
 * agree) against a column's pitch.
 */
export function matrixHeatmapLabelEvery(labels: readonly string[], fontSize = 11): number {
    const longest = labels.reduce((most, label) => Math.max(most, label.length), 0);
    const width = longest * fontSize * 0.6 + 4;
    return Math.max(1, Math.ceil(width / (HEATMAP_CELL_WIDTH + HEATMAP_GAP)));
}

/** Where a matrix heatmap's keyboard is: a row and a column, from 0. */
export interface HeatmapPlace {
    row: number;
    column: number;
}

function press(event: ChartMarkKeyEvent): ChartMarkAction {
    return event.repeat ? { kind: 'held' } : { kind: 'press' };
}

/**
 * What a key does on a matrix heatmap, a grid that clamps on both axes (stage 25, H; "Keyboard
 * ends"): the arrows move a cell, ArrowLeft and ArrowRight in the reading direction (`rtl`), and stay
 * at an edge; Home and End go to the row's ends, and with Ctrl to the first and the last cell, the
 * numeric keypad's keys. A key at an edge still moves, to the cell it is on, so the caller can
 * prevent its default. Escape lets go of the cell it holds; Enter or Space presses it, once however
 * long it is held (a repeat is `held`). `index` is the held cell, row-major, `-1` for none, from
 * which every key starts at the first cell. An arrow with Ctrl, and any key with Alt or Meta, is
 * the browser's (`null`), and so is any key on an empty grid and Escape with nothing held.
 */
export function heatmapKeyAction(
    event: ChartMarkKeyEvent,
    index: number,
    grid: { rows: number; columns: number },
    rtl = false,
): ChartMarkAction | null {
    const { rows, columns } = grid;
    const count = rows * columns;
    if (count <= 0 || event.altKey || event.metaKey) return null;
    const held = index >= 0 && index < count ? index : -1;
    const at = held === -1 ? 0 : held;
    const row = Math.floor(at / columns);
    const column = at % columns;
    const move = (r: number, c: number): ChartMarkAction => ({
        kind: 'move',
        index: Math.max(0, Math.min(rows - 1, r)) * columns + Math.max(0, Math.min(columns - 1, c)),
    });
    const ahead = rtl ? 'ArrowLeft' : 'ArrowRight';
    if (event.ctrlKey) {
        if (event.key === 'Home') return move(0, 0);
        if (event.key === 'End') return move(rows - 1, columns - 1);
        return null;
    }
    switch (event.key) {
        case 'ArrowUp':
            return move(row - 1, column);
        case 'ArrowDown':
            return move(row + 1, column);
        case 'ArrowLeft':
        case 'ArrowRight':
            return move(row, column + (event.key === ahead ? 1 : -1));
        case 'Home':
            return move(row, 0);
        case 'End':
            return move(row, columns - 1);
        case 'Escape':
            return held === -1 ? null : { kind: 'release' };
        case 'Enter':
        case ' ':
            return held === -1 ? null : press(event);
        default:
            return null;
    }
}

/**
 * What a key does on a calendar heatmap, a grid of weeks by weekdays that clamps on both axes
 * (stage 25, H; "Keyboard ends"): ArrowUp and ArrowDown move a day within its week and stay at the
 * week's first and last row; ArrowLeft and ArrowRight move a week in the reading direction (`rtl`)
 * and stay where the next week has no such day; PageUp and PageDown move to the same date a month
 * before or after, the month's last day when it is shorter, and to the range's first or last day
 * past it; Home and End go to the range's first and last day. A key at an end still moves, to the
 * day it is on. Escape, Enter and Space as on the matrix (`heatmapKeyAction`). `index` is the held
 * day's place in the range, `-1` for none, from which every key starts at the last day. Any key
 * with Alt, Ctrl or Meta is the browser's (`null`).
 */
export function calendarHeatmapKeyAction(
    event: ChartMarkKeyEvent,
    index: number,
    layout: CalendarHeatmapLayout,
    rtl = false,
): ChartMarkAction | null {
    const count = layout.days.length;
    if (count <= 0 || event.altKey || event.ctrlKey || event.metaKey) return null;
    const held = index >= 0 && index < count ? index : -1;
    const at = held === -1 ? count - 1 : held;
    const day = layout.days[at]!;
    const move = (next: number): ChartMarkAction => ({ kind: 'move', index: next });
    const ahead = rtl ? 'ArrowLeft' : 'ArrowRight';
    switch (event.key) {
        case 'ArrowUp':
            return move(day.row > 0 && at > 0 ? at - 1 : at);
        case 'ArrowDown':
            return move(day.row < 6 && at < count - 1 ? at + 1 : at);
        case 'ArrowLeft':
        case 'ArrowRight': {
            const next = at + (event.key === ahead ? 7 : -7);
            return move(next >= 0 && next < count ? next : at);
        }
        case 'PageUp':
        case 'PageDown': {
            const year = Number(day.date.slice(0, 4));
            const month = Number(day.date.slice(5, 7)) - 1 + (event.key === 'PageDown' ? 1 : -1);
            const date = Number(day.date.slice(8, 10));
            const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
            // `Date.UTC` carries a month past either end of the year into the next or the last.
            const target = Math.round(Date.UTC(year, month, Math.min(date, length)) / 86_400_000);
            const first = ganttDayNumber(layout.days[0]!.date)!;
            return move(Math.max(0, Math.min(count - 1, target - first)));
        }
        case 'Home':
            return move(0);
        case 'End':
            return move(count - 1);
        case 'Escape':
            return held === -1 ? null : { kind: 'release' };
        case 'Enter':
        case ' ':
            return held === -1 ? null : press(event);
        default:
            return null;
    }
}
