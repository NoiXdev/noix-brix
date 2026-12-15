import { isTimeZone } from '@noix-dev/brix-core';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/** The families and zones already warned about, so a re-render does not repeat a warning. */
const warned = new Set<string>();

/**
 * The zone whose date is today for a date family's `time-zone`: the given one when `Intl` knows
 * it, else none, which is the browser's own. A zone `Intl` refuses gives a development warning,
 * once per family and zone.
 */
export function resolveTodayZone(family: string, given: string | undefined): string | undefined {
    if (given === undefined || given === '') {
        return undefined;
    }
    if (isTimeZone(given)) {
        return given;
    }
    const key = `${family}:${given}`;
    if (process.env.NODE_ENV !== 'production' && !warned.has(key)) {
        warned.add(key);
        console.warn(
            `Warning: \`${family}\` was given \`time-zone="${given}"\`, which this browser does ` +
                "not know.\n\nToday is the browser's own date instead.",
        );
    }
    return undefined;
}
