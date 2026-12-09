import { describe, expect, it } from 'vitest';
import {
    formatTimePoint,
    formatTimeTick,
    formatTimeTicks,
    formatTimeWindow,
    isolatedPoints,
    nearestIndex,
    spansDays,
    thresholdRange,
    timeTicks,
    timeWindow,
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
    it('prints the day without the weekday, or the time alone, when asked', () => {
        const ms = at('2026-12-09T15:00+01:00');
        const options = { locale: 'en-GB', timeZone: BERLIN };
        expect(formatTimePoint(ms, { ...options, date: 'day' })).toBe('9 Dec, 15:00');
        expect(formatTimePoint(ms, { ...options, date: 'none' })).toBe('15:00');
        expect(formatTimePoint(ms, { ...options, date: 'weekday' })).toBe('Wed 9 Dec, 15:00');
    });
    it("writes the date of the zone it is given, not of UTC's", () => {
        // 23:30 UTC on the 9th is already the 10th in Berlin.
        const ms = Date.parse('2026-12-09T23:30Z');
        expect(formatTimePoint(ms, { locale: 'en-GB', timeZone: BERLIN, date: 'day' })).toBe(
            '10 Dec, 00:30',
        );
        expect(formatTimePoint(ms, { locale: 'en-GB', timeZone: 'UTC', date: 'day' })).toBe(
            '9 Dec, 23:30',
        );
    });
});

describe('spansDays', () => {
    it('answers whether two instants fall on different days of the zone', () => {
        const evening = Date.parse('2026-12-09T22:30Z');
        const later = Date.parse('2026-12-09T23:30Z');
        expect(spansDays(evening, later, { timeZone: 'UTC' })).toBe(false);
        expect(spansDays(evening, later, { timeZone: BERLIN })).toBe(true);
    });
    it('holds a whole day of summer time ending as one day', () => {
        // 25 October 2026 has 25 hours in Berlin.
        expect(
            spansDays(at('2026-10-25T00:00+02:00'), at('2026-10-25T23:59+01:00'), {
                timeZone: BERLIN,
            }),
        ).toBe(false);
    });
});

describe('formatTimeTicks', () => {
    const options = { locale: 'en-GB', timeZone: BERLIN };
    it('writes times alone over a window inside one day', () => {
        const min = at('2026-12-09T06:00+01:00');
        const max = at('2026-12-09T22:00+01:00');
        const { ticks, step } = timeTicks(min, max, { timeZone: BERLIN });
        expect(formatTimeTicks(ticks, step, { ...options, window: [min, max] })).toEqual([
            '06:00',
            '09:00',
            '12:00',
            '15:00',
            '18:00',
            '21:00',
        ]);
    });
    it('dates the first tick of each day over a window across days', () => {
        const min = at('2026-12-09T00:00+01:00');
        const max = at('2026-12-11T00:00+01:00');
        const { ticks, step } = timeTicks(min, max, { timeZone: BERLIN });
        expect(step).toBe('12h');
        expect(formatTimeTicks(ticks, step, { ...options, window: [min, max] })).toEqual([
            '9 Dec, 00:00',
            '12:00',
            '10 Dec, 00:00',
            '12:00',
            '11 Dec, 00:00',
        ]);
    });
    it('dates the first tick even when the window starts after midnight', () => {
        const min = at('2026-12-09T14:00+01:00');
        const max = at('2026-12-10T14:00+01:00');
        const { ticks, step } = timeTicks(min, max, { timeZone: BERLIN });
        expect(step).toBe('6h');
        expect(formatTimeTicks(ticks, step, { ...options, window: [min, max] })).toEqual([
            '9 Dec, 18:00',
            '10 Dec, 00:00',
            '06:00',
            '12:00',
        ]);
    });
    it('marks the day change across the night summer time ends', () => {
        const min = at('2026-10-24T22:00+02:00');
        const max = at('2026-10-25T03:00+01:00');
        const { ticks, step } = timeTicks(min, max, { timeZone: BERLIN });
        expect(step).toBe('hour');
        const text = formatTimeTicks(ticks, step, { ...options, window: [min, max] });
        expect(text[0]).toBe('24 Oct, 22:00');
        expect(text[1]).toBe('23:00');
        expect(text[2]).toBe('25 Oct, 00:00');
        expect(text.slice(3)).not.toContain('25 Oct, 02:00');
    });
    it('marks the day change across the night summer time starts', () => {
        const min = at('2026-03-28T21:00+01:00');
        const max = at('2026-03-29T04:00+02:00');
        const { ticks, step } = timeTicks(min, max, { timeZone: BERLIN });
        const text = formatTimeTicks(ticks, step, { ...options, window: [min, max] });
        expect(text.filter((entry) => entry.includes('Mar'))).toEqual([text[0], '29 Mar, 00:00']);
    });
    it('leaves a day step as it is', () => {
        const min = at('2026-12-01T00:00+01:00');
        const max = at('2026-12-06T00:00+01:00');
        const { ticks, step } = timeTicks(min, max, { timeZone: BERLIN });
        expect(step).toBe('day');
        expect(formatTimeTicks(ticks, step, { ...options, window: [min, max] })[0]).toBe('1 Dec');
    });
});

