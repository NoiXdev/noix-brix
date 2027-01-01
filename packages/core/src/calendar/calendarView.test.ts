import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    addDays,
    calendarAgenda,
    calendarCellGround,
    calendarDate,
    calendarDayPieces,
    calendarEventName,
    calendarEventTime,
    calendarLocale,
    calendarPieceState,
    calendarPieceTime,
    calendarText,
    calendarMonth,
    calendarMoved,
    calendarRange,
    calendarResized,
    calendarShownDays,
    calendarSnap,
    calendarSpanDays,
    calendarStep,
    calendarWeek,
    isoWeek,
    zonedInstant,
    zonedDay,
    zonedMinutes,
    type CalendarEventLike,
    type CalendarText,
} from './calendarView';
import { instantToWall } from './zonedTime';

const UTC = 'UTC';
const BERLIN = 'Europe/Berlin';

type Ev = CalendarEventLike & { title: string };
const ev = (id: string, start: string | number, end?: string | number, allDay?: boolean): Ev => ({
    id,
    title: id,
    start,
    ...(end === undefined ? {} : { end }),
    ...(allDay === undefined ? {} : { allDay }),
});

describe('day helpers', () => {
    it('adds days across months, years and a leap day', () => {
        expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
        expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
        expect(addDays('2026-12-09', -9)).toBe('2026-11-30');
    });

    it('reads the day and minutes of an instant in a zone', () => {
        expect(zonedDay('2026-12-09T23:30:00Z', UTC)).toBe('2026-12-09');
        expect(zonedDay('2026-12-09T23:30:00Z', BERLIN)).toBe('2026-12-10');
        expect(zonedMinutes('2026-12-09T23:30:00Z', BERLIN)).toBe(30);
        expect(zonedDay(Date.UTC(2026, 11, 9, 12), UTC)).toBe('2026-12-09');
        // A plain day is that day, whatever the zone.
        expect(zonedDay('2026-12-09', 'Pacific/Kiritimati')).toBe('2026-12-09');
    });

    it('keeps the wall clock across the change from summer time', () => {
        // 25 October 2026 is the last Sunday of October: 03:00 summer time is 02:00 again.
        expect(zonedDay('2026-10-24T22:30:00Z', BERLIN)).toBe('2026-10-25');
        expect(zonedMinutes('2026-10-25T00:30:00Z', BERLIN)).toBe(2 * 60 + 30);
        expect(zonedMinutes('2026-10-25T01:30:00Z', BERLIN)).toBe(2 * 60 + 30);
        expect(zonedDay('2026-10-25T22:59:00Z', BERLIN)).toBe('2026-10-25');
        expect(zonedDay('2026-10-25T23:00:00Z', BERLIN)).toBe('2026-10-26');
    });

    it('numbers ISO weeks', () => {
        expect(isoWeek('2026-12-09')).toBe(50);
        expect(isoWeek('2027-01-01')).toBe(53);
        expect(isoWeek('2027-01-04')).toBe(1);
        expect(isoWeek('2026-01-01')).toBe(1);
    });
});

describe('calendarRange and calendarStep', () => {
    it('covers the weeks of the month, or one week', () => {
        expect(calendarRange('month', '2026-12-09', 1)).toEqual({
            start: '2026-11-30',
            end: '2027-01-03',
        });
        expect(calendarRange('week', '2026-12-09', 1)).toEqual({
            start: '2026-12-07',
            end: '2026-12-13',
        });
        expect(calendarRange('agenda', '2026-12-09', 0)).toEqual({
            start: '2026-12-06',
            end: '2026-12-12',
        });
    });

    it('steps a month to the same day, clamped, and a week by seven days', () => {
        expect(calendarStep('month', '2026-12-09', 1)).toBe('2027-01-09');
        expect(calendarStep('month', '2027-01-31', 1)).toBe('2027-02-28');
        expect(calendarStep('month', '2026-12-09', -1)).toBe('2026-11-09');
        expect(calendarStep('week', '2026-12-09', 1)).toBe('2026-12-16');
        expect(calendarStep('agenda', '2026-12-09', -1)).toBe('2026-12-02');
    });

    it('spans the month of the date for an agenda over a month, and steps it by months', () => {
        const month = { agendaRange: 'month' } as const;
        expect(calendarRange('agenda', '2026-12-09', 1, undefined, month)).toEqual({
            start: '2026-12-01',
            end: '2026-12-31',
        });
        expect(calendarRange('agenda', '2028-02-15', 0, undefined, month)).toEqual({
            start: '2028-02-01',
            end: '2028-02-29',
        });
        expect(calendarStep('agenda', '2026-12-09', 1, undefined, 1, month)).toBe('2027-01-09');
        expect(calendarStep('agenda', '2027-03-31', -1, undefined, 1, month)).toBe('2027-02-28');
        // The week is the default, and the option says nothing to another view.
        expect(calendarRange('agenda', '2026-12-09', 0, undefined, {})).toEqual({
            start: '2026-12-06',
            end: '2026-12-12',
        });
        expect(calendarRange('week', '2026-12-09', 1, undefined, month)).toEqual({
            start: '2026-12-07',
            end: '2026-12-13',
        });
        expect(calendarStep('week', '2026-12-09', 1, undefined, 1, month)).toBe('2026-12-16');
    });
});

