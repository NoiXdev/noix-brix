import { describe, expect, it } from 'vitest';
import {
    HEATMAP_EDGE,
    HEATMAP_TOP,
    calendarHeatmapKeyAction,
    calendarHeatmapWeeks,
    heatmapKeyAction,
    heatmapStep,
    heatmapStepRange,
    heatmapSteps,
    matrixHeatmapCells,
    matrixHeatmapLabelEvery,
} from './heatmap';

describe('heatmapSteps', () => {
    it('splits the largest value into four equal ranges, zero apart', () => {
        const scale = heatmapSteps([0, 3, 9, null, 5]);
        expect(scale).toEqual({ max: 9, bounds: [2.25, 4.5, 6.75, 9], integers: true });
        expect([0, 1, 2, 3, 5, 6, 7, 9].map((value) => heatmapStep(value, scale))).toEqual([
            0, 1, 1, 2, 3, 3, 4, 4,
        ]);
    });

    it("takes the caller's three rising thresholds as inclusive upper bounds", () => {
        const scale = heatmapSteps([1, 9], [2, 4, 6]);
        expect(scale.bounds).toEqual([2, 4, 6, 9]);
        expect([2, 3, 4, 6, 7].map((value) => heatmapStep(value, scale))).toEqual([1, 2, 2, 3, 4]);
    });

    it('falls back to equal ranges for thresholds that are not three rising numbers above 0', () => {
        for (const thresholds of [
            [2, 4],
            [4, 2, 6],
            [0, 2, 4],
            [2, 4, Number.NaN],
            [2, 4, 6, 8],
        ]) {
            expect(heatmapSteps([8], thresholds).bounds, String(thresholds)).toEqual([2, 4, 6, 8]);
        }
    });

    it('keeps the last bound at the thresholds when every value is under them', () => {
        expect(heatmapSteps([3], [2, 4, 6]).bounds).toEqual([2, 4, 6, 6]);
    });

    it('reads null, NaN and infinities as no data and zero and under as zero', () => {
        const scale = heatmapSteps([4, Number.NaN, Number.POSITIVE_INFINITY, -2]);
        expect(scale.max).toBe(4);
        for (const value of [null, undefined, Number.NaN, Number.NEGATIVE_INFINITY]) {
            expect(heatmapStep(value, scale)).toBe(-1);
        }
        expect(heatmapStep(-2, scale)).toBe(0);
        expect(heatmapStep(0, scale)).toBe(0);
    });

    it('draws every value at zero when nothing is above it', () => {
        const scale = heatmapSteps([0, 0, null]);
        expect(scale.max).toBe(0);
        expect(heatmapStep(0, scale)).toBe(0);
    });
});

describe('heatmapStepRange', () => {
    it('writes whole numbers for whole values: 5 to 6 of 9', () => {
        const scale = heatmapSteps([9]);
        expect([1, 2, 3, 4].map((step) => heatmapStepRange(step, scale))).toEqual([
            { from: 1, to: 2 },
            { from: 3, to: 4 },
            { from: 5, to: 6 },
            { from: 7, to: 9 },
        ]);
        expect(heatmapStepRange(3, heatmapSteps([9], [2, 4, 6]))).toEqual({ from: 5, to: 6 });
    });

    it('never reads past the largest value, where the thresholds stand above the data', () => {
        const scale = heatmapSteps([1, 0], [2, 4, 6]);
        expect(heatmapStepRange(1, scale)).toEqual({ from: 1, to: 1 });
        expect(heatmapStepRange(1, heatmapSteps([0.5], [2, 4, 6]))).toEqual({ from: 0, to: 0.5 });
    });

    it('writes the bounds themselves for values that are not whole', () => {
        expect(heatmapStepRange(2, heatmapSteps([1.5, 4]))).toEqual({ from: 1, to: 2 });
        expect(heatmapStepRange(1, heatmapSteps([0.5, 2]))).toEqual({ from: 0, to: 0.5 });
    });

    it('has no range for zero, no data or a step past four', () => {
        const scale = heatmapSteps([9]);
        for (const step of [-1, 0, 5, 1.5]) expect(heatmapStepRange(step, scale)).toBeNull();
    });
});

