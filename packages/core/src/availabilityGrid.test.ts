import { describe, expect, it } from 'vitest';
import {
    availabilityAxis,
    availabilityCellMove,
    availabilityConflicts,
    availabilityDayAt,
    availabilityDayBlocks,
    availabilityDayPlaces,
    isWeekendDay,
    weekendDays,
    availabilityDayEntryCap,
    availabilityDayLabelFits,
    availabilityDayMarks,
    availabilityDayWidth,
    availabilityTwelveHour,
    availabilityDayColumns,
    availabilityDays,
    availabilitySlot,
    availabilityDrag,
    availabilityHourMarks,
    availabilityInstant,
    availabilityKeyMove,
    availabilityPieces,
    availabilityPlace,
    availabilityRange,
    availabilityRepeats,
    availabilityRowEntries,
    availabilityRunAxis,
    availabilityShift,
    availabilitySnap,
    availabilitySummary,
    availabilityTapBlock,
    availabilityZoneName,
    availabilityZoneShortName,
    type AvailabilityRowLike,
} from './availabilityGrid';

const ZONE = 'Europe/Berlin';
const DAY = '2026-12-10';
/** 07:00 to 19:00 on Thursday 10 December, Berlin (UTC+1). */
const axis = availabilityAxis(DAY, 1, [7, 19], ZONE);
const at = (time: string, day = DAY) => `${day}T${time}:00+01:00`;

describe('availabilityAxis', () => {
    it('lays the shown days and hours end to end', () => {
        expect(axis.days).toEqual([DAY]);
        expect(axis.span).toBe(720);
        expect(axis.total).toBe(720);
        expect(axis.continuous).toBe(false);
        const two = availabilityAxis(DAY, 2, [7, 19], ZONE);
        expect(two.days).toEqual([DAY, '2026-12-11']);
        expect(two.total).toBe(1440);
    });

    it('is continuous only when the hours meet at midnight', () => {
        expect(availabilityAxis(DAY, 2, [0, 24], ZONE).continuous).toBe(true);
        expect(availabilityAxis(DAY, 2, [6, 24], ZONE).continuous).toBe(false);
    });

    it('reads days and hours that cannot be drawn as the defaults', () => {
        const odd = availabilityAxis(DAY, 9, [20, 3], ZONE);
        expect(odd.days).toHaveLength(7);
        expect([odd.first, odd.last]).toEqual([7 * 60, 19 * 60]);
        expect(availabilityAxis(DAY, 0, [7, 19], ZONE).days).toEqual([DAY]);
    });
});

describe('availabilityPieces', () => {
    it('clips a span to the shown hours of each day', () => {
        expect(availabilityPieces(axis, at('09:00'), at('10:30'))).toEqual([
            { from: 120, to: 210 },
        ]);
        expect(availabilityPieces(axis, at('05:00'), at('08:00'))).toEqual([{ from: 0, to: 60 }]);
        expect(availabilityPieces(axis, at('19:30'), at('21:00'))).toEqual([]);
    });

    it('gives a span over two shown days a piece in each', () => {
        const two = availabilityAxis(DAY, 2, [7, 19], ZONE);
        expect(availabilityPieces(two, at('18:00'), at('08:00', '2026-12-11'))).toEqual([
            { from: 660, to: 720 },
            { from: 720, to: 780 },
        ]);
    });

    it('draws nothing for a span it cannot read or that ends before it starts', () => {
        expect(availabilityPieces(axis, 'soon', at('10:00'))).toEqual([]);
        expect(availabilityPieces(axis, at('11:00'), at('10:00'))).toEqual([]);
    });
});

describe('availabilityRange and availabilityInstant', () => {
    it('reads a range on the axis and writes it back with the zone offset', () => {
        const range = availabilityRange(axis, { start: at('15:00'), end: at('16:00') });
        expect(range).toEqual({ start: 480, end: 540 });
        expect(availabilityInstant(axis, 480, 'start')).toBe('2026-12-10T15:00:00+01:00');
        expect(availabilityInstant(axis, 720, 'end')).toBe('2026-12-10T19:00:00+01:00');
    });

    it('puts an end on a day boundary on the day before', () => {
        const two = availabilityAxis(DAY, 2, [7, 19], ZONE);
        expect(availabilityInstant(two, 720, 'end')).toBe('2026-12-10T19:00:00+01:00');
        expect(availabilityInstant(two, 720, 'start')).toBe('2026-12-11T07:00:00+01:00');
    });

    it('has no range on the axis for one off the shown hours or across two days', () => {
        expect(availabilityRange(axis, { start: at('18:30'), end: at('19:30') })).toBeNull();
        expect(
            availabilityRange(axis, {
                start: at('10:00', '2026-12-11'),
                end: at('11:00', '2026-12-11'),
            }),
        ).toBeNull();
        const two = availabilityAxis(DAY, 2, [7, 19], ZONE);
        expect(
            availabilityRange(two, { start: at('18:00'), end: at('08:00', '2026-12-11') }),
        ).toBeNull();
        const whole = availabilityAxis(DAY, 2, [0, 24], ZONE);
        expect(
            availabilityRange(whole, { start: at('23:00'), end: at('01:00', '2026-12-11') }),
        ).toEqual({
            start: 1380,
            end: 1500,
        });
        expect(availabilityRange(axis, null)).toBeNull();
        expect(availabilityRange(axis, { start: at('16:00'), end: at('15:00') })).toBeNull();
    });
});

describe('availabilitySnap', () => {
    it('takes a divisor of 60 from 5 to 60 and 15 for anything else', () => {
        expect(availabilitySnap(30)).toBe(30);
        expect(availabilitySnap(5)).toBe(5);
        expect(availabilitySnap(7)).toBe(15);
        expect(availabilitySnap(90)).toBe(15);
        expect(availabilitySnap(Number.NaN)).toBe(15);
    });
});

describe('availabilityKeyMove', () => {
    const range = { start: 480, end: 540 };

    it('moves the whole range by one snap with the time handle, keeping its length', () => {
        expect(availabilityKeyMove(axis, range, 'time', 'step-on', 15)).toEqual({
            start: 495,
            end: 555,
        });
        expect(availabilityKeyMove(axis, range, 'time', 'step-back', 15)).toEqual({
            start: 465,
            end: 525,
        });
        expect(availabilityKeyMove(axis, range, 'time', 'page-on', 15)).toEqual({
            start: 540,
            end: 600,
        });
        expect(availabilityKeyMove(axis, range, 'time', 'first', 15)).toEqual({
            start: 0,
            end: 60,
        });
        expect(availabilityKeyMove(axis, range, 'time', 'last', 15)).toEqual({
            start: 660,
            end: 720,
        });
    });

    it('steps an off-grid start to the next grid point', () => {
        expect(availabilityKeyMove(axis, { start: 487, end: 547 }, 'time', 'step-on', 15)).toEqual({
            start: 495,
            end: 555,
        });
        expect(
            availabilityKeyMove(axis, { start: 487, end: 547 }, 'time', 'step-back', 15),
        ).toEqual({
            start: 480,
            end: 540,
        });
    });

    it('clamps at the ends of the shown hours: nothing moves there', () => {
        expect(availabilityKeyMove(axis, { start: 660, end: 720 }, 'time', 'step-on', 15)).toEqual({
            start: 660,
            end: 720,
        });
        expect(availabilityKeyMove(axis, { start: 0, end: 60 }, 'time', 'page-back', 15)).toEqual({
            start: 0,
            end: 60,
        });
        expect(availabilityKeyMove(axis, { start: 620, end: 680 }, 'time', 'page-on', 15)).toEqual({
            start: 660,
            end: 720,
        });
    });

    it('moves the end with the length handle, never under one snap nor past the hours', () => {
        expect(availabilityKeyMove(axis, range, 'length', 'step-on', 15)).toEqual({
            start: 480,
            end: 555,
        });
        expect(availabilityKeyMove(axis, range, 'length', 'page-back', 15)).toEqual({
            start: 480,
            end: 495,
        });
        expect(availabilityKeyMove(axis, range, 'length', 'first', 15)).toEqual({
            start: 480,
            end: 495,
        });
        expect(availabilityKeyMove(axis, range, 'length', 'last', 15)).toEqual({
            start: 480,
            end: 720,
        });
        expect(
            availabilityKeyMove(axis, { start: 480, end: 495 }, 'length', 'step-back', 15),
        ).toEqual({
            start: 480,
            end: 495,
        });
    });

    it('stays inside its day when the hours do not meet at midnight', () => {
        const two = availabilityAxis(DAY, 2, [7, 19], ZONE);
        expect(availabilityKeyMove(two, { start: 660, end: 720 }, 'time', 'step-on', 15)).toEqual({
            start: 660,
            end: 720,
        });
        expect(availabilityKeyMove(two, { start: 720, end: 780 }, 'time', 'step-back', 15)).toEqual(
            {
                start: 720,
                end: 780,
            },
        );
        expect(availabilityKeyMove(two, { start: 730, end: 790 }, 'length', 'last', 15)).toEqual({
            start: 730,
            end: 1440,
        });
    });

    it('runs into the next day when the hours meet at midnight', () => {
        const whole = availabilityAxis(DAY, 2, [0, 24], ZONE);
        expect(
            availabilityKeyMove(whole, { start: 1410, end: 1440 }, 'time', 'step-on', 15),
        ).toEqual({
            start: 1425,
            end: 1455,
        });
        expect(availabilityKeyMove(whole, { start: 1410, end: 1440 }, 'time', 'last', 15)).toEqual({
            start: 2850,
            end: 2880,
        });
    });
});