describe('calendarMonth', () => {
    it('gives five weeks from 30 November for December 2026, Monday first', () => {
        const weeks = calendarMonth('2026-12-09', 1, [], UTC);
        expect(weeks).toHaveLength(5);
        expect(weeks[0]!.days[0]!.day).toBe('2026-11-30');
        expect(weeks[4]!.days[6]!.day).toBe('2027-01-03');
        expect(weeks[0]!.days[0]!.outside).toBe(true);
        expect(weeks[0]!.days[1]!.outside).toBe(false);
        expect(weeks[4]!.days.filter((d) => d.outside).map((d) => d.day)).toEqual([
            '2027-01-01',
            '2027-01-02',
            '2027-01-03',
        ]);
    });

    it('starts on Sunday when asked', () => {
        const weeks = calendarMonth('2026-12-09', 0, [], UTC);
        expect(weeks[0]!.days[0]!.day).toBe('2026-11-29');
        expect(weeks.at(-1)!.days[6]!.day).toBe('2027-01-02');
    });

    it('spans a three-day all-day event over three columns in one lane', () => {
        const weeks = calendarMonth(
            '2026-12-09',
            1,
            [ev('stocktake', '2026-12-21', '2026-12-23', true)],
            UTC,
        );
        const week = weeks[3]!;
        expect(week.bars).toHaveLength(1);
        expect(week.bars[0]).toMatchObject({
            startCol: 0,
            span: 3,
            lane: 0,
            continuesBefore: false,
            continuesAfter: false,
        });
        expect(week.days.map((d) => d.rows.length)).toEqual([1, 1, 1, 0, 0, 0, 0]);
        expect(week.days[0]!.rows[0]).toMatchObject({
            kind: 'bar',
            row: 0,
            starts: true,
            ends: false,
            joinsAfter: true,
            lead: true,
        });
        expect(week.days[1]!.rows[0]).toMatchObject({ joinsBefore: true, lead: false });
        expect(week.days[2]!.rows[0]).toMatchObject({ ends: true, joinsAfter: false });
    });

    it('splits an event across a week boundary into two bars', () => {
        const weeks = calendarMonth(
            '2026-12-09',
            1,
            [ev('bench', '2026-12-12', '2026-12-15', true)],
            UTC,
        );
        expect(weeks[1]!.bars[0]).toMatchObject({
            startCol: 5,
            span: 2,
            continuesBefore: false,
            continuesAfter: true,
        });
        expect(weeks[2]!.bars[0]).toMatchObject({
            startCol: 0,
            span: 2,
            continuesBefore: true,
            continuesAfter: false,
        });
        // The piece that opens the second week carries the title again.
        expect(weeks[2]!.days[0]!.rows[0]).toMatchObject({ starts: false, lead: true });
    });

    it('lays two overlapping bars in two lanes', () => {
        const week = calendarMonth(
            '2026-12-09',
            1,
            [ev('a', '2026-12-14', '2026-12-16', true), ev('b', '2026-12-15', '2026-12-17', true)],
            UTC,
        )[2]!;
        expect(week.bars.map((b) => [b.event.id, b.lane])).toEqual([
            ['a', 0],
            ['b', 1],
        ]);
    });

    it('lists timed events per day in start order, ties in the given order', () => {
        const week = calendarMonth(
            '2026-12-09',
            1,
            [
                ev('late', '2026-12-09T15:00:00Z'),
                ev('first', '2026-12-09T09:00:00Z'),
                ev('second', '2026-12-09T09:00:00Z'),
            ],
            UTC,
        )[1]!;
        expect(week.days[2]!.timed.map((e) => e.id)).toEqual(['first', 'second', 'late']);
    });

    it('keeps an event from 23:00 to 01:00 as one timed item on the day it begins, in Berlin', () => {
        const night = ev('night', '2026-12-09T22:00:00Z', '2026-12-10T00:00:00Z');
        const berlin = calendarMonth('2026-12-09', 1, [night], BERLIN)[1]!;
        expect(berlin.bars).toEqual([]);
        expect(berlin.days[2]!.timed.map((e) => e.id)).toEqual(['night']);
        expect(berlin.days[3]!.all).toEqual([]);
        // 24 hours and longer stays a bar.
        const shift = ev('shift', '2026-12-09T08:00:00Z', '2026-12-10T08:00:00Z');
        expect(calendarMonth('2026-12-09', 1, [shift], UTC)[1]!.bars[0]).toMatchObject({
            startCol: 2,
            span: 2,
        });
    });

    it('cuts a crowded day to two rows and a third that counts the rest', () => {
        const day = (h: number) => `2026-12-09T${String(h).padStart(2, '0')}:00:00Z`;
        const week = calendarMonth(
            '2026-12-09',
            1,
            [ev('a', day(9)), ev('b', day(10)), ev('c', day(11)), ev('d', day(12))],
            UTC,
        )[1]!;
        const wed = week.days[2]!;
        expect(wed.rows.map((r) => [r.event.id, r.row])).toEqual([
            ['a', 0],
            ['b', 1],
        ]);
        expect(wed.hidden).toBe(2);
        expect(wed.moreRow).toBe(2);
        expect(wed.all.map((e) => e.id)).toEqual(['a', 'b', 'c', 'd']);
    });

    it('shows three when exactly three fit', () => {
        const week = calendarMonth(
            '2026-12-09',
            1,
            [
                ev('bar', '2026-12-09', undefined, true),
                ev('a', '2026-12-09T09:00:00Z'),
                ev('b', '2026-12-09T10:00:00Z'),
            ],
            UTC,
        )[1]!;
        expect(week.days[2]!.rows.map((r) => r.event.id)).toEqual(['bar', 'a', 'b']);
        expect(week.days[2]!.hidden).toBe(0);
        expect(week.days[2]!.moreRow).toBeNull();
    });

    it('draws an event whose end is before its start as its start alone', () => {
        const week = calendarMonth(
            '2026-12-09',
            1,
            [ev('odd', '2026-12-09T10:00:00Z', '2026-12-08T10:00:00Z')],
            UTC,
        )[1]!;
        expect(week.bars).toEqual([]);
        expect(week.days[2]!.timed.map((e) => e.id)).toEqual(['odd']);
    });

    it('costs no more than three times as much with a zone as without one', () => {
        const many: Ev[] = Array.from({ length: 2000 }, (_, i) =>
            ev(`e${i}`, Date.UTC(2026, 11, 1 + (i % 31), 8 + (i % 9))),
        );
        const cost = (zone?: string): number => {
            calendarMonth('2026-12-09', 1, many, zone);
            const times: number[] = [];
            for (let i = 0; i < 5; i += 1) {
                const began = performance.now();
                calendarMonth('2026-12-09', 1, many, zone);
                calendarWeek('2026-12-09', 1, many, zone);
                times.push(performance.now() - began);
            }
            return times.sort((a, b) => a - b)[2]!;
        };
        const without = cost(undefined);
        const zoned = cost(BERLIN);
        expect(zoned).toBeLessThanOrEqual(Math.max(without * 3, 5));
        const weeks = calendarMonth('2026-12-09', 1, many, BERLIN);
        expect(weeks.flatMap((w) => w.days).reduce((n, d) => n + d.all.length, 0)).toBe(2000);
    });

    it('builds no formatter per event for a zone, and none for events out of the range', () => {
        const many: Ev[] = Array.from({ length: 500 }, (_, i) =>
            ev(`e${i}`, Date.UTC(2027, 5, 1 + (i % 28), 8 + (i % 9))),
        );
        const Real = Intl.DateTimeFormat;
        let made = 0;
        Intl.DateTimeFormat = new Proxy(Real, {
            construct(target, args: ConstructorParameters<typeof Real>) {
                made += 1;
                return new target(...args);
            },
            apply(target, _this, args: ConstructorParameters<typeof Real>) {
                made += 1;
                return target(...args);
            },
        });
        try {
            calendarMonth('2026-12-09', 1, many, 'Asia/Tokyo');
            calendarWeek('2026-12-09', 1, many, 'Asia/Tokyo');
        } finally {
            Intl.DateTimeFormat = Real;
        }
        // One check of the zone and one formatter for it, however many events there are.
        expect(made).toBeLessThanOrEqual(2);
    });

    it('draws an all-day event with an exclusive midnight end on its own day only', () => {
        const one = ev('one', '2026-12-09T00:00:00+01:00', '2026-12-10T00:00:00+01:00', true);
        const mixed = ev('mixed', '2026-12-09', '2026-12-10T00:00:00+01:00');
        for (const event of [one, mixed]) {
            const week = calendarMonth('2026-12-09', 1, [event], BERLIN)[1]!;
            expect(week.bars.map((b) => [b.startCol, b.span])).toEqual([[2, 1]]);
            const inWeek = calendarWeek('2026-12-09', 1, [event], BERLIN);
            expect(inWeek.allDay.map((b) => [b.startCol, b.span])).toEqual([[2, 1]]);
        }
        // At a month's and a week's edge: Sunday 3 January ends exclusively at Monday's midnight.
        const edge = ev('edge', '2027-01-03T00:00:00Z', '2027-01-04T00:00:00Z', true);
        const last = calendarMonth('2026-12-09', 1, [edge], UTC).at(-1)!;
        expect(last.bars.map((b) => [b.startCol, b.span])).toEqual([[6, 1]]);
        expect(calendarWeek('2027-01-04', 1, [edge], UTC).allDay).toEqual([]);
    });

    const crowded = (): Ev[] =>
        [10, 11, 12, 13, 14].map((h) =>
            ev(`job-${h}`, `2026-12-09T${h}:00:00Z`, `2026-12-09T${h}:30:00Z`),
        );

    it('lists every event of a crowded day with no fold when rows is Infinity', () => {
        const week = calendarMonth('2026-12-09', 1, crowded(), UTC, Number.POSITIVE_INFINITY)[1]!;
        const day = week.days.find((d) => d.day === '2026-12-09')!;
        expect(day.rows).toHaveLength(5);
        expect(day.hidden).toBe(0);
        expect(day.moreRow).toBeNull();
        expect(day.rows.map((r) => [r.event.id, r.row])).toEqual([
            ['job-10', 0],
            ['job-11', 1],
            ['job-12', 2],
            ['job-13', 3],
            ['job-14', 4],
        ]);
    });

    it("keeps a bar's lane across the week with no limit", () => {
        const events = [
            ev('rack', '2026-12-09', '2026-12-10', true),
            ...[10, 11, 12].map((h) =>
                ev(`job-${h}`, `2026-12-09T${h}:00:00Z`, `2026-12-09T${h}:30:00Z`),
            ),
        ];
        const week = calendarMonth('2026-12-09', 1, events, UTC, Number.POSITIVE_INFINITY)[1]!;
        expect(week.bars.map((b) => [b.event.id, b.lane])).toEqual([['rack', 0]]);
        const rowOn = (day: string) =>
            week.days.find((d) => d.day === day)!.rows.find((r) => r.event.id === 'rack')!.row;
        expect(rowOn('2026-12-10')).toBe(rowOn('2026-12-09'));
        expect(week.days.find((d) => d.day === '2026-12-09')!.rows).toHaveLength(4);
    });

    it('keeps a bar in lane 3 in its lane on a crowded day and a sparse one', () => {
        // Three bars hold lanes 0 to 2 on the 8th and 9th; the stand bar starts on the 9th, so it
        // takes lane 3, and on the 10th it is alone.
        const events = [
            ...['frame', 'fork', 'wheel'].map((id) => ev(id, '2026-12-08', '2026-12-09', true)),
            ev('stand', '2026-12-09', '2026-12-10', true),
        ];
        const rowOf = (rows: number, day: string) =>
            calendarMonth('2026-12-09', 1, events, UTC, rows)[1]!
                .days.find((d) => d.day === day)!
                .rows.find((r) => r.event.id === 'stand')?.row;
        const all = calendarMonth('2026-12-09', 1, events, UTC, Number.POSITIVE_INFINITY)[1]!;
        expect(all.bars.find((b) => b.event.id === 'stand')!.lane).toBe(3);
        expect(rowOf(Number.POSITIVE_INFINITY, '2026-12-09')).toBe(3);
        expect(rowOf(Number.POSITIVE_INFINITY, '2026-12-10')).toBe(3);
        // With three rows the crowded day folds it away and the sparse day moves it up.
        expect(rowOf(3, '2026-12-09')).toBeUndefined();
        expect(rowOf(3, '2026-12-10')).toBe(0);
    });

    it('still falls back to three rows for a value it cannot read', () => {
        for (const rows of [Number.NaN, 0, 2.5, Number.NEGATIVE_INFINITY]) {
            const week = calendarMonth('2026-12-09', 1, crowded(), UTC, rows)[1]!;
            const day = week.days.find((d) => d.day === '2026-12-09')!;
            expect(day.moreRow).toBe(2);
            expect(day.hidden).toBe(3);
        }
    });
});

