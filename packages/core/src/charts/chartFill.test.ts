import { describe, expect, it } from 'vitest';
import { chartFillFloor } from '../index';

describe('chartFillFloor', () => {
    const floors = (minHeight: number) => {
        const floor = chartFillFloor(minHeight);
        return floor && [floor.box.minHeight, floor.plot.minHeight];
    };

    it('leaves the plot what a legend row and a size key do not take, 96px at the most', () => {
        expect(floors(100)).toEqual(['100px', '28px']);
        expect(floors(130)).toEqual(['130px', '58px']);
        expect(floors(168)).toEqual(['168px', '96px']);
        expect(floors(400)).toEqual(['400px', '96px']);
        expect(floors(40)).toEqual(['40px', '0px']);
    });

    it('takes 0 as no floor', () => {
        expect(floors(0)).toEqual(['0px', '0px']);
    });

    it('keeps the classes for no value and for one that is no length', () => {
        for (const value of [undefined, Number.NaN, -1, Infinity, -Infinity, '100', null]) {
            expect(chartFillFloor(value as number | undefined)).toBeNull();
        }
    });
});
