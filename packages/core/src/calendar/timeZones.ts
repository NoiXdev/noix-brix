import { foldSearch } from '../fields/searchFold';
import { cache, localeCache } from './timeZoneCache';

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

/**
 * The regions in the order a list draws them after the device's own region: Europe and America
 * first, as the page draws them, then the rest alphabetically, `other` last.
 */
const REGIONS: readonly TimeZoneRegion[] = [
    'europe',
    'america',
    'africa',
    'antarctica',
    'arctic',
    'asia',
    'atlantic',
    'australia',
    'indian',
    'pacific',
    'other',
];

const MINUS = '−';
const QUARTER = 900_000;

/**
 * The pairs of spellings engines disagree on: an engine that canonicalises reads the first and
 * another the second, and some keep whichever they are given. Each maps to the current name. Only
 * these eight and the forms of UTC are kept here, because they are the ids a runtime's own list
 * spells the old way (V8's, 2026); every other alias is left to the engine's canonical id.
 */
const SPELLINGS: Readonly<Record<string, string>> = {
    'Asia/Calcutta': 'Asia/Kolkata',
    'Europe/Kiev': 'Europe/Kyiv',
    'Asia/Saigon': 'Asia/Ho_Chi_Minh',
    'Asia/Katmandu': 'Asia/Kathmandu',
    'Asia/Rangoon': 'Asia/Yangon',
    'America/Godthab': 'America/Nuuk',
    'Atlantic/Faeroe': 'Atlantic/Faroe',
    'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
    'Etc/UTC': 'UTC',
    'Etc/GMT': 'UTC',
    GMT: 'UTC',
};

/** The other spellings of a zone this module knows, by string alone. */
function otherSpellings(zone: string): string[] {
    const current = SPELLINGS[zone] ?? zone;
    return [current, ...Object.keys(SPELLINGS).filter((old) => SPELLINGS[old] === current)].filter(
        (spelling) => spelling !== zone,
    );
}

/*
 * Everything this module reads from `Intl` is kept in `timeZoneCache.ts`, bounded: per zone an
 * offset formatter (which also says whether `Intl` accepts the zone and how it spells it), the
 * offsets per zone and quarter hour, and per language (two at most) its generic-name formatters
 * and its last lists.
 */
type List = readonly TimeZoneOption[];

/** The zone's offset formatter, or `null` where `Intl` refuses the zone. One per zone. */
function offsetFormat(zone: string): Intl.DateTimeFormat | null {
    const { offsetFormat: made } = cache<List>();
    let format = made.get(zone);
    if (format === undefined) {
        try {
            format =
                zone === ''
                    ? null
                    : new Intl.DateTimeFormat('en-US', {
                          timeZone: zone,
                          timeZoneName: 'longOffset',
                      });
        } catch {
            format = null;
        }
        made.set(zone, format);
    }
    return format;
}

/**
 * The one key two spellings of a zone share: the engine's own id for it, read through the current
 * names above. `null` for an id `Intl` refuses.
 */
function zoneKey(zone: string): string | null {
    const format = offsetFormat(zone);
    if (format === null) {
        return null;
    }
    const id = format.resolvedOptions().timeZone ?? zone;
    return SPELLINGS[id] ?? id;
}

/**
 * Whether two zone ids name the same zone: the same id, or two spellings of one (`Asia/Kolkata`
 * and `Asia/Calcutta`, `UTC` and `Etc/UTC`), by the runtime's canonical id and the pairs engines
 * disagree on. Two zones with the same offset are not one zone (`Europe/Berlin`, `Europe/Vienna`).
 * An id `Intl` refuses is only itself; `null` and `undefined` are no zone.
 */
export function sameTimeZone(a: string | null | undefined, b: string | null | undefined): boolean {
    if (a === null || a === undefined || b === null || b === undefined) {
        return false;
    }
    if (a === b) {
        return true;
    }
    const key = zoneKey(a);
    return key !== null && key === zoneKey(b);
}