describe('calendarWeek', () => {
    it('lays overlapping events side by side, a third in the first free column', () => {
        const week = calendarWeek(
            '2026-12-09',
            1,
            [
                ev('a', '2026-12-09T09:00:00Z', '2026-12-09T10:00:00Z'),
                ev('b', '2026-12-09T09:30:00Z', '2026-12-09T11:00:00Z'),
                ev('c', '2026-12-09T10:30:00Z', '2026-12-09T11:30:00Z'),
                ev('alone', '2026-12-09T14:00:00Z'),
            ],
            UTC,
        );
        expect(week.days[0]).toBe('2026-12-07');
        const placed = Object.fromEntries(week.timed.map((t) => [t.event.id, t]));
        expect(placed.a).toMatchObject({ day: 2, top: 540, height: 60, column: 0, columns: 2 });
        expect(placed.b).toMatchObject({ column: 1, columns: 2 });
        expect(placed.c).toMatchObject({ column: 0, columns: 2 });
        // No end: half an hour for layout, in a cluster of its own.
        expect(placed.alone).toMatchObject({ top: 840, height: 30, column: 0, columns: 1 });
    });

    it('puts all-day and multi-day events in the all-day row', () => {
        const week = calendarWeek(
            '2026-12-09',
            1,
            [ev('visit', '2026-12-11', undefined, true), ev('t', '2026-12-11T09:00:00Z')],
            UTC,
        );
        expect(week.allDay.map((b) => [b.event.id, b.startCol, b.span])).toEqual([['visit', 4, 1]]);
        expect(week.lanes).toBe(1);
        expect(week.cells[4]!.rows.map((r) => r.event.id)).toEqual(['visit']);
        expect(week.timed.map((t) => t.event.id)).toEqual(['t']);
    });

    it('places by the wall clock on the day the clocks go back', () => {
        const week = calendarWeek(
            '2026-10-25',
            1,
            [ev('late', '2026-10-25T16:00:00Z', '2026-10-25T17:00:00Z')],
            BERLIN,
        );
        // 16:00 UTC is 17:00 in winter time.
        expect(week.timed[0]).toMatchObject({ day: 6, top: 17 * 60, height: 60 });
    });
});

describe('a timed event across midnight', () => {
    // 23:30 to 00:15 in Berlin, on the night from Wednesday 9 to Thursday 10 December.
    const night = ev('night', '2026-12-09T22:30:00Z', '2026-12-09T23:15:00Z');

    it('is two timed pieces in the week, split at midnight, never an all-day bar', () => {
        const week = calendarWeek('2026-12-09', 1, [night], BERLIN);
        expect(week.allDay).toEqual([]);
        expect(
            week.timed.map((t) => [t.day, t.top, t.height, t.startsBefore, t.endsAfter]),
        ).toEqual([
            [2, 23 * 60 + 30, 30, false, true],
            [3, 0, 15, true, false],
        ]);
    });

    it('keeps its second piece when the week begins on the day it ends', () => {
        const week = calendarWeek('2026-12-10', 4, [night], BERLIN);
        expect(week.days[0]).toBe('2026-12-10');
        expect(week.timed.map((t) => [t.day, t.top, t.startsBefore])).toEqual([[0, 0, true]]);
    });

    it('shows its part in range in every view when its first day lies before the range', () => {
        // Sunday 27 December 23:30 to Monday 28 December 00:15 in Berlin; the range begins on the 28th.
        const edge = ev('edge', '2026-12-27T22:30:00Z', '2026-12-27T23:15:00Z');
        const week = calendarWeek('2026-12-28', 1, [edge], BERLIN);
        expect(week.timed.map((t) => [t.day, t.top, t.height, t.startsBefore])).toEqual([
            [0, 0, 15, true],
        ]);
        const month = calendarMonth('2027-01-10', 1, [edge], BERLIN);
        expect(month[0]!.days[0]!.day).toBe('2026-12-28');
        expect(month[0]!.days[0]!.timed.map((e) => e.id)).toEqual(['edge']);
        expect(month[0]!.days[0]!.rows.map((r) => r.event.id)).toEqual(['edge']);
        expect(month.flatMap((w) => w.days).filter((d) => d.all.length > 0)).toHaveLength(1);
        const agenda = calendarAgenda('2026-12-28', 1, [edge], BERLIN);
        expect(agenda.map((d) => [d.day, d.events.map((e) => e.id)])).toEqual([
            ['2026-12-28', ['edge']],
        ]);
        // Inside the range it stays one item on its first day.
        expect(calendarAgenda('2026-12-21', 1, [edge], BERLIN).map((d) => d.day)).toEqual([
            '2026-12-27',
        ]);
    });

    it('is one item on the day it begins in the agenda', () => {
        const days = calendarAgenda('2026-12-09', 1, [night], BERLIN);
        expect(days.map((d) => d.day)).toEqual(['2026-12-09']);
    });
});