describe('availabilityDrag', () => {
    const range = { start: 480, end: 540 };

    it('moves the whole range by a snapped distance', () => {
        expect(availabilityDrag(axis, range, 'move', 37, 15)).toEqual({ start: 510, end: 570 });
        expect(availabilityDrag(axis, range, 'move', -1000, 15)).toEqual({ start: 0, end: 60 });
    });

    it('moves one edge alone, never past the other less a snap', () => {
        expect(availabilityDrag(axis, range, 'start', -50, 15)).toEqual({ start: 435, end: 540 });
        expect(availabilityDrag(axis, range, 'start', 200, 15)).toEqual({ start: 525, end: 540 });
        expect(availabilityDrag(axis, range, 'end', 100, 15)).toEqual({ start: 480, end: 645 });
        expect(availabilityDrag(axis, range, 'end', -100, 15)).toEqual({ start: 480, end: 495 });
        expect(availabilityDrag(axis, range, 'end', 1000, 15)).toEqual({ start: 480, end: 720 });
    });
});

describe('availabilityPlace', () => {
    it('starts the range at the snapped point pressed, its length kept and clamped', () => {
        expect(availabilityPlace(axis, 368, 60, 15)).toEqual({ start: 360, end: 420 });
        expect(availabilityPlace(axis, 700, 60, 15)).toEqual({ start: 660, end: 720 });
        expect(availabilityPlace(axis, 100, 2000, 15)).toEqual({ start: 0, end: 720 });
    });

    it('places it in the day pressed', () => {
        const two = availabilityAxis(DAY, 2, [7, 19], ZONE);
        expect(availabilityPlace(two, 1430, 60, 15)).toEqual({ start: 1380, end: 1440 });
        expect(availabilityPlace(two, 725, 60, 15)).toEqual({ start: 720, end: 780 });
    });
});

const rows: AvailabilityRowLike[] = [
    { id: 'a', blocks: [{ start: at('15:00'), end: at('15:30') }] },
    { id: 'b', blocks: [{ start: at('15:30'), end: at('16:30'), kind: 'tentative' }] },
    { id: 'c', blocks: [{ start: at('09:00'), end: at('10:00') }] },
    { id: 'd', access: 'no-permission' },
    { id: 'e', blocks: [{ start: at('14:00'), end: at('17:00'), kind: 'out-of-office' }] },
    {
        id: 'f',
        blocks: [
            { start: at('15:00'), end: at('15:15'), kind: 'tentative' },
            { start: at('15:45'), end: at('16:00') },
        ],
    },
    { id: 'g', access: 'loading' },
    { id: 'h', workingHours: [{ start: at('09:00'), end: at('12:00') }] },
];

describe('availabilitySummary', () => {
    it('counts free, busy, tentative and not shown over the range', () => {
        const summary = availabilitySummary(rows, { start: at('15:00'), end: at('16:00') });
        expect(summary).toEqual({
            free: 2,
            busy: 3,
            tentative: 1,
            hidden: 2,
            states: {
                a: 'busy',
                b: 'tentative',
                c: 'free',
                d: 'hidden',
                e: 'busy',
                f: 'busy',
                g: 'hidden',
                h: 'free',
            },
        });
    });

    it('counts a block that only touches the range as free', () => {
        expect(
            availabilitySummary(rows.slice(2, 3), { start: at('10:00'), end: at('11:00') }).free,
        ).toBe(1);
    });

    it('has no states without a range', () => {
        expect(availabilitySummary(rows, null)).toEqual({
            free: 0,
            busy: 0,
            tentative: 0,
            hidden: 2,
            states: { d: 'hidden', g: 'hidden' },
        });
    });
});

describe('availabilityRowEntries with closures', () => {
    it('lists a closure with its label, after a block and before the hours that start with it', () => {
        const entries = availabilityRowEntries({
            id: 'a',
            blocks: [{ start: at('09:00'), end: at('10:00') }],
            closures: [{ start: at('09:00'), end: at('12:00'), label: 'Closed morning' }],
            workingHours: [{ start: at('09:00'), end: at('17:00') }],
        });
        expect(entries.map((entry) => [entry.kind, entry.title])).toEqual([
            ['busy', undefined],
            ['closure', 'Closed morning'],
            ['working-hours', undefined],
        ]);
    });
});

describe('availabilityRowEntries', () => {
    it('lists the blocks and the working hours in time order', () => {
        const entries = availabilityRowEntries({
            id: 'x',
            blocks: [
                { start: at('15:00'), end: at('15:30'), title: 'Brake bleed #1045' },
                { start: at('09:00'), end: at('10:30') },
                { start: at('08:00'), end: at('08:30'), kind: 'tentative' },
            ],
            workingHours: [{ start: at('09:00'), end: at('17:00') }],
        });
        expect(entries.map((entry) => [entry.kind, entry.start])).toEqual([
            ['tentative', at('08:00')],
            ['busy', at('09:00')],
            ['working-hours', at('09:00')],
            ['busy', at('15:00')],
        ]);
        expect(entries[3]!.title).toBe('Brake bleed #1045');
    });

    it('lists nothing for a row that does not show its calendar', () => {
        expect(
            availabilityRowEntries({ id: 'x', access: 'error', blocks: rows[0]!.blocks }),
        ).toEqual([]);
    });
});

describe('availabilityShift', () => {
    it('moves a range by whole days, its wall times kept across a change of the clocks', () => {
        expect(availabilityShift({ start: at('15:00'), end: at('16:00') }, 1, ZONE)).toEqual({
            start: '2026-12-11T15:00:00+01:00',
            end: '2026-12-11T16:00:00+01:00',
        });
        expect(
            availabilityShift(
                { start: '2026-03-28T10:00:00+01:00', end: '2026-03-28T11:00:00+01:00' },
                1,
                ZONE,
            ),
        ).toEqual({ start: '2026-03-29T10:00:00+02:00', end: '2026-03-29T11:00:00+02:00' });
    });

    it('leaves a range it cannot read as it is', () => {
        const odd = { start: 'soon', end: at('16:00') };
        expect(availabilityShift(odd, 1, ZONE)).toBe(odd);
    });
});

