import { describe, expect, it } from 'vitest';
import {
    addMonths,
    calendarGridKey,
    calendarMarks,
    calendarMonthOf,
    monthBand,
    monthGrid,
    readMonthMarks,
    type CalendarGridSpot,
} from './monthGrid';

const day = (d: string): CalendarGridSpot => ({ kind: 'day', day: d });
const week = (start: string): CalendarGridSpot => ({ kind: 'week', start });

describe('calendarMonthOf', () => {
    it('reads a month, a day and a date-time as their month', () => {
        expect(calendarMonthOf('2026-12')).toBe('2026-12');
        expect(calendarMonthOf('2026-12-09')).toBe('2026-12');
        expect(calendarMonthOf('2026-12-09T23:30:00Z')).toBe('2026-12');
    });

    it('refuses what is not a month', () => {
        expect(calendarMonthOf('2026-13')).toBeNull();
        expect(calendarMonthOf('2026-00')).toBeNull();
        expect(calendarMonthOf('2026-02-30')).toBeNull();
        expect(calendarMonthOf('December')).toBeNull();
        expect(calendarMonthOf(undefined)).toBeNull();
        expect(calendarMonthOf(202612)).toBeNull();
    });
});

describe('addMonths', () => {
    it('crosses a year either way', () => {
        expect(addMonths('2026-12', 1)).toBe('2027-01');
        expect(addMonths('2027-01', -1)).toBe('2026-12');
        expect(addMonths('2026-12', 12)).toBe('2027-12');
        expect(addMonths('2026-12', -25)).toBe('2024-11');
    });

    it('keeps a month it cannot read, and a step that is not a number', () => {
        expect(addMonths('nonsense', 1)).toBe('nonsense');
        expect(addMonths('2026-12', Number.NaN)).toBe('2026-12');
    });
});

describe('monthGrid', () => {
    it('draws six weeks from Monday whatever the month', () => {
        const weeks = monthGrid('2026-12', 1);
        expect(weeks).toHaveLength(6);
        expect(weeks[0]!.start).toBe('2026-11-30');
        expect(weeks[5]!.days[6]!.day).toBe('2027-01-10');
        expect(weeks.map((w) => w.week)).toEqual([49, 50, 51, 52, 53, 1]);
        // February 2027 starts on a Monday and fits four weeks; it still draws six.
        const february = monthGrid('2027-02', 1);
        expect(february[0]!.start).toBe('2027-02-01');
        expect(february).toHaveLength(6);
    });

    it('marks the days of the months either side as outside', () => {
        const days = monthGrid('2026-12', 1).flatMap((w) => w.days);
        expect(days[0]).toEqual({ day: '2026-11-30', outside: true, disabled: false });
        expect(days[1]).toEqual({ day: '2026-12-01', outside: false, disabled: false });
        expect(days.filter((d) => !d.outside)).toHaveLength(31);
    });

    it('starts the week on the day given, Sunday included', () => {
        const weeks = monthGrid('2026-12', 0);
        expect(weeks[0]!.start).toBe('2026-11-29');
        expect(weeks[0]!.days.map((d) => d.day.slice(8))).toEqual([
            '29',
            '30',
            '01',
            '02',
            '03',
            '04',
            '05',
        ]);
        // A Sunday week takes the ISO number of its Wednesday, which most of its days carry.
        expect(weeks[0]!.week).toBe(49);
        expect(monthGrid('2026-12', 6)[0]!.start).toBe('2026-11-28');
    });

    it('reads a week start that is not a day of the week as Monday', () => {
        expect(monthGrid('2026-12', 9)[0]!.start).toBe('2026-11-30');
        expect(monthGrid('2026-12', 1.5)[0]!.start).toBe('2026-11-30');
    });

    it('draws a leap February and a common one', () => {
        expect(
            monthGrid('2028-02', 1)
                .flatMap((w) => w.days)
                .filter((d) => !d.outside),
        ).toHaveLength(29);
        expect(
            monthGrid('2027-02', 1)
                .flatMap((w) => w.days)
                .filter((d) => !d.outside),
        ).toHaveLength(28);
        expect(
            monthGrid('2100-02', 1)
                .flatMap((w) => w.days)
                .filter((d) => !d.outside),
        ).toHaveLength(28);
        expect(
            monthGrid('2000-02', 1)
                .flatMap((w) => w.days)
                .filter((d) => !d.outside),
        ).toHaveLength(29);
    });

    it('numbers the 53rd week of a long ISO year and week 1 of the next', () => {
        const weeks = monthGrid('2026-12', 1);
        expect(weeks[4]!.start).toBe('2026-12-28');
        expect(weeks[4]!.week).toBe(53);
        expect(weeks[5]!.week).toBe(1);
        // 2027 has 52 weeks: its last December week is 52.
        expect(monthGrid('2027-12', 1)[4]!.week).toBe(52);
    });

    it('marks the days past min and max unavailable', () => {
        const days = monthGrid('2026-12', 1, { min: '2026-12-03', max: '2026-12-28' }).flatMap(
            (w) => w.days,
        );
        expect(days.filter((d) => d.disabled).map((d) => d.day)).toEqual([
            '2026-11-30',
            '2026-12-01',
            '2026-12-02',
            '2026-12-29',
            '2026-12-30',
            '2026-12-31',
            '2027-01-01',
            '2027-01-02',
            '2027-01-03',
            '2027-01-04',
            '2027-01-05',
            '2027-01-06',
            '2027-01-07',
            '2027-01-08',
            '2027-01-09',
            '2027-01-10',
        ]);
    });

    it('draws nothing for a month it cannot read', () => {
        expect(monthGrid('2026-13', 1)).toEqual([]);
    });
});