describe('calendarMonth with two lines', () => {
    const at = (h: number) => `2026-12-09T${String(h).padStart(2, '0')}:00:00Z`;

    it('places a timed row in two lanes and a bar in one', () => {
        const wed = calendarMonth(
            '2026-12-09',
            1,
            [
                ev('rack', '2026-12-09', undefined, true),
                ev('a', at(9)),
                ev('b', at(10)),
                ev('c', at(11)),
            ],
            UTC,
            6,
            2,
        )[1]!.days[2]!;
        expect(wed.rows.map((r) => [r.event.id, r.row, r.lanes])).toEqual([
            ['rack', 0, 1],
            ['a', 1, 2],
            ['b', 3, 2],
        ]);
        expect(wed.moreRow).toBe(5);
        expect(wed.hidden).toBe(1);
    });

    it('skips a single free lane between bars', () => {
        const week = calendarMonth(
            '2026-12-09',
            1,
            [
                ev('stand', '2026-12-07', '2026-12-08', true),
                ev('truing', '2026-12-08', '2026-12-09', true),
                ev('a', at(9)),
            ],
            UTC,
            6,
            2,
        )[1]!;
        expect(week.bars.map((b) => [b.event.id, b.lane])).toEqual([
            ['stand', 0],
            ['truing', 1],
        ]);
        expect(week.days[2]!.rows.map((r) => [r.event.id, r.row, r.lanes])).toEqual([
            ['truing', 1, 1],
            ['a', 2, 2],
        ]);
        expect(week.days[2]!.moreRow).toBeNull();
    });

    it('keeps one-line layout unchanged when lines is 1', () => {
        const events = [
            ev('rack', '2026-12-09', '2026-12-10', true),
            ev('a', at(9)),
            ev('b', at(10)),
            ev('c', at(11)),
            ev('d', at(12)),
        ];
        const one = calendarMonth('2026-12-09', 1, events, UTC, 3, 1);
        expect(one).toEqual(calendarMonth('2026-12-09', 1, events, UTC));
        expect(one[1]!.days[2]!.rows.every((r) => r.lanes === 1)).toBe(true);
        expect(one[1]!.days[2]!.rows.map((r) => [r.event.id, r.row])).toEqual([
            ['rack', 0],
            ['a', 1],
        ]);
    });

    it('lists every row in two lanes with no limit', () => {
        const wed = calendarMonth(
            '2026-12-09',
            1,
            [ev('a', at(9)), ev('b', at(10)), ev('c', at(11)), ev('d', at(12))],
            UTC,
            Number.POSITIVE_INFINITY,
            2,
        )[1]!.days[2]!;
        expect(wed.rows.map((r) => r.row)).toEqual([0, 2, 4, 6]);
        expect(wed.moreRow).toBeNull();
    });
});

describe('calendarMonth with three lines', () => {
    const at = (h: number) => `2026-12-09T${String(h).padStart(2, '0')}:00:00Z`;

    it('places a timed row in three lanes, a bar in one, and leaves two free lanes empty', () => {
        const week = calendarMonth(
            '2026-12-09',
            1,
            [
                ev('stand', '2026-12-07', '2026-12-08', true),
                ev('truing', '2026-12-08', '2026-12-09', true),
                ev('a', at(9)),
                ev('b', at(10)),
            ],
            UTC,
            Number.POSITIVE_INFINITY,
            3,
        )[1]!;
        expect(week.days[2]!.rows.map((r) => [r.event.id, r.row, r.lanes])).toEqual([
            ['truing', 1, 1],
            ['a', 2, 3],
            ['b', 5, 3],
        ]);
        expect(week.days[2]!.moreRow).toBeNull();
        expect(week.days[2]!.hidden).toBe(0);
    });

    it('keeps "+n more" in the last lane under a limit', () => {
        const wed = calendarMonth(
            '2026-12-09',
            1,
            [ev('a', at(9)), ev('b', at(10)), ev('c', at(11))],
            UTC,
            7,
            3,
        )[1]!.days[2]!;
        expect(wed.rows.map((r) => [r.event.id, r.row, r.lanes])).toEqual([
            ['a', 0, 3],
            ['b', 3, 3],
        ]);
        expect(wed.moreRow).toBe(6);
        expect(wed.hidden).toBe(1);
    });
});

describe('unreadable input', () => {
    afterEach(() => vi.restoreAllMocks());

    /** Fails a call that loops: a day arithmetic budget and a wall-clock limit. */
    function bounded<T>(run: () => T): T {
        const real = Date.prototype.setUTCFullYear;
        let calls = 0;
        const began = performance.now();
        vi.spyOn(Date.prototype, 'setUTCFullYear').mockImplementation(function (
            this: Date,
            ...args: Parameters<Date['setUTCFullYear']>
        ) {
            calls += 1;
            if (calls > 200_000 || performance.now() - began > 4000) {
                throw new Error('the helper does not return');
            }
            return real.apply(this, args);
        });
        try {
            return run();
        } finally {
            vi.restoreAllMocks();
        }
    }

    const DAY = /^\d{4}-\d{2}-\d{2}$/;
    const dates: unknown[] = [
        '',
        'garbage',
        '09.12.2026',
        '2026-13-45',
        '2026-02-30',
        '0000-00-00',
        '2026-12-09T10:00:00Z',
        Number.NaN,
        undefined,
        null,
        20261209,
        '+275760-09-13',
    ];
    const weekStarts: unknown[] = [Number.NaN, -1, 7, 1.5, Infinity, '1', undefined, null];
    const zones: (string | undefined)[] = ['Mars/Olympus', '', UTC, undefined];

    it('reads a date-time as its day and anything else as no day', () => {
        expect(calendarDate('2026-12-09')).toBe('2026-12-09');
        expect(calendarDate('2026-12-09T10:00:00Z')).toBe('2026-12-09');
        for (const bad of ['garbage', '09.12.2026', '2026-13-45', '2026-02-30', '', 7, null]) {
            expect(calendarDate(bad)).toBeNull();
        }
    });

    it('returns from every helper, with whole weeks of real days, whatever it is given', () => {
        for (const date of dates) {
            for (const weekStart of weekStarts) {
                for (const zone of zones) {
                    const d = date as string;
                    const w = weekStart as number;
                    bounded(() => {
                        for (const view of ['month', 'week', 'agenda'] as const) {
                            const { start, end } = calendarRange(view, d, w);
                            expect(start).toMatch(DAY);
                            expect(end).toMatch(DAY);
                            expect(calendarStep(view, d, 1)).toMatch(DAY);
                            expect(calendarText('en-GB', zone).title(view, d, w)).not.toMatch(
                                /NaN|Invalid/,
                            );
                        }
                        const weeks = calendarMonth(d, w, [ev('a', d as string)], zone);
                        expect(weeks.length).toBeGreaterThanOrEqual(4);
                        expect(weeks.length).toBeLessThanOrEqual(6);
                        for (const day of weeks.flatMap((wk) => wk.days)) {
                            expect(day.day).toMatch(DAY);
                        }
                        expect(calendarWeek(d, w, [], zone).days.every((x) => DAY.test(x))).toBe(
                            true,
                        );
                        calendarAgenda(d, w, [], zone);
                    });
                }
            }
        }
    });

    it('returns from every helper on an extreme instant, the same with a zone and without', () => {
        const extremes: (string | number)[] = [
            8.64e15,
            -8.64e15,
            8.64e15 - 1,
            -8.64e15 + 1,
            8.64e15 + 1,
            -8.64e15 - 1,
            1e16,
            -1e16,
            Number.NaN,
            Infinity,
            -Infinity,
            Number.MAX_VALUE,
            '+275760-09-13T00:00:00.000Z',
            '-271821-04-20T00:00:00.000Z',
            '+275760-09-13T00:00:00.001Z',
        ];
        const zones = [UTC, BERLIN, 'America/Los_Angeles', 'Pacific/Kiritimati', 'Etc/GMT+12'];
        for (const at of extremes) {
            const ms = typeof at === 'number' ? at : new Date(at).getTime();
            const readable = Number.isFinite(ms) && Math.abs(ms) <= 8.64e15;
            for (const zone of [...zones, undefined]) {
                const day = zonedDay(at, zone);
                const minutes = zonedMinutes(at, zone);
                if (readable) {
                    expect(day).toMatch(/^-?\d{4,6}-\d{2}-\d{2}$/);
                    expect(minutes).toBeGreaterThanOrEqual(0);
                    expect(minutes).toBeLessThan(24 * 60);
                } else {
                    expect(day).toBe('');
                    expect(minutes).toBeNaN();
                }
                const iso =
                    typeof at === 'string' ? at : readable ? new Date(ms).toISOString() : 'x';
                const wall = instantToWall(iso, zone);
                if (readable) {
                    expect(wall?.date).toBe(day);
                    expect(wall?.time).not.toMatch(/NaN/);
                } else {
                    expect(wall).toBeNull();
                }
                const text = calendarText('en-GB', zone);
                expect(text.time(at)).not.toMatch(/NaN|Invalid/);
                const events = [
                    ev('to', '2026-12-09T10:00:00Z', at),
                    ev('from', at, '2026-12-09T10:00:00Z'),
                    ev('at', at),
                    ev('bar', '2026-12-09', at, true),
                    { ...ev('both', at, at), allDay: true },
                ];
                expect(() => calendarMonth('2026-12-09', 1, events, zone)).not.toThrow();
                expect(() => calendarWeek('2026-12-09', 1, events, zone)).not.toThrow();
                expect(() => calendarAgenda('2026-12-09', 1, events, zone)).not.toThrow();
                for (const event of events) {
                    expect(() => calendarEventName(event, text, 'All day')).not.toThrow();
                    expect(calendarEventTime(event, text, 'All day')).not.toMatch(/NaN|Invalid/);
                }
            }
        }
    });

    it('reads the far ends of time in a zone as the zone shows them', () => {
        // Berlin was an hour (less its local mean time) ahead of UTC at the last instant.
        expect(instantToWall('+275760-09-13T00:00:00.000Z', BERLIN)?.date).toBe('275760-09-13');
        expect(zonedDay(8.64e15, 'America/Los_Angeles')).toBe('275760-09-12');
        // Before the year 1 a year is the proleptic one, below zero, in six digits and a sign.
        expect(zonedDay(-8.64e15, UTC)).toBe('-271821-04-20');
        expect(zonedDay(-8.64e15, 'Etc/GMT+12')).toBe('-271821-04-19');
        expect(zonedDay(Date.UTC(2000, 0, 1) - 730_485 * 86_400_000, UTC)).toBe('0000-01-01');
        expect(zonedDay(-62_167_219_200_000, 'America/Los_Angeles')).toBe('-000001-12-31');
    });

    it('reads a week start that is not a whole day of the week as Monday', () => {
        for (const bad of [Number.NaN, -1, 7, 1.5, Infinity]) {
            expect(calendarRange('week', '2026-12-09', bad).start).toBe('2026-12-07');
        }
    });

    it('reads an unknown zone as the runtime zone', () => {
        const at = '2026-12-09T23:30:00Z';
        expect(zonedDay(at, 'Mars/Olympus')).toBe(zonedDay(at));
        expect(calendarText('en-GB', 'Mars/Olympus').time(at)).toBe(calendarText('en-GB').time(at));
    });
});

