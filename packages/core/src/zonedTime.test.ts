import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
    formatWallDateTime,
    instantToWall,
    isTimeZone,
    parseWallDateTime,
    wallToInstant,
    zoneToday,
} from './zonedTime';

// The runtime's zone is set here, not taken from the machine: Node applies an assigned
// `process.env.TZ` to `Date` at once, so every case below runs in New York whatever the machine's
// own zone is, and the field's zone (Berlin) differs from it.
let machineZone: string | undefined;
beforeAll(() => {
    machineZone = process.env.TZ;
    process.env.TZ = 'America/New_York';
});
afterAll(() => {
    if (machineZone === undefined) {
        delete process.env.TZ;
    } else {
        process.env.TZ = machineZone;
    }
});

describe('zoned time', () => {
    it('keeps a year from 1 to 99 in a zone', () => {
        const instant = wallToInstant({ date: '0026-03-05', time: '14:30' }, 'Europe/Berlin');
        expect(instant).toMatch(/^0026-03-05T13:/);
        expect(instantToWall(instant, 'Europe/Berlin')).toEqual({
            date: '0026-03-05',
            time: '14:30',
        });
        expect(parseWallDateTime('0026-03-05T14:30')).toEqual({
            date: '0026-03-05',
            time: '14:30',
        });
    });

    it('runs in the zone the suite set', () => {
        expect(new Date('2026-12-10T13:30:00.000Z').getHours()).toBe(8);
    });

    it("shows an instant in the field's zone, not the runtime's", () => {
        expect(instantToWall('2026-12-10T13:30:00.000Z', 'Europe/Berlin')).toEqual({
            date: '2026-12-10',
            time: '14:30',
        });
        expect(instantToWall('2026-12-10T13:30:00.000Z')).toEqual({
            date: '2026-12-10',
            time: '08:30',
        });
        expect(instantToWall('2026-12-09T23:30:00.000Z', 'Asia/Tokyo')).toEqual({
            date: '2026-12-10',
            time: '08:30',
        });
    });

    it('reads nothing from an unreadable instant', () => {
        expect(instantToWall('not a moment', 'Europe/Berlin')).toBeNull();
    });

    it('turns a wall time in a zone into its instant', () => {
        expect(wallToInstant({ date: '2026-07-01', time: '09:00' }, 'Europe/Berlin')).toBe(
            '2026-07-01T07:00:00.000Z',
        );
        expect(wallToInstant({ date: '2026-12-10', time: '18:00' }, 'Europe/Berlin')).toBe(
            '2026-12-10T17:00:00.000Z',
        );
        expect(wallToInstant({ date: '2026-12-10', time: '18:00' }, 'UTC')).toBe(
            '2026-12-10T18:00:00.000Z',
        );
    });

    it('moves a wall time in the spring gap forward', () => {
        expect(wallToInstant({ date: '2026-03-29', time: '02:30' }, 'Europe/Berlin')).toBe(
            '2026-03-29T01:30:00.000Z',
        );
    });

    it('takes the earlier instant in the autumn overlap', () => {
        expect(wallToInstant({ date: '2026-10-25', time: '02:30' }, 'Europe/Berlin')).toBe(
            '2026-10-25T00:30:00.000Z',
        );
    });

    it('finds the instant next to a change but outside it', () => {
        expect(wallToInstant({ date: '2026-03-29', time: '12:00' }, 'Europe/Berlin')).toBe(
            '2026-03-29T10:00:00.000Z',
        );
        expect(wallToInstant({ date: '2026-03-28', time: '23:00' }, 'Europe/Berlin')).toBe(
            '2026-03-28T22:00:00.000Z',
        );
    });

    it("keeps today's path without a zone", () => {
        expect(wallToInstant({ date: '2026-12-10', time: '14:30' })).toBe(
            new Date('2026-12-10T14:30').toISOString(),
        );
        expect(wallToInstant({ date: '2026-12-10', time: '14:30' })).toBe(
            '2026-12-10T19:30:00.000Z',
        );
    });

    it('treats an unknown zone as none', () => {
        expect(wallToInstant({ date: '2026-12-10', time: '14:30' }, 'Europe/Berlinn')).toBe(
            '2026-12-10T19:30:00.000Z',
        );
        expect(instantToWall('2026-12-10T13:30:00.000Z', 'Europe/Berlinn')).toEqual({
            date: '2026-12-10',
            time: '08:30',
        });
    });

    it('tells a zone from a typo', () => {
        expect(isTimeZone('Europe/Berlin')).toBe(true);
        expect(isTimeZone('UTC')).toBe(true);
        expect(isTimeZone('Europe/Berlinn')).toBe(false);
        expect(isTimeZone('')).toBe(false);
    });

    it('reads and writes a wall value', () => {
        expect(parseWallDateTime('2026-12-10T14:30:00')).toEqual({
            date: '2026-12-10',
            time: '14:30',
        });
        expect(parseWallDateTime('2026-12-10T14:30')).toEqual({
            date: '2026-12-10',
            time: '14:30',
        });
        expect(parseWallDateTime('2026-12-10')).toBeNull();
        expect(parseWallDateTime('2026-02-30T10:00')).toBeNull();
        expect(parseWallDateTime('2026-12-10T24:00')).toBeNull();
        expect(formatWallDateTime({ date: '2026-12-10', time: '07:05' })).toBe('2026-12-10T07:05');
    });
});

describe('zoneToday', () => {
    // 23:30 on New Year's Eve in New York's UTC, which is already New Year's Day in Auckland.
    const now = new Date('2026-12-31T23:30:00Z');
    const fields = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()];

    it("carries the zone's date in the local fields", () => {
        expect(fields(zoneToday('Pacific/Auckland', now))).toEqual([2027, 1, 1]);
        expect(fields(zoneToday('America/Los_Angeles', now))).toEqual([2026, 12, 31]);
    });

    it('is now itself without a zone, or with one Intl refuses', () => {
        expect(zoneToday(undefined, now).getTime()).toBe(now.getTime());
        expect(zoneToday('', now).getTime()).toBe(now.getTime());
        expect(zoneToday('Mars/Base', now).getTime()).toBe(now.getTime());
    });

    it('keeps a year from 1 to 99', () => {
        const early = new Date(0);
        early.setUTCFullYear(26, 2, 5);
        early.setUTCHours(12, 0, 0, 0);
        expect(fields(zoneToday('Europe/Berlin', early))).toEqual([26, 3, 5]);
    });
});
