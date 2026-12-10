import { isTimeZone } from './zonedTime';

/** The region a zone id's first segment names; `other` for `UTC`, `Etc/…` and anything else. */
export type TimeZoneRegion =
    | 'africa'
    | 'america'
    | 'antarctica'
    | 'arctic'
    | 'asia'
    | 'atlantic'
    | 'australia'
    | 'europe'
    | 'indian'
    | 'pacific'
    | 'other';

/** One zone as a time zone select offers it. */
export interface TimeZoneOption {
    /** The zone id, which is the value: `'Europe/Berlin'`. */
    id: string;
    /** The city part of the id, underscores read as spaces: `'Berlin'`. */
    city: string;
    /** The id's region, or `'device'` for the zone the runtime runs in. */
    region: TimeZoneRegion | 'device';
    /** The zone's generic name in the locale: `'Central European Time'`; `''` when `Intl` has none. */
    genericName: string;
    /** The offset at the instant the options were built for: `'UTC+01:00'`. */
    offset: string;
}

/** The regions in the order a list draws them, `other` last. */
const REGIONS: readonly TimeZoneRegion[] = [
    'africa',
    'america',
    'antarctica',
    'arctic',
    'asia',
    'atlantic',
    'australia',
    'europe',
    'indian',
    'pacific',
    'other',
];

const MINUS = '−';

/** The city part of a zone id, underscores read as spaces: `'America/New_York'` is `'New York'`. */
export function zoneLabel(zone: string): string {
    const last = zone.split('/').at(-1) ?? zone;
    return last.replace(/_/g, ' ');
}

/** The region a zone id's first segment names, `other` for one that names none. */
export function zoneRegion(zone: string): TimeZoneRegion {
    if (!zone.includes('/')) {
        return 'other';
    }
    const first = zone.slice(0, zone.indexOf('/')).toLowerCase();
    return (REGIONS as readonly string[]).includes(first) ? (first as TimeZoneRegion) : 'other';
}

/**
 * The zone's offset from UTC at `at`, written `'UTC+01:00'`, with a true minus sign (U+2212) west of
 * Greenwich and `'UTC+00:00'` on it. It is read for that instant, so summer time is in it: the same
 * zone reads differently in January and in July.
 */
export function zoneOffset(zone: string, at: Date): string {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
        .formatToParts(at)
        .find((p) => p.type === 'timeZoneName')?.value;
    const match = /([+\-−])(\d{1,2})(?::?(\d{2}))?/.exec(part ?? '');
    if (match === null) {
        return 'UTC+00:00';
    }
    const sign = match[1] === '+' ? '+' : MINUS;
    return `UTC${sign}${match[2]!.padStart(2, '0')}:${match[3] ?? '00'}`;
}

/** The zone the runtime runs in, or `null` where it says none (a server's, by its own rules). */
export function deviceTimeZone(): string | null {
    try {
        return new Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    } catch {
        return null;
    }
}

/**
 * Every zone id the runtime knows, from `Intl.supportedValuesOf('timeZone')`; `['UTC']` where the
 * runtime has no such list. The list is the runtime's own, never a table kept here.
 */
export function allTimeZones(): string[] {
    try {
        const list = (
            Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
        ).supportedValuesOf?.('timeZone');
        return list && list.length > 0 ? [...list] : ['UTC'];
    } catch {
        return ['UTC'];
    }
}

/** A language tag `Intl` accepts, or `undefined`. */
function accepted(tag: string | undefined): string | undefined {
    if (!tag) {
        return undefined;
    }
    try {
        Intl.getCanonicalLocales(tag);
        return tag;
    } catch {
        return undefined;
    }
}

/**
 * The language a time zone is named in: `given` when `Intl` accepts it, else the document's
 * `lang`, else the runtime's own language.
 */
export function timeZoneLocale(given?: string): string {
    const documentLang =
        typeof document === 'undefined' ? undefined : document.documentElement.lang;
    return (
        accepted(given) ??
        accepted(documentLang) ??
        new Intl.DateTimeFormat().resolvedOptions().locale
    );
}

/** The zone's generic name in `locale` (`'Central European Time'`), or `''`. */
function genericName(zone: string, locale: string, at: Date): string {
    try {
        return (
            new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: 'longGeneric' })
                .formatToParts(at)
                .find((p) => p.type === 'timeZoneName')?.value ?? ''
        );
    } catch {
        return '';
    }
}

/** Minutes east of UTC, read back from an offset this module wrote. */
function minutesOf(offset: string): number {
    const match = /([+−])(\d{2}):(\d{2})/.exec(offset);
    if (match === null) {
        return 0;
    }
    const minutes = Number(match[2]) * 60 + Number(match[3]);
    return match[1] === '+' ? minutes : -minutes;
}

/**
 * The options a time zone select offers: every id of `zones` that `Intl` accepts, once, with its
 * city, region, generic name in `locale` and offset at `at`. The `device` zone heads the list in
 * the region `'device'` and is not repeated under its own region. The rest are ordered by region
 * (in `TimeZoneRegion`'s order, `other` last), then by offset, then by city.
 */
export function timeZoneOptions(options: {
    zones: readonly string[];
    locale: string;
    at: Date;
    device: string | null;
}): TimeZoneOption[] {
    const { zones, locale, at, device } = options;
    const seen = new Set<string>();
    const built: TimeZoneOption[] = [];
    for (const id of zones) {
        if (seen.has(id) || !isTimeZone(id)) {
            continue;
        }
        seen.add(id);
        built.push({
            id,
            city: zoneLabel(id),
            region: id === device ? 'device' : zoneRegion(id),
            genericName: genericName(id, locale, at),
            offset: zoneOffset(id, at),
        });
    }
    const rank = (o: TimeZoneOption) => (o.region === 'device' ? -1 : REGIONS.indexOf(o.region));
    return built.sort(
        (a, b) =>
            rank(a) - rank(b) ||
            minutesOf(a.offset) - minutesOf(b.offset) ||
            a.city.localeCompare(b.city, locale),
    );
}

/**
 * Whether `query` finds `option`: its city, its id or its generic name contains the query (case
 * ignored), or the query is an offset (`+2`, `+02`, `UTC+2`, `UTC+02:00`, `-5` with either minus)
 * that the option's offset is. An offset without minutes matches every offset of that hour. An
 * empty query finds every option.
 */
export function matchTimeZone(option: TimeZoneOption, query: string): boolean {
    const q = query.trim().toLowerCase();
    if (q === '') {
        return true;
    }
    const texts = [option.city, option.id, option.id.replace(/_/g, ' '), option.genericName];
    if (texts.some((text) => text.toLowerCase().includes(q))) {
        return true;
    }
    const asked = /^(?:utc|gmt)?\s*([+\-−–])\s*(\d{1,2})(?::?(\d{2}))?$/.exec(q);
    if (asked === null) {
        return false;
    }
    const held = /([+−])(\d{2}):(\d{2})/.exec(option.offset);
    if (held === null) {
        return false;
    }
    const sameSign =
        (asked[1] === '+') === (held[1] === '+') || Number(held[2]) + Number(held[3]) === 0;
    return (
        sameSign &&
        Number(asked[2]) === Number(held[2]) &&
        (asked[3] === undefined || asked[3] === held[3])
    );
}
