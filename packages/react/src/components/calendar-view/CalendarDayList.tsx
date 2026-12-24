import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { useLinkDoor } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { Badge } from '../badge';
import { EmptyState } from '../empty-state';
import type {
    CalendarDayListRow,
    CalendarEvent,
    CalendarEventScope,
    CalendarViewName,
} from './calendarEvent';
import {
    CALENDAR_AGENDA_DAY,
    CALENDAR_AGENDA_DAY_HEADED,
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
    CALENDAR_HEADING_HEADER,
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
 * title (or the caller's `eventContent`) over its time and `eventStatus` at its end, inside the
 * button; or the empty state, under the same heading. A press, Enter or Space opens the event
 * (`onOpen`). A row with `href` is a link through the application's link door instead (an in-app
 * path, with `onNavigate` over the door), with the button's attributes and classes, and opens
 * nothing. A held Enter acts once, and Escape returns to the strip's chosen day.
 */
export function CalendarDayList({
    day,
    view,
    eventContent,
    onNavigate,
    heading,
    today,
    todayLabel,
    headingAs: HeadingTag,
    emptyTitleAs,
    rows,
    emptyTitle,
    emptyText,
    eventStatus,
    header,
    onOpen,
}: {
    /** The chosen day, 'YYYY-MM-DD'. */
    day: string;
    /** The caller's view, for `eventContent`'s scope. */
    view: CalendarViewName;
    /** In place of a row's title: a node, or a function of the scope; `null` draws the title. */
    eventContent?: ReactNode | ((scope: CalendarEventScope) => ReactNode);
    /** Called for a plain primary press on a linked row whose address is an in-app path. */
    onNavigate?: LinkNavigate;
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
    /**
     * The calendar's day header, a line of its own beneath the heading: its box's id, what it
     * draws, and whether it drew something (the heading is then described by it). Drawn only when
     * it is given.
     */
    header?: { id: string; content: ReactNode; described: boolean };
    /** A row was pressed, or Enter or Space on it: the caller's own event. */
    onOpen: (event: CalendarEvent) => void;
}) {
    const linkDoor = useLinkDoor();
    return (
        <div data-slot="calendar-view-day-list" data-day={day} className={CALENDAR_DAY_LIST}>
            <HeadingTag
                className={cn(
                    CALENDAR_AGENDA_DAY,
                    CALENDAR_DAY_LIST_HEADING,
                    header?.described && CALENDAR_AGENDA_DAY_HEADED,
                )}
                aria-describedby={header?.described ? header.id : undefined}
            >
                {heading}
                {today ? <Badge tone="neutral">{todayLabel}</Badge> : null}
            </HeadingTag>
            {header === undefined ? null : (
                <div
                    id={header.id}
                    data-slot="calendar-view-day-header"
                    data-kind="heading"
                    aria-hidden="true"
                    className={cn(CALENDAR_HEADING_HEADER, CALENDAR_DAY_LIST_HEADING)}
                >
                    {header.content}
                </div>
            )}
            {rows.length === 0 ? (
                <EmptyState title={emptyTitle} titleAs={emptyTitleAs} description={emptyText} />
            ) : (
                <ol className={CALENDAR_AGENDA_LIST}>
                    {rows.map((row) => {
                        const link =
                            row.href === undefined
                                ? null
                                : linkDoor(row.href, { onNavigate, pathOnly: true });
                        const Root = link === null ? 'button' : link.as;
                        const content =
                            eventContent === undefined
                                ? undefined
                                : typeof eventContent === 'function'
                                  ? eventContent({ event: row.event, view, day, kind: 'day' })
                                  : eventContent;
                        return (
                            <li key={row.key}>
                                <Root
                                    {...(link === null ? { type: 'button' } : link.props)}
                                    data-slot="calendar-view-event"
                                    data-kind="day"
                                    data-tone={row.tone}
                                    data-event={String(row.event.id)}
                                    aria-label={row.name}
                                    className={CALENDAR_DAY_ROW}
                                    onClick={(press: MouseEvent<HTMLElement>) => {
                                        if (link === null) onOpen(row.event);
                                        else link.follow(press);
                                    }}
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
                                    <span className={CALENDAR_DAY_ROW_TITLE}>
                                        {content ?? row.event.title}
                                    </span>
                                    <span
                                        className={cn(CALENDAR_AGENDA_TIME, CALENDAR_DAY_ROW_TIME)}
                                    >
                                        {row.detail ? `${row.time} · ${row.detail}` : row.time}
                                    </span>
                                    {eventStatus === undefined ? null : (
                                        <span className={CALENDAR_DAY_ROW_STATUS}>
                                            {typeof eventStatus === 'function'
                                                ? eventStatus({ event: row.event })
                                                : eventStatus}
                                        </span>
                                    )}
                                </Root>
                            </li>
                        );
                    })}
                </ol>
            )}
        </div>
    );
}