describe('availabilityZoneName', () => {
    it("writes the zone's long name in the language", () => {
        expect(availabilityZoneName('en', ZONE, at('10:00'))).toBe('Central European Time');
        expect(availabilityZoneName('de', ZONE, at('10:00'))).toBe('Mitteleuropäische Zeit');
    });

    it('falls back to the id for a zone it cannot name, and is empty without one', () => {
        expect(availabilityZoneName('en', 'Nowhere/Else', at('10:00'))).toBe('Nowhere/Else');
        expect(availabilityZoneName('en', undefined, at('10:00'))).toBe('');
    });
});

describe('the days the clocks change on (Berlin)', () => {
    const SPRING = '2026-03-29';
    const AUTUMN = '2026-10-25';
    const spring = availabilityAxis(SPRING, 1, [0, 24], ZONE);
    const autumn = availabilityAxis(AUTUMN, 1, [0, 24], ZONE);

    it('writes a position back as the instant it is drawn at, in real minutes', () => {
        // 15:00 summer time is 14 real hours after midnight on the day the clocks spring forward.
        const range = availabilityRange(spring, {
            start: `${SPRING}T15:00:00+02:00`,
            end: `${SPRING}T16:00:00+02:00`,
        });
        expect(range).toEqual({ start: 840, end: 900 });
        expect(availabilityInstant(spring, 840, 'start')).toBe(`${SPRING}T15:00:00+02:00`);
        expect(availabilityInstant(spring, 900, 'end')).toBe(`${SPRING}T16:00:00+02:00`);
        expect(availabilityInstant(spring, 60, 'start')).toBe(`${SPRING}T01:00:00+01:00`);
        expect(availabilityInstant(spring, 120, 'start')).toBe(`${SPRING}T03:00:00+02:00`);
        // In autumn the hour from 02:00 comes twice: the second is a different instant.
        expect(availabilityInstant(autumn, 120, 'start')).toBe(`${AUTUMN}T02:00:00+02:00`);
        expect(availabilityInstant(autumn, 180, 'start')).toBe(`${AUTUMN}T02:00:00+01:00`);
        expect(availabilityInstant(autumn, 900, 'start')).toBe(`${AUTUMN}T14:00:00+01:00`);
    });

    it('moves a range by key and comes back to the times it shows', () => {
        const range = availabilityRange(spring, {
            start: `${SPRING}T15:00:00+02:00`,
            end: `${SPRING}T16:00:00+02:00`,
        })!;
        const moved = availabilityKeyMove(spring, range, 'time', 'step-on', 15);
        expect(availabilityInstant(spring, moved.start, 'start')).toBe(`${SPRING}T15:15:00+02:00`);
        expect(availabilityInstant(spring, moved.end, 'end')).toBe(`${SPRING}T16:15:00+02:00`);
        const autumnRange = availabilityRange(autumn, {
            start: `${AUTUMN}T15:00:00+01:00`,
            end: `${AUTUMN}T16:00:00+01:00`,
        })!;
        expect(autumnRange).toEqual({ start: 960, end: 1020 });
        const back = availabilityKeyMove(autumn, autumnRange, 'time', 'step-back', 15);
        expect(availabilityInstant(autumn, back.start, 'start')).toBe(`${AUTUMN}T14:45:00+01:00`);
    });

    it('draws a short day an hour shorter and a long one an hour longer', () => {
        // The spring day has 23 hours: its last place for an hour-long range starts at 22:00 real.
        expect(spring.total).toBe(1380);
        expect(autumn.total).toBe(1500);
        const last = availabilityKeyMove(spring, { start: 0, end: 60 }, 'time', 'last', 15);
        expect(last).toEqual({ start: 1320, end: 1380 });
        expect(availabilityInstant(spring, last.end, 'end')).toBe('2026-03-30T00:00:00+02:00');
        // The autumn day has 25, all drawn: its last hour is no longer cut.
        expect(
            availabilityPieces(autumn, `${AUTUMN}T23:00:00+01:00`, '2026-10-26T00:00:00+01:00'),
        ).toEqual([{ from: 1440, to: 1500 }]);
        expect(
            availabilityPieces(autumn, `${AUTUMN}T03:00:00+01:00`, `${AUTUMN}T04:00:00+01:00`),
        ).toEqual([{ from: 240, to: 300 }]);
        expect(availabilityInstant(autumn, 1500, 'end')).toBe('2026-10-26T00:00:00+01:00');
    });

    it('places each hour label at the real minute its wall hour starts', () => {
        const springMarks = availabilityHourMarks(spring);
        expect(springMarks.slice(0, 4)).toEqual([
            { day: 0, at: 0, hour: 0 },
            { day: 0, at: 60, hour: 1 },
            { day: 0, at: 120, hour: 3 },
            { day: 0, at: 180, hour: 4 },
        ]);
        expect(springMarks.at(-1)).toEqual({ day: 0, at: 1320, hour: 23 });
        const autumnMarks = availabilityHourMarks(autumn);
        // The hour from 02:00 comes twice: a mark at each of its starts.
        expect(autumnMarks.filter((mark) => mark.hour === 2)).toEqual([
            { day: 0, at: 120, hour: 2, repeat: 1 },
            { day: 0, at: 180, hour: 2, repeat: 2 },
        ]);
        expect(autumnMarks.find((mark) => mark.hour === 3)).toEqual({ day: 0, at: 240, hour: 3 });
        expect(autumnMarks).toHaveLength(25);
        expect(autumnMarks.at(-1)).toEqual({ day: 0, at: 1440, hour: 23 });
        // An ordinary day: one label an hour, on the hour.
        expect(availabilityHourMarks(axis).map((mark) => mark.at)).toEqual(
            Array.from({ length: 12 }, (_, i) => i * 60),
        );
        expect(availabilityHourMarks(axis)[0]).toEqual({ day: 0, at: 0, hour: 7 });
    });

    it('draws a day whose shown hours miss the change as it always has', () => {
        const day = availabilityAxis(AUTUMN, 1, [7, 19], ZONE);
        expect(day.total).toBe(720);
        expect(day.starts).toEqual([0]);
        expect(availabilityHourMarks(day).map((mark) => mark.at)).toEqual(
            Array.from({ length: 12 }, (_, i) => i * 60),
        );
        const week = availabilityAxis('2026-10-24', 3, [7, 19], ZONE);
        expect(week.starts).toEqual([0, 720, 1440]);
        expect(week.total).toBe(2160);
    });

    it('lays a later day where the long day ends', () => {
        const days = availabilityAxis('2026-10-25', 2, [0, 6], ZONE);
        // Sunday from 00:00 to 06:00 is seven real hours; Monday follows them.
        expect(days.starts).toEqual([0, 420]);
        expect(days.total).toBe(780);
        expect(
            availabilityPieces(days, '2026-10-26T01:00:00+01:00', '2026-10-26T02:00:00+01:00'),
        ).toEqual([{ from: 480, to: 540 }]);
        expect(availabilityHourMarks(days).filter((mark) => mark.day === 1)[0]).toEqual({
            day: 1,
            at: 420,
            hour: 0,
        });
    });
});

describe('the page keys', () => {
    it('move by an hour onto the snap grid', () => {
        expect(availabilityKeyMove(axis, { start: 487, end: 547 }, 'time', 'page-on', 15)).toEqual({
            start: 540,
            end: 600,
        });
        expect(
            availabilityKeyMove(axis, { start: 487, end: 547 }, 'time', 'page-back', 15),
        ).toEqual({
            start: 435,
            end: 495,
        });
        expect(
            availabilityKeyMove(axis, { start: 480, end: 607 }, 'length', 'page-back', 15),
        ).toEqual({ start: 480, end: 555 });
    });
});