describe('calendarAgenda', () => {
    it('lists the days of the week that have events, all-day first, and leaves empty days out', () => {
        const days = calendarAgenda(
            '2026-12-09',
            1,
            [
                ev('pick-up', '2026-12-11T13:00:00Z'),
                ev('visit', '2026-12-11', undefined, true),
                ev('service', '2026-12-09T09:00:00Z'),
                ev('next week', '2026-12-15T09:00:00Z'),
            ],
            UTC,
        );
        expect(days.map((d) => [d.day, d.events.map((e) => e.id)])).toEqual([
            ['2026-12-09', ['service']],
            ['2026-12-11', ['visit', 'pick-up']],
        ]);
    });

    it('lists a multi-day event on every day it covers', () => {
        const days = calendarAgenda(
            '2026-12-09',
            1,
            [ev('bench', '2026-12-08', '2026-12-09', true)],
            UTC,
        );
        expect(days.map((d) => d.day)).toEqual(['2026-12-08', '2026-12-09']);
    });

    it('lists the days of the month that have events over a month, and leaves empty days out', () => {
        const days = calendarAgenda(
            '2026-12-09',
            1,
            [
                ev('before', '2026-11-30T09:00:00Z'),
                ev('first', '2026-12-01T09:00:00Z'),
                ev('service', '2026-12-17T09:00:00Z'),
                ev('stocktake', '2026-12-30', '2027-01-02', true),
                ev('after', '2027-01-01T09:00:00Z'),
            ],
            UTC,
            { agendaRange: 'month' },
        );
        expect(days.map((d) => [d.day, d.events.map((e) => e.id)])).toEqual([
            ['2026-12-01', ['first']],
            ['2026-12-17', ['service']],
            ['2026-12-30', ['stocktake']],
            ['2026-12-31', ['stocktake']],
        ]);
    });
});

describe('the calendar text', () => {
    const text = calendarText('en-GB', BERLIN);

    it('titles a month and a week, and writes days and times in the zone', () => {
        expect(text.title('month', '2026-12-09', 1)).toBe('December 2026');
        expect(text.title('week', '2026-12-09', 1)).toMatch(/^7\s*–\s*13 December 2026$/);
        expect(text.title('agenda', '2026-12-09', 1, undefined, { agendaRange: 'month' })).toBe(
            'December 2026',
        );
        expect(text.weekday('2026-12-09')).toBe('Wed');
        expect(text.dayName('2026-12-09')).toBe('Wednesday 9 December');
        expect(text.fullDate('2026-12-09')).toBe('Wednesday, 9 December 2026');
        expect(text.time('2026-12-09T10:30:00Z')).toBe('11:30');
    });

    it('names an event by its time, title and status', () => {
        const wheel = {
            id: 1,
            title: 'Wheel build',
            status: 'On the bench',
            start: '2026-12-09T10:30:00Z',
        };
        expect(calendarEventName(wheel, text, 'All day')).toBe('11:30, Wheel build, On the bench');
        const visit = { id: 2, title: 'Supplier visit', start: '2026-12-11', allDay: true };
        expect(calendarEventName(visit, text, 'All day')).toBe('All day, Supplier visit');
        expect(
            calendarEventTime(
                { id: 3, start: '2026-12-09T08:00:00Z', end: '2026-12-09T09:30:00Z' },
                text,
                'All day',
            ),
        ).toBe('09:00–10:30');
        expect(calendarEventTime({ id: 4, start: '2026-12-09T08:00:00Z' }, text, 'All day')).toBe(
            '09:00',
        );
    });

    it('adds the detail after the title', () => {
        const bleed = {
            id: 6,
            title: 'Brake bleed #1045',
            detail: 'Bench 2',
            start: '2026-12-09T09:00:00Z',
        };
        expect(calendarEventName(bleed, text, 'All day')).toBe('10:00, Brake bleed #1045, Bench 2');
    });

    it('puts the detail before the span words', () => {
        const words = { span: '{start} to {end}', continued: 'continued' };
        const out = {
            id: 7,
            title: 'Bench 2 out',
            detail: 'Parts on order',
            status: 'Late',
            start: '2026-12-09',
            end: '2026-12-12',
        };
        expect(calendarEventName(out, text, 'All day', { ...words, day: '2026-12-10' })).toBe(
            'All day, Bench 2 out, Parts on order, 9 December to 12 December, continued, Late',
        );
    });

    it('puts the days of a multi-day event in its name, and says a later piece continues', () => {
        const words = { span: '{start} to {end}', continued: 'continued' };
        const bench = { id: 5, title: 'Bench 2 out', start: '2026-12-09', end: '2026-12-12' };
        expect(calendarEventName(bench, text, 'All day', words)).toBe(
            'All day, Bench 2 out, 9 December to 12 December',
        );
        expect(calendarEventName(bench, text, 'All day', { ...words, day: '2026-12-10' })).toBe(
            'All day, Bench 2 out, 9 December to 12 December, continued',
        );
        // A timed event across midnight is named with its real start and end.
        const night = {
            id: 6,
            title: 'Night',
            start: '2026-12-09T22:30:00Z',
            end: '2026-12-09T23:15:00Z',
        };
        expect(calendarEventName(night, text, 'All day', words)).toBe('23:30–00:15, Night');
        expect(calendarEventName(night, text, 'All day', { ...words, day: '2026-12-10' })).toBe(
            '23:30–00:15, Night, continued',
        );
    });

    it('writes the Gregorian grid in the locale, its digits in headings and day numbers alike', () => {
        for (const locale of ['fa-IR', 'ar-SA', 'th-TH', 'ja-JP', 'zh-CN', 'ko-KR']) {
            const local = calendarText(locale, UTC);
            const digits = new Intl.NumberFormat(locale, { useGrouping: false });
            const title = local.title('month', '2026-12-09', 1);
            expect(title).toContain(digits.format(2026));
            // The bare number, never the suffix a language writes after a day ("9日", "9일").
            expect(local.dayNumber('2026-12-09')).toBe(digits.format(9));
            expect(local.dayNumber('2026-12-31')).toBe(digits.format(31));
            expect(local.number(50)).toBe(digits.format(50));
            const week = local.title('week', '2026-12-09', 1);
            expect(week).toContain(digits.format(7));
            expect(week).toContain(digits.format(13));
        }
    });

    it('takes the given language when Intl accepts it, else the runtime default', () => {
        expect(calendarLocale('de-DE')).toBe('de-DE');
        const runtime = new Intl.DateTimeFormat().resolvedOptions().locale;
        expect(calendarLocale('not a tag!')).toBe(runtime);
        expect(calendarLocale(undefined)).toBe(runtime);
    });
});