describe('monthBand', () => {
    it('cuts a week to the grid and keeps it whole inside', () => {
        expect(monthBand({ start: '2026-12-07', end: '2026-12-13' }, '2026-12', 1)).toEqual({
            start: '2026-12-07',
            end: '2026-12-13',
        });
        expect(monthBand({ start: '2026-11-20', end: '2026-12-02' }, '2026-12', 1)).toEqual({
            start: '2026-11-30',
            end: '2026-12-02',
        });
    });

    it('draws no band for a range that covers the whole month', () => {
        expect(monthBand({ start: '2026-11-30', end: '2027-01-10' }, '2026-12', 1)).toBeNull();
        expect(monthBand({ start: '2026-12-01', end: '2026-12-31' }, '2026-12', 1)).toBeNull();
    });

    it('draws a band for a range one day short of the month', () => {
        expect(monthBand({ start: '2026-12-01', end: '2026-12-30' }, '2026-12', 1)).toEqual({
            start: '2026-12-01',
            end: '2026-12-30',
        });
    });

    it('draws none for a range off the grid, backwards or not of days', () => {
        expect(monthBand({ start: '2027-03-01', end: '2027-03-07' }, '2026-12', 1)).toBeNull();
        expect(monthBand({ start: '2026-12-13', end: '2026-12-07' }, '2026-12', 1)).toBeNull();
        expect(monthBand({ start: 'x', end: '2026-12-07' }, '2026-12', 1)).toBeNull();
        expect(monthBand(undefined, '2026-12', 1)).toBeNull();
    });
});