describe('availabilityRowEntries over an axis', () => {
    it('keeps only what the axis draws, each with the day it is drawn on', () => {
        const two = availabilityAxis(DAY, 2, [7, 19], ZONE);
        const entries = availabilityRowEntries(
            {
                id: 'x',
                blocks: [
                    { start: at('05:00'), end: at('06:00') },
                    { start: at('09:00'), end: at('10:00') },
                    { start: at('09:00', '2026-12-11'), end: at('10:00', '2026-12-11') },
                    { start: at('09:00', '2026-12-20'), end: at('10:00', '2026-12-20') },
                ],
            },
            two,
        );
        expect(entries.map((entry) => [entry.start, entry.day])).toEqual([
            [at('09:00'), DAY],
            [at('09:00', '2026-12-11'), '2026-12-11'],
        ]);
    });
});

describe('several days shown from 0 to 24 across a clock change (Berlin)', () => {
    const autumn = availabilityAxis('2026-10-24', 3, [0, 24], ZONE);
    const spring = availabilityAxis('2026-03-28', 3, [0, 24], ZONE);
    const cover = (pieces: { from: number; to: number }[]) => ({
        start: pieces[0]!.from,
        end: pieces.at(-1)!.to,
    });
    const instants = (axis: typeof spring, on: { start: number; end: number }) => [
        availabilityInstant(axis, on.start, 'start'),
        availabilityInstant(axis, on.end, 'end'),
    ];

    it('lays each day where the day before really ends', () => {
        expect(autumn.starts).toEqual([0, 1440, 2940]);
        expect(autumn.total).toBe(4380);
        expect(spring.starts).toEqual([0, 1440, 2820]);
        expect(spring.total).toBe(4260);
    });

    it('places a range where its pieces are drawn', () => {
        // Autumn: from 22:30 on the long day, over its last hour, to 00:30 the next.
        const late = { start: '2026-10-25T22:30:00+01:00', end: '2026-10-26T00:30:00+01:00' };
        expect(availabilityRange(autumn, late)).toEqual({ start: 2850, end: 2970 });
        expect(cover(availabilityPieces(autumn, late.start, late.end))).toEqual({
            start: 2850,
            end: 2970,
        });
        // Spring: from 23:30 on the short day to 00:30 the next.
        const short = { start: '2026-03-29T23:30:00+02:00', end: '2026-03-30T00:30:00+02:00' };
        expect(availabilityRange(spring, short)).toEqual({ start: 2790, end: 2850 });
        expect(cover(availabilityPieces(spring, short.start, short.end))).toEqual({
            start: 2790,
            end: 2850,
        });
    });

    it('writes a range back as the instants it was read from', () => {
        for (const [axis, range] of [
            [autumn, { start: '2026-10-25T22:30:00+01:00', end: '2026-10-26T00:30:00+01:00' }],
            [autumn, { start: '2026-10-25T01:30:00+02:00', end: '2026-10-25T02:30:00+01:00' }],
            [autumn, { start: '2026-10-25T23:30:00+01:00', end: '2026-10-26T00:30:00+01:00' }],
            [spring, { start: '2026-03-29T23:30:00+02:00', end: '2026-03-30T00:30:00+02:00' }],
            [spring, { start: '2026-03-28T23:00:00+01:00', end: '2026-03-29T04:00:00+02:00' }],
        ] as const) {
            const on = availabilityRange(axis, range)!;
            expect(availabilityInstant(axis, on.start, 'start')).toBe(range.start);
            expect(availabilityInstant(axis, on.end, 'end')).toBe(range.end);
        }
    });

    it('keeps the real length when a key or the pointer moves a range across the change', () => {
        // Spring: 23:00 to midnight on the short day, one step on.
        const springRange = availabilityRange(spring, {
            start: '2026-03-29T23:00:00+02:00',
            end: '2026-03-30T00:00:00+02:00',
        })!;
        const springOn = availabilityKeyMove(spring, springRange, 'time', 'step-on', 15);
        expect(instants(spring, springOn)).toEqual([
            '2026-03-29T23:15:00+02:00',
            '2026-03-30T00:15:00+02:00',
        ]);
        expect(
            instants(spring, availabilityKeyMove(spring, springOn, 'time', 'step-back', 15)),
        ).toEqual(['2026-03-29T23:00:00+02:00', '2026-03-30T00:00:00+02:00']);
        // Autumn: an hour on from 01:45 summer time goes through the hour that comes twice.
        const autumnRange = availabilityRange(autumn, {
            start: '2026-10-25T01:45:00+02:00',
            end: '2026-10-25T02:45:00+02:00',
        })!;
        const over = availabilityKeyMove(autumn, autumnRange, 'time', 'page-on', 15);
        expect(instants(autumn, over)).toEqual([
            '2026-10-25T02:45:00+02:00',
            '2026-10-25T02:45:00+01:00',
        ]);
        // A drag and a place on the same axis keep the length too.
        const dragged = availabilityDrag(spring, springRange, 'move', 15, 15);
        expect(instants(spring, dragged)).toEqual([
            '2026-03-29T23:15:00+02:00',
            '2026-03-30T00:15:00+02:00',
        ]);
        expect(instants(spring, availabilityPlace(spring, 1440 + 1350, 60, 15))).toEqual([
            '2026-03-29T23:30:00+02:00',
            '2026-03-30T00:30:00+02:00',
        ]);
    });
});

describe("a range at the long day's last hour (Berlin, autumn)", () => {
    const autumn = availabilityAxis('2026-10-24', 3, [0, 24], ZONE);
    const ending = availabilityAxis('2026-10-23', 3, [0, 24], ZONE);
    const instants = (axis: typeof autumn, on: { start: number; end: number }) => [
        availabilityInstant(axis, on.start, 'start'),
        availabilityInstant(axis, on.end, 'end'),
    ];

    it('moves an hour-long range into the hour and out of it, on and back', () => {
        const before = availabilityRange(autumn, {
            start: '2026-10-25T22:00:00+01:00',
            end: '2026-10-25T23:00:00+01:00',
        })!;
        const on = availabilityKeyMove(autumn, before, 'time', 'page-on', 15);
        expect(instants(autumn, on)).toEqual([
            '2026-10-25T23:00:00+01:00',
            '2026-10-26T00:00:00+01:00',
        ]);
        const back = availabilityKeyMove(autumn, on, 'time', 'page-back', 15);
        expect(instants(autumn, back)).toEqual([
            '2026-10-25T22:00:00+01:00',
            '2026-10-25T23:00:00+01:00',
        ]);
    });

    it('ends an axis that ends on the long day at its real end', () => {
        const range = availabilityRange(ending, {
            start: '2026-10-25T10:00:00+01:00',
            end: '2026-10-25T11:00:00+01:00',
        })!;
        const last = availabilityKeyMove(ending, range, 'time', 'last', 15);
        expect(last).toEqual({ start: 4320, end: 4380 });
        expect(instants(ending, last)).toEqual([
            '2026-10-25T23:00:00+01:00',
            '2026-10-26T00:00:00+01:00',
        ]);
        const placed = availabilityPlace(ending, ending.total - 5, 60, 15);
        expect(placed).toEqual({ start: 4320, end: 4380 });
        // The length handle's last place is that minute too.
        const longest = availabilityKeyMove(ending, range, 'length', 'last', 15);
        expect(availabilityInstant(ending, longest.end, 'end')).toBe('2026-10-26T00:00:00+01:00');
    });

    it('moves an end through the hour a step or an hour at a time', () => {
        const end = (on: { start: number; end: number }) =>
            availabilityInstant(autumn, on.end, 'end');
        const at2300 = availabilityRange(autumn, {
            start: '2026-10-25T21:00:00+01:00',
            end: '2026-10-25T23:00:00+01:00',
        })!;
        expect(end(availabilityKeyMove(autumn, at2300, 'length', 'step-on', 15))).toBe(
            '2026-10-25T23:15:00+01:00',
        );
        expect(end(availabilityKeyMove(autumn, at2300, 'length', 'page-on', 15))).toBe(
            '2026-10-26T00:00:00+01:00',
        );
        const at0015 = availabilityRange(autumn, {
            start: '2026-10-25T21:00:00+01:00',
            end: '2026-10-26T00:15:00+01:00',
        })!;
        expect(end(availabilityKeyMove(autumn, at0015, 'length', 'step-back', 15))).toBe(
            '2026-10-26T00:00:00+01:00',
        );
        expect(end(availabilityKeyMove(autumn, at0015, 'length', 'page-back', 15))).toBe(
            '2026-10-25T23:15:00+01:00',
        );
    });
});