describe('calendarDayPieces', () => {
    // Tuesday 8 December 14:00 to Thursday 10 December 11:00 in Berlin: a bar of 45 hours.
    const respray = ev('respray', '2026-12-08T14:00:00+01:00', '2026-12-10T11:00:00+01:00');
    const parts = (day: string, events: Ev[]) =>
        calendarDayPieces(day, events, BERLIN).map((p) => [
            p.event.id,
            p.allDay,
            p.startsBefore,
            p.endsAfter,
        ]);

    it('lists a multi-day timed job on each day it touches, with its part', () => {
        expect(parts('2026-12-08', [respray])).toEqual([['respray', false, false, true]]);
        expect(parts('2026-12-09', [respray])).toEqual([['respray', false, true, true]]);
        expect(parts('2026-12-10', [respray])).toEqual([['respray', false, true, false]]);
        expect(parts('2026-12-11', [respray])).toEqual([]);
        expect(calendarDayPieces('2026-12-09', [respray], BERLIN)[0]!.day).toBe('2026-12-09');
    });

    it('lists a short night job on both days', () => {
        // 23:30 to 00:15 in Berlin, on the night from Wednesday 9 to Thursday 10 December.
        const night = ev('night', '2026-12-09T22:30:00Z', '2026-12-09T23:15:00Z');
        expect(parts('2026-12-09', [night])).toEqual([['night', false, false, true]]);
        expect(parts('2026-12-10', [night])).toEqual([['night', false, true, false]]);
    });

    it('puts all-day events first, then pieces by their start on the day', () => {
        const visit = ev('visit', '2026-12-10', undefined, true);
        const bleed = ev('bleed', '2026-12-10T10:00:00+01:00', '2026-12-10T11:00:00+01:00');
        const pads = ev('pads', '2026-12-10T10:00:00+01:00', '2026-12-10T10:30:00+01:00');
        const soak = ev('soak', '2026-12-10T22:00:00+01:00', '2026-12-11T02:00:00+01:00');
        expect(
            calendarDayPieces('2026-12-10', [soak, bleed, pads, respray, visit], BERLIN).map(
                (p) => p.event.id,
            ),
        ).toEqual(['visit', 'respray', 'bleed', 'pads', 'soak']);
    });

    it('lists nothing for a day no event touches', () => {
        const wheel = ev('wheel', '2026-12-09T10:00:00Z', '2026-12-09T11:00:00Z');
        expect(calendarDayPieces('2026-12-12', [wheel, respray], BERLIN)).toEqual([]);
    });

    it('reads a plain-day all-day event on every day it covers, never split', () => {
        const stock = ev('stock', '2026-12-08', '2026-12-10');
        for (const day of ['2026-12-08', '2026-12-09', '2026-12-10']) {
            expect(parts(day, [stock])).toEqual([['stock', true, false, false]]);
        }
        expect(parts('2026-12-11', [stock])).toEqual([]);
    });
});

describe('calendarPieceTime', () => {
    const text = calendarText('en-GB', BERLIN);
    const respray = ev('respray', '2026-12-08T14:00:00+01:00', '2026-12-10T11:00:00+01:00');
    const timeOn = (day: string, event: Ev, using: CalendarText = text) =>
        calendarDayPieces(day, [event], BERLIN).map((p) => calendarPieceTime(p, using, 'All day'));

    it('prints a first day to 24:00, a last day from 00:00 and a middle day as the all-day word', () => {
        expect(timeOn('2026-12-08', respray)).toEqual(['14:00–24:00']);
        expect(timeOn('2026-12-09', respray)).toEqual(['All day']);
        expect(timeOn('2026-12-10', respray)).toEqual(['00:00–11:00']);
        const night = ev('night', '2026-12-09T22:30:00Z', '2026-12-09T23:15:00Z');
        expect(timeOn('2026-12-09', night)).toEqual(['23:30–24:00']);
        expect(timeOn('2026-12-10', night)).toEqual(['00:00–00:15']);
    });

    it('writes 24:00 for an end at the next midnight, and a midnight-to-midnight piece as the all-day word', () => {
        const late = ev('late', '2026-12-10T22:00:00+01:00', '2026-12-11T00:00:00+01:00');
        expect(timeOn('2026-12-10', late)).toEqual(['22:00–24:00']);
        expect(timeOn('2026-12-11', late)).toEqual([]);
        const whole = ev('whole', '2026-12-10T00:00:00+01:00', '2026-12-11T00:00:00+01:00');
        expect(timeOn('2026-12-10', whole)).toEqual(['All day']);
        expect(timeOn('2026-12-11', whole)).toEqual([]);
        // A bar that ends at a midnight: its last day is a whole day too.
        const two = ev('two', '2026-12-08T14:00:00+01:00', '2026-12-11T00:00:00+01:00');
        expect(timeOn('2026-12-10', two)).toEqual(['All day']);
    });

    it('prints a piece that starts and ends on its day as calendarEventTime does', () => {
        const wheel = ev('wheel', '2026-12-09T10:30:00Z', '2026-12-09T12:00:00Z');
        const open = ev('open', '2026-12-09T10:30:00Z');
        const visit = ev('visit', '2026-12-09', undefined, true);
        for (const event of [wheel, open, visit]) {
            expect(timeOn('2026-12-09', event)).toEqual([
                calendarEventTime(event, text, 'All day'),
            ]);
        }
        expect(timeOn('2026-12-09', wheel)).toEqual(['11:30–13:00']);
    });

    it('writes 00:00 and 24:00 from a CalendarText without the new methods', () => {
        const plain: CalendarText = { ...text };
        delete plain.dayStart;
        delete plain.dayEnd;
        expect(timeOn('2026-12-08', respray, plain)).toEqual(['14:00–24:00']);
        expect(timeOn('2026-12-10', respray, plain)).toEqual([`${text.hour(0)}–11:00`]);
    });
});