describe('formatTimeWindow', () => {
    const options = { locale: 'en-GB', timeZone: BERLIN };
    it('writes the ends as times inside one day', () => {
        const min = at('2026-12-09T06:00+01:00');
        const max = at('2026-12-09T22:00+01:00');
        expect(formatTimeWindow(min, max, '3h', options)).toEqual({ start: '06:00', end: '22:00' });
    });
    it('writes the ends with their dates across days', () => {
        const min = at('2026-12-08T14:32+01:00');
        const max = at('2026-12-09T14:32+01:00');
        expect(formatTimeWindow(min, max, '6h', options)).toEqual({
            start: '8 Dec, 14:32',
            end: '9 Dec, 14:32',
        });
    });
    it('reads the day in the zone, not in UTC', () => {
        // Inside one day in UTC, across midnight in Berlin.
        const min = Date.parse('2026-12-09T20:00Z');
        const max = Date.parse('2026-12-09T23:30Z');
        expect(formatTimeWindow(min, max, 'hour', { locale: 'en-GB', timeZone: 'UTC' })).toEqual({
            start: '20:00',
            end: '23:30',
        });
        expect(formatTimeWindow(min, max, 'hour', options)).toEqual({
            start: '9 Dec, 21:00',
            end: '10 Dec, 00:30',
        });
    });
    it('keeps the tick text for a step of a day or more', () => {
        const min = at('2026-12-01T00:00+01:00');
        const max = at('2026-12-06T00:00+01:00');
        expect(formatTimeWindow(min, max, 'day', options)).toEqual({
            start: '1 Dec',
            end: '6 Dec',
        });
    });
});

describe('timeWindow', () => {
    it('spans the first and the last timestamp', () => {
        expect(timeWindow([10, 20, 40])).toEqual({ min: 10, max: 40 });
    });
    it('gives one timestamp half a minute on either side', () => {
        expect(timeWindow([60_000])).toEqual({ min: 30_000, max: 90_000 });
        expect(timeWindow([5, 5])).toEqual({ min: 5 - 30_000, max: 5 + 30_000 });
    });
    it('answers null for no timestamps', () => {
        expect(timeWindow([])).toBeNull();
    });
});

describe('thresholdRange', () => {
    it('leaves the automatic range alone without thresholds', () => {
        expect(thresholdRange([1, 5, 10], [])).toEqual({});
    });
    it('runs a third of the range past a threshold above the data', () => {
        // The picture: data from 0 to 10 and a capacity of 12 give an axis to 16.
        expect(thresholdRange([0, 4, 10], [12])).toEqual({ suggestedMin: 12, suggestedMax: 16 });
    });
    it('runs a third of the range past a threshold below the data', () => {
        expect(thresholdRange([-2, 4, 10], [-8])).toEqual({
            suggestedMin: -14,
            suggestedMax: -8,
        });
    });
    it('does not take an axis of values at or above zero below zero', () => {
        expect(thresholdRange([3, 8, 10], [1])).toEqual({ suggestedMin: 0, suggestedMax: 1 });
    });
    it('only asks for a threshold inside the data to be on the axis', () => {
        expect(thresholdRange([0, 10], [5])).toEqual({ suggestedMin: 5, suggestedMax: 5 });
    });
    it('ignores gaps, and reads the thresholds alone without values', () => {
        expect(thresholdRange([null, null], [6])).toEqual({ suggestedMin: 4, suggestedMax: 8 });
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