describe('calendarGridKey', () => {
    const options = { weekStart: 1 };

    it('moves a day with the arrows and a week up and down', () => {
        expect(calendarGridKey({ key: 'ArrowRight' }, day('2026-12-31'), options)).toEqual(
            day('2027-01-01'),
        );
        expect(calendarGridKey({ key: 'ArrowLeft' }, day('2027-01-01'), options)).toEqual(
            day('2026-12-31'),
        );
        expect(calendarGridKey({ key: 'ArrowUp' }, day('2026-12-03'), options)).toEqual(
            day('2026-11-26'),
        );
        expect(calendarGridKey({ key: 'ArrowDown' }, day('2026-12-30'), options)).toEqual(
            day('2027-01-06'),
        );
    });

    it('follows a right-to-left reading direction', () => {
        expect(
            calendarGridKey({ key: 'ArrowLeft' }, day('2026-12-09'), { ...options, rtl: true }),
        ).toEqual(day('2026-12-10'));
        expect(
            calendarGridKey({ key: 'ArrowRight' }, day('2026-12-09'), { ...options, rtl: true }),
        ).toEqual(day('2026-12-08'));
    });

    it("moves Home and End to the week's ends from the week start", () => {
        expect(calendarGridKey({ key: 'Home' }, day('2026-12-09'), options)).toEqual(
            day('2026-12-07'),
        );
        expect(calendarGridKey({ key: 'End' }, day('2026-12-09'), options)).toEqual(
            day('2026-12-13'),
        );
        expect(calendarGridKey({ key: 'Home' }, day('2026-12-09'), { weekStart: 0 })).toEqual(
            day('2026-12-06'),
        );
    });

    it('moves a month with the page keys and a year with Shift, keeping the day', () => {
        expect(calendarGridKey({ key: 'PageDown' }, day('2026-12-09'), options)).toEqual(
            day('2027-01-09'),
        );
        expect(calendarGridKey({ key: 'PageUp' }, day('2026-03-31'), options)).toEqual(
            day('2026-02-28'),
        );
        expect(
            calendarGridKey({ key: 'PageUp', shiftKey: true }, day('2028-02-29'), options),
        ).toEqual(day('2027-02-28'));
        expect(
            calendarGridKey({ key: 'PageDown', shiftKey: true }, day('2026-12-09'), options),
        ).toEqual(day('2027-12-09'));
    });

    it('leaves a modified key and any other key to the browser', () => {
        for (const modifier of ['altKey', 'ctrlKey', 'metaKey'] as const) {
            expect(
                calendarGridKey({ key: 'ArrowLeft', [modifier]: true }, day('2026-12-09'), options),
            ).toBeNull();
            expect(
                calendarGridKey({ key: 'Home', [modifier]: true }, day('2026-12-09'), options),
            ).toBeNull();
        }
        expect(calendarGridKey({ key: 'Enter' }, day('2026-12-09'), options)).toBeNull();
        expect(calendarGridKey({ key: 'a' }, day('2026-12-09'), options)).toBeNull();
    });

    it('stops at min and max, never landing past them', () => {
        const bounded = { ...options, min: '2026-12-03', max: '2026-12-28' };
        expect(calendarGridKey({ key: 'ArrowLeft' }, day('2026-12-03'), bounded)).toEqual(
            day('2026-12-03'),
        );
        expect(calendarGridKey({ key: 'ArrowUp' }, day('2026-12-08'), bounded)).toEqual(
            day('2026-12-03'),
        );
        expect(calendarGridKey({ key: 'ArrowDown' }, day('2026-12-24'), bounded)).toEqual(
            day('2026-12-28'),
        );
        expect(calendarGridKey({ key: 'PageDown' }, day('2026-12-09'), bounded)).toEqual(
            day('2026-12-28'),
        );
        expect(calendarGridKey({ key: 'Home' }, day('2026-12-04'), bounded)).toEqual(
            day('2026-12-03'),
        );
    });

    it("reaches a week's number from its first day, and back", () => {
        const withWeeks = { ...options, weekColumn: true };
        expect(calendarGridKey({ key: 'ArrowLeft' }, day('2026-12-07'), withWeeks)).toEqual(
            week('2026-12-07'),
        );
        // Not from any other day.
        expect(calendarGridKey({ key: 'ArrowLeft' }, day('2026-12-08'), withWeeks)).toEqual(
            day('2026-12-07'),
        );
        expect(calendarGridKey({ key: 'ArrowRight' }, week('2026-12-07'), withWeeks)).toEqual(
            day('2026-12-07'),
        );
        expect(calendarGridKey({ key: 'ArrowLeft' }, week('2026-12-07'), withWeeks)).toEqual(
            week('2026-12-07'),
        );
        expect(calendarGridKey({ key: 'ArrowUp' }, week('2026-12-07'), withWeeks)).toEqual(
            week('2026-11-30'),
        );
        expect(calendarGridKey({ key: 'ArrowDown' }, week('2026-12-28'), withWeeks)).toEqual(
            week('2027-01-04'),
        );
        expect(calendarGridKey({ key: 'Home' }, week('2026-12-07'), withWeeks)).toBeNull();
        // A number stops at the first and the last week the grid draws.
        const drawn = { ...withWeeks, weeks: { first: '2026-11-30', last: '2027-01-04' } };
        expect(calendarGridKey({ key: 'ArrowUp' }, week('2026-11-30'), drawn)).toEqual(
            week('2026-11-30'),
        );
        expect(calendarGridKey({ key: 'ArrowDown' }, week('2027-01-04'), drawn)).toEqual(
            week('2027-01-04'),
        );
        expect(calendarGridKey({ key: 'ArrowDown' }, week('2026-12-28'), drawn)).toEqual(
            week('2027-01-04'),
        );
        // Back from a week's first available day reaches its number when `min` cuts the week.
        const cut = { ...withWeeks, min: '2026-12-03' };
        expect(calendarGridKey({ key: 'ArrowLeft' }, day('2026-12-03'), cut)).toEqual(
            week('2026-11-30'),
        );
        expect(calendarGridKey({ key: 'ArrowLeft' }, day('2026-12-04'), cut)).toEqual(
            day('2026-12-03'),
        );
        expect(
            calendarGridKey({ key: 'ArrowLeft' }, day('2026-12-03'), {
                ...options,
                min: '2026-12-03',
            }),
        ).toEqual(day('2026-12-03'));
        // In right-to-left, the number is on the right.
        expect(
            calendarGridKey({ key: 'ArrowRight' }, day('2026-12-07'), { ...withWeeks, rtl: true }),
        ).toEqual(week('2026-12-07'));
    });

    it('reaches no week wholly past a bound', () => {
        const bounded = { ...options, weekColumn: true, min: '2026-12-03', max: '2026-12-28' };
        expect(calendarGridKey({ key: 'ArrowUp' }, week('2026-11-30'), bounded)).toEqual(
            week('2026-11-30'),
        );
        expect(calendarGridKey({ key: 'ArrowDown' }, week('2026-12-28'), bounded)).toEqual(
            week('2026-12-28'),
        );
        // Forward from a number whose first day is past min lands on min.
        expect(calendarGridKey({ key: 'ArrowRight' }, week('2026-11-30'), bounded)).toEqual(
            day('2026-12-03'),
        );
    });
});

