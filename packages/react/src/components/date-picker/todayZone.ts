import { isTimeZone } from '@noix-dev/brix-core';
import { useEffect } from 'react';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/** The families and zones already warned about, so a re-render does not repeat a warning. */
const warned = new Set<string>();

/**
 * The zone whose date is today for a date family's `timeZone`: the given one when `Intl` knows
 * it, else none, which is the browser's own. A zone `Intl` refuses gives a development warning
 * after the render, once per family and zone.
 */
export function useTodayZone(family: string, given: string | undefined): string | undefined {
    const named = given === undefined || given === '' ? undefined : given;
    const zone = named !== undefined && isTimeZone(named) ? named : undefined;
    const refused = named !== undefined && zone === undefined ? named : undefined;

    useEffect(() => {
        if (refused === undefined || process.env.NODE_ENV === 'production') {
            return;
        }
        const key = `${family}:${refused}`;
        if (warned.has(key)) {
            return;
        }
        warned.add(key);
        console.warn(
            `Warning: \`${family}\` was given \`timeZone="${refused}"\`, which this browser does ` +
                "not know.\n\nToday is the browser's own date instead.",
        );
    }, [family, refused]);

    return zone;
}
