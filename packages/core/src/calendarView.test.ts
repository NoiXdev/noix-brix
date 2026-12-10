import { describe, expect, it } from 'vitest';
import {
    addDays,
    calendarAgenda,
    calendarEventName,
    calendarEventTime,
    calendarLocale,
    calendarText,
    calendarMonth,
    calendarRange,
    calendarStep,
    calendarWeek,
    isoWeek,
    zonedDay,
    zonedMinutes,
    type CalendarEventLike,
} from './calendarView';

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

    it('turns an event from 23:00 to 01:00 into a bar over two days, in Berlin', () => {
        const night = ev('night', '2026-12-09T22:00:00Z', '2026-12-10T00:00:00Z');
        const berlin = calendarMonth('2026-12-09', 1, [night], BERLIN)[1]!;
        expect(berlin.bars[0]).toMatchObject({ startCol: 2, span: 2 });
        // In UTC the same event ends at midnight and stays on one day.
        const utc = calendarMonth('2026-12-09', 1, [night], UTC)[1]!;
        expect(utc.bars).toEqual([]);
        expect(utc.days[2]!.timed.map((e) => e.id)).toEqual(['night']);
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

    it('lays out 2 000 events quickly', () => {
        const many: Ev[] = Array.from({ length: 2000 }, (_, i) =>
            ev(`e${i}`, Date.UTC(2026, 11, 1 + (i % 31), 8 + (i % 9))),
        );
        const began = performance.now();
        const weeks = calendarMonth('2026-12-09', 1, many, BERLIN);
        expect(performance.now() - began).toBeLessThan(1500);
        expect(weeks.flatMap((w) => w.days).reduce((n, d) => n + d.all.length, 0)).toBe(2000);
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
});

describe('the calendar text', () => {
    const text = calendarText('en-GB', BERLIN);

    it('titles a month and a week, and writes days and times in the zone', () => {
        expect(text.title('month', '2026-12-09', 1)).toBe('December 2026');
        expect(text.title('week', '2026-12-09', 1)).toMatch(/^7\s*–\s*13 December 2026$/);
        expect(text.weekday('2026-12-09')).toBe('Wed');
        expect(text.dayName('2026-12-09')).toBe('Wednesday 9 December');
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

    it('takes the given language when Intl accepts it, else the runtime default', () => {
        expect(calendarLocale('de-DE')).toBe('de-DE');
        const runtime = new Intl.DateTimeFormat().resolvedOptions().locale;
        expect(calendarLocale('not a tag!')).toBe(runtime);
        expect(calendarLocale(undefined)).toBe(runtime);
    });
});
