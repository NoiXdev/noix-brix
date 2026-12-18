import type { KeyboardEvent, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Badge } from '../badge';
import { EmptyState } from '../empty-state';
import type { CalendarDayListRow, CalendarEvent } from './calendarEvent';
import {
    CALENDAR_AGENDA_DAY,
    CALENDAR_AGENDA_DOT,
    CALENDAR_AGENDA_LIST,
    CALENDAR_AGENDA_TIME,
    CALENDAR_DAY_LIST,
    CALENDAR_DAY_LIST_HEADING,
    CALENDAR_DAY_ROW,
    CALENDAR_DAY_ROW_DOT,
    CALENDAR_DAY_ROW_STATUS,
    CALENDAR_DAY_ROW_TIME,
    CALENDAR_DAY_ROW_TITLE,
} from './calendarClasses';

type Heading = 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

function onRowKeyDown(event: KeyboardEvent<HTMLElement>): void {
    if (event.key === 'Enter' && event.repeat) {
        // Held down, Enter would open the event again and again.
        event.preventDefault();
        return;
    }
    if (event.key === 'Escape' && !event.repeat) {
        const chosen = event.currentTarget
            .closest('[data-slot="calendar-view"]')
            ?.querySelector<HTMLElement>(
                '[data-slot="calendar-view-strip-day"][aria-pressed="true"]',
            );
        if (chosen) {
            event.preventDefault();
            chosen.focus();
        }
    }
}

/**
 * Private. The compact presentation's list of the chosen day: a heading with the day's name (and
 * the Today badge on today), then one two-line button per event's part of the day, its dot, its
 * title over its time and `eventStatus` at its end, inside the button; or the empty state, under
 * the same heading. A press, Enter or Space opens the event (`onOpen`); a held Enter acts once,
 * and Escape returns to the strip's chosen day.
 */
export function CalendarDayList({
    day,
    heading,
    today,
    todayLabel,
    headingAs: HeadingTag,
    emptyTitleAs,
    rows,
    emptyTitle,
    emptyText,
    eventStatus,
    onOpen,
}: {
    /** The chosen day, 'YYYY-MM-DD'. */
    day: string;
    /** The day's name: "Thursday 10 December". */
    heading: string;
    /** The day is today: the heading carries the Today badge. */
    today: boolean;
    todayLabel: string;
    /** The heading's level, and the empty state's title's, one below it. */
    headingAs: Heading;
    emptyTitleAs: Heading;
    /** The day's rows, in list order. */
    rows: CalendarDayListRow[];
    emptyTitle: string;
    emptyText: string;
    /** The end of a row, inside its button: a node, or a function of the event. */
    eventStatus?: ReactNode | ((scope: { event: CalendarEvent }) => ReactNode);
    /** A row was pressed, or Enter or Space on it: the caller's own event. */
    onOpen: (event: CalendarEvent) => void;
}) {
    return (
        <div data-slot="calendar-view-day-list" data-day={day} className={CALENDAR_DAY_LIST}>
            <HeadingTag className={cn(CALENDAR_AGENDA_DAY, CALENDAR_DAY_LIST_HEADING)}>
                {heading}
                {today ? <Badge tone="neutral">{todayLabel}</Badge> : null}
            </HeadingTag>
            {rows.length === 0 ? (
                <EmptyState title={emptyTitle} titleAs={emptyTitleAs} description={emptyText} />
            ) : (
                <ol className={CALENDAR_AGENDA_LIST}>
                    {rows.map((row) => (
                        <li key={row.key}>
                            <button
                                type="button"
                                data-slot="calendar-view-event"
                                data-kind="day"
                                data-tone={row.tone}
                                data-event={String(row.event.id)}
                                aria-label={row.name}
                                className={CALENDAR_DAY_ROW}
                                onClick={() => onOpen(row.event)}
                                onKeyDown={onRowKeyDown}
                            >
                                <span
                                    className={cn(
                                        CALENDAR_AGENDA_DOT,
                                        CALENDAR_DAY_ROW_DOT,
                                        row.dot,
                                    )}
                                    style={row.style}
                                />
                                <span className={CALENDAR_DAY_ROW_TITLE}>{row.event.title}</span>
                                <span className={cn(CALENDAR_AGENDA_TIME, CALENDAR_DAY_ROW_TIME)}>
                                    {row.time}
                                </span>
                                {eventStatus === undefined ? null : (
                                    <span className={CALENDAR_DAY_ROW_STATUS}>
                                        {typeof eventStatus === 'function'
                                            ? eventStatus({ event: row.event })
                                            : eventStatus}
                                    </span>
                                )}
                            </button>
                        </li>
                    ))}
                </ol>
            )}
        </div>
    );
}
