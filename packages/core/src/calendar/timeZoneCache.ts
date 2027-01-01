/*
 * What `timeZones.ts` keeps from `Intl`, and the bounds it is kept to. Not part of the barrel:
 * the module is private to the zone helpers and their suite.
 *
 * An `Intl.DateTimeFormat` is not small: one per zone for the offsets and one per zone and
 * language for the generic names cost about 35 MB the first time a full list is built and about
 * 15 MB for each further language (Node 24, measured; `docs/residuals.md`). So the formatters of
 * at most `LOCALE_BOUND` languages are kept, the least recently used language going first with
 * its lists, and every map here is a least-recently-used map with a stated bound.
 */

/** Languages whose generic-name formatters and lists are kept. */
export const LOCALE_BOUND = 2;
/** Lists kept per language (zones, device and quarter hour differ between them). */
export const LISTS_PER_LOCALE = 4;
/** Zones whose offset formatter is kept, and generic-name formatters per language. */
export const ZONE_BOUND = 1024;
/** Offsets kept, one per zone and quarter hour. */
export const OFFSET_BOUND = 10_000;

/** A map that keeps the `bound` entries read or written last. */
export class Lru<K, V> {
    private readonly map = new Map<K, V>();
    private readonly bound: number;

    constructor(bound: number) {
        this.bound = bound;
    }

    get size(): number {
        return this.map.size;
    }

    get(key: K): V | undefined {
        if (!this.map.has(key)) {
            return undefined;
        }
        const value = this.map.get(key) as V;
        this.map.delete(key);
        this.map.set(key, value);
        return value;
    }

    set(key: K, value: V): void {
        this.map.delete(key);
        this.map.set(key, value);
        while (this.map.size > this.bound) {
            this.map.delete(this.map.keys().next().value as K);
        }
    }

    values(): IterableIterator<V> {
        return this.map.values();
    }
}

/** What one language holds: its generic-name formatters and the lists built in it. */
export interface LocaleCache<List> {
    genericFormat: Lru<string, Intl.DateTimeFormat | null>;
    lists: Lru<string, List>;
}

/**
 * The caches, dropped whole when `Intl.DateTimeFormat` is replaced, which only a test does.
 */
export interface Caches<List = unknown> {
    engine: unknown;
    offsetFormat: Lru<string, Intl.DateTimeFormat | null>;
    offsets: Lru<string, string>;
    locales: Lru<string, LocaleCache<List>>;
}

let caches: Caches | null = null;

export function cache<List>(): Caches<List> {
    if (caches === null || caches.engine !== Intl.DateTimeFormat) {
        caches = {
            engine: Intl.DateTimeFormat,
            offsetFormat: new Lru(ZONE_BOUND),
            offsets: new Lru(OFFSET_BOUND),
            locales: new Lru(LOCALE_BOUND),
        };
    }
    return caches as Caches<List>;
}

/** The language's own caches, made on first use; the least recently used language goes. */
export function localeCache<List>(locale: string): LocaleCache<List> {
    const { locales } = cache<List>();
    let held = locales.get(locale);
    if (held === undefined) {
        held = { genericFormat: new Lru(ZONE_BOUND), lists: new Lru(LISTS_PER_LOCALE) };
        locales.set(locale, held);
    }
    return held;
}

/** How much each cache holds now, for the suite. */
export function cacheSizes(): {
    zones: number;
    locales: number;
    genericFormats: number;
    lists: number;
    offsets: number;
} {
    const held = cache();
    let genericFormats = 0;
    let lists = 0;
    for (const locale of held.locales.values()) {
        genericFormats += locale.genericFormat.size;
        lists += locale.lists.size;
    }
    return {
        zones: held.offsetFormat.size,
        locales: held.locales.size,
        genericFormats,
        lists,
        offsets: held.offsets.size,
    };
}