describe('availabilityRunAxis', () => {
    it('lays one run of real minutes across midnight, out to whole hours', () => {
        const run = availabilityRunAxis(
            '2027-10-22T18:20:00+02:00',
            '2027-10-23T09:10:00+02:00',
            ZONE,
        );
        expect(run.days).toEqual(['2027-10-22', '2027-10-23']);
        expect(run.total).toBe(960);
        expect(run.starts).toEqual([0, 360]);
        expect(run.continuous).toBe(true);
        expect(run.first).toBe(18 * 60);
        expect(run.last).toBe(10 * 60);
        expect(availabilityInstant(run, 0, 'start')).toBe('2027-10-22T18:00:00+02:00');
        expect(availabilityInstant(run, 960, 'end')).toBe('2027-10-23T10:00:00+02:00');
        expect(
            availabilityPieces(run, '2027-10-22T20:00:00+02:00', '2027-10-23T06:00:00+02:00'),
        ).toEqual([
            { from: 120, to: 360 },
            { from: 360, to: 720 },
        ]);
        const marks = availabilityHourMarks(run);
        expect(marks).toHaveLength(16);
        expect(marks[6]).toEqual({ day: 1, at: 360, hour: 0 });
    });

    it('draws the night the clocks go back eleven hours long, the hour twice', () => {
        const run = availabilityRunAxis(
            '2027-10-30T20:00:00+02:00',
            '2027-10-31T06:00:00+01:00',
            ZONE,
        );
        expect(run.total).toBe(660);
        expect(run.starts).toEqual([0, 240]);
        expect(availabilityHourMarks(run).filter((mark) => mark.hour === 2)).toEqual([
            { day: 1, at: 360, hour: 2, repeat: 1 },
            { day: 1, at: 420, hour: 2, repeat: 2 },
        ]);
        expect(availabilityInstant(run, 390, 'start')).toBe('2027-10-31T02:30:00+02:00');
        expect(availabilityInstant(run, 450, 'start')).toBe('2027-10-31T02:30:00+01:00');
    });

    it('draws the night the clocks go forward without its 02:00', () => {
        const run = availabilityRunAxis(
            '2027-03-28T00:00:00+01:00',
            '2027-03-28T06:00:00+02:00',
            ZONE,
        );
        expect(run.days).toEqual(['2027-03-28']);
        expect(run.total).toBe(300);
        expect(availabilityHourMarks(run).map((mark) => mark.hour)).toEqual([0, 1, 3, 4, 5]);
    });

    it('takes epoch ms, and the hour from a start when the end cannot be read', () => {
        const start = new Date('2027-10-22T18:00:00+02:00').getTime();
        expect(availabilityRunAxis(start, start + 3 * 3_600_000, ZONE).total).toBe(180);
        expect(availabilityRunAxis(start, 'later', ZONE).total).toBe(60);
        expect(availabilityRunAxis(start, start - 1, ZONE).total).toBe(60);
    });
});

describe('availabilityDayAt', () => {
    it('reads the day a position falls in, an end on a boundary in the day before', () => {
        const run = availabilityRunAxis(
            '2027-10-22T18:00:00+02:00',
            '2027-10-23T10:00:00+02:00',
            ZONE,
        );
        expect(availabilityDayAt(run, 0)).toBe(0);
        expect(availabilityDayAt(run, 359)).toBe(0);
        expect(availabilityDayAt(run, 360)).toBe(1);
        expect(availabilityDayAt(run, 360, 'end')).toBe(0);
        expect(availabilityDayAt(run, 2000)).toBe(1);
        expect(availabilityDayAt(run, -5)).toBe(0);
    });
});

describe('availabilityRepeats and availabilityZoneShortName', () => {
    it('tells the two 02:30s of the night the clocks go back apart', () => {
        expect(availabilityRepeats('2027-10-31T02:30:00+02:00', ZONE)).toBe(true);
        expect(availabilityRepeats('2027-10-31T02:30:00+01:00', ZONE)).toBe(true);
        expect(availabilityRepeats('2027-10-31T03:00:00+01:00', ZONE)).toBe(false);
        expect(availabilityRepeats('2027-10-31T01:59:00+02:00', ZONE)).toBe(false);
        expect(availabilityRepeats('2027-10-22T20:00:00+02:00', ZONE)).toBe(false);
        expect(availabilityRepeats('not a time', ZONE)).toBe(false);
        expect(availabilityZoneShortName('en', ZONE, '2027-10-31T02:30:00+02:00')).toBe('GMT+2');
        expect(availabilityZoneShortName('en', ZONE, '2027-10-31T02:30:00+01:00')).toBe('GMT+1');
    });
});

describe('availabilitySlot', () => {
    const row: AvailabilityRowLike = {
        id: 'bench-1',
        blocks: [{ start: at('09:00'), end: at('10:00') }],
        closures: [{ start: at('12:00'), end: at('13:00'), label: 'Floor cleaning' }],
    };

    it('says the row, the snapped instant and the day of a press on empty time', () => {
        // 07:00 + 200 minutes is 10:20, on the 15-minute grid 10:15.
        expect(availabilitySlot(axis, row, 200, 15)).toEqual({
            rowId: 'bench-1',
            start: at('10:15'),
            day: DAY,
        });
        expect(availabilitySlot(axis, row, 0, 30)?.start).toBe(at('07:00'));
    });

    it('creates nothing in a block or a closure, nor on a row that does not show its calendar', () => {
        expect(availabilitySlot(axis, row, 150, 15)).toBeNull();
        expect(availabilitySlot(axis, row, 310, 15)).toBeNull();
        expect(availabilitySlot(axis, { ...row, access: 'loading' }, 200, 15)).toBeNull();
        expect(availabilitySlot(axis, row, Number.NaN, 15)).toBeNull();
    });

    it('starts a press just after a short block at its end, never inside it', () => {
        const short: AvailabilityRowLike = {
            id: 'bench-1',
            blocks: [{ start: at('09:00'), end: at('09:20') }],
        };
        // 07:00 + 145 minutes is 09:25: the 15-minute point, 09:15, is inside the block.
        expect(availabilitySlot(axis, short, 145, 15)?.start).toBe(at('09:20'));
        expect(availabilitySlot(axis, short, 130, 15)).toBeNull();
        expect(availabilitySlot(axis, short, 156, 15)?.start).toBe(at('09:30'));
    });

    it('takes the time outside working hours as empty time', () => {
        const working = { ...row, workingHours: [{ start: at('09:00'), end: at('17:00') }] };
        expect(availabilitySlot(axis, working, 30, 15)?.start).toBe(at('07:30'));
    });

    it('lands in the day pressed on an axis of several days', () => {
        const two = availabilityAxis(DAY, 2, [7, 19], ZONE);
        expect(availabilitySlot(two, { id: 'a' }, 720 + 61, 60)).toEqual({
            rowId: 'a',
            start: at('08:00', '2026-12-11'),
            day: '2026-12-11',
        });
    });
});