/**
 * The id under which `zones` holds `zone`: `zone` itself when it is there, else the spelling of
 * the same zone the list holds (`'Asia/Calcutta'` for `'Asia/Kolkata'` in a list that spells it the
 * old way), else `null`. An id `Intl` refuses and `''` are `null`; nothing throws.
 */
export function listedTimeZone(zones: readonly string[], zone: string): string | null {
    if (zone === '') {
        return null;
    }
    if (zones.includes(zone)) {
        return zone;
    }
    const key = zoneKey(zone);
    if (key === null) {
        return null;
    }
    for (const spelling of [key, ...otherSpellings(key)]) {
        if (zones.includes(spelling)) {
            return spelling;
        }
    }
    return zones.find((listed) => zoneKey(listed) === key) ?? null;
}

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
 * zone reads differently in January and in July, and a change at a half or a quarter hour (St
 * John's, Lord Howe) is read on the side of it the instant is on. Throws a `RangeError` for a zone `Intl` refuses and for an instant `Date` cannot read.
 */
export function zoneOffset(zone: string, at: Date): string {
    const ms = at.getTime();
    if (Number.isNaN(ms)) {
        throw new RangeError('Invalid time value');
    }
    const format = offsetFormat(zone);
    if (format === null) {
        throw new RangeError(`Invalid time zone specified: ${zone}`);
    }
    const { offsets } = cache<List>();
    // Offsets are kept per quarter hour, which every change of offset in use today starts on, and
    // only for a quarter that reads the same at its first and its last millisecond, so an older
    // change between quarters (a local mean time's) is read at the instant itself, every time.
    const quarter = Math.floor(ms / QUARTER);
    const key = `${zone}\u0000${quarter}`;
    const known = offsets.get(key);
    if (known !== undefined) {
        return known;
    }
    const first = readOffset(format, quarter * QUARTER);
    if (first === readOffset(format, quarter * QUARTER + QUARTER - 1)) {
        offsets.set(key, first);
        return first;
    }
    return readOffset(format, ms);
}

/** The offset `format` reads at `ms`, written as `zoneOffset` writes it. */
function readOffset(format: Intl.DateTimeFormat, ms: number): string {
    const part = format.formatToParts(ms).find((p) => p.type === 'timeZoneName')?.value;
    const match = /([+\-−])(\d{1,2})(?::?(\d{2}))?/.exec(part ?? '');
    return match === null
        ? 'UTC+00:00'
        : `UTC${match[1] === '+' ? '+' : MINUS}${match[2]!.padStart(2, '0')}:${match[3] ?? '00'}`;
}

/** The zone the runtime runs in, or `null` where it says none (a server's, by its own rules). */
export function deviceTimeZone(): string | null {
    try {
        return new Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    } catch {
        return null;
    }
}

let runtimeList: { from: unknown; zones: readonly string[] } | null = null;

/**
 * Every zone id the runtime knows, from `Intl.supportedValuesOf('timeZone')`, with `UTC` added
 * where the runtime's list has no form of it (V8's has none); `['UTC']` where the runtime has no
 * such list. The list is the runtime's own, never a table kept here, and is read once.
 */
export function allTimeZones(): readonly string[] {
    const read = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] })
        .supportedValuesOf;
    if (runtimeList !== null && runtimeList.from === read) {
        return runtimeList.zones;
    }
    let zones: readonly string[];
    try {
        const list = read?.call(Intl, 'timeZone');
        zones =
            list && list.length > 0
                ? list.some((id) => id === 'UTC' || SPELLINGS[id] === 'UTC')
                    ? [...list]
                    : [...list, 'UTC']
                : ['UTC'];
    } catch {
        zones = ['UTC'];
    }
    runtimeList = { from: read, zones: Object.freeze(zones) };
    return runtimeList.zones;
}

