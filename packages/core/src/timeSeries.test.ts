import { describe, expect, it } from 'vitest';
import {
    formatTimePoint,
    formatTimeTick,
    isolatedPoints,
    nearestIndex,
    timeTicks,
} from './timeSeries';

const BERLIN = 'Europe/Berlin';
/** A wall-clock time in Berlin as epoch ms, written as an offset so the test reads plainly. */
const at = (iso: string) => Date.parse(iso);
/** The wall-clock text of an instant in Berlin, `YYYY-MM-DD HH:mm`. */
const wall = (ms: number) =>
    new Intl.DateTimeFormat('sv-SE', {
        timeZone: BERLIN,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).format(ms);

describe('timeTicks', () => {
    it('picks 3-hour ticks on the hour over a working day', () => {
        const { ticks, step } = timeTicks(
            at('2026-12-09T06:00+01:00'),
            at('2026-12-09T22:00+01:00'),
            {
                timeZone: BERLIN,
            },
        );
        expect(step).toBe('3h');
        expect(ticks.map(wall)).toEqual([
            '2026-12-09 06:00',
            '2026-12-09 09:00',
            '2026-12-09 12:00',
            '2026-12-09 15:00',
            '2026-12-09 18:00',
            '2026-12-09 21:00',
        ]);
    });

    it('picks months on the first over ninety days', () => {
        const { ticks, step } = timeTicks(
            at('2026-09-10T00:00+02:00'),
            at('2026-12-09T00:00+01:00'),
            {
                timeZone: BERLIN,
            },
        );
        expect(step).toBe('month');
        expect(ticks.map(wall)).toEqual([
            '2026-10-01 00:00',
            '2026-11-01 00:00',
            '2026-12-01 00:00',
        ]);
    });

    it('keeps 6-hour ticks on the wall clock across the end of summer time', () => {
        // 25 October 2026 has 25 hours in Berlin: 00:00 to 06:00 is seven hours long.
        const { ticks, step } = timeTicks(
            at('2026-10-25T00:00+02:00'),
            at('2026-10-26T00:00+01:00'),
            {
                timeZone: BERLIN,
            },
        );
        expect(step).toBe('6h');
        expect(ticks.map(wall)).toEqual([
            '2026-10-25 00:00',
            '2026-10-25 06:00',
            '2026-10-25 12:00',
            '2026-10-25 18:00',
            '2026-10-26 00:00',
        ]);
        expect(ticks[1]! - ticks[0]!).toBe(7 * 3_600_000);
    });

    it('aligns to the zone it is given, not to UTC', () => {
        const { ticks } = timeTicks(at('2026-12-09T06:00+01:00'), at('2026-12-09T22:00+01:00'), {
            timeZone: 'UTC',
        });
        // 05:00 UTC to 21:00 UTC: the first tick on a 3-hour boundary of UTC is 06:00 UTC.
        expect(ticks[0]).toBe(at('2026-12-09T06:00Z'));
    });

    it('takes a target count', () => {
        const day = [at('2026-12-09T06:00+01:00'), at('2026-12-09T22:00+01:00')] as const;
        expect(timeTicks(...day, { timeZone: BERLIN, target: 3 }).step).toBe('6h');
        expect(timeTicks(...day, { timeZone: BERLIN, target: 20 }).step).toBe('hour');
    });

    it('steps by minutes over an hour', () => {
        const { ticks, step } = timeTicks(
            at('2026-12-09T14:00+01:00'),
            at('2026-12-09T15:00+01:00'),
            {
                timeZone: BERLIN,
            },
        );
        expect(step).toBe('15m');
        expect(ticks.map(wall).map((text) => text.slice(11))).toEqual([
            '14:00',
            '14:15',
            '14:30',
            '14:45',
            '15:00',
        ]);
    });

    it('starts weeks on a Monday', () => {
        const { ticks, step } = timeTicks(
            at('2026-11-01T00:00+01:00'),
            at('2026-12-09T00:00+01:00'),
            {
                timeZone: BERLIN,
            },
        );
        expect(step).toBe('week');
        expect(ticks.map(wall).map((text) => text.slice(0, 10))).toEqual([
            '2026-11-02',
            '2026-11-09',
            '2026-11-16',
            '2026-11-23',
            '2026-11-30',
            '2026-12-07',
        ]);
    });

    it('answers nothing for an empty or reversed window', () => {
        expect(timeTicks(10, 5).ticks).toEqual([]);
        expect(timeTicks(Number.NaN, 5).ticks).toEqual([]);
    });
});

describe('formatTimeTick', () => {
    const ms = at('2026-12-07T06:00+01:00');
    it('prints hours for a step under a day', () => {
        expect(formatTimeTick(ms, '3h', { locale: 'en-GB', timeZone: BERLIN })).toBe('06:00');
    });
    it('prints a day for a day step', () => {
        expect(formatTimeTick(ms, 'day', { locale: 'en-GB', timeZone: BERLIN })).toBe('7 Dec');
    });
    it('prints a month for a month step', () => {
        expect(formatTimeTick(ms, 'month', { locale: 'en-GB', timeZone: BERLIN })).toBe('Dec 2026');
    });
    it('prints a year for a year step', () => {
        expect(formatTimeTick(ms, 'year', { locale: 'en-GB', timeZone: BERLIN })).toBe('2026');
    });
});

describe('formatTimePoint', () => {
    it('prints the weekday, the day and the time', () => {
        const ms = at('2026-12-09T15:00+01:00');
        expect(formatTimePoint(ms, { locale: 'en-GB', timeZone: BERLIN })).toBe('Wed 9 Dec, 15:00');
    });
});

describe('isolatedPoints', () => {
    it('marks a value with a gap or an end on both sides', () => {
        expect(isolatedPoints([null, 3, null, 1, 2])).toEqual([false, true, false, false, false]);
    });
    it('marks a lone value at either end', () => {
        expect(isolatedPoints([4, null, 5])).toEqual([true, false, true]);
        expect(isolatedPoints([7])).toEqual([true]);
    });
});

describe('nearestIndex', () => {
    const stamps = [0, 10, 20, 30];
    it('picks the closer neighbour', () => {
        expect(nearestIndex(stamps, 14)).toBe(1);
        expect(nearestIndex(stamps, 16)).toBe(2);
    });
    it('clamps at the ends', () => {
        expect(nearestIndex(stamps, -50)).toBe(0);
        expect(nearestIndex(stamps, 99)).toBe(3);
    });
    it('answers -1 for no timestamps', () => {
        expect(nearestIndex([], 5)).toBe(-1);
    });
});