describe('availabilityConflicts', () => {
    const rows: AvailabilityRowLike[] = [
        {
            id: 'a',
            blocks: [
                { start: at('09:00'), end: at('10:00') },
                { start: at('10:00'), end: at('11:00'), kind: 'tentative' },
                { start: at('11:00'), end: at('12:00'), kind: 'out-of-office' },
            ],
            closures: [{ start: at('09:00'), end: at('12:00') }],
        },
        { id: 'b', blocks: [{ start: at('09:30'), end: at('10:30') }], access: 'no-permission' },
        { id: 'c', blocks: [{ start: at('08:00'), end: at('09:00') }] },
    ];

    it('names the busy and out-of-office blocks and the closures the range overlaps', () => {
        expect(availabilityConflicts(rows, { start: at('09:30'), end: at('11:30') })).toEqual([
            { rowId: 'a', index: 0, of: 'block' },
            { rowId: 'a', index: 2, of: 'block' },
            { rowId: 'a', index: 0, of: 'closure' },
        ]);
    });

    it('holds across midnight and across two days, in real instants', () => {
        const night: AvailabilityRowLike[] = [
            { id: 'n', blocks: [{ start: at('23:00'), end: at('01:00', '2026-12-11') }] },
        ];
        expect(
            availabilityConflicts(night, {
                start: at('00:30', '2026-12-11'),
                end: at('02:00', '2026-12-11'),
            }),
        ).toEqual([{ rowId: 'n', index: 0, of: 'block' }]);
        expect(
            availabilityConflicts(night, {
                start: at('01:00', '2026-12-11'),
                end: at('02:00', '2026-12-11'),
            }),
        ).toEqual([]);
        const days: AvailabilityRowLike[] = [
            { id: 'd', blocks: [{ start: at('17:00'), end: at('18:00', '2026-12-11') }] },
        ];
        expect(
            availabilityConflicts(days, {
                start: at('09:00', '2026-12-11'),
                end: at('10:00', '2026-12-11'),
            }),
        ).toHaveLength(1);
    });

    it('has none for a block that only touches the range, or without a range', () => {
        expect(availabilityConflicts(rows, { start: at('12:00'), end: at('13:00') })).toEqual([]);
        expect(availabilityConflicts(rows, null)).toEqual([]);
        expect(availabilityConflicts(rows, { start: 'x', end: at('13:00') })).toEqual([]);
    });
});

describe('availabilityDayColumns', () => {
    it("lists every day of the date's month", () => {
        const days = availabilityDayColumns('2026-02-14', 'month');
        expect(days).toHaveLength(28);
        expect(days[0]).toBe('2026-02-01');
        expect(days.at(-1)).toBe('2026-02-28');
    });

    it('lists a count of days from the date, clamped from 1 to 62', () => {
        expect(availabilityDayColumns(DAY, 3)).toEqual(['2026-12-10', '2026-12-11', '2026-12-12']);
        expect(availabilityDayColumns(DAY, 0)).toEqual([DAY]);
        expect(availabilityDayColumns(DAY, 100)).toHaveLength(62);
    });
});

describe('availabilityDays', () => {
    const next = '2026-12-11';
    const later = '2026-12-12';
    const off = '2026-12-13';

    it('reads a day as free, partly or wholly busy, closed or off', () => {
        const row: AvailabilityRowLike = {
            id: 'bench-1',
            workingHours: [DAY, next, later].map((day) => ({
                start: at('08:00', day),
                end: at('18:00', day),
            })),
            blocks: [
                { start: at('08:00', next), end: at('10:30', next) },
                { start: at('12:00', next), end: at('13:00', next), kind: 'tentative' },
                { start: at('06:00', later), end: at('20:00', later) },
            ],
            closures: [{ start: at('00:00', DAY), end: at('23:59', DAY), label: 'Stocktaking' }],
        };
        const days = availabilityDays(row, [DAY, next, later, off], [7, 19], ZONE);
        expect(days.map((day) => day.state)).toEqual(['closed', 'partial', 'busy', 'off']);
        expect(days[0]).toMatchObject({ window: 600, taken: 600, share: 1 });
        expect(days[0]!.closures).toEqual(['Stocktaking']);
        expect(days[1]).toMatchObject({ window: 600, taken: 150, share: 0.25, closures: [] });
        expect(days[3]).toMatchObject({ window: 0, taken: 0, share: 0 });
    });

    it('takes the shown hours as the window of a row with no working hours', () => {
        const row: AvailabilityRowLike = {
            id: 'a',
            closures: [{ start: at('07:00'), end: at('10:00'), label: 'Closed morning' }],
        };
        const [day] = availabilityDays(row, [DAY], [7, 19], ZONE);
        expect(day).toMatchObject({ state: 'partial', window: 720, taken: 180 });
        expect(day!.closures).toEqual(['Closed morning']);
        expect(availabilityDays({ id: 'b' }, [DAY], [7, 19], ZONE)[0]!.state).toBe('free');
    });

    it('parts the busy share from the closed share, and says the first free instant', () => {
        const row: AvailabilityRowLike = {
            id: 'a',
            blocks: [
                { start: at('09:00'), end: at('10:00') },
                // Under the closure: counted once, as closed.
                { start: at('07:30'), end: at('08:30') },
            ],
            closures: [{ start: at('07:00'), end: at('09:00'), label: 'Floor cleaning' }],
        };
        const [day] = availabilityDays(row, [DAY], [7, 19], ZONE);
        expect(day).toMatchObject({ state: 'partial', window: 720, taken: 180 });
        expect(day!.closedShare).toBeCloseTo(120 / 720);
        expect(day!.busyShare).toBeCloseTo(60 / 720);
        expect(day!.firstFree).toBe(at('10:00'));
        const full = availabilityDays(
            { id: 'b', blocks: [{ start: at('07:00'), end: at('19:00') }] },
            [DAY],
            [7, 19],
            ZONE,
        )[0]!;
        expect(full).toMatchObject({
            state: 'busy',
            firstFree: null,
            firstOpen: at('07:00'),
            busyShare: 1,
            closedShare: 0,
        });
        const mixed = availabilityDays(
            {
                id: 'c',
                blocks: [{ start: at('08:00'), end: at('19:00') }],
                closures: [{ start: at('07:00'), end: at('09:00') }],
            },
            [DAY],
            [7, 19],
            ZONE,
        )[0]!;
        expect(mixed).toMatchObject({ state: 'busy', firstFree: null, firstOpen: at('09:00') });
    });

    it('keeps a closure and its label on a day with no working hours', () => {
        const row: AvailabilityRowLike = {
            id: 'a',
            workingHours: [{ start: at('08:00'), end: at('18:00') }],
            closures: [{ start: at('09:00', off), end: at('13:00', off), label: 'Inventory' }],
        };
        const [, day] = availabilityDays(row, [DAY, off], [7, 19], ZONE);
        expect(day).toMatchObject({
            state: 'off',
            window: 0,
            firstFree: null,
            firstOpen: null,
        });
        expect(day!.closures).toEqual(['Inventory']);
        expect(day!.closedShare).toBeCloseTo(240 / 720);
    });

    it('measures a day the clocks change on in real minutes', () => {
        const autumn = availabilityDays({ id: 'a' }, ['2026-10-25'], [0, 24], ZONE)[0]!;
        const spring = availabilityDays({ id: 'a' }, ['2026-03-29'], [0, 24], ZONE)[0]!;
        expect(autumn.window).toBe(1500);
        expect(spring.window).toBe(1380);
        const busy = availabilityDays(
            {
                id: 'b',
                blocks: [{ start: '2026-10-25T00:00:00+02:00', end: '2026-10-25T05:00:00+01:00' }],
            },
            ['2026-10-25'],
            [0, 24],
            ZONE,
        )[0]!;
        expect(busy.taken).toBe(360);
        expect(busy.share).toBeCloseTo(360 / 1500);
    });

    it('has no days for a row that does not show its calendar', () => {
        expect(availabilityDays({ id: 'a', access: 'error' }, [DAY], [7, 19], ZONE)).toEqual([]);
    });
});

describe('availabilityCellMove', () => {
    it('moves a day or a row and clamps at the edges', () => {
        const at = { row: 1, column: 0 };
        expect(availabilityCellMove(at, 'on', 3, 5)).toEqual({ row: 1, column: 1 });
        expect(availabilityCellMove(at, 'back', 3, 5)).toEqual(at);
        expect(availabilityCellMove(at, 'up', 3, 5)).toEqual({ row: 0, column: 0 });
        expect(availabilityCellMove({ row: 2, column: 4 }, 'down', 3, 5)).toEqual({
            row: 2,
            column: 4,
        });
        expect(availabilityCellMove(at, 'last', 3, 5)).toEqual({ row: 1, column: 4 });
        expect(availabilityCellMove({ row: 1, column: 3 }, 'first', 3, 5)).toEqual(at);
    });
});

