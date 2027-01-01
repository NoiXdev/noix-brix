import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    allTimeZones,
    deviceTimeZone,
    listedTimeZone,
    matchTimeZone,
    sameTimeZone,
    timeZoneOptions,
    zoneLabel,
    zoneOffset,
    zoneRegion,
} from './timeZones';
import {
    LOCALE_BOUND,
    LISTS_PER_LOCALE,
    OFFSET_BOUND,
    ZONE_BOUND,
    cacheSizes,
} from './timeZoneCache';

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

    it('orders a region by offset, then by city, and Europe before America as the page does', () => {
        const opts = timeZoneOptions({
            zones: ['Europe/Helsinki', 'America/New_York', 'Europe/London', 'Europe/Lisbon'],
            locale: 'en',
            at: jan,
            device: null,
        });
        expect(opts.map((o) => o.id)).toEqual([
            'Europe/Lisbon',
            'Europe/London',
            'Europe/Helsinki',
            'America/New_York',
        ]);
    });

    const spread = ['Asia/Tokyo', 'America/Chicago', 'Europe/Paris', 'Africa/Cairo', 'UTC'];
    const regionsOf = (device: string) =>
        timeZoneOptions({ zones: [...spread, device], locale: 'en', at: jan, device }).map(
            (o) => o.region,
        );

    it("puts the device's own region first after the device, for a Berlin device", () => {
        expect(regionsOf('Europe/Berlin')).toEqual([
            'device',
            'europe',
            'america',
            'africa',
            'asia',
            'other',
        ]);
    });

    it("puts the device's own region first after the device, for a New York device", () => {
        expect(regionsOf('America/New_York')).toEqual([
            'device',
            'america',
            'europe',
            'africa',
            'asia',
            'other',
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

    it('always lists UTC, which some runtimes leave out of their list', () => {
        vi.stubGlobal(
            'Intl',
            Object.create(Intl, { supportedValuesOf: { value: () => ['Europe/Berlin'] } }),
        );
        expect(allTimeZones()).toEqual(['Europe/Berlin', 'UTC']);
        vi.stubGlobal(
            'Intl',
            Object.create(Intl, {
                supportedValuesOf: { value: () => ['Etc/UTC', 'Europe/Berlin'] },
            }),
        );
        expect(allTimeZones()).toEqual(['Etc/UTC', 'Europe/Berlin']);
    });

    it("reads the device's zone, or nothing", () => {
        expect(typeof deviceTimeZone()).toBe('string');
        vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue(
            {} as Intl.ResolvedDateTimeFormatOptions,
        );
        expect(deviceTimeZone()).toBeNull();
    });
});

/** An engine that keeps every id as it is given, as engines without canonicalisation do. */
function keepsSpelling(): void {
    const Real = Intl.DateTimeFormat;
    const Keeping = function (
        locale?: string | string[],
        options?: Intl.DateTimeFormatOptions,
    ): Intl.DateTimeFormat {
        const made = new Real(locale, options);
        const given = options?.timeZone;
        if (given !== undefined) {
            const resolved = made.resolvedOptions.bind(made);
            made.resolvedOptions = () => ({ ...resolved(), timeZone: given });
        }
        return made;
    } as unknown as typeof Intl.DateTimeFormat;
    vi.stubGlobal('Intl', Object.create(Intl, { DateTimeFormat: { value: Keeping } }));
}

describe('one zone under two spellings', () => {
    const legacy = [
        'Asia/Calcutta',
        'Europe/Kiev',
        'Asia/Saigon',
        'Asia/Katmandu',
        'Europe/Berlin',
    ];
    const modern = ['Asia/Kolkata', 'Europe/Kyiv', 'Asia/Ho_Chi_Minh', 'Asia/Kathmandu', 'UTC'];

    it('finds a stored id under the spelling a legacy list holds', () => {
        expect(listedTimeZone(legacy, 'Asia/Kolkata')).toBe('Asia/Calcutta');
        expect(listedTimeZone(legacy, 'Europe/Kyiv')).toBe('Europe/Kiev');
        expect(listedTimeZone(legacy, 'Asia/Ho_Chi_Minh')).toBe('Asia/Saigon');
        expect(listedTimeZone(legacy, 'Asia/Kathmandu')).toBe('Asia/Katmandu');
    });

    it('finds a stored id under the spelling a modern list holds', () => {
        expect(listedTimeZone(modern, 'Asia/Calcutta')).toBe('Asia/Kolkata');
        expect(listedTimeZone(modern, 'Europe/Kiev')).toBe('Europe/Kyiv');
        expect(listedTimeZone(modern, 'Asia/Saigon')).toBe('Asia/Ho_Chi_Minh');
        expect(listedTimeZone(modern, 'Etc/UTC')).toBe('UTC');
    });

    it('finds both ways on an engine that keeps the spelling it is given', () => {
        keepsSpelling();
        expect(listedTimeZone(legacy, 'Asia/Kolkata')).toBe('Asia/Calcutta');
        expect(listedTimeZone(modern, 'Europe/Kiev')).toBe('Europe/Kyiv');
        expect(sameTimeZone('Asia/Kolkata', 'Asia/Calcutta')).toBe(true);
    });

    it('takes the id as listed, and an id no one knows as none, never a throw', () => {
        expect(listedTimeZone(legacy, 'Europe/Berlin')).toBe('Europe/Berlin');
        expect(listedTimeZone(legacy, 'europe/berlin')).toBe('Europe/Berlin');
        expect(listedTimeZone(legacy, 'Not/AZone')).toBeNull();
        expect(listedTimeZone(legacy, '')).toBeNull();
        expect(listedTimeZone(legacy, 'America/New_York')).toBeNull();
    });

    it('says two ids are one zone by their spelling, not by their offset', () => {
        expect(sameTimeZone('Asia/Kolkata', 'Asia/Calcutta')).toBe(true);
        expect(sameTimeZone('Europe/Kyiv', 'Europe/Kiev')).toBe(true);
        expect(sameTimeZone('UTC', 'Etc/UTC')).toBe(true);
        expect(sameTimeZone('Europe/Berlin', 'Europe/Vienna')).toBe(false);
        expect(sameTimeZone('Not/AZone', 'Not/AZone')).toBe(true);
        expect(sameTimeZone('Not/AZone', 'Europe/Berlin')).toBe(false);
        expect(sameTimeZone(null, 'Europe/Berlin')).toBe(false);
    });

    it('marks the device row by the zone, whichever way the device spells it', () => {
        const opts = timeZoneOptions({
            zones: legacy,
            locale: 'en',
            at: jan,
            device: 'Asia/Kolkata',
        });
        expect(opts[0]).toMatchObject({ id: 'Asia/Calcutta', region: 'device' });
    });

    it('finds a row by the other spelling of its city, and finds offset zero by "utc"', () => {
        const opts = timeZoneOptions({ zones: legacy, locale: 'en', at: jan, device: null });
        const calcutta = opts.find((o) => o.id === 'Asia/Calcutta')!;
        expect(matchTimeZone(calcutta, 'kolkata')).toBe(true);
        const [london] = timeZoneOptions({
            zones: ['Europe/London'],
            locale: 'en',
            at: jan,
            device: null,
        });
        expect(matchTimeZone(london!, 'utc')).toBe(true);
        expect(matchTimeZone(london!, 'GMT')).toBe(true);
        expect(matchTimeZone(calcutta, 'utc')).toBe(false);
    });
});

describe('what the helpers refuse', () => {
    it('reads an unreadable instant as now, and a refused language as none', () => {
        const opts = () =>
            timeZoneOptions({
                zones: ['Europe/London', 'Europe/Lisbon', 'Europe/Dublin'],
                locale: 'en_US',
                at: new Date(Number.NaN),
                device: null,
            });
        expect(opts).not.toThrow();
        expect(opts()).toHaveLength(3);
    });
});

describe('the cost of a list', () => {
    function counting(): { count: () => number } {
        let made = 0;
        const Real = Intl.DateTimeFormat;
        const Counting = function (this: unknown, ...args: ConstructorParameters<typeof Real>) {
            made += 1;
            return new Real(...args);
        } as unknown as typeof Intl.DateTimeFormat;
        vi.stubGlobal('Intl', Object.create(Intl, { DateTimeFormat: { value: Counting } }));
        return { count: () => made };
    }

    it('builds a formatter once per zone and language, and a list once per language and hour', () => {
        const zones = ['Pacific/Chatham', 'Pacific/Fiji', 'Atlantic/Azores'];
        const at = new Date('2026-03-03T10:05:00Z');
        const { count } = counting();
        timeZoneOptions({ zones, locale: 'pt', at, device: null });
        const first = count();
        expect(first).toBeGreaterThan(0);
        expect(first).toBeLessThanOrEqual(zones.length * 2);
        timeZoneOptions({
            zones,
            locale: 'pt',
            at: new Date('2026-03-03T10:40:00Z'),
            device: null,
        });
        expect(count()).toBe(first);
        zoneOffset('Pacific/Chatham', new Date('2026-03-03T10:50:00Z'));
        expect(count()).toBe(first);
        timeZoneOptions({ zones, locale: 'fr', at, device: null });
        expect(count() - first).toBe(zones.length);
    });
});

describe('an offset at a change between whole hours', () => {
    // Every case reads the later instant after the earlier one, in the same quarter of an hour's
    // neighbourhood, so a cache keyed coarser than the change would answer the first reading.
    const read = (zone: string, ...instants: string[]) =>
        instants.map((iso) => zoneOffset(zone, new Date(iso)));

    it("reads St John's on both sides of its half-past change, in either order", () => {
        expect(read('America/St_Johns', '2026-03-08T05:10:00Z', '2026-03-08T05:45:00Z')).toEqual([
            'UTC−03:30',
            'UTC−02:30',
        ]);
        expect(read('America/St_Johns', '2026-11-01T04:45:00Z', '2026-11-01T04:10:00Z')).toEqual([
            'UTC−03:30',
            'UTC−02:30',
        ]);
        expect(read('America/St_Johns', '2026-03-08T05:29:59Z', '2026-03-08T05:30:00Z')).toEqual([
            'UTC−03:30',
            'UTC−02:30',
        ]);
    });

    it('reads Lord Howe across its 30-minute summer step', () => {
        expect(read('Australia/Lord_Howe', '2026-10-03T15:10:00Z', '2026-10-03T15:45:00Z')).toEqual(
            ['UTC+10:30', 'UTC+11:00'],
        );
        expect(read('Australia/Lord_Howe', '2026-04-04T14:50:00Z', '2026-04-04T15:10:00Z')).toEqual(
            ['UTC+11:00', 'UTC+10:30'],
        );
    });

    it('reads Kathmandu at +05:45, and across its move from +05:30', () => {
        expect(read('Asia/Kathmandu', '2026-07-01T00:00:00Z')).toEqual(['UTC+05:45']);
        expect(read('Asia/Kathmandu', '1985-12-31T18:10:00Z', '1985-12-31T18:40:00Z')).toEqual([
            'UTC+05:30',
            'UTC+05:45',
        ]);
    });

    it("lists St John's with the offset of the instant, not of the hour's first reading", () => {
        const list = (iso: string) =>
            timeZoneOptions({
                zones: ['America/St_Johns'],
                locale: 'en',
                at: new Date(iso),
                device: null,
            })[0]!.offset;
        expect([list('2026-03-08T05:10:00Z'), list('2026-03-08T05:45:00Z')]).toEqual([
            'UTC−03:30',
            'UTC−02:30',
        ]);
    });
});

describe('the bounds of the caches', () => {
    function counting(): { count: () => number } {
        let made = 0;
        const Real = Intl.DateTimeFormat;
        const Counting = function (this: unknown, ...args: ConstructorParameters<typeof Real>) {
            made += 1;
            return new Real(...args);
        } as unknown as typeof Intl.DateTimeFormat;
        vi.stubGlobal('Intl', Object.create(Intl, { DateTimeFormat: { value: Counting } }));
        return { count: () => made };
    }

    const languages = [
        'af',
        'ar',
        'bg',
        'bn',
        'ca',
        'cs',
        'da',
        'de',
        'el',
        'en',
        'es',
        'et',
        'fa',
        'fi',
        'fr',
        'he',
        'hi',
        'hr',
        'hu',
        'id',
        'it',
        'ja',
        'ko',
        'lt',
        'lv',
        'nl',
        'nb',
        'pl',
        'pt',
        'ro',
    ];

    it('states its bounds', () => {
        expect([LOCALE_BOUND, LISTS_PER_LOCALE, ZONE_BOUND, OFFSET_BOUND]).toEqual([
            2, 4, 1024, 10_000,
        ]);
    });

    it('keeps the formatters and lists of two languages after 30, and builds the rest again', () => {
        const zones = ['Europe/Berlin', 'America/St_Johns', 'Asia/Kathmandu'];
        const at = new Date('2026-05-04T08:00:00Z');
        const { count } = counting();
        for (const locale of languages) {
            timeZoneOptions({ zones, locale, at, device: null });
        }
        // One offset formatter per zone, one generic-name formatter per zone and language.
        expect(count()).toBe(zones.length + languages.length * zones.length);
        expect(cacheSizes()).toEqual({
            zones: zones.length,
            locales: LOCALE_BOUND,
            genericFormats: LOCALE_BOUND * zones.length,
            lists: LOCALE_BOUND,
            offsets: zones.length,
        });
        const before = count();
        // The last two languages asked for, 'pt' and 'ro', are kept.
        timeZoneOptions({ zones, locale: 'pt', at, device: null });
        timeZoneOptions({ zones, locale: 'ro', at, device: null });
        expect(count()).toBe(before);
        // The first language went with its list, and comes back at the cost of its formatters.
        timeZoneOptions({ zones, locale: 'af', at, device: null });
        expect(count()).toBe(before + zones.length);
        expect(cacheSizes().locales).toBe(LOCALE_BOUND);
    });

    it('keeps at most a bounded number of zones and of offsets', () => {
        for (let i = 0; i < ZONE_BOUND + 100; i += 1) {
            sameTimeZone(`Nowhere/Place_${i}`, 'UTC');
        }
        expect(cacheSizes().zones).toBeLessThanOrEqual(ZONE_BOUND);
        const start = Date.UTC(2026, 0, 1);
        for (let i = 0; i < OFFSET_BOUND + 50; i += 1) {
            zoneOffset('Europe/Berlin', new Date(start + i * 900_000));
        }
        expect(cacheSizes().offsets).toBeLessThanOrEqual(OFFSET_BOUND);
    });

    it('keeps at most a bounded number of lists per language', () => {
        const zones = ['Europe/Berlin'];
        for (let h = 0; h < LISTS_PER_LOCALE + 3; h += 1) {
            timeZoneOptions({
                zones,
                locale: 'de',
                at: new Date(Date.UTC(2026, 0, 1, h)),
                device: null,
            });
        }
        expect(cacheSizes().lists).toBeLessThanOrEqual(LISTS_PER_LOCALE);
    });
});

describe('matchTimeZone without accents', () => {
    const option = {
        id: 'Europe/Zurich',
        city: 'Zurich',
        region: 'europe' as const,
        genericName: 'Mitteleuropäische Zeit',
        offset: 'UTC+01:00',
    };

    it('finds an accented generic name by its plain spelling', () => {
        expect(matchTimeZone(option, 'mitteleuropaische')).toBe(true);
    });

    it('finds a plain city by an accented spelling', () => {
        expect(matchTimeZone(option, 'Zürich')).toBe(true);
    });
});