/** The zone's generic name in `locale` (`'Central European Time'`), or `''`. */
function genericName(zone: string, locale: string, at: Date): string {
    const { genericFormat: made } = localeCache<List>(locale);
    let format = made.get(zone);
    if (format === undefined) {
        try {
            format = new Intl.DateTimeFormat(locale, {
                timeZone: zone,
                timeZoneName: 'longGeneric',
            });
        } catch {
            format = null;
        }
        made.set(zone, format);
    }
    return format?.formatToParts(at).find((p) => p.type === 'timeZoneName')?.value ?? '';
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

/** A comparison of city names in `locale`, or in the runtime's language for one it refuses. */
function cityOrder(locale: string): (a: string, b: string) => number {
    try {
        return new Intl.Collator(locale).compare;
    } catch {
        return new Intl.Collator().compare;
    }
}

/**
 * The options a time zone select offers: every id of `zones` that `Intl` accepts, once per zone
 * (a second spelling of a listed zone is left out), with its city, region, generic name in
 * `locale` and offset at `at` (now, for an instant `Date` cannot read). The zone that is the
 * `device` zone, under any spelling, heads the list in the region `'device'` and is not repeated
 * under its own region. Then comes the device's own region, then the rest in the page's order
 * (Europe, America, then the others alphabetically, `other` last); inside a region the rows are
 * ordered by offset, then by city.
 *
 * The list is built once per zones, language, device and quarter hour, and the same array is
 * returned after that, so treat it as read-only. The lists and formatters of the two languages
 * asked for last are kept, a few lists each. Nothing here throws.
 */
export function timeZoneOptions(options: {
    zones: readonly string[];
    locale: string;
    at: Date;
    device: string | null;
}): readonly TimeZoneOption[] {
    const { zones, locale, device } = options;
    const at = Number.isNaN(options.at.getTime()) ? new Date() : options.at;
    const { lists } = localeCache<List>(locale);
    const key = [device ?? '', Math.floor(at.getTime() / QUARTER), zones.join('\n')].join('\u0000');
    const known = lists.get(key);
    if (known !== undefined) {
        return known;
    }
    const seen = new Set<string>();
    const built: TimeZoneOption[] = [];
    for (const id of zones) {
        const zone = zoneKey(id);
        if (zone === null || seen.has(zone)) {
            continue;
        }
        seen.add(zone);
        built.push({
            id,
            city: zoneLabel(id),
            region: sameTimeZone(id, device) ? 'device' : zoneRegion(id),
            genericName: genericName(id, locale, at),
            offset: zoneOffset(id, at),
        });
    }
    const own = device === null ? null : zoneRegion(device);
    const rank = (o: TimeZoneOption) =>
        o.region === 'device' ? -2 : o.region === own ? -1 : REGIONS.indexOf(o.region);
    const byCity = cityOrder(locale);
    built.sort(
        (a, b) =>
            rank(a) - rank(b) ||
            minutesOf(a.offset) - minutesOf(b.offset) ||
            byCity(a.city, b.city),
    );
    lists.set(key, built);
    return built;
}

/**
 * Whether `query` finds `option`: its city, its id or its generic name contains the query (case
 * and accents ignored), and so does the other spelling of a zone engines spell two ways
 * (`kolkata` finds `Asia/Calcutta`); or the query is an offset (`+2`, `+02`, `UTC+2`,
 * `UTC+02:00`, `-5` with either minus) that the option's offset is, and a bare `utc` or `gmt`
 * finds offset zero. An offset without minutes matches every offset of that hour. An empty query
 * finds every option.
 */
export function matchTimeZone(option: TimeZoneOption, query: string): boolean {
    const q = foldSearch(query.trim());
    if (q === '') {
        return true;
    }
    const spellings = [option.id, ...otherSpellings(option.id)];
    const texts = [
        option.city,
        option.genericName,
        ...spellings.flatMap((id) => [id, id.replace(/_/g, ' '), zoneLabel(id)]),
    ];
    if (texts.some((text) => foldSearch(text).includes(q))) {
        return true;
    }
    if (q === 'utc' || q === 'gmt') {
        return minutesOf(option.offset) === 0;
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
