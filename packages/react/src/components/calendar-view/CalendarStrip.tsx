import { calendarGridKey } from '@noix-dev/brix-core';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '../../lib/cn';
import type { CalendarStripDay } from './calendarEvent';
import {
    CALENDAR_STRIP,
    CALENDAR_STRIP_DAY,
    CALENDAR_STRIP_DOT,
    CALENDAR_STRIP_DOTS,
    CALENDAR_STRIP_NUMBER,
    CALENDAR_STRIP_NUMBER_CHOSEN,
    CALENDAR_STRIP_NUMBER_CHOSEN_TODAY,
    CALENDAR_STRIP_WEEKDAY,
    CALENDAR_TODAY_RING,
} from './calendarClasses';

/** The weekday (0 is Sunday) the strip's first day falls on, the week start of its keys. */
function weekStartOf(day: string): number {
    return new Date(`${day}T00:00:00Z`).getUTCDay();
}

/**
 * Private. The compact presentation's week strip: seven `aria-pressed` buttons in one group named
 * by the week, in one roving tab stop (the chosen day, or the day the arrows last focused while it
 * is in the week). Each day draws its weekday, its number (the chosen day's filled, today's ringed,
 * a chosen today's ring drawn as an outline outside the fill) and up to three dots, all hidden from
 * assistive technology: the day's name says them. ArrowLeft and ArrowRight move in the reading
 * direction and stop at the week's ends, Home and End go to them, a press, Enter or Space chooses
 * the day (`onChoose`), PageUp and PageDown ask for the week before or after (`onPage`), and focus
 * follows to the chosen day once the new week is drawn. Up, Down and a modified arrow, Home or End
 * are the browser's.
 */
export function CalendarStrip({
    label,
    days,
    onChoose,
    onPage,
}: {
    /** The group's name: the week's title. */
    label: string;
    /** The week's seven days. */
    days: CalendarStripDay[];
    /** A day was pressed, or Enter or Space on it. */
    onChoose: (day: string) => void;
    /** PageUp (-1) or PageDown (1): the week before or after. */
    onPage: (n: -1 | 1) => void;
}) {
    const root = useRef<HTMLDivElement>(null);
    const first = days[0]?.day;
    // The day the arrows last focused. Any week turn forgets it, a turn back to the same week
    // included, so the chosen day takes the stop back after a choice or a turn (set during render,
    // so the reset needs no effect).
    const [focused, setFocused] = useState<string | null>(null);
    const [focusedWeek, setFocusedWeek] = useState(first);
    if (focusedWeek !== first) {
        setFocusedWeek(first);
        setFocused(null);
    }
    const stop =
        focusedWeek === first && focused !== null && days.some((d) => d.day === focused)
            ? focused
            : (days.find((d) => d.chosen)?.day ?? days[0]?.day);

    // A new week: focus inside the strip follows the chosen day there.
    useEffect(() => {
        const holder = document.activeElement;
        if (!holder || !root.current?.contains(holder)) return;
        root.current
            .querySelector<HTMLElement>(
                '[data-slot="calendar-view-strip-day"][aria-pressed="true"]',
            )
            ?.focus();
    }, [first]);

    const choose = (day: string) => {
        setFocused(null);
        onChoose(day);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const target = event.target as HTMLElement;
        if (target.getAttribute('data-slot') !== 'calendar-view-strip-day') return;
        if (event.key === 'PageUp' || event.key === 'PageDown') {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            event.preventDefault();
            onPage(event.key === 'PageUp' ? -1 : 1);
            return;
        }
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        const last = days.at(-1)?.day;
        if (first === undefined || last === undefined) return;
        const spot = calendarGridKey(
            event,
            { kind: 'day', day: target.getAttribute('data-day')! },
            {
                weekStart: weekStartOf(first),
                rtl: target.closest('[dir]')?.getAttribute('dir') === 'rtl',
                min: first,
                max: last,
            },
        );
        if (spot?.kind !== 'day') return;
        event.preventDefault();
        setFocused(spot.day);
        root.current
            ?.querySelector<HTMLElement>(
                `[data-slot="calendar-view-strip-day"][data-day="${spot.day}"]`,
            )
            ?.focus();
    };

    return (
        <div
            ref={root}
            role="group"
            data-slot="calendar-view-strip"
            aria-label={label}
            className={CALENDAR_STRIP}
            onKeyDown={onKeyDown}
        >
            {days.map((item, col) => (
                <button
                    key={col}
                    type="button"
                    data-slot="calendar-view-strip-day"
                    data-day={item.day}
                    data-today={item.today ? '' : undefined}
                    aria-pressed={item.chosen ? 'true' : 'false'}
                    aria-current={item.today ? 'date' : undefined}
                    aria-label={item.name}
                    tabIndex={item.day === stop ? 0 : -1}
                    className={CALENDAR_STRIP_DAY}
                    onClick={() => choose(item.day)}
                >
                    <span aria-hidden="true" className={CALENDAR_STRIP_WEEKDAY}>
                        {item.weekday}
                    </span>
                    <span
                        aria-hidden="true"
                        className={cn(
                            CALENDAR_STRIP_NUMBER,
                            item.chosen && CALENDAR_STRIP_NUMBER_CHOSEN,
                            item.today && !item.chosen && CALENDAR_TODAY_RING,
                            item.today && item.chosen && CALENDAR_STRIP_NUMBER_CHOSEN_TODAY,
                        )}
                    >
                        {item.number}
                    </span>
                    <span aria-hidden="true" className={CALENDAR_STRIP_DOTS}>
                        {item.dots.map((dot) => (
                            <span
                                key={dot.key}
                                data-slot="calendar-view-strip-dot"
                                className={cn(CALENDAR_STRIP_DOT, dot.dot)}
                                style={dot.style}
                            />
                        ))}
                    </span>
                </button>
            ))}
        </div>
    );
}