describe('availabilitySummary with closures', () => {
    it('counts a row whose closure the range overlaps as busy, never free', () => {
        const rows: AvailabilityRowLike[] = [
            { id: 'a', closures: [{ start: at('07:00'), end: at('09:00') }] },
            { id: 'b' },
        ];
        const summary = availabilitySummary(rows, { start: at('08:00'), end: at('09:30') });
        expect(summary).toMatchObject({ free: 1, busy: 1 });
        expect(summary.states.a).toBe('busy');
        expect(availabilitySummary(rows, { start: at('09:00'), end: at('10:00') }).free).toBe(2);
    });
});

describe('the clocks changing by half an hour, or not at all', () => {
    const HOWE = 'Australia/Lord_Howe';
    it('finds the half hour that comes twice on Lord Howe Island, and no hour twice', () => {
        // 4 April 2027, 02:00 summer time (+11:00) goes back to 01:30 standard time (+10:30).
        expect(availabilityRepeats('2027-04-04T01:45:00+11:00', HOWE)).toBe(true);
        expect(availabilityRepeats('2027-04-04T01:45:00+10:30', HOWE)).toBe(true);
        expect(availabilityRepeats('2027-04-04T01:15:00+11:00', HOWE)).toBe(false);
        expect(availabilityRepeats('2027-04-04T02:15:00+10:30', HOWE)).toBe(false);
        const axis = availabilityAxis('2027-04-04', 1, [0, 24], HOWE);
        expect(axis.total).toBe(1470);
        const marks = availabilityHourMarks(axis);
        expect(marks).toHaveLength(24);
        expect(marks.some((mark) => mark.repeat !== undefined)).toBe(false);
        // 02:00 standard time is 150 real minutes after midnight.
        expect(marks.find((mark) => mark.hour === 2)!.at).toBe(150);
    });

    it('draws a zone that never changes as plain days', () => {
        const ZONE = 'Asia/Kolkata';
        expect(availabilityRepeats('2027-10-31T02:30:00+05:30', ZONE)).toBe(false);
        const run = availabilityRunAxis(
            '2027-10-30T20:00:00+05:30',
            '2027-10-31T06:00:00+05:30',
            ZONE,
        );
        expect(run.total).toBe(600);
        const marks = availabilityHourMarks(run);
        expect(marks).toHaveLength(10);
        expect(marks.every((mark) => mark.repeat === undefined)).toBe(true);
        expect(marks.map((mark) => mark.at)).toEqual([
            0, 60, 120, 180, 240, 300, 360, 420, 480, 540,
        ]);
    });
});

describe('availabilityDayBlocks', () => {
    const next = '2026-12-11';
    const row: AvailabilityRowLike = {
        id: 'bench-1',
        blocks: [
            { start: at('14:30'), end: at('17:00'), title: 'Brake bleed #1053' },
            { start: at('08:00'), end: at('11:00'), title: 'Chain and cassette #1050' },
            { start: at('11:00'), end: at('14:00'), kind: 'tentative' },
            { start: at('16:00', next), end: at('10:00', '2026-12-12') },
            { start: at('20:00', next), end: at('22:00', next) },
            { start: 'later', end: at('09:00', next) },
        ],
    };

    it("lists a day's blocks in time order, and a crowded day's first with the rest to its more", () => {
        const [first, second, third] = availabilityDayBlocks(
            row,
            [DAY, next, '2026-12-12'],
            [7, 19],
            ZONE,
        );
        expect(first).toEqual({ day: DAY, all: [1, 2, 0], entries: [1], more: 2 });
        // A block outside the shown hours is on no day; one over two days is on both.
        expect(second).toEqual({ day: next, all: [3], entries: [3], more: 0 });
        expect(third).toEqual({ day: '2026-12-12', all: [3], entries: [3], more: 0 });
    });

    it('draws two entries and no more, and none for a row that does not show its calendar', () => {
        const two = { id: 'a', blocks: row.blocks!.slice(0, 2) };
        expect(availabilityDayBlocks(two, [DAY], [7, 19], ZONE)[0]).toMatchObject({
            entries: [1, 0],
            more: 0,
        });
        expect(
            availabilityDayBlocks({ ...row, access: 'no-permission' }, [DAY], [7, 19], ZONE),
        ).toEqual([{ day: DAY, all: [], entries: [], more: 0 }]);
    });

    // Twelve blocks on one day, an hour apart from 07:00.
    const busy: AvailabilityRowLike = {
        id: 'bench-1',
        blocks: Array.from({ length: 12 }, (_, hour) => ({
            start: at(`${String(7 + hour).padStart(2, '0')}:00`),
            end: at(`${String(7 + hour).padStart(2, '0')}:30`),
        })),
    };
    const day = (cap: number | undefined, count = 12) =>
        availabilityDayBlocks(
            { ...busy, blocks: busy.blocks!.slice(0, count) },
            [DAY],
            [7, 19],
            ZONE,
            cap,
        )[0]!;

    it('takes a cap of places, and a day over it draws one less and leaves the rest to "+n"', () => {
        for (const cap of [2, 3, 4, 5, 6]) {
            const over = day(cap);
            expect(over.entries).toEqual(Array.from({ length: cap - 1 }, (_, index) => index));
            expect(over.more).toBe(12 - (cap - 1));
            expect(over.entries.length + over.more).toBe(over.all.length);
            // A day with as many blocks as places draws them all and no "+n".
            expect(day(cap, cap)).toMatchObject({ more: 0 });
            expect(day(cap, cap).entries).toHaveLength(cap);
        }
        expect(day(3)).toMatchObject({ entries: [0, 1], more: 10 });
    });

    it('holds the cap to a whole number from 2 to 6, and 2 where none can be read', () => {
        expect(day(undefined)).toEqual(day(2));
        expect(day(1)).toEqual(day(2));
        expect(day(9)).toEqual(day(6));
        expect(day(3.7)).toEqual(day(3));
        expect(day(Number.NaN)).toEqual(day(2));
        expect(availabilityDayEntryCap(undefined)).toBe(2);
        expect(availabilityDayEntryCap(Number.POSITIVE_INFINITY)).toBe(2);
        expect(availabilityDayEntryCap(0)).toBe(2);
        expect(availabilityDayEntryCap(4)).toBe(4);
        expect(availabilityDayEntryCap(40)).toBe(6);
    });
});

describe('availabilityDayWidth', () => {
    it('is 36 without a label, and with one 56 on a 24-hour clock and 72 on a 12-hour one', () => {
        expect(availabilityDayWidth(undefined, false, true)).toBe(36);
        expect(availabilityDayWidth(undefined, true, false)).toBe(56);
        expect(availabilityDayWidth(undefined, true, true)).toBe(72);
    });

    it("takes a caller's width, held to 36 or more", () => {
        expect(availabilityDayWidth(48, false, false)).toBe(48);
        expect(availabilityDayWidth(20, true, true)).toBe(36);
        expect(availabilityDayWidth(Number.NaN, true, false)).toBe(56);
    });

    it('prints a label from 28px of room, the column less 14px', () => {
        expect(availabilityDayLabelFits(36)).toBe(false);
        expect(availabilityDayLabelFits(41)).toBe(false);
        expect(availabilityDayLabelFits(42)).toBe(true);
        expect(availabilityDayLabelFits(56)).toBe(true);
    });

    it("reads the clock the grid's time is written on", () => {
        expect(availabilityTwelveHour('en-US')).toBe(true);
        expect(availabilityTwelveHour('de-DE')).toBe(false);
        expect(availabilityTwelveHour('en-GB')).toBe(false);
        expect(availabilityTwelveHour('not a language')).toBe(false);
    });
});

