import { describe, expect, it } from 'vitest';
import { funnelChartLayout, funnelRows } from './funnelChart';

const STEPS = [{ value: 220 }, { value: 164 }, { value: 151 }, { value: 147 }, { value: 139 }];

describe('funnelRows', () => {
    it('gives each step its share of the step before and of the first', () => {
        const rows = funnelRows(STEPS);
        expect(rows.map((row) => row.ofPrevious)).toEqual([null, 745, 921, 974, 946]);
        expect(rows.map((row) => row.ofFirst)).toEqual([1000, 745, 686, 668, 632]);
        expect(rows.map((row) => row.ofPreviousWhole)).toEqual([null, 750, 920, 970, 950]);
        expect(rows.some((row) => row.larger)).toBe(false);
    });

    it('says a step larger than the one before, and counts a bad value as 0', () => {
        const rows = funnelRows([
            { value: 10 },
            { value: 12 },
            { value: Number.NaN },
            { value: 4 },
        ]);
        expect(rows[1]!.larger).toBe(true);
        expect(rows[2]!.value).toBe(0);
        expect(rows[3]!.ofPrevious).toBeNull();
        expect(rows[3]!.ofPreviousWhole).toBeNull();
        expect(funnelRows([{ value: 0 }, { value: 3 }])[1]!.ofFirst).toBeNull();
    });

    it("rounds the row's share once, from the ratio, not from the tenth", () => {
        const rows = funnelRows([{ value: 10000 }, { value: 9246 }]);
        expect(rows[1]!.ofPrevious).toBe(925);
        expect(rows[1]!.ofPreviousWhole).toBe(920);
    });

    it('counts a first step of 0, giving no share of it', () => {
        const rows = funnelRows([{ value: 0 }, { value: 3 }]);
        expect(rows[1]).toMatchObject({ ofPrevious: null, ofPreviousWhole: null, ofFirst: null });
        expect(rows[1]!.larger).toBe(true);
    });
});

describe('funnelChartLayout', () => {
    it('centres each bar, as wide as its share of the largest step', () => {
        const marks = funnelChartLayout(funnelRows(STEPS));
        expect(marks[0]).toEqual({ width: 100, start: 0, drop: null });
        expect(marks[1]!.width).toBeCloseTo((164 / 220) * 100, 1);
        expect(marks[1]!.start * 2 + marks[1]!.width).toBeCloseTo(100, 1);
    });

    it('clips each band from the bar before down to its own', () => {
        const marks = funnelChartLayout(funnelRows(STEPS));
        const [first, second] = marks;
        expect(second!.drop).toMatch(/^polygon\(0% 0, 100% 0, 87\.2\d% 100%, /);
        expect(second!.drop!.endsWith(`, ${second!.start}% 100%)`)).toBe(true);
        const third = marks[2]!;
        expect(third.drop).toContain(`${second!.start}% 0`);
        expect(first!.drop).toBeNull();
    });

    it('scales by the largest step when a later step is larger, and draws nothing for 0', () => {
        const marks = funnelChartLayout(funnelRows([{ value: 5 }, { value: 10 }]));
        expect(marks.map((mark) => mark.width)).toEqual([50, 100]);
        const empty = funnelChartLayout(funnelRows([{ value: 0 }]));
        expect(empty[0]).toMatchObject({ width: 0, start: 50 });
    });
});
