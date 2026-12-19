import { describe, expect, it } from 'vitest';
import {
    availabilityAxis,
    availabilityDrag,
    availabilityInstant,
    availabilityKeyMove,
    availabilityPieces,
    availabilityPlace,
    availabilityRange,
    availabilityRowEntries,
    availabilityShift,
    availabilitySnap,
    availabilitySummary,
    availabilityZoneName,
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