describe("a day's parts at the edges", () => {
    const text = calendarText('en-GB', BERLIN);
    const timeOn = (day: string, event: Ev) =>
        calendarDayPieces(day, [event], BERLIN).map((p) => calendarPieceTime(p, text, 'All day'));
    const ids = (day: string, events: Ev[], zone = BERLIN) =>
        calendarDayPieces(day, events, zone).map((p) => p.event.id);

    it('sorts a 25-hour day by the wall clock, and writes 24:00 for an end across the change', () => {
        // Sunday 25 October 2026: Berlin's clocks go back from 03:00 CEST to 02:00 CET.
        const first = ev('first', '2026-10-25T02:30:00+02:00', '2026-10-25T03:00:00+02:00');
        const repeat = ev('repeat', '2026-10-25T02:15:00+01:00', '2026-10-25T02:45:00+01:00');
        // The later instant reads the earlier wall time, and the wall clock decides.
        expect(ids('2026-10-25', [first, repeat])).toEqual(['repeat', 'first']);
        const over = ev('over', '2026-10-24T22:00:00+02:00', '2026-10-26T00:00:00+01:00');
        expect(timeOn('2026-10-24', over)).toEqual(['22:00–24:00']);
        expect(timeOn('2026-10-25', over)).toEqual(['All day']);
        expect(timeOn('2026-10-26', over)).toEqual([]);
    });

    it('writes 24:00 for an end at the midnight after a 23-hour day', () => {
        // Sunday 29 March 2026: Berlin's clocks go forward from 02:00 CET to 03:00 CEST.
        const spring = ev('spring', '2026-03-29T01:00:00+01:00', '2026-03-30T00:00:00+02:00');
        expect(timeOn('2026-03-29', spring)).toEqual(['01:00–24:00']);
        expect(timeOn('2026-03-30', spring)).toEqual([]);
        const early = ev('early', '2026-03-29T04:00:00+02:00', '2026-03-29T05:00:00+02:00');
        expect(ids('2026-03-29', [early, spring])).toEqual(['spring', 'early']);
    });

    it('keeps an event with no end, or an end not after its start, on its first day', () => {
        const open = ev('open', '2026-12-09T23:30:00+01:00');
        const back = ev('back', '2026-12-09T23:30:00+01:00', '2026-12-09T22:00:00+01:00');
        for (const event of [open, back]) {
            const [piece] = calendarDayPieces('2026-12-09', [event], BERLIN);
            expect(piece).toMatchObject({ startsBefore: false, endsAfter: false });
            expect(ids('2026-12-10', [event])).toEqual([]);
        }
    });

    it('reads a first day that starts at midnight as the all-day word', () => {
        const strip = ev('strip', '2026-12-08T00:00:00+01:00', '2026-12-09T11:00:00+01:00');
        expect(timeOn('2026-12-08', strip)).toEqual(['All day']);
        expect(timeOn('2026-12-09', strip)).toEqual(['00:00–11:00']);
    });

    it("lists a Sunday-first agenda week's parts within its own days", () => {
        // Sunday 6 to Saturday 12 December 2026; the job crosses into Sunday 13.
        const late = ev('late', '2026-12-12T22:00:00Z', '2026-12-13T02:00:00Z');
        const sunday = ev('sunday', '2026-12-06T09:00:00Z', '2026-12-06T10:00:00Z');
        const next = ev('next', '2026-12-13T09:00:00Z', '2026-12-13T10:00:00Z');
        const days = calendarAgenda('2026-12-09', 0, [late, sunday, next], UTC);
        expect(days.map((d) => d.day)).toEqual(['2026-12-06', '2026-12-12']);
        expect(days.map((d) => ids(d.day, [late, sunday, next], UTC))).toEqual([
            ['sunday'],
            ['late'],
        ]);
        expect(ids('2026-12-13', [late, sunday, next], UTC)).toEqual(['late', 'next']);
    });
});

describe('the end of a day', () => {
    it('writes the end of a day as 24:00 in a 24-hour language and as its own midnight in a 12-hour one', () => {
        for (const locale of ['en-GB', 'de-DE', 'pl-PL']) {
            const local = calendarText(locale, UTC);
            expect(local.dayEnd!()).toBe(
                new Intl.DateTimeFormat(locale, {
                    hour: '2-digit',
                    minute: '2-digit',
                    hourCycle: 'h24',
                    timeZone: 'UTC',
                    calendar: 'gregory',
                }).format(Date.UTC(2000, 0, 1)),
            );
            expect(local.dayStart!()).toBe(local.hour(0));
        }
        expect(calendarText('en-GB', UTC).dayEnd!()).toMatch(/^24\D00$/);
        const us = calendarText('en-US', UTC);
        expect(us.dayEnd!()).toBe(us.dayStart!());
        expect(us.dayStart!()).toBe(us.hour(0));
    });

    it('names a piece by its part of the day', () => {
        const text = calendarText('en-GB', BERLIN);
        const respray = {
            id: 1038,
            title: 'Frame respray #1038',
            start: '2026-12-08T14:00:00+01:00',
            end: '2026-12-10T11:00:00+01:00',
        };
        const words = { span: '{start} to {end}', continued: 'continued' };
        const nameOn = (day: string) =>
            calendarEventName(respray, text, 'All day', {
                ...words,
                day,
                piece: calendarDayPieces(day, [respray], BERLIN)[0]!,
            });
        expect(nameOn('2026-12-08')).toBe(
            '14:00–24:00, Frame respray #1038, 8 December to 10 December',
        );
        expect(nameOn('2026-12-09')).toBe(
            'All day, Frame respray #1038, 8 December to 10 December, continued',
        );
        expect(nameOn('2026-12-10')).toBe(
            '00:00–11:00, Frame respray #1038, 8 December to 10 December, continued',
        );
    });
});

describe('day and work-week views, snapping and moved times', () => {
    // Wednesday 9 December 2026; its Monday-first week runs from 7 to 13 December.
    it('workweek range is the first to last work day', () => {
        expect(calendarRange('workweek', '2026-12-09', 1)).toEqual({
            start: '2026-12-07',
            end: '2026-12-11',
        });
        expect(calendarRange('workweek', '2026-12-09', 0, [2, 4, 6])).toEqual({
            start: '2026-12-08',
            end: '2026-12-12',
        });
        // Invalid and repeated entries are dropped; an empty result is Monday to Friday.
        expect(calendarShownDays('workweek', '2026-12-09', 1, [3, 3, 9, 0, 1.5])).toEqual([
            '2026-12-09',
        ]);
        expect(calendarShownDays('workweek', '2026-12-09', 1, [8])).toHaveLength(5);
        expect(calendarRange('day', '2026-12-09', 1)).toEqual({
            start: '2026-12-09',
            end: '2026-12-09',
        });
    });

    it("workweek step lands on the next week's first work day", () => {
        expect(calendarStep('workweek', '2026-12-09', 1)).toBe('2026-12-14');
        expect(calendarStep('workweek', '2026-12-13', -1)).toBe('2026-11-30');
        expect(calendarStep('workweek', '2026-12-09', 1, [3, 5])).toBe('2026-12-16');
    });

    it('day step moves one day', () => {
        expect(calendarStep('day', '2026-12-09', 1)).toBe('2026-12-10');
        expect(calendarStep('day', '2026-12-01', -1)).toBe('2026-11-30');
    });

    it('calendarWeek lays bars over shown days and cuts them at hidden ones', () => {
        const days = calendarShownDays('workweek', '2026-12-09', 1);
        const events = [
            ev('closed', '2026-12-10', '2026-12-13', true),
            ev('stock', '2026-12-05', '2026-12-08', true),
            ev('jan', '2026-12-11T09:00:00Z', '2026-12-11T10:00:00Z'),
        ];
        const week = calendarWeek('2026-12-09', 1, events, UTC, days);
        expect(week.days).toEqual(days);
        expect(
            week.allDay.map(({ event, startCol, span, continuesBefore, continuesAfter }) => ({
                id: event.id,
                startCol,
                span,
                continuesBefore,
                continuesAfter,
            })),
        ).toEqual([
            { id: 'stock', startCol: 0, span: 2, continuesBefore: true, continuesAfter: false },
            { id: 'closed', startCol: 3, span: 2, continuesBefore: false, continuesAfter: true },
        ]);
        expect(week.timed.map((block) => [block.event.id, block.day])).toEqual([['jan', 4]]);
        // A gap in the shown days cuts a bar into a piece either side of it.
        const gapped = calendarWeek('2026-12-09', 1, events, UTC, ['2026-12-10', '2026-12-12']);
        expect(gapped.allDay.map((bar) => [bar.startCol, bar.span, bar.continuesAfter])).toEqual([
            [0, 1, true],
            [1, 1, true],
        ]);
        // Without days, the whole week as before.
        expect(calendarWeek('2026-12-09', 1, events, UTC).days).toHaveLength(7);
    });

    it('snaps 9:38 to 9:45 at 15 and to 9:40 at 5', () => {
        expect(calendarSnap(9 * 60 + 38, 15)).toBe(9 * 60 + 45);
        expect(calendarSnap(9 * 60 + 38, 5)).toBe(9 * 60 + 40);
        expect(calendarSnap(9 * 60 + 37, 15)).toBe(9 * 60 + 30);
    });

    it('zonedInstant skips the spring-forward hour in Europe/Berlin', () => {
        expect(zonedInstant('2026-03-29', 2 * 60 + 30, BERLIN)).toBe('2026-03-29T03:00:00+02:00');
        expect(zonedInstant('2026-12-11', 9 * 60, BERLIN)).toBe('2026-12-11T09:00:00+01:00');
        expect(zonedInstant('2026-12-11', 24 * 60, UTC)).toBe('2026-12-12T00:00:00+00:00');
    });

    it('moves an event and keeps its length', () => {
        const brake = ev('brake', '2026-12-09T10:00:00+01:00', '2026-12-09T11:30:00+01:00');
        expect(calendarMoved(brake, { day: '2026-12-11', minutes: 9 * 60 }, BERLIN)).toEqual({
            start: '2026-12-11T09:00:00+01:00',
            end: '2026-12-11T10:30:00+01:00',
        });
    });

    it('gives a no-end event an end on resize', () => {
        const pick = ev('pick', '2026-12-09T16:30:00+01:00');
        expect(calendarResized(pick, 17 * 60 + 15, BERLIN)).toEqual({
            start: '2026-12-09T16:30:00+01:00',
            end: '2026-12-09T17:15:00+01:00',
        });
        expect(calendarMoved(pick, { day: '2026-12-10', minutes: 8 * 60 }, BERLIN).end).toBe(
            '2026-12-10T08:30:00+01:00',
        );
    });

    it('names the state after the detail', () => {
        const text = calendarText('en-GB', UTC);
        const event = {
            ...ev('bleed', '2026-12-09T10:00:00Z'),
            title: 'Brake bleed #1045',
            detail: 'Bench 2',
            status: 'Booked',
        };
        expect(calendarEventName(event, text, 'All day', { state: 'tentative' })).toBe(
            '10:00, Brake bleed #1045, Bench 2, tentative, Booked',
        );
    });
});