describe('calendarHeatmapWeeks', () => {
    it('lays the days out in weeks from the week start, a Monday by default', () => {
        // 2026-12-02 is a Wednesday.
        const layout = calendarHeatmapWeeks('2026-12-02', '2026-12-14')!;
        expect(layout.days).toHaveLength(13);
        expect(layout.weeks).toBe(3);
        expect(layout.weekdays).toEqual([1, 2, 3, 4, 5, 6, 0]);
        expect(layout.days[0]).toMatchObject({ date: '2026-12-02', column: 0, row: 2 });
        expect(layout.days[0]!.x).toBe(HEATMAP_EDGE);
        expect(layout.days[0]!.y).toBe(HEATMAP_TOP + 2 * 15);
        expect(layout.days[5]).toMatchObject({ date: '2026-12-07', column: 1, row: 0 });
        expect(layout.days[12]).toMatchObject({ date: '2026-12-14', column: 2, row: 0 });
        expect(layout.width).toBe(HEATMAP_EDGE + 3 * 15);
        expect(layout.height).toBe(HEATMAP_TOP + 7 * 15);
    });

    it('starts the week on the day it is given, and on Monday for anything else', () => {
        const sunday = calendarHeatmapWeeks('2026-12-06', '2026-12-06', 0)!;
        expect(sunday.days[0]!.row).toBe(0);
        expect(sunday.weekdays[0]).toBe(0);
        for (const weekStart of [7, -1, 1.5]) {
            expect(calendarHeatmapWeeks('2026-12-07', '2026-12-07', weekStart)!.days[0]!.row).toBe(
                0,
            );
        }
    });

    it('names a month above the week its first day falls in, and the first month first', () => {
        const layout = calendarHeatmapWeeks('2026-07-01', '2026-12-22')!;
        expect(layout.months.map((month) => month.month)).toEqual([6, 7, 8, 9, 10, 11]);
        expect(layout.months[0]!.column).toBe(0);
        for (const month of layout.months) {
            const first = layout.days.find(
                (day) => day.date === `2026-${String(month.month + 1).padStart(2, '0')}-01`,
            );
            expect(month.column).toBe(first!.column);
        }
    });

    it("leaves the range's first month unnamed when the next one starts within three weeks", () => {
        const layout = calendarHeatmapWeeks('2026-07-20', '2026-09-30')!;
        expect(layout.months.map((month) => month.month)).toEqual([7, 8]);
    });

    it('is null for a date that is not real, or a start after the end', () => {
        expect(calendarHeatmapWeeks('2026-02-30', '2026-03-01')).toBeNull();
        expect(calendarHeatmapWeeks('soon', '2026-03-01')).toBeNull();
        expect(calendarHeatmapWeeks('2026-03-02', '2026-03-01')).toBeNull();
    });
});

describe('matrixHeatmapCells', () => {
    it('lays the cells out row-major', () => {
        const layout = matrixHeatmapCells(2, 3);
        expect(layout.cells.map((cell) => [cell.index, cell.row, cell.column])).toEqual([
            [0, 0, 0],
            [1, 0, 1],
            [2, 0, 2],
            [3, 1, 0],
            [4, 1, 1],
            [5, 1, 2],
        ]);
        expect(layout.cells[4]).toMatchObject({ x: HEATMAP_EDGE + 37, y: HEATMAP_TOP + 29 });
        expect(layout).toMatchObject({
            width: HEATMAP_EDGE + 3 * 37,
            height: HEATMAP_TOP + 2 * 29,
        });
    });

    it('names every column whose names fit, and every second or third when they do not', () => {
        expect(matrixHeatmapLabelEvery(['08', '09', '10'])).toBe(1);
        expect(matrixHeatmapLabelEvery(['Wheels', 'Rear'])).toBe(2);
        expect(matrixHeatmapLabelEvery(['Front wheel', 'Rear'])).toBe(3);
        expect(matrixHeatmapLabelEvery([])).toBe(1);
    });
});

const key = (k: string, more: Record<string, boolean> = {}) => ({ key: k, ...more });

describe('heatmapKeyAction', () => {
    const grid = { rows: 3, columns: 4 };

    it('moves a cell with the arrows and clamps at every edge', () => {
        expect(heatmapKeyAction(key('ArrowRight'), 5, grid)).toEqual({ kind: 'move', index: 6 });
        expect(heatmapKeyAction(key('ArrowDown'), 5, grid)).toEqual({ kind: 'move', index: 9 });
        expect(heatmapKeyAction(key('ArrowRight'), 7, grid)).toEqual({ kind: 'move', index: 7 });
        expect(heatmapKeyAction(key('ArrowLeft'), 4, grid)).toEqual({ kind: 'move', index: 4 });
        expect(heatmapKeyAction(key('ArrowUp'), 1, grid)).toEqual({ kind: 'move', index: 1 });
        expect(heatmapKeyAction(key('ArrowDown'), 9, grid)).toEqual({ kind: 'move', index: 9 });
    });

    it('moves ArrowLeft and ArrowRight in the reading direction', () => {
        expect(heatmapKeyAction(key('ArrowLeft'), 5, grid, true)).toEqual({
            kind: 'move',
            index: 6,
        });
        expect(heatmapKeyAction(key('ArrowRight'), 5, grid, true)).toEqual({
            kind: 'move',
            index: 4,
        });
    });

    it("goes to the row's ends with Home and End, and with Ctrl to the first and last cell", () => {
        expect(heatmapKeyAction(key('Home'), 6, grid)).toEqual({ kind: 'move', index: 4 });
        expect(heatmapKeyAction(key('End'), 4, grid)).toEqual({ kind: 'move', index: 7 });
        expect(heatmapKeyAction(key('Home', { ctrlKey: true }), 6, grid)).toEqual({
            kind: 'move',
            index: 0,
        });
        expect(heatmapKeyAction(key('End', { ctrlKey: true }), 6, grid)).toEqual({
            kind: 'move',
            index: 11,
        });
    });

    it('leaves an arrow with Ctrl, and any key with Alt or Meta, to the browser', () => {
        expect(heatmapKeyAction(key('ArrowRight', { ctrlKey: true }), 5, grid)).toBeNull();
        expect(heatmapKeyAction(key('Home', { altKey: true }), 5, grid)).toBeNull();
        expect(heatmapKeyAction(key('End', { metaKey: true }), 5, grid)).toBeNull();
        expect(heatmapKeyAction(key('ArrowUp'), 0, { rows: 0, columns: 4 })).toBeNull();
    });

    it('lets go with Escape and presses once with Enter or Space', () => {
        expect(heatmapKeyAction(key('Escape'), 2, grid)).toEqual({ kind: 'release' });
        expect(heatmapKeyAction(key('Escape'), -1, grid)).toBeNull();
        expect(heatmapKeyAction(key('Enter'), 2, grid)).toEqual({ kind: 'press' });
        expect(heatmapKeyAction(key(' '), 2, grid)).toEqual({ kind: 'press' });
        expect(heatmapKeyAction(key('Enter', { repeat: true }), 2, grid)).toEqual({
            kind: 'held',
        });
        expect(heatmapKeyAction(key('Enter'), -1, grid)).toBeNull();
    });
});