describe('availabilityDayMarks', () => {
    const marks = [
        { day: DAY, label: 'Floor resurfacing by the east wall' },
        { day: DAY, label: 'Stand moved', tone: 'warning' as const },
        { day: '2026-12-11', label: 'Inventory count', tone: 'success' as const },
        { day: DAY, label: '  ' },
    ];

    it("lists a day's marks in the order given and draws the most urgent tone", () => {
        expect(availabilityDayMarks(marks, DAY)).toEqual({
            marks: [marks[0], marks[1]],
            tone: 'warning',
        });
        expect(availabilityDayMarks(marks, '2026-12-11')?.tone).toBe('success');
        expect(
            availabilityDayMarks(
                [...marks, { day: DAY, label: 'Lift out of order', tone: 'danger' as const }],
                DAY,
            )?.tone,
        ).toBe('danger');
    });

    it('reads a mark with no tone, or one it does not know, as info, and a bare day as none', () => {
        expect(availabilityDayMarks(marks.slice(0, 1), DAY)?.tone).toBe('info');
        expect(
            availabilityDayMarks([{ day: DAY, label: 'Note', tone: 'teal' as never }], DAY)?.tone,
        ).toBe('info');
        expect(availabilityDayMarks(marks, '2026-12-12')).toBeNull();
        expect(availabilityDayMarks(undefined, DAY)).toBeNull();
    });
});

describe('availabilityTapBlock', () => {
    // Bench 2 at 360px: 30.4px an hour from 08:00 over a 304px bar.
    const hour = 30.4;
    const bench = [
        { from: 0.5 * hour, to: 2 * hour },
        { from: 7 * hour, to: 7.5 * hour },
        { from: 8 * hour, to: 9.5 * hour },
    ];
    const width = 10 * hour;

    it('takes the block under the finger, the later start where two overlap', () => {
        expect(availabilityTapBlock(7.25 * hour, bench, width)).toBe(1);
        const overlapping = [
            { from: 10, to: 60 },
            { from: 40, to: 80 },
        ];
        expect(availabilityTapBlock(50, overlapping, 200)).toBe(1);
        expect(availabilityTapBlock(20, overlapping, 200)).toBe(0);
    });

    it('reaches 20px past an edge, never more than a third of the gap on that side', () => {
        // The 15.2px gap between 15:30 and 16:00 gives 5.07px to each side.
        const end = 7.5 * hour;
        expect(availabilityTapBlock(end + 5, bench, width)).toBe(1);
        expect(availabilityTapBlock(8 * hour - 5, bench, width)).toBe(2);
        // The middle third still books.
        expect(availabilityTapBlock(end + 7.6, bench, width)).toBeNull();
        // Where the gap is wide, the full 20px.
        expect(availabilityTapBlock(2 * hour + 19, bench, width)).toBe(0);
        expect(availabilityTapBlock(2 * hour + 21, bench, width)).toBeNull();
        expect(availabilityTapBlock(7 * hour - 20, bench, width)).toBe(1);
        // Toward the bar's start, a third of what lies before the first block.
        expect(availabilityTapBlock(0.5 * hour - 5, bench, width)).toBe(0);
        expect(availabilityTapBlock(1, bench, width)).toBeNull();
    });

    it('takes the nearest edge, and the earlier block at an equal distance', () => {
        const pair = [
            { from: 0, to: 30 },
            { from: 120, to: 150 },
        ];
        expect(availabilityTapBlock(45, pair, 300)).toBe(0);
        expect(availabilityTapBlock(108, pair, 300)).toBe(1);
        const close = [
            { from: 0, to: 30 },
            { from: 60, to: 90 },
        ];
        // Each reaches 10px into the 30px gap; the tap at 40 and the tap at 50 are each one's.
        expect(availabilityTapBlock(40, close, 300)).toBe(0);
        expect(availabilityTapBlock(50, close, 300)).toBe(1);
        expect(availabilityTapBlock(45, close, 300)).toBeNull();
        // Two blocks that end together are as near: the tie goes to the one that starts first.
        const together = [
            { from: 10, to: 30 },
            { from: 0, to: 30 },
        ];
        expect(availabilityTapBlock(35, together, 300)).toBe(1);
    });

    it('reads nothing it cannot use', () => {
        expect(availabilityTapBlock(Number.NaN, bench, width)).toBeNull();
        expect(availabilityTapBlock(10, [], width)).toBeNull();
        expect(availabilityTapBlock(10, [{ from: 20, to: 20 }], width)).toBeNull();
    });
});

describe('weekendDays', () => {
    it("is the language's region's own weekend, the likely region where none is named", () => {
        expect(weekendDays('de')).toEqual([6, 0]);
        expect(weekendDays('ar-AE')).toEqual([6, 0]);
        expect(weekendDays('he')).toEqual([5, 6]);
        expect(weekendDays('ar-SA')).toEqual([5, 6]);
        expect(weekendDays('fa')).toEqual([5]);
        expect(weekendDays('en-IN')).toEqual([0]);
        expect(weekendDays('ps-AF')).toEqual([4, 5]);
    });

    it('is Saturday and Sunday for no language or one that cannot be read', () => {
        expect(weekendDays(undefined)).toEqual([6, 0]);
        expect(weekendDays('not a tag')).toEqual([6, 0]);
    });

    it('reads a day by its date alone', () => {
        // 12 December 2026 is a Saturday.
        expect(isWeekendDay('2026-12-12', weekendDays('en-GB'))).toBe(true);
        expect(isWeekendDay('2026-12-11', weekendDays('en-GB'))).toBe(false);
        expect(isWeekendDay('2026-12-11', weekendDays('he'))).toBe(true);
        expect(isWeekendDay('2026-12-13', weekendDays('he'))).toBe(false);
    });
});

describe('availabilityDayPlaces', () => {
    const block = (day: string, hour: number) => ({
        start: `${day}T${String(hour).padStart(2, '0')}:00:00Z`,
        end: `${day}T${String(hour + 1).padStart(2, '0')}:00:00Z`,
    });
    const days = ['2026-12-10', '2026-12-11'];
    const row = (...blocks: { start: string; end: string }[]) => ({ id: 'a', blocks });
    const places = (count: number, cap?: number) =>
        availabilityDayPlaces(
            row(...Array.from({ length: count }, (_, i) => block('2026-12-11', 8 + i))),
            days,
            [7, 19],
            'UTC',
            cap,
        );

    it('is what the fullest day draws, between two and the cap', () => {
        expect(places(0, 6)).toBe(2);
        expect(places(1, 6)).toBe(2);
        expect(places(4, 6)).toBe(4);
        expect(places(9, 6)).toBe(6);
        expect(places(9)).toBe(2);
    });

    it('counts no day that is not shown, and two for a row that shows no calendar', () => {
        const busy = [8, 9, 10, 11].map((hour) => block('2026-12-20', hour));
        expect(availabilityDayPlaces(row(...busy), days, [7, 19], 'UTC', 6)).toBe(2);
        const shut = {
            ...row(...[8, 9, 10].map((h) => block('2026-12-10', h))),
            access: 'no-permission' as const,
        };
        expect(availabilityDayPlaces(shut, days, [7, 19], 'UTC', 6)).toBe(2);
    });
});

describe("a block's detail", () => {
    it("follows its title in the row's entries, and a blank one is dropped", () => {
        const span = { start: '2026-12-10T08:00:00Z', end: '2026-12-10T09:00:00Z' };
        const [one, two] = availabilityRowEntries({
            id: 'a',
            blocks: [
                { ...span, title: 'Fork service', detail: 'Bench 2' },
                { ...span, title: 'Chain', detail: '  ' },
            ],
        });
        expect(one).toMatchObject({ title: 'Fork service', detail: 'Bench 2' });
        expect(two).not.toHaveProperty('detail');
    });
});