describe('readMonthMarks', () => {
    it('reads one mark per day, neutral when no tone is given', () => {
        const read = readMonthMarks([
            { day: '2026-12-10', count: 1, tone: 'warning' },
            { day: '2026-12-21' },
        ]);
        expect(read.get('2026-12-10')).toEqual({ tone: 'warning', count: 1 });
        expect(read.get('2026-12-21')).toEqual({ tone: 'neutral' });
    });

    it('joins marks for one day: the most urgent tone, and the sum of the counts', () => {
        const read = readMonthMarks([
            { day: '2026-12-09', tone: 'success', count: 2 },
            { day: '2026-12-09', tone: 'info', count: 1 },
            { day: '2026-12-09', count: 1 },
        ]);
        expect(read.get('2026-12-09')).toEqual({ tone: 'info', count: 4 });
        const danger = readMonthMarks([
            { day: '2026-12-14', tone: 'warning' },
            { day: '2026-12-14', tone: 'danger', count: 3 },
        ]);
        // One mark gave no count, so the day's name says only that it has events.
        expect(danger.get('2026-12-14')).toEqual({ tone: 'danger' });
    });

    it('marks nothing for a count of 0, and reads 1 and 22 as given', () => {
        const read = readMonthMarks([
            { day: '2026-12-01', count: 0 },
            { day: '2026-12-02', count: 1 },
            { day: '2026-12-03', count: 22 },
        ]);
        expect(read.has('2026-12-01')).toBe(false);
        expect(read.get('2026-12-02')!.count).toBe(1);
        expect(read.get('2026-12-03')!.count).toBe(22);
    });

    it('reads an unknown tone as neutral, a broken count as none, and leaves out a non-day', () => {
        const read = readMonthMarks([
            { day: '2026-12-05', tone: 'teal' as never, count: -2 },
            { day: '2026-12-06', count: 1.5 },
            { day: '2026-12-32' },
            { day: '2026-12-07T10:00:00Z' },
        ]);
        expect(read.get('2026-12-05')).toEqual({ tone: 'neutral' });
        expect(read.get('2026-12-06')).toEqual({ tone: 'neutral' });
        expect([...read.keys()]).toEqual(['2026-12-05', '2026-12-06']);
    });
});