describe('calendarHeatmapKeyAction', () => {
    // From Wednesday 2 December to Thursday 14 January: the first week starts on its third row and
    // the last week ends on its fourth.
    const layout = calendarHeatmapWeeks('2026-12-02', '2027-01-14')!;
    const at = (date: string) => layout.days.findIndex((day) => day.date === date);
    const moved = (k: string, from: string, more: Record<string, boolean> = {}, rtl = false) => {
        const action = calendarHeatmapKeyAction(key(k, more), at(from), layout, rtl);
        return action?.kind === 'move' ? layout.days[action.index]!.date : action;
    };

    it('moves a day with ArrowUp and ArrowDown and stays at the ends of a week', () => {
        expect(moved('ArrowDown', '2026-12-09')).toBe('2026-12-10');
        expect(moved('ArrowUp', '2026-12-09')).toBe('2026-12-08');
        expect(moved('ArrowDown', '2026-12-13')).toBe('2026-12-13');
        expect(moved('ArrowUp', '2026-12-14')).toBe('2026-12-14');
        expect(moved('ArrowUp', '2026-12-02')).toBe('2026-12-02');
        expect(moved('ArrowDown', '2027-01-14')).toBe('2027-01-14');
    });

    it('moves a week with ArrowLeft and ArrowRight, in the reading direction', () => {
        expect(moved('ArrowRight', '2026-12-09')).toBe('2026-12-16');
        expect(moved('ArrowLeft', '2026-12-09')).toBe('2026-12-02');
        expect(moved('ArrowLeft', '2026-12-09', {}, true)).toBe('2026-12-16');
        // No Tuesday before the range's first week, and no Friday in its last.
        expect(moved('ArrowLeft', '2026-12-08')).toBe('2026-12-08');
        expect(moved('ArrowRight', '2027-01-08')).toBe('2027-01-08');
    });

    it("moves a month with PageUp and PageDown, to the shorter month's end and the range's", () => {
        expect(moved('PageDown', '2026-12-10')).toBe('2027-01-10');
        expect(moved('PageUp', '2027-01-10')).toBe('2026-12-10');
        expect(moved('PageDown', '2026-12-31')).toBe('2027-01-14');
        expect(moved('PageUp', '2027-01-01')).toBe('2026-12-02');
        const leap = calendarHeatmapWeeks('2028-01-01', '2028-03-31')!;
        const press = calendarHeatmapKeyAction(key('PageDown'), 30, leap);
        expect(press?.kind === 'move' && leap.days[press.index]!.date).toBe('2028-02-29');
    });

    it('goes to the first and the last day with Home and End', () => {
        expect(moved('Home', '2026-12-20')).toBe('2026-12-02');
        expect(moved('End', '2026-12-20')).toBe('2027-01-14');
    });

    it('starts at the last day when nothing is held, and leaves modifiers to the browser', () => {
        const action = calendarHeatmapKeyAction(key('ArrowUp'), -1, layout);
        expect(action).toEqual({ kind: 'move', index: layout.days.length - 2 });
        for (const more of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }] as Record<
            string,
            boolean
        >[]) {
            expect(moved('Home', '2026-12-20', more)).toBeNull();
        }
    });

    it('lets go with Escape and presses once with Enter or Space', () => {
        expect(moved('Escape', '2026-12-20')).toEqual({ kind: 'release' });
        expect(moved('Enter', '2026-12-20')).toEqual({ kind: 'press' });
        expect(moved(' ', '2026-12-20', { repeat: true })).toEqual({ kind: 'held' });
        expect(calendarHeatmapKeyAction(key('Escape'), -1, layout)).toBeNull();
    });
});
