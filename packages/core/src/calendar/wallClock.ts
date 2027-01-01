// The date formatters and the wall clock the relative time and the message list share. Private:
// not in the barrel, so neither family's helpers become public API by being shared.

/** `make` with the option, then without it when the runtime refuses it with a `RangeError`. */
export function lenient<T>(make: (withOptions: boolean) => T): T {
    try {
        return make(true);
    } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        return make(false);
    }
}

const cache = new Map<string, Intl.DateTimeFormat | Intl.RelativeTimeFormat>();

/** The formatter for `key`, made once: building one costs far more than reading it. */
export function cached<T extends Intl.DateTimeFormat | Intl.RelativeTimeFormat>(
    key: string,
    make: () => T,
): T {
    let found = cache.get(key) as T | undefined;
    if (!found) {
        if (cache.size >= 200) cache.clear();
        found = make();
        cache.set(key, found);
    }
    return found;
}

/** A date formatter for `locale`, `zone` and `format`, dropping what the runtime does not know. */
export function dateFormatter(
    locale: string | undefined,
    zone: string | undefined,
    format: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
    return cached(JSON.stringify(['date', locale, zone, format]), () =>
        makeDateFormatter(locale, zone, format),
    );
}

function makeDateFormatter(
    locale: string | undefined,
    zone: string | undefined,
    format: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
    const attempts: [string | undefined, string | undefined][] = [
        [locale, zone],
        [locale, undefined],
        [undefined, zone],
        [undefined, undefined],
    ];
    for (const [l, z] of attempts) {
        try {
            return new Intl.DateTimeFormat(
                l,
                z === undefined ? format : { ...format, timeZone: z },
            );
        } catch (error) {
            if (!(error instanceof RangeError)) throw error;
        }
    }
    return new Intl.DateTimeFormat(undefined, format);
}

/** The wall clock of `time` in `zone`, as numbers. */
export function wallClock(
    time: number,
    zone: string | undefined,
): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
    const parts = dateFormatter('en-US', zone, {
        calendar: 'gregory',
        numberingSystem: 'latn',
        hourCycle: 'h23',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
    }).formatToParts(new Date(time));
    const read = (type: Intl.DateTimeFormatPartTypes): number =>
        Number(parts.find((part) => part.type === type)?.value ?? 0);
    return {
        year: read('year'),
        month: read('month'),
        day: read('day'),
        hour: read('hour') % 24,
        minute: read('minute'),
        second: read('second'),
    };
}