describe('calendarCellGround', () => {
    it('takes the cell and its first row, and nothing else the cell holds', () => {
        const cell = document.createElement('div');
        cell.innerHTML =
            '<div><span>9</span><span data-kind="cell"><b>Parts day</b></span></div>' +
            '<button>Wheel build</button><div><p><span data-kind="heading">x</span></p></div>';
        const outside = document.createElement('button');
        const [head, event, panel] = [...cell.children] as Element[];
        expect(calendarCellGround(cell, cell)).toBe(true);
        expect(calendarCellGround(cell, head!)).toBe(true);
        expect(calendarCellGround(cell, head!.querySelector('span')!)).toBe(true);
        expect(calendarCellGround(cell, head!.querySelector('b')!)).toBe(true);
        expect(calendarCellGround(cell, event!)).toBe(false);
        expect(calendarCellGround(cell, panel!.querySelector('span')!)).toBe(false);
        expect(calendarCellGround(cell, outside)).toBe(false);
        expect(calendarCellGround(cell, null)).toBe(false);
    });
});

describe('the days view', () => {
    it('shows N days from the date, whatever the week start, and steps by N', () => {
        const three = { days: 3 };
        expect(calendarRange('days', '2026-12-09', 1, undefined, three)).toEqual({
            start: '2026-12-09',
            end: '2026-12-11',
        });
        expect(calendarRange('days', '2026-12-09', 0, undefined, three)).toEqual({
            start: '2026-12-09',
            end: '2026-12-11',
        });
        expect(calendarShownDays('days', '2026-12-30', 1, undefined, three)).toEqual([
            '2026-12-30',
            '2026-12-31',
            '2027-01-01',
        ]);
        expect(calendarStep('days', '2026-12-09', 1, undefined, 1, three)).toBe('2026-12-12');
        expect(calendarStep('days', '2026-12-09', -2, undefined, 1, three)).toBe('2026-12-03');
        expect(calendarRange('days', '2026-12-09', 1, undefined, { days: 1 })).toEqual({
            start: '2026-12-09',
            end: '2026-12-09',
        });
        expect(calendarShownDays('days', '2026-12-09', 1, undefined, { days: 14 })).toHaveLength(
            14,
        );
    });

    it('clamps the count to 1 to 14, and takes 3 for no count', () => {
        expect(calendarSpanDays()).toBe(3);
        expect(calendarSpanDays(Number.NaN)).toBe(3);
        expect(calendarSpanDays(0)).toBe(1);
        expect(calendarSpanDays(-4)).toBe(1);
        expect(calendarSpanDays(2.9)).toBe(2);
        expect(calendarSpanDays(30)).toBe(14);
        expect(calendarRange('days', '2026-12-09', 1)).toEqual({
            start: '2026-12-09',
            end: '2026-12-11',
        });
    });

    it('lays out N days of hours, bars cut at the span', () => {
        const days = calendarShownDays('days', '2026-12-09', 1, undefined, { days: 2 });
        const week = calendarWeek(
            '2026-12-09',
            1,
            [ev('bench', '2026-12-08', '2026-12-12', true), ev('wheel', '2026-12-10T09:00:00Z')],
            UTC,
            days,
        );
        expect(week.days).toEqual(['2026-12-09', '2026-12-10']);
        expect(week.allDay.map((bar) => [bar.startCol, bar.span])).toEqual([[0, 2]]);
        expect(week.timed.map((block) => block.day)).toEqual([1]);
    });

    it('titles the span by its days', () => {
        const text = calendarText('en-GB', UTC);
        expect(text.title('days', '2026-12-09', 1, undefined, { days: 3 })).toMatch(
            /^9\s*–\s*11 December 2026$/,
        );
    });
});

describe('calendarPieceState', () => {
    const zone = 'Europe/Berlin';
    const at = (iso: string) => new Date(iso).getTime();
    const events = [
        {
            id: 'check',
            title: 'Bench check',
            start: '2026-12-10T08:00:00+01:00',
            end: '2026-12-10T09:00:00+01:00',
        },
        {
            id: 'course',
            title: 'Wheel truing',
            start: '2026-12-10T10:00:00+01:00',
            end: '2026-12-10T12:00:00+01:00',
        },
        { id: 'pickup', title: 'Pick-up', start: '2026-12-10T16:00:00+01:00' },
        { id: 'count', title: 'Stock count', start: '2026-12-10', allDay: true },
    ];
    const pieces = calendarDayPieces('2026-12-10', events, zone);
    const stateOf = (id: string, now: string) =>
        calendarPieceState(
            pieces.find((piece) => piece.event.id === id)!,
            at(now),
        );

    it('says ended, now or nothing of a timed part, and nothing of an all-day one', () => {
        expect(stateOf('check', '2026-12-10T10:30:00+01:00')).toBe('ended');
        expect(stateOf('course', '2026-12-10T10:30:00+01:00')).toBe('now');
        expect(stateOf('course', '2026-12-10T10:00:00+01:00')).toBe('now');
        expect(stateOf('course', '2026-12-10T12:00:00+01:00')).toBe('ended');
        expect(stateOf('pickup', '2026-12-10T10:30:00+01:00')).toBeNull();
        expect(stateOf('count', '2026-12-10T10:30:00+01:00')).toBeNull();
    });

    it('gives an event with no end its 30 minutes', () => {
        expect(stateOf('pickup', '2026-12-10T16:29:00+01:00')).toBe('now');
        expect(stateOf('pickup', '2026-12-10T16:30:00+01:00')).toBe('ended');
    });
});

describe("the wall's day words", () => {
    it('names a weekday whole and dates a day with a short month', () => {
        const text = calendarText('en-GB', 'Europe/Berlin');
        expect(text.weekdayName?.('2026-12-10')).toBe('Thursday');
        expect(text.shortDay?.('2026-12-10')).toBe('10 Dec');
        expect(text.dayNameShort?.('2026-12-10')).toMatch(/^Thu,? 10 Dec$/);
        expect(calendarText('de').weekdayName?.('2026-12-10')).toBe('Donnerstag');
    });
});
