import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    allTimeZones,
    deviceTimeZone,
    matchTimeZone,
    timeZoneLocale,
    timeZoneOptions,
    zoneLabel,
    zoneOffset,
    zoneRegion,
} from './timeZones';

const jan = new Date('2026-01-15T12:00:00Z');
const jul = new Date('2026-07-15T12:00:00Z');

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.documentElement.lang = '';
});

describe('the time zone helpers', () => {
    it('reads the offset for the date it is given, summer time included', () => {
        expect(zoneOffset('Europe/Berlin', jan)).toBe('UTC+01:00');
        expect(zoneOffset('Europe/Berlin', jul)).toBe('UTC+02:00');
        expect(zoneOffset('America/New_York', jan)).toBe('UTC−05:00');
        expect(zoneOffset('America/New_York', jul)).toBe('UTC−04:00');
        expect(zoneOffset('Europe/London', jan)).toBe('UTC+00:00');
        expect(zoneOffset('Asia/Kolkata', jan)).toBe('UTC+05:30');
    });

    it('names a zone by its city and its region', () => {
        expect(zoneLabel('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
        expect(zoneLabel('UTC')).toBe('UTC');
        expect(zoneRegion('Etc/UTC')).toBe('other');
        expect(zoneRegion('UTC')).toBe('other');
        expect(zoneRegion('America/New_York')).toBe('america');
        expect(zoneRegion('Indian/Maldives')).toBe('indian');
    });

    it('builds the options with the device zone first and once, leaving out an unknown id', () => {
        const opts = timeZoneOptions({
            zones: ['Europe/Berlin', 'Europe/Lisbon', 'Nowhere/Zone'],
            locale: 'en',
            at: jan,
            device: 'Europe/Berlin',
        });
        expect(opts.map((o) => [o.id, o.region])).toEqual([
            ['Europe/Berlin', 'device'],
            ['Europe/Lisbon', 'europe'],
        ]);
        expect(opts[0]).toMatchObject({
            city: 'Berlin',
            genericName: 'Central European Time',
            offset: 'UTC+01:00',
        });
    });

    it('orders a region by offset, then by city, and the regions in their own order', () => {
        const opts = timeZoneOptions({
            zones: ['Europe/Helsinki', 'America/New_York', 'Europe/London', 'Europe/Lisbon'],
            locale: 'en',
            at: jan,
            device: null,
        });
        expect(opts.map((o) => o.id)).toEqual([
            'America/New_York',
            'Europe/Lisbon',
            'Europe/London',
            'Europe/Helsinki',
        ]);
    });

    it('matches the city, the id, the generic name and the offset written several ways', () => {
        const [berlin] = timeZoneOptions({
            zones: ['Europe/Berlin'],
            locale: 'en',
            at: jan,
            device: 'Europe/Berlin',
        });
        for (const q of [
            '+1',
            '+01',
            'UTC+1',
            'utc+01:00',
            'berlin',
            'europe/ber',
            'central european',
            '',
        ]) {
            expect(matchTimeZone(berlin!, q), q).toBe(true);
        }
        expect(matchTimeZone(berlin!, '-5')).toBe(false);
        const [york] = timeZoneOptions({
            zones: ['America/New_York'],
            locale: 'en',
            at: jan,
            device: null,
        });
        expect(matchTimeZone(york!, '-5')).toBe(true);
        expect(matchTimeZone(york!, '−5')).toBe(true);
        expect(matchTimeZone(york!, 'new york')).toBe(true);
        expect(matchTimeZone(york!, '+5')).toBe(false);
    });

    it('lists the zones the runtime knows, else UTC alone', () => {
        expect(allTimeZones()).toContain('Europe/Berlin');
        vi.stubGlobal('Intl', { ...Intl, supportedValuesOf: undefined });
        expect(allTimeZones()).toEqual(['UTC']);
    });

    it("reads the device's zone, or nothing", () => {
        expect(typeof deviceTimeZone()).toBe('string');
        vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue(
            {} as Intl.ResolvedDateTimeFormatOptions,
        );
        expect(deviceTimeZone()).toBeNull();
    });

    it('takes the language from the prop, else the document, else the runtime', () => {
        expect(timeZoneLocale('de')).toBe('de');
        document.documentElement.lang = 'fr';
        expect(timeZoneLocale()).toBe('fr');
        expect(timeZoneLocale('en_US')).toBe('fr');
        document.documentElement.lang = '';
        expect(timeZoneLocale()).toBe(new Intl.DateTimeFormat().resolvedOptions().locale);
    });
});
