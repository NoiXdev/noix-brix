import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';
import {
    formatRelativeTime,
    relativeTimeCadenceMs,
    relativeTimeRefreshMs,
    subscribeRelativeTimeClock,
} from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { Tooltip } from '../tooltip';

export type RelativeTimeProps = Omit<ComponentProps<'time'>, 'children' | 'dateTime'> & {
    /** The moment to word. A value that does not parse to a time is printed as it is. */
    datetime: Date | number | string;
    /**
     * The moment to measure from. Given, it is used as is and the instance starts no clock; left
     * out, the shared clock supplies it.
     */
    now?: Date | number | string;
    /** BCP 47 tag. Left out: the document's `lang` where set, else the runtime's. */
    locale?: string;
    /** IANA zone for the exact and the absolute text. Left out: the runtime's. */
    timeZone?: string;
    /** Milliseconds of distance, either direction, from which the date is drawn instead. */
    absoluteAfter?: number;
    /** Options for the absolute date. Default: the medium date style, no time. */
    absoluteFormat?: Intl.DateTimeFormatOptions;
    /** Options for the exact time in the tooltip. Default: long date, short time. */
    exactFormat?: Intl.DateTimeFormatOptions;
    /** Whether the element is a tab stop. Turn it off where a row already opens the record. */
    focusable?: boolean;
};

const BASE = 'rounded-[3px]';
const FOCUS =
    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const toMs = (value: Date | number | string): number =>
    value instanceof Date ? value.getTime() : new Date(value).getTime();

/**
 * A moment worded against the clock ("5 min. ago", "yesterday", "in 2 hr.") in a `<time>`
 * element that keeps itself current. Its ink is the surrounding text's: it draws no colour of its
 * own. Hovering or focusing it shows the exact time in a tooltip, which is the element's
 * **description** (`aria-describedby`, only while the tooltip is open): the visible text is its
 * content and the exact time comes after it, so a screen reader reads the same two things in the
 * same order a sighted reader sees them.
 *
 * THE WORDING IS THE RUNTIME'S (`Intl.RelativeTimeFormat`, short style, `numeric: 'auto'`), so
 * the label catalogue gains nothing and every language the browser knows is covered. Units are
 * elapsed time, truncated toward zero: under a minute "now", then minutes, hours, days (a full
 * day reads "yesterday"), months of 30 days and years of 365. With no `absoluteAfter` the text
 * stays relative for ever ("3 yr. ago"); with one, a moment that far away in either direction is
 * drawn as its date (`absoluteFormat`, date only by default) instead. The tooltip's text is
 * `exactFormat` (a long date and a short time by default) in `timeZone`.
 *
 * IT TICKS ON ONE CLOCK for the whole document, shared with every other instance and with the
 * Vue package: each instance asks for a refresh every 10 s while it is under a minute away,
 * every minute under an hour, and every hour beyond, and the shared timer runs at the fastest
 * of them and stops when nothing is subscribed. Give `now` and the instance subscribes to
 * nothing and uses it as is: for a test, a fixture, or a caller who owns the clock. A change of
 * text is never announced: there is no `aria-live` and no role.
 *
 * `focusable` (default on) makes the element a tab stop with the focus ring, because the exact
 * time is otherwise reachable by pointer alone. Turn it off where the row already opens the
 * record, as in a table: a tab stop per cell would be a tab stop too many, and the exact time
 * stays on hover.
 *
 * A `datetime` that is not a time prints the string given (nothing, for a value that is not a
 * string) with no `datetime`, no tab stop and no tooltip. `className`, `style` and every other
 * prop land on the `<time>`, and `className` replaces what it collides with.
 */
export function RelativeTime({
    datetime,
    now,
    locale,
    timeZone,
    absoluteAfter,
    absoluteFormat,
    exactFormat,
    focusable = true,
    className,
    ...rest
}: RelativeTimeProps) {
    const [ticked, setTicked] = useState(() => Date.now());
    // A `now` that is not a time is no `now`: the shared clock supplies it.
    const given = now !== undefined && Number.isFinite(toMs(now));
    const nowMs = given ? toMs(now) : ticked;

    const result = formatRelativeTime(datetime, {
        now: nowMs,
        locale,
        timeZone,
        absoluteAfter,
        absoluteFormat,
        exactFormat,
    });
    const at = result === null ? null : Date.parse(result.iso);
    // Keyed on the steady rate (three values), never on the wait: a wait that follows the clock
    // would replace the subscription at every read.
    const cadence = given || at === null ? null : relativeTimeCadenceMs(at - nowMs);

    // A given `now` has just gone: the state is as old as the mount or the last tick.
    const wasGiven = useRef(given);
    useEffect(() => {
        const was = wasGiven.current;
        wasGiven.current = given;
        if (!was || given) return;
        let live = true;
        queueMicrotask(() => live && setTicked(Date.now()));
        return () => {
            live = false;
        };
    }, [given]);

    // One subscription per cadence and moment: replaced when the distance crosses a minute or an
    // hour, and left when the instance unmounts or is given a `now`. The clock asks for the wait.
    useEffect(() => {
        if (cadence === null || at === null) return;
        return subscribeRelativeTimeClock(cadence, setTicked, () =>
            relativeTimeRefreshMs(at - Date.now()),
        );
    }, [cadence, at]);

    const tabbable = focusable && result !== null;
    return (
        <Tooltip
            disabled={result === null}
            content={result?.exact}
            trigger={
                <time
                    {...rest}
                    data-slot="relative-time"
                    dateTime={result?.iso}
                    data-absolute={result?.absolute ? '' : undefined}
                    tabIndex={tabbable ? 0 : undefined}
                    className={cn(BASE, tabbable && FOCUS, className)}
                >
                    {result ? result.text : typeof datetime === 'string' ? datetime : ''}
                </time>
            }
        />
    );
}