describe('calendarMarks', () => {
    it('counts the events of each day and takes the most urgent tone', () => {
        expect(
            calendarMarks(
                [
                    {
                        id: 1,
                        start: '2026-12-09T08:30:00Z',
                        end: '2026-12-09T09:30:00Z',
                        tone: 'success',
                    },
                    { id: 2, start: '2026-12-09T11:30:00Z', tone: 'info' },
                    { id: 3, start: '2026-12-09T12:00:00Z' },
                    { id: 4, start: '2026-12-10T10:00:00Z', tone: 'warning' },
                ],
                'UTC',
            ),
        ).toEqual([
            { day: '2026-12-09', tone: 'info', count: 3 },
            { day: '2026-12-10', tone: 'warning', count: 1 },
        ]);
    });

    it('spreads an all-day event over its days, a plain end inclusive', () => {
        expect(
            calendarMarks([{ id: 1, start: '2026-12-24', end: '2026-12-26' }], 'UTC').map(
                (m) => m.day,
            ),
        ).toEqual(['2026-12-24', '2026-12-25', '2026-12-26']);
    });

    it('reads instants in the zone, and an end at midnight stays on its day', () => {
        // 23:30 UTC on the 9th is the 10th in Berlin.
        expect(calendarMarks([{ id: 1, start: '2026-12-09T23:30:00Z' }], 'Europe/Berlin')).toEqual([
            { day: '2026-12-10', tone: 'neutral', count: 1 },
        ]);
        expect(
            calendarMarks(
                [{ id: 1, start: '2026-12-09T22:00:00Z', end: '2026-12-10T00:00:00Z' }],
                'UTC',
            ).map((m) => m.day),
        ).toEqual(['2026-12-09']);
        // Across midnight in the zone, it touches both days.
        expect(
            calendarMarks(
                [{ id: 1, start: '2026-12-09T22:00:00Z', end: '2026-12-10T02:00:00Z' }],
                'UTC',
            ).map((m) => m.day),
        ).toEqual(['2026-12-09', '2026-12-10']);
    });

    it('reads a day the clocks change on as one day', () => {
        // Berlin's clocks go back at 03:00 on 25 October 2026; the day is 25 hours long.
        expect(
            calendarMarks(
                [{ id: 1, start: '2026-10-24T22:30:00Z', end: '2026-10-25T22:30:00Z' }],
                'Europe/Berlin',
            ).map((m) => m.day),
        ).toEqual(['2026-10-25']);
    });

    it('counts a consumer tone as neutral, and leaves out an event it cannot read', () => {
        expect(
            calendarMarks(
                [
                    { id: 1, start: '2026-12-11', tone: { wash: '--x', ink: '--y' } },
                    { id: 2, start: 'never' },
                ],
                'UTC',
            ),
        ).toEqual([{ day: '2026-12-11', tone: 'neutral', count: 1 }]);
    });

    it('keeps the days of a range, and spreads a year at most without one', () => {
        const long = [{ id: 1, start: '2020-01-01', end: '2030-12-31' }];
        expect(
            calendarMarks(long, 'UTC', { start: '2026-12-30', end: '2027-01-01' }).map(
                (m) => m.day,
            ),
        ).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
        expect(calendarMarks(long, 'UTC')).toHaveLength(366);
    });

    it("reads in the runtime's zone when Intl refuses the one given", () => {
        expect(calendarMarks([{ id: 1, start: '2026-12-11' }], 'Not/AZone')).toEqual([
            { day: '2026-12-11', tone: 'neutral', count: 1 },
        ]);
    });
});
