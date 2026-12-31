import {
    CALENDAR_VIEW_LABELS,
    addDays,
    calendarCellGround,
    calendarDate,
    calendarDayPieces,
    calendarEventName,
    calendarEventTime,
    calendarGridKey,
    calendarLocale,
    calendarMonth,
    calendarMoved,
    calendarResized,
    calendarSnap,
    calendarSpanDays,
    calendarPieceState,
    calendarPieceTime,
    calendarRange,
    calendarShownDays,
    calendarStep,
    calendarText,
    calendarWeek,
    carryEscapeGuard,
    dragCopyOf,
    formatLabel,
    isHeldCarryKey,
    isTimeZone,
    isoWeek,
    zonedDay,
    zonedMinutes,
    type BreakpointName,
    type CalendarDayPiece,
    type CalendarText,
    type CarryEscapeGuard,
    type DragState,
    type WeekStart,
} from '@noix-dev/brix-core';
import {
    memo,
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type ComponentPropsWithRef,
    type CSSProperties,
    type ElementType,
    type FocusEvent,
    type KeyboardEvent,
    type MouseEvent,
    type PointerEvent as ReactPointerEvent,
    type ReactNode,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useLinkDoor, type DrawnLink } from '../../lib/linkDoor';
import { usePointerDrag } from '../../lib/usePointerDrag';
import { followsInPlace, type LinkNavigate } from '../../lib/linkPress';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useControllableState } from '../../lib/useControllableState';
import { Badge } from '../badge';
import { Button } from '../button';
import { resolveWeekStart } from '../date-picker/CalendarPanel';
import { useDateDefaults } from '../date-picker/dateDefaults';
import { EmptyState } from '../empty-state';
import { ChevronLeftIcon, ChevronRightIcon } from '../icon';
import { PopoverPanel } from '../popover-panel';
import { SegmentedChoice } from '../segmented-choice';
import { CalendarDayList } from './CalendarDayList';
import { CalendarHint } from './CalendarHint';
import { CalendarMark } from './CalendarMark';
import { CalendarStrip } from './CalendarStrip';
import type {
    CalendarDayKind,
    CalendarDayListRow,
    CalendarDayScope,
    CalendarEvent,
    CalendarEventChange,
    CalendarEventScope,
    CalendarRangeSelect,
    CalendarLayout,
    CalendarRange,
    CalendarStripDay,
    CalendarViewName,
} from './calendarEvent';
import {
    CALENDAR_AGENDA,
    agendaDayClass,
    CALENDAR_AGENDA_DETAIL,
    CALENDAR_AGENDA_DOT,
    CALENDAR_AGENDA_LIST,
    CALENDAR_AGENDA_ROW,
    CALENDAR_AGENDA_TIME,
    CALENDAR_ALL_DAY,
    CALENDAR_BAR,
    CALENDAR_BAR_FOLLOW,
    CALENDAR_BAR_FROM,
    CALENDAR_BAR_JOIN_AFTER,
    CALENDAR_BAR_JOIN_BEFORE,
    CALENDAR_BAR_ON,
    CALENDAR_BAR_TENTATIVE,
    CALENDAR_BAR_TITLE,
    CALENDAR_BLOCK,
    CALENDAR_BLOCK_DETAIL,
    CALENDAR_BLOCK_EDITABLE,
    CALENDAR_BLOCK_GHOST,
    CALENDAR_BLOCK_NOTE,
    CALENDAR_BLOCK_OPEN,
    CALENDAR_BLOCK_TIME,
    CALENDAR_BLOCK_TITLE,
    CALENDAR_BOX,
    CALENDAR_CANCELLED,
    CALENDAR_COLUMN,
    CALENDAR_COLUMNS,
    CALENDAR_COLUMNS_WEEKS,
    CALENDAR_COLUMN_DAY,
    CALENDAR_COLUMN_DAY_TWO,
    CALENDAR_COLUMN_HEAD,
    CALENDAR_COLUMN_HEADER,
    CALENDAR_COLUMN_NUMBER,
    CALENDAR_COPY,
    CALENDAR_COPY_BLOCK,
    CALENDAR_DAY,
    CALENDAR_DAY_FIRST,
    CALENDAR_DAY_HEAD,
    CALENDAR_DAY_HEADER,
    CALENDAR_DAY_NUMBER,
    CALENDAR_DAY_NUMBER_OUTSIDE,
    CALENDAR_DOT,
    CALENDAR_DOT_TENTATIVE,
    CALENDAR_EDGE,
    CALENDAR_GRIP,
    CALENDAR_GRIP_BAR,
    CALENDAR_HEAD,
    CALENDAR_HEADING_HEADER,
    CALENDAR_HEAD_CELL,
    CALENDAR_HOUR,
    CALENDAR_HOURS,
    CALENDAR_HOURS_BODY,
    CALENDAR_HOURS_BODY_TALL,
    CALENDAR_HOURS_HEAD,
    CALENDAR_HOUR_FIRST,
    CALENDAR_HOUR_HEIGHT,
    CALENDAR_HOUR_TALL,
    CALENDAR_LABEL,
    CALENDAR_LIFTED,
    CALENDAR_PLATE,
    CALENDAR_MORE,
    CALENDAR_MORE_HEADING,
    CALENDAR_MORE_HEADER,
    CALENDAR_MORE_LIST,
    CALENDAR_MORE_PANEL,
    CALENDAR_NOW,
    CALENDAR_NOW_DOT,
    CALENDAR_ROOT,
    CALENDAR_ROW,
    CALENDAR_ROW_DETAIL,
    CALENDAR_ROW_THREE,
    CALENDAR_ROW_TWO,
    CALENDAR_RUN_ON_LAYER,
    CALENDAR_RUN_ON_TITLE,
    CALENDAR_STATUS,
    CALENDAR_SWITCH,
    CALENDAR_TENTATIVE,
    CALENDAR_TIME,
    CALENDAR_TITLE_MEDIUM,
    CALENDAR_TITLE,
    CALENDAR_TITLE_WEEK,
    CALENDAR_TODAY_RING,
    CALENDAR_TOOLBAR,
    CALENDAR_WEEK,
    CALENDAR_WEEK_SIX,
    CALENDAR_WALL,
    CALENDAR_WALL_DATE,
    CALENDAR_WALL_DAY,
    CALENDAR_WALL_DAYS,
    calendarWallStack,
    CALENDAR_WALL_DETAIL,
    CALENDAR_WALL_EMPTY,
    CALENDAR_WALL_ENDED,
    CALENDAR_WALL_HEAD,
    CALENDAR_WALL_HEADER,
    CALENDAR_WALL_HEADING,
    CALENDAR_WALL_HEADING_TODAY,
    CALENDAR_WALL_ITEM,
    CALENDAR_WALL_LIST,
    CALENDAR_WALL_NAME,
    CALENDAR_WALL_NOW_BADGE,
    CALENDAR_WALL_TENTATIVE,
    CALENDAR_WALL_TIME,
    CALENDAR_WALL_TITLE,
    CALENDAR_WALL_TITLE_ROW,
    CALENDAR_WALL_TODAY,
    CALENDAR_WALL_TODAY_BADGE,
    CALENDAR_WALL_WEEK,
    CALENDAR_HEAD_FLOOR,
    monthWeekTracks,
    CALENDAR_WEEK_GRID,
    CALENDAR_WEEK_NUMBER,
    CALENDAR_WEEK_SCROLL,
    allDayRowHeight,
    allDayRowTracks,
    blockLines,
    blockPlace,
    calendarHourHeight,
    hourHeightStyle,
    hoursHeadHeight,
    leadWidth,
    minutesToPx,
    ownsStyle,
    pxToMinutes,
    runOnBox,
    tentativeDotInk,
    toneInk,
    toneParts,
} from './calendarClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

type Heading = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

export type CalendarViewProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** The caller's events, in any order; equal starts keep the order given. Give a new array to change them. */
    events: CalendarEvent[];
    /** The view. Give it and the caller owns it; the month when neither it nor `defaultView` is given. */
    view?: CalendarViewName;
    /** The view to start on while the component keeps its own. */
    defaultView?: CalendarViewName;
    /** The views the switch offers, drawn in the order Day, Days, Work week, Week, Month, Agenda; one view hides the switch. */
    views?: CalendarViewName[];
    /** How far the agenda reaches: the week of `date`, or with `'month'` its month, day by day, with Previous and Next a month back or on. */
    agendaRange?: 'week' | 'month';
    /** How many days the `days` view shows from `date`, whatever the week start: 1 to 14, a whole number; 3 when not given. */
    days?: number;
    /** The work week's days, ISO weekdays from 1 (Monday) to 7 (Sunday), in the week's order; Monday to Friday when not given or when none is valid. */
    workDays?: number[];
    /** Called with the view the reader asked for. */
    onViewChange?: (view: CalendarViewName) => void;
    /** Any day of the range ('YYYY-MM-DD'). Give it and the caller owns it; today when not given. */
    date?: string;
    /** The day to start on while the component keeps its own. */
    defaultDate?: string;
    /** Called with the day the reader asked for. */
    onDateChange?: (date: string) => void;
    /** Called with the view's first and last day, on mount and whenever view or date changes. */
    onRangeChange?: (range: CalendarRange) => void;
    /** The zone every day is decided in (an IANA name); the runtime's own when not given. */
    timeZone?: string;
    /** The language of headings, weekdays and times; see above for the order it is read in. */
    locale?: string;
    /** The first column of a week; the date defaults' (Monday) when not given, `'locale'` for the language's. */
    weekStart?: WeekStart;
    /** Draws ISO week numbers in the month and beside a week's title. */
    weekNumbers?: boolean;
    /** The week's first and last hour, 0 to 24. Events outside sit at the box's top or foot. */
    hours?: [number, number];
    /**
     * Px an hour of the views drawn in hours (`day`, `days`, `workweek`, `week`), at least 40,
     * which is also the default; at 56 a one-hour block holds its title, its time and its `detail`.
     * The other views and the compact presentation ignore it.
     */
    hourHeight?: number;
    /** The instant that is now, for tests and demos; the clock when not given. */
    now?: number | string;
    /** The level of the range title; day headings are one level below. */
    titleAs?: Heading;
    /** Called when the reader presses an event, or Enter or Space on it, with the caller's own object. */
    onEventOpen?: (event: CalendarEvent) => void;
    /** Called with a day on Enter, or on a press on a month cell's empty area; the day takes Enter and the press only when this is given. Never in the compact presentation. */
    onDayOpen?: (day: string) => void;
    /** Lets the reader move a timed block of the hours views and change its end, by pointer (and by keyboard); `onEventChange` says where. An event's own `editable: false`, and `state: 'cancelled'`, keep it still. */
    editable?: boolean;
    /** The minutes a move, a resize, a mark or a pressed slot snaps to: a divisor of 60 from 5 to 60, else 15. */
    step?: number;
    /** Lets the reader mark a range of empty time in the hours views by dragging, or press one step of it; `onRangeSelect` says which. */
    selectable?: boolean;
    /** Called when a range of empty time was marked, or one step of it pressed; the mark stays until a new `events` array or the next press. */
    onRangeSelect?: (range: CalendarRangeSelect) => void;
    /** Called once an editable event is dropped somewhere new: the caller moves it by giving new `events`. */
    onEventChange?: (change: CalendarEventChange) => void;
    /**
     * The end of an agenda row, inside its button: a node, or a function of the event. The row's
     * name is the event's time, title and `status`, so what this draws is not read: give the event
     * a `status` for the words, and put nothing interactive here.
     */
    eventStatus?: ReactNode | ((scope: { event: CalendarEvent }) => ReactNode);
    /** Lists every event of a month day in its cell, with no '+n more'; the week row grows to its fullest day. */
    showAllEvents?: boolean;
    /**
     * The lines of a month's timed row: `2` draws the time range and the `detail` under the title,
     * in six lanes of a day (a bar and "+n more" take one); `3` adds a third line `eventContent`
     * fills, to rows and hour blocks, and the month's cells grow to every row.
     */
    eventLines?: 1 | 2 | 3;
    /**
     * In place of an event's title wherever it is drawn, inside the title's own box: one line, cut
     * with an ellipsis. A node, or a function of the event, the view, the day and the kind. The
     * event's name is still built from the event (time, title, `status`), so what this draws is not
     * read: give `eventLabel` the words it adds, and put nothing interactive in it (it is inside the
     * event's button or link). An inline function or element is new on each render of the calendar
     * and draws every event again; `useCallback`, `useMemo` or a value outside the component keeps
     * them. A function that returns `null` or `undefined` draws the event's title; the Vue package's
     * slot that renders nothing draws an empty title instead. With `eventLines` 3 a month row and
     * a block draw their own title and ask it for the third line instead, with `area: 'note'` in
     * its scope; `null` or `undefined` there leaves the third line out.
     */
    eventContent?: ReactNode | ((scope: CalendarEventScope) => ReactNode);
    /**
     * The name of an event's button or link. `name` is the one the calendar builds (time, title,
     * `status`, its days, 'continued' on a later piece); return it with the words `eventContent`
     * adds, so the name holds what is seen (WCAG 2.5.3). An empty or non-string result keeps the
     * built name.
     */
    eventLabel?: (scope: { event: CalendarEvent; day: string; name: string }) => string;
    /**
     * Makes an event a link: an in-app path (one leading `/`) goes to `onNavigate`, else the
     * application's `LinkDoorProvider`, anything else is a plain anchor. A linked event calls no
     * `onEventOpen`; Enter follows it, Space does not, and a modified or middle press is the
     * browser's. Its look, its place in the Tab order and Escape are the button's. `''` and
     * `undefined` are no link.
     */
    eventHref?: (event: CalendarEvent) => string | undefined;
    /**
     * Called for a plain primary press on a linked event whose address is an in-app path, over
     * the link door; the consumer cancels the event and routes. A modified press is the browser's.
     */
    onNavigate?: LinkNavigate;
    /**
     * How the view is drawn: `auto` turns compact below `compactBelow` and is full above it, `full`
     * is always the month, the week or the agenda, `compact` is always the week strip over the
     * chosen day's list, and `wall` is the view's days as read-only columns for a screen across a
     * room. Under `auto` a render reads the viewport at once; a server, where there
     * is none, and the hydration of its markup draw full, and the view turns compact after that.
     */
    layout?: CalendarLayout;
    /**
     * Where `auto` turns compact: a breakpoint name, compact when the viewport is narrower than it,
     * or a media query stating the wide side, compact when it does not match (`'(min-width: 500px)'`
     * is compact under 500px). A name that is not a breakpoint throws.
     */
    compactBelow?: BreakpointName | string;
    /**
     * Read-only content for a day: a node, or a function of the day, the view, where it is drawn
     * (`kind`), and whether it is today or outside the month. Drawn beside a month cell's number
     * (`cell`), under a week column's weekday (`column`) and as a line of its own beneath the day's
     * heading in the agenda, the "+n more" panel and the compact day list (`heading`), in the
     * family's default look. It wraps, with no cap on its lines: a month week's head grows to the
     * tallest header of its seven days, moving every lane of the week down with it, and the week's
     * column heads grow to the tallest, measured after mount, after every render and on a resize,
     * never under 52px, which a server and the first frame draw. A caller who wants one line draws
     * one (a `truncate` class on its own content). Its box is hidden from assistive technology,
     * and the day, the column or the heading is described by it once it has drawn something, read
     * after mount; put nothing focusable in it.
     */
    dayHeader?: ReactNode | ((scope: CalendarDayScope) => ReactNode);
};

type EventContent = CalendarViewProps['eventContent'];

/** The caller's content for a scope, or `undefined` where the calendar writes the title. */
/** A store that never changes, read as `true` on the client and `false` on a server. */
const noSubscription = () => () => {};
const onClient = () => true;
const onServer = () => false;

function contentOf(content: EventContent, scope: CalendarEventScope): ReactNode {
    return typeof content === 'function' ? content(scope) : content;
}

type EventButtonProps = {
    kind: 'timed' | 'bar' | 'block';
    event: CalendarEvent;
    /** The view and the day the piece is drawn on, for `content`'s scope. */
    view: CalendarViewName;
    day: string;
    /** The caller's `eventContent`, as given. */
    content?: EventContent;
    /** The event's address from `eventHref`; the event is a link when it is given. */
    href?: string;
    /** The calendar's stable `onNavigate` wrapper, given only when the caller gives `onNavigate`. */
    onNavigate?: LinkNavigate;
    name: string;
    time?: string;
    /** The lanes a month row takes: 2 draws the time range and the detail on a second line, 3 a third line `content` fills. */
    lanes?: 1 | 2 | 3;
    /** A block's lines: 3 draws the title at weight 500, "time · detail" and a third line `content` fills, as far as the block's height holds. */
    blockLines?: 1 | 2 | 3;
    tabIndex: number;
    row?: number;
    rowBase?: number;
    starts?: boolean;
    ends?: boolean;
    joinsBefore?: boolean;
    joinsAfter?: boolean;
    lead?: boolean;
    reach?: number;
    /** A bar draws its title; `false` where the week's run-on layer draws it instead. */
    titled?: boolean;
    top?: number;
    height?: number;
    column?: number;
    columns?: number;
    /** A block that can be moved and resized: it draws the grip and calls `onPress`. */
    editable?: boolean;
    /** The block a pointer drag left behind. */
    ghost?: boolean;
    /** The editable block pressed or focused last, which shows its grip. */
    active?: boolean;
    /** A pointer went down on an editable block: `resize` when it went down on the grip. */
    onPress?: (event: ReactPointerEvent<HTMLElement>, id: string, resize: boolean) => void;
    /** An editable block was pressed or focused. */
    onActivate?: (id: string) => void;
    /** The block the keyboard carries: lifted, and drawn across its whole column. */
    lifted?: boolean;
    /** The id of the instructions an editable block is described by. */
    describedBy?: string;
    onOpen: (event: CalendarEvent) => void;
};

function onEventKeyDown(event: KeyboardEvent<HTMLElement>): void {
    if (event.key === 'Enter' && event.repeat) {
        // Held down, Enter would open the event again and again.
        event.preventDefault();
        return;
    }
    if (event.key === 'Escape' && !event.repeat) {
        const day = event.currentTarget.closest<HTMLElement>('[role="gridcell"]');
        if (day) {
            event.preventDefault();
            day.focus();
        }
    }
}

/**
 * What an event's element is: its link through the door, with the link's own press, or the
 * button that opens it. `then` runs after the button's press, and after a link's press that
 * follows it in place (the primary button, no modifier): a press that opens a new tab leaves the
 * "+n more" list open.
 */
function eventRoot(
    link: DrawnLink | null,
    open: () => void,
    then?: () => void,
): { as: ElementType; props: Record<string, unknown> } {
    if (link === null) {
        return {
            as: 'button',
            props: {
                type: 'button',
                onClick: () => {
                    then?.();
                    open();
                },
            },
        };
    }
    return {
        as: link.as,
        props: {
            ...link.props,
            onClick: (event: MouseEvent<HTMLElement>) => {
                link.follow(event);
                if (followsInPlace(event)) then?.();
            },
        },
    };
}

/**
 * One event as the month and the week draw it: a timed row, a day's piece of a bar, or a block of
 * the week's hours. Every prop is a plain value, the caller's own event object, the caller's
 * `eventContent` as given or a stable callback, so `memo` leaves it alone when another event
 * changes (an inline `eventContent` function or element is new on each render and draws it again). A bar's
 * lead piece draws the title across the pieces it joins; the later ones carry no text and keep
 * their own name. With `href` it is a link through the door, with the button's attributes and
 * classes, and calls no `onOpen`.
 */
const EventButton = memo(function EventButton({
    kind,
    event,
    view,
    day,
    content,
    name,
    time = '',
    lanes = 1,
    blockLines: blockLineCount = 1,
    tabIndex,
    row = 0,
    rowBase = 2,
    starts = true,
    ends = true,
    joinsBefore = false,
    joinsAfter = false,
    lead = true,
    reach = 1,
    titled = true,
    top = 0,
    height = 0,
    column = 0,
    columns = 1,
    editable = false,
    ghost = false,
    active = false,
    onPress,
    onActivate,
    lifted = false,
    describedBy,
    href,
    onNavigate,
    onOpen,
}: EventButtonProps) {
    const linkDoor = useLinkDoor();
    const root = eventRoot(
        href === undefined ? null : linkDoor(href, { onNavigate, pathOnly: true }),
        () => onOpen(event),
    );
    const Root = root.as;
    const tone = toneParts(event.tone);
    /** A row or a block drawn on three lines, whose third line the content fills. */
    const three = kind === 'timed' ? lanes === 3 : kind === 'block' && blockLineCount === 3;
    // On three lines the title is the event's own, and the content is not asked for it.
    const title =
        content === undefined || three
            ? event.title
            : (contentOf(content, { event, view, day, kind }) ?? event.title);
    const note =
        three && content !== undefined
            ? (contentOf(content, { event, view, day, kind, area: 'note' }) ?? null)
            : null;
    /** A two-line row's second line: the time range and the detail. */
    const secondLine = [time, event.detail]
        .filter((part) => part !== undefined && part !== '')
        .join(' · ');
    // A block's whole lines, and whether it draws its time and its detail.
    const hasDetail = event.detail !== undefined && event.detail !== '';
    const lines = blockLines(height);
    const showTime = !hasDetail || lines >= 2;
    const showDetail = hasDetail && lines >= 3;
    const tentative = event.state === 'tentative';
    /** A cancelled event's title, and a block's time, are struck through. */
    const cancelled = event.state === 'cancelled';
    // The order matters: the tentative look after the wash drops it, and the start edge after the
    // tentative look keeps its 3px width over the bare `border`.
    const classes =
        kind === 'timed'
            ? cn(CALENDAR_ROW, lanes !== 1 && CALENDAR_ROW_TWO, lanes === 3 && CALENDAR_ROW_THREE)
            : cn(
                  kind === 'bar' ? CALENDAR_BAR : CALENDAR_BLOCK,
                  tone.wash,
                  tentative && (kind === 'bar' ? CALENDAR_BAR_TENTATIVE : CALENDAR_TENTATIVE),
                  starts && CALENDAR_EDGE,
                  kind === 'bar' && !starts && CALENDAR_BAR_FROM,
                  kind === 'bar' && !ends && CALENDAR_BAR_ON,
                  kind === 'bar' && joinsBefore && CALENDAR_BAR_JOIN_BEFORE,
                  kind === 'bar' && joinsAfter && CALENDAR_BAR_JOIN_AFTER,
                  kind === 'bar' && !lead && CALENDAR_BAR_FOLLOW,
                  editable && CALENDAR_BLOCK_EDITABLE,
                  editable && active && CALENDAR_BLOCK_OPEN,
                  ghost && CALENDAR_BLOCK_GHOST,
                  lifted && CALENDAR_LIFTED,
              );
    /** A press on an editable block: the grip's when it went down inside it. */
    const onPointerDown = editable
        ? (pressed: ReactPointerEvent<HTMLElement>) => {
              onActivate?.(String(event.id));
              const grip =
                  pressed.target instanceof Element &&
                  pressed.target.closest('[data-slot="calendar-view-grip"]') !== null;
              onPress?.(pressed, String(event.id), grip);
          }
        : undefined;
    const onFocus = editable ? () => onActivate?.(String(event.id)) : undefined;
    const own = kind === 'timed' ? {} : tone.style;
    const style =
        kind === 'block'
            ? {
                  ...own,
                  ...blockPlace(top, height, column, columns),
              }
            : {
                  ...own,
                  gridRow: lanes === 1 ? String(row + rowBase) : `${row + rowBase} / span ${lanes}`,
              };
    return (
        <Root
            {...root.props}
            data-slot="calendar-view-event"
            data-kind={kind}
            data-lines={three ? '3' : kind === 'timed' && lanes === 2 ? '2' : undefined}
            data-tone={tone.name}
            data-state={event.state}
            data-editable={editable ? '' : undefined}
            data-active={editable && active ? '' : undefined}
            data-ghost={ghost ? '' : undefined}
            data-lifted={lifted ? '' : undefined}
            data-event={String(event.id)}
            aria-label={name}
            aria-describedby={describedBy}
            tabIndex={tabIndex}
            className={classes}
            style={style as CSSProperties}
            onKeyDown={onEventKeyDown}
            onPointerDown={onPointerDown}
            onFocus={onFocus}
        >
            {kind === 'timed' ? (
                <>
                    <span
                        className={cn(
                            CALENDAR_DOT,
                            tone.dot,
                            tentative && CALENDAR_DOT_TENTATIVE,
                            tentative && tentativeDotInk(tone.name),
                        )}
                        style={ownsStyle(tone.name) ? (tone.style as CSSProperties) : undefined}
                    />
                    {lanes === 3 ? (
                        <>
                            <span
                                className={cn(
                                    CALENDAR_LABEL,
                                    CALENDAR_TITLE_MEDIUM,
                                    cancelled && CALENDAR_CANCELLED,
                                )}
                            >
                                {event.title}
                            </span>
                            <span className={CALENDAR_ROW_DETAIL}>{secondLine}</span>
                            {note === null ? null : (
                                <span className={CALENDAR_ROW_DETAIL}>{note}</span>
                            )}
                        </>
                    ) : lanes === 2 ? (
                        <>
                            <span className={cn(CALENDAR_LABEL, cancelled && CALENDAR_CANCELLED)}>
                                {title}
                            </span>
                            <span className={CALENDAR_ROW_DETAIL}>{secondLine}</span>
                        </>
                    ) : (
                        <>
                            <span className={CALENDAR_TIME}>{time}</span>
                            <span className={cn(CALENDAR_LABEL, cancelled && CALENDAR_CANCELLED)}>
                                {title}
                            </span>
                        </>
                    )}
                </>
            ) : kind === 'bar' ? (
                <span
                    className={cn(
                        CALENDAR_LABEL,
                        CALENDAR_BAR_TITLE,
                        cancelled && CALENDAR_CANCELLED,
                    )}
                    style={lead && titled ? leadWidth(reach) : undefined}
                >
                    {lead && titled ? title : ''}
                </span>
            ) : three ? (
                <>
                    <span
                        className={cn(
                            CALENDAR_BLOCK_TITLE,
                            CALENDAR_TITLE_MEDIUM,
                            cancelled && CALENDAR_CANCELLED,
                        )}
                    >
                        {event.title}
                    </span>
                    {lines >= 2 ? (
                        <span className={cn(CALENDAR_BLOCK_TIME, cancelled && CALENDAR_CANCELLED)}>
                            {secondLine}
                        </span>
                    ) : null}
                    {note !== null && lines >= 3 ? (
                        <span className={CALENDAR_BLOCK_NOTE}>{note}</span>
                    ) : null}
                    {editable ? (
                        <span
                            aria-hidden="true"
                            data-slot="calendar-view-grip"
                            className={CALENDAR_GRIP}
                        >
                            <span className={CALENDAR_GRIP_BAR} />
                        </span>
                    ) : null}
                </>
            ) : (
                <>
                    <span className={cn(CALENDAR_BLOCK_TITLE, cancelled && CALENDAR_CANCELLED)}>
                        {title}
                    </span>
                    {showTime ? (
                        <span className={cn(CALENDAR_BLOCK_TIME, cancelled && CALENDAR_CANCELLED)}>
                            {time}
                        </span>
                    ) : null}
                    {showDetail ? (
                        <span
                            className={CALENDAR_BLOCK_DETAIL}
                            style={{ '--brix-block-lines': String(lines - 2) } as CSSProperties}
                        >
                            {event.detail}
                        </span>
                    ) : null}
                    {editable ? (
                        <span
                            aria-hidden="true"
                            data-slot="calendar-view-grip"
                            className={CALENDAR_GRIP}
                        >
                            <span className={CALENDAR_GRIP_BAR} />
                        </span>
                    ) : null}
                </>
            )}
        </Root>
    );
});

function toMs(now: number | string | undefined, clock: number): number {
    if (now === undefined) return clock;
    return typeof now === 'number' ? now : new Date(now).getTime();
}

/** The days from `start` to `end`, both included. */
function daysFrom(start: string, end: string): string[] {
    const days: string[] = [];
    for (let day = start; day <= end; day = addDays(day, 1)) days.push(day);
    return days;
}

function isRtl(element: HTMLElement): boolean {
    return element.closest('[dir]')?.getAttribute('dir') === 'rtl';
}

/** A list row of a crowded day's panel: the event's dot, its time and its title. */
function ListRow({
    event,
    day,
    name,
    text,
    allDay,
    content,
    href,
    onNavigate,
    onOpen,
    onClose,
}: {
    event: CalendarEvent;
    day: string;
    name: string;
    text: CalendarText;
    allDay: string;
    content?: EventContent;
    href?: string;
    onNavigate?: LinkNavigate;
    onOpen: (event: CalendarEvent) => void;
    /** Closes the panel; a linked row calls it after its press. */
    onClose: () => void;
}) {
    const linkDoor = useLinkDoor();
    const link = href === undefined ? null : linkDoor(href, { onNavigate, pathOnly: true });
    const root = eventRoot(link, () => onOpen(event), link === null ? undefined : onClose);
    const Root = root.as;
    const tone = toneParts(event.tone);
    return (
        <Root
            {...root.props}
            data-slot="calendar-view-event"
            data-kind="timed"
            data-lines={event.detail ? '2' : undefined}
            data-tone={tone.name}
            data-state={event.state}
            data-event={String(event.id)}
            aria-label={name}
            className={cn(CALENDAR_ROW, 'w-full', event.detail && CALENDAR_ROW_TWO)}
        >
            <span
                className={cn(
                    CALENDAR_DOT,
                    tone.dot,
                    event.state === 'tentative' && CALENDAR_DOT_TENTATIVE,
                    event.state === 'tentative' && tentativeDotInk(tone.name),
                )}
                style={ownsStyle(tone.name) ? (tone.style as CSSProperties) : undefined}
            />
            {event.detail ? null : (
                <span className={CALENDAR_TIME}>{calendarEventTime(event, text, allDay)}</span>
            )}
            <span className={cn(CALENDAR_LABEL, event.state === 'cancelled' && CALENDAR_CANCELLED)}>
                {content === undefined
                    ? event.title
                    : (contentOf(content, { event, view: 'month', day, kind: 'timed' }) ??
                      event.title)}
            </span>
            {event.detail ? (
                <span className={CALENDAR_ROW_DETAIL}>
                    {`${calendarEventTime(event, text, allDay)} · ${event.detail}`}
                </span>
            ) : null}
        </Root>
    );
}

/**
 * A start clamped to the shown hours, never on the far side of `from` from where it was asked to
 * go: an event already outside the hours stays where it is rather than moving against its key or
 * the pointer.
 */
function clampedStart(from: number, wanted: number, low: number, high: number): number {
    const start = Math.min(high, Math.max(low, wanted));
    return (start - from) * (wanted - from) <= 0 ? from : start;
}

/** The id a press on empty time takes in the drag engine, which no event has. */
const MARK = 'mark';
/**
 * An event's id in the drag engine: prefixed, so that no event id, whatever the caller names it,
 * is the mark's.
 */
const dragId = (id: string) => `event:${id}`;
/** The event id a drag id names, or `null` for the mark. */
const eventIdOf = (id: string) => (id.startsWith('event:') ? id.slice(6) : null);

/** A range of empty time being marked, or marked last: its day and its start and end minutes. */
interface MarkRange {
    day: string;
    start: number;
    end: number;
}

/** Where the keyboard carries an event, and where it was picked up. */
interface Carry {
    id: string;
    day: string;
    start: number;
    end: number;
    home: { day: string; start: number; end: number };
    /** The event as it was picked up, for the words said when it leaves the events. */
    event: CalendarEvent;
}
type CarryPlace = Pick<Carry, 'day' | 'start' | 'end'>;

/** Where a pointer drag would put its event: the day and the start and end minutes. */
interface Proposal {
    id: string;
    kind: 'move' | 'resize';
    day: string;
    start: number;
    end: number;
}

/** The views drawn as hour columns. */
/**
 * The lanes a month week's fullest day takes, for its tracks (`monthWeekTracks`): every row's last
 * lane, and the lane "+n more" stands in.
 */
function weekLanes(row: {
    days: readonly { rows: readonly { row: number; lanes: number }[]; moreRow: number | null }[];
}): number {
    let lanes = 0;
    for (const day of row.days) {
        for (const item of day.rows) lanes = Math.max(lanes, item.row + item.lanes);
        if (day.moreRow !== null) lanes = Math.max(lanes, day.moreRow + 1);
    }
    return lanes;
}

const HOURS_VIEWS: ReadonlySet<CalendarViewName> = new Set(['week', 'workweek', 'day', 'days']);
/** The order the view switch draws its options in, whatever order `views` gives them. */
const VIEW_ORDER: readonly CalendarViewName[] = [
    'day',
    'days',
    'workweek',
    'week',
    'month',
    'agenda',
];
/** The views the switch offers when `views` is not given. */
const DEFAULT_VIEWS: CalendarViewName[] = ['month', 'week', 'agenda'];

/**
 * A read-only display of the caller's events: a month grid, a week of hours, or an agenda of the
 * week's days. The range is the caller's: `date` (any day in it) and `view` follow the fixed prop
 * translation, Today, Previous, Next and the view switch ask for a new one, and `onRangeChange`
 * reports the first and last day on mount and whenever either changes. Creating or moving events
 * is not offered.
 *
 * ONE zone decides every day: `timeZone`, else the date defaults' zone, else the runtime's own
 * (a zone `Intl` refuses is the runtime's own, said once in development). An event's instants are
 * read in it and today is the day `now` falls on in it. An end is exclusive, all-day or not, so an
 * event that ends at midnight stays on its day; a plain-day end is the last day, inclusive. Pass
 * all-day events as date-only strings ('YYYY-MM-DD'): given as UTC midnights, a one-day event
 * covers two days in every zone but UTC (the 8th and 9th in Los Angeles, the 9th and 10th in Berlin).
 * An event with no end lasts 30 minutes for layout and prints its start alone, and so does one
 * whose end is not after its start. A timed event shorter than 24 hours that crosses midnight is
 * one item on its first day in the month, two blocks in the week, split at midnight, and a part on
 * each of its days in the agenda, until 24:00 and from 00:00; one that began before the range
 * shows its part in range in all three. One of 24 hours or more is a bar. ONE language writes every heading, weekday, date, day number and time:
 * `locale`, else the date defaults', else the provided language (`UiLanguageProvider`), else the
 * document's `lang`, else the runtime's default, in
 * the Gregorian calendar the grid is drawn in and in that language's digits. The week starts where
 * the date fields start it (`weekStart`, else the date defaults', else Monday; `'locale'` is the
 * language's week). Words come from the label contract. A `date` that is not a day ('YYYY-MM-DD',
 * or a date-time, read as its day) draws today, said once in development.
 *
 * `events` is read when a new array is given: an array changed in place, or an event in it changed
 * in place, is not drawn again, in any view, until a new array replaces it. `onEventOpen` is
 * called with the caller's own event object, the one in `events`. The layout is kept while the events, the range, the zone,
 * the language and the week start are the same, so a focus move, a key or a parent's render lays
 * nothing out again, and an event whose props did not change is not drawn again.
 *
 * Today and the now line follow the clock: without `now`, the clock is read again every minute
 * while the view is mounted, and with `now` there is no clock. Nothing is read before the view is
 * mounted on a server, and nothing is promised there.
 *
 * Month and week are one `grid` with a single tab stop, the active day: the day last focused (a
 * day, or one of its events), else today when it is in the range, else the month's first day (the
 * week's first day). The arrow keys move a day, Up and Down a week (in the month; in the week they
 * are left to the browser, which scrolls the hours), Home and End to the week's ends, Ctrl+Home and
 * Ctrl+End to the range's ends, PageUp and PageDown a range back or on (asking for `date`), and
 * Enter calls `onDayOpen` when it is given. So does a press on a month cell's empty area (its
 * ground, its number or its day header; a press on an event opens the event and one on "+n more"
 * opens its panel), and without it a press does nothing but focus the day. An arrow with Alt,
 * Ctrl or Meta, and Home or End with Alt or Meta, Ctrl or not, is left to the
 * browser. In the work week Home and End go to its first and last shown day, and the day view
 * takes none of Home, End, Ctrl+Home and Ctrl+End, which stay the browser's. Left and right
 * follow the reading direction. The grid takes
 * the focus for a key pressed in it only, never for Today, Previous or Next. Tab from the active
 * day walks its events, all-day first, then "+n more", then leaves; only the active day's events
 * are in the sequence. Escape on an event returns to its day. A month cell draws three rows
 * (every row with `showAllEvents`); a crowded day draws two and "+n more", which opens the
 * day's whole list in a panel and takes the focus back when it closes. A bar's title is drawn across its pieces in a week row; each day's
 * piece is a button of its own, named with the event's days, and a piece after the event's first
 * day is named as continued. A title is written as text, never as markup. In the week an event
 * before the first hour of `hours` sits at the top of the box and one after the last at its foot,
 * at least 14px high either way.
 *
 * The agenda is no grid: a heading per day that has events (one level below `titleAs`) and a list
 * of buttons, over the week of `date`, or over its month with `agendaRange="month"` (titled by the
 * month, Previous and Next a month back or on; the compact presentation keeps its week), with
 * `eventStatus` at the end of each row, inside its button, or the empty state. A
 * day lists its part of every event that touches it: the first day of a timed event over several
 * days prints its start until 24:00, the last day from 00:00 until its end, and a day in the
 * middle of a longer event reads as all day; an end at the next midnight is written 24:00. A timed
 * event over several days is placed among the day's timed rows by the minute its part starts
 * (00:00 on a later day), not first with the all-day events, where the week's all-day lane draws
 * it. A consumer's `ref` and props land on the root.
 *
 * `eventLines` 3 draws a month's timed row and an hour block on three lines: the title at weight
 * 500, "time · detail", and a third line that `eventContent` fills (its scope then carries
 * `area: 'note'`, and the title is the event's own), each cut with an ellipsis and none after the
 * third. A row always takes three lanes, its third empty when the content gives nothing; the
 * month's cells grow with their rows as with `showAllEvents`, so no "+n more" is drawn. A block
 * shows the lines its height holds, the title first. The agenda, the compact day list, the bars
 * and the week's all-day row are drawn as on one line, and there the content still takes the
 * title's place. The third line of a block keeps the block's tone ink.
 *
 * `hourHeight` is the height of an hour in the views drawn in hours (the day, the days, the work
 * week and the week), in px: 40 when not given and never less. At 40 a one-hour block holds its
 * title and its time; at 56 it holds the `detail` too, or the third line of `eventLines` 3. The
 * hour lines, the blocks, the now line, a drag, a resize and a mark all follow it. A new value
 * while the view is open keeps the hour at the top of the hours where it was. The month, the
 * agenda, the wall and the compact presentation draw no hours and ignore it.
 *
 * `views` lists the views the switch offers, in the order Day, Days, Work week, Week, Month, Agenda
 * whatever order they are given in; one view hides the switch, and a `view` outside them is drawn
 * with no option chosen. The day and the work week draw the week's hours over one column and over
 * `workDays` (ISO weekdays, 1 Monday to 7 Sunday; Monday to Friday by default, invalid and repeated
 * ones dropped) in the week's order. In the day view the arrows and PageUp and PageDown move a day;
 * in the work week the arrows cross into the next or the previous range at its ends.
 *
 * The `days` view draws the hours of `days` days (1 to 14, a whole number; 3 when not given) from
 * `date` itself, whatever the week start: it is the week's grid with that many columns. Previous,
 * Next, PageUp and PageDown move it by its count; an arrow past either end moves it by its count
 * too, onto the day it points at, and Home and End go to its first and last day. A view of its own
 * rather than a count on the week, so that the week stays a week (its start, its number, its
 * words) and the switch can offer both. It reads no `from` and `to`: a span that starts on its
 * date covers a range of one to fourteen days, which is what a range would ask for.
 *
 * `editable` lets the reader move a timed block of the day, days, work-week and week views, one that lies
 * whole on its day and is neither cancelled nor `editable: false`. A pointer drags the block to
 * another time or day, and its end by the grip at its foot (a mouse or a pen after 4px, a finger
 * after a 250 ms press held still); the block left behind fades and a copy shows the proposed
 * range, snapped to `step`. On the keyboard, Space picks the focused block up and it is drawn
 * across its whole column; Up and Down move it a step, Left and Right a shown day in the reading
 * direction, Shift with Up or Down changes its end, Space or Enter drops it, Tab drops it and moves
 * on, and Escape puts it back, hidden from a dialog around the calendar. The focus leaving it puts
 * it back too, a held Space acts once, each step is said in the status line, and a hint bar under
 * the grid shows the keys. Enter on a block that is not carried still opens it. A drop somewhere
 * new reports the new start and end, as ISO strings with the zone's offset, once to
 * `onEventChange`; the caller moves the event. The carry follows the event's id, so a new `events`
 * array keeps it and the event leaving `events` ends it.
 *
 * `selectable` lets the reader mark a range of empty time in a day column of the same views: a
 * press on empty time that travels (4px for a mouse or a pen, a 250 ms hold for a finger) marks
 * from the step under the press to the step under the pointer, in that column only, and the
 * release reports it to `onRangeSelect` as ISO strings with the zone's offset and `by: 'drag'`. A press that
 * does not travel reports the one step under it, `by: 'click'`. The mark, the range in bold over
 * "New event", is hidden from assistive technology and stays until a new `events` array or the
 * next press. The keyboard creates through the caller's own button and `onDayOpen`.
 *
 * The wall (`layout="wall"`) is for a screen read from across a room, which nobody touches: no
 * toolbar, no status line and nothing to press or focus, whatever listens. The range's title is
 * the `titleAs` heading (with the week's number under `weekNumbers`), and the view's days are
 * columns: the week's seven, the work week's `workDays`, the `days` view's count from `date`, the
 * day's one, and for a month or an agenda the week of `date`. Each day is a section named by its
 * heading (the weekday, the date, and "Today"), `dayHeader` (kind `'heading'`) a line of its own
 * beneath it, then a list of every event in the agenda's order and parts of the day: the time
 * over the title (two lines at most), the `detail` on one line, the tone a 4px start edge (dashed
 * when tentative, the title struck when cancelled), and the state and `status` as hidden words.
 * Today's day takes a `--primary` bar and its heading the primary ink; an event of today that has
 * ended draws its title muted, and the one under way a "Now" badge. Every size is an em of the
 * inherited font size, so a class around the calendar scales the wall, and under 9em of its own
 * width a day (63em for seven) the days stack; a long word in a heading, a header or a title
 * breaks rather than run past its column. Without `date` the wall follows today, across midnight and into the next
 * week, and `onRangeChange` says so with `layout: 'wall'`; `onViewChange` and `onDateChange` are
 * never called. `onEventOpen`, `onDayOpen`, `eventHref`, `editable` and `selectable` are not used
 * in it, said once in development. A server and the hydration of its markup mark no day as today
 * (nor `dayHeader`'s `today`) unless `now` is given.
 *
 * The compact presentation is for a phone: the toolbar without the view switch, titled by the
 * chosen day's month, then a strip of the chosen day's week over that day's list. `layout="auto"`
 * draws it below `compactBelow` (narrower than 640px by default), `"compact"` always and `"full"`
 * never. `date` is the chosen day; Previous and Next move it a week, onto the same weekday, and the
 * status line says the week. The strip is seven buttons in one tab stop: the arrows move in the
 * reading direction and stop at the week's ends, Home and End go to them, Enter or Space (or a
 * press) chooses the day, and PageUp and PageDown turn the week. A day shows a dot for each of its
 * first three events and its name counts them all. The list prints each event's part of the day as
 * the agenda does, in two-line rows with `eventStatus` at the end; Escape on a row returns to the
 * chosen day. `onViewChange` and `onDayOpen` are never called in it, and `onRangeChange` reports
 * the strip's week with `layout: 'compact'`. With `auto` a client render reads the viewport at
 * once, while a hydrated page draws full until it has hydrated, so such a phone hears
 * `onRangeChange` twice (a caller who knows the device passes `layout="compact"` and hears it
 * once). Crossing between the two keeps the
 * reader's place: focus inside the view goes to the same event if it is drawn, else to the chosen
 * day.
 *
 * `eventContent` takes the place of an event's title wherever it is drawn, inside the title's own
 * box: one line, cut with an ellipsis. The event's name is still built from the event (time, title,
 * `status`), so what it draws is not read: give `eventLabel` the words it adds, and put nothing
 * interactive in it (it is inside the event's button or link). An inline function or element draws
 * every event again on each render; one that returns `null` or `undefined` draws the title.
 */
export function CalendarView({
    events,
    view: viewProp,
    defaultView = 'month',
    views = DEFAULT_VIEWS,
    agendaRange = 'week',
    days = 3,
    workDays,
    onViewChange,
    date: dateProp,
    defaultDate,
    onDateChange,
    onRangeChange,
    timeZone,
    locale: localeProp,
    weekStart,
    weekNumbers = false,
    hours = [0, 24],
    hourHeight = 40,
    now,
    titleAs = 'h2',
    onEventOpen,
    editable = false,
    step = 15,
    onEventChange,
    selectable = false,
    onRangeSelect,
    onDayOpen,
    eventStatus,
    showAllEvents = false,
    eventLines = 1,
    eventContent,
    eventLabel,
    eventHref,
    onNavigate,
    layout = 'auto',
    compactBelow = 'sm',
    dayHeader,
    className,
    style,
    ...rest
}: CalendarViewProps) {
    const labels = useFamilyLabels(CALENDAR_VIEW_LABELS);
    const provided = useUiLanguage();
    const defaults = useDateDefaults();

    // --- language, zone and week start ----------------------------------------------------------
    const zone = timeZone ?? defaults.timeZone;
    // Both are plain values, written so that the memoised layouts below may depend on them.
    const locale = `${calendarLocale(
        localeProp ??
            defaults.locale ??
            (provided ||
                (typeof document !== 'undefined' ? document.documentElement.lang : undefined)),
    )}`;
    // Read as the date fields read it, so that one page has one week start.
    const weekStartDay = +resolveWeekStart(weekStart ?? defaults.weekStart ?? 'mon', locale);
    const text = useMemo(() => calendarText(locale, zone), [locale, zone]);
    /** What the range functions read beyond the view: how far the agenda reaches, how many days. */
    const spanDays = calendarSpanDays(days);
    const rangeOptions = useMemo(() => ({ agendaRange, days: spanDays }), [agendaRange, spanDays]);
    const warned = useRef(new Set<string>());
    const warnOnce = (what: string, words: string) => {
        if (process.env.NODE_ENV === 'production' || warned.current.has(what)) return;
        warned.current.add(what);
        console.warn(words);
    };
    useEffect(() => {
        if (zone === undefined || isTimeZone(zone)) return;
        warnOnce(
            `zone ${zone}`,
            `Warning: \`CalendarView\` cannot read the time zone ${JSON.stringify(zone)}.\n\n` +
                "It reads every day in the runtime's own zone instead. Give an IANA name such as Europe/Berlin.",
        );
    });

    // --- the day header ---------------------------------------------------------------------------
    const rootId = useId();
    const hasHeader = dayHeader !== undefined;
    /** The id of a day header's box: one per day and kind, so a cell and its panel's heading differ. */
    const headId = (day: string, kind: CalendarDayKind) => `${rootId}-head-${day}-${kind}`;
    /**
     * The ids of the header boxes that drew something: an element, or text. Read after every
     * commit, never while rendering; the "+n more" panel is portalled, so the boxes are looked for
     * in the whole document.
     */
    const [headsDrawn, setHeadsDrawn] = useState<ReadonlySet<string>>(() => new Set());
    const readHeads = useCallback(() => {
        const found = new Set<string>();
        if (hasHeader) {
            for (const box of document.querySelectorAll('[data-slot="calendar-view-day-header"]')) {
                const drew = [...box.childNodes].some(
                    (node) =>
                        node.nodeType === 1 ||
                        (node.nodeType === 3 && (node.textContent ?? '').trim() !== ''),
                );
                if (box.id.startsWith(`${rootId}-head-`) && drew) found.add(box.id);
            }
        }
        setHeadsDrawn((last) =>
            found.size === last.size && [...found].every((id) => last.has(id)) ? last : found,
        );
    }, [hasHeader, rootId]);
    // A header is read from the page it was drawn on, so the description follows the commit that
    // drew it; the state changes only when the set of drawn headers does, so it settles at once.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- see the line above
    useLayoutEffect(readHeads);
    /** The `aria-describedby` of a day, a column or a heading: its header's id once it drew something. */
    const describedBy = (day: string, kind: CalendarDayKind) => {
        const id = headId(day, kind);
        return headsDrawn.has(id) ? id : undefined;
    };

    // --- the clock -------------------------------------------------------------------------
    const [clock, setClock] = useState(() => Date.now());
    const viewRef = useRef<CalendarViewName>('month');
    /** The wall marks the minute an event ends, so it reads every minute, as the hours views do. */
    const wallRef = useRef(false);
    const ticks = now === undefined;
    useEffect(() => {
        if (!ticks) return undefined;
        // A new minute is drawn only when it changes what is drawn: the day, or the week's line.
        const ticking = setInterval(() => {
            const next = Date.now();
            setClock((last) =>
                HOURS_VIEWS.has(viewRef.current) ||
                wallRef.current ||
                zonedDay(next, zone) !== zonedDay(last, zone)
                    ? next
                    : last,
            );
        }, 60_000);
        return () => clearInterval(ticking);
    }, [ticks, zone]);
    const nowMs = toMs(now, clock);
    const today = zonedDay(nowMs, zone);

    // --- the models ------------------------------------------------------------------------------
    const [status, setStatus] = useState('');
    /** The title the reader's last request will draw, until it is drawn and said. */
    const awaited = useRef<string | null>(null);
    const say = useCallback((words: string) => {
        // A message equal to the last takes or loses a zero-width mark, so it is said again.
        setStatus((last) => (last === words ? `${words}\u200B` : words));
    }, []);

    const [view, setView] = useControllableState<CalendarViewName>({
        value: viewProp,
        defaultValue: defaultView,
        onChange: onViewChange,
    });
    useEffect(() => {
        viewRef.current = view;
        wallRef.current = layout === 'wall';
    });
    // The tick keeps the old minute outside the week, so a new view, zone or end of `now` reads
    // the clock at once, while rendering (React's pattern for state that follows a prop); within
    // the same minute the clock is kept and nothing is drawn again.
    const clockFor = `${ticks} ${view} ${layout} ${zone ?? ''}`;
    const [readFor, setReadFor] = useState(clockFor);
    if (readFor !== clockFor) {
        setReadFor(clockFor);
        if (ticks) {
            setClock((last) => {
                const next = Date.now();
                return Math.floor(next / 60_000) === Math.floor(last / 60_000) ? last : next;
            });
        }
    }
    const [givenDate, setDate] = useControllableState<string>({
        value: dateProp,
        defaultValue: defaultDate ?? today,
        onChange: onDateChange,
    });
    const readDate = calendarDate(givenDate);
    // The wall follows today when no date is given (W-8): it is never asked for another.
    const followsToday = layout === 'wall' && dateProp === undefined && defaultDate === undefined;
    const date = followsToday ? today : (readDate ?? today);
    useEffect(() => {
        if (readDate !== null) return;
        warnOnce(
            `date ${String(givenDate)}`,
            `Warning: \`CalendarView\` cannot read the date ${JSON.stringify(givenDate)}.\n\n` +
                "It draws today instead. Give a day as 'YYYY-MM-DD'.",
        );
    });
    // --- the layout -----------------------------------------------------------------------------
    // Whether the viewport is at `compactBelow` or wider; true in the first client render.
    const wide = useBreakpoint(compactBelow, { initial: true });
    /** The wall: the view's days as read-only columns, sized for reading from across a room. */
    const wall = layout === 'wall';
    const compact = !wall && (layout === 'compact' || (layout !== 'full' && !wide));

    /** What the status line says of a range: the week in the compact presentation, else the title. */
    const announcedFor = (nextView: CalendarViewName, nextDate: string) =>
        compact
            ? text.title('week', nextDate, weekStartDay)
            : text.title(nextView, nextDate, weekStartDay, workDays, rangeOptions);

    const [sayAgain, setSayAgain] = useState(0);
    const askView = (next: string) => {
        awaited.current = announcedFor(next as CalendarViewName, date);
        setSayAgain((n) => n + 1);
        setView(next as CalendarViewName);
    };
    const askDate = (next: string) => {
        awaited.current = announcedFor(view, next);
        setSayAgain((n) => n + 1);
        setDate(next);
    };
    /** A day chosen in the strip: the date model and nothing said, since the pressed day says it. */
    const chooseDay = (next: string) => setDate(next);

    const range = calendarRange(view, date, weekStartDay, workDays, rangeOptions);
    /** The agenda over a month: titled by the month and moved a month at a time. */
    const monthAgenda = view === 'agenda' && agendaRange === 'month';
    /** The views drawn as hour columns: the week, the work week and the day. */
    const hoursView = HOURS_VIEWS.has(view);
    /** The days an hours view shows, in order. */
    const shownDays = hoursView
        ? calendarShownDays(view, date, weekStartDay, workDays, rangeOptions)
        : [];
    /** The work week's days as a key, so a new array of the same days lays nothing out again. */
    const workKey = workDays?.join(',');
    /** `calendarStep` for this calendar: the work week's days and the week start ride along. */
    const stepOf = (v: CalendarViewName, day: string, n: number) =>
        calendarStep(v, day, n, workDays, weekStartDay, rangeOptions);
    /** The strip's week in the compact presentation. */
    const stripRange = calendarRange('week', date, weekStartDay);
    /** The view the wall draws its columns from: an hours view's own days, else the week (W-2). */
    const wallView: CalendarViewName = HOURS_VIEWS.has(view) ? view : 'week';
    const wallRange = calendarRange(wallView, date, weekStartDay, workDays, rangeOptions);
    /** The range drawn: the wall's days, the strip's week in the compact presentation, else the view's. */
    const shownRange = wall ? wallRange : compact ? stripRange : range;
    const layoutName = wall ? 'wall' : compact ? 'compact' : 'full';
    const title = text.title(
        compact ? 'month' : wall ? wallView : view,
        date,
        weekStartDay,
        workDays,
        rangeOptions,
    );
    const announced = announcedFor(view, date);

    const latestRange = useRef(onRangeChange);
    useEffect(() => {
        latestRange.current = onRangeChange;
    });
    useEffect(() => {
        latestRange.current?.({
            view,
            start: shownRange.start,
            end: shownRange.end,
            layout: layoutName,
        });
    }, [view, layoutName, shownRange.start, shownRange.end]);

    const shownTitle = useRef<string | null>(null);
    const saidCompact = useRef(compact);
    useEffect(() => {
        const first = shownTitle.current === null;
        const changed = shownTitle.current !== announced;
        // A crossing between the presentations changes what is said of the range (the week or the
        // view's title) without the reader asking for anything, so it says nothing.
        const crossed = saidCompact.current !== compact;
        shownTitle.current = announced;
        saidCompact.current = compact;
        // A request is said once the title it asks for is drawn, however late the parent answers.
        if (
            (!first && changed && !crossed) ||
            (awaited.current !== null && announced === awaited.current)
        ) {
            awaited.current = null;
            say(announced);
        }
    }, [announced, compact, sayAgain, say]);

    // --- the active day --------------------------------------------------------------------------
    const inRange = (day: string) =>
        hoursView ? shownDays.includes(day) : day >= range.start && day <= range.end;
    const startDay = (): string => {
        if (inRange(today)) return today;
        return view === 'month' ? `${date.slice(0, 7)}-01` : range.start;
    };
    const [activeOwn, setActive] = useState<string>(startDay);
    // Crossing from compact to full makes the chosen day the active one, while rendering (React's
    // pattern for state that follows a prop).
    const [activeFor, setActiveFor] = useState(compact);
    if (activeFor !== compact) {
        setActiveFor(compact);
        if (!compact) setActive(date);
    }
    const activeDay = inRange(activeOwn) ? activeOwn : startDay();

    const gridRef = useRef<HTMLDivElement>(null);

    /**
     * The week's day head while the header is given: the tallest column head, measured from the
     * bottom of its header box (a head can then shrink too, which its own `scrollHeight` would
     * not), never under CALENDAR_HEAD_FLOOR, which a server and the first frame draw. Read after
     * every commit and on a resize of a header box (a font arriving, a narrower box); the state
     * changes only when the height does, so a commit it causes measures the same and stops.
     */
    const [headHeight, setHeadHeight] = useState(CALENDAR_HEAD_FLOOR);
    const headObserver = useRef<ResizeObserver | null>(null);
    const headWatched = useRef(new Set<Element>());
    const measureHead = useRef<() => void>(() => undefined);
    const measure = () => {
        const grid = gridRef.current;
        if (!grid || !hasHeader || !hoursView) {
            // Nothing to measure any more: let go of every box the last measure watched.
            headObserver.current?.disconnect();
            headObserver.current = null;
            headWatched.current.clear();
            return;
        }
        const boxes = [
            ...grid.querySelectorAll<HTMLElement>(
                '[data-slot="calendar-view-day-header"][data-kind="column"]',
            ),
        ];
        let tallest = CALENDAR_HEAD_FLOOR;
        for (const box of boxes) {
            const head = box.parentElement;
            if (!head) continue;
            const computed = getComputedStyle(head);
            const foot =
                (parseFloat(computed.paddingBottom) || 0) +
                (parseFloat(computed.borderBottomWidth) || 0);
            const needed =
                box.getBoundingClientRect().bottom - head.getBoundingClientRect().top + foot;
            tallest = Math.max(tallest, Math.ceil(needed));
        }
        setHeadHeight((last) => (last === tallest ? last : tallest));
        if (typeof ResizeObserver === 'undefined') return;
        headObserver.current ??= new ResizeObserver(() => measureHead.current());
        const watched = headWatched.current;
        for (const box of watched) {
            if (!boxes.includes(box as HTMLElement)) {
                headObserver.current.unobserve(box);
                watched.delete(box);
            }
        }
        for (const box of boxes) {
            if (watched.has(box)) continue;
            headObserver.current.observe(box);
            watched.add(box);
        }
    };
    useLayoutEffect(() => {
        measureHead.current = measure;
        measure();
    });
    useEffect(
        () => () => {
            headObserver.current?.disconnect();
            headObserver.current = null;
            headWatched.current.clear();
        },
        [],
    );
    /** The carry's key handler, which is drawn after the grid's own (`carryKeyDown`). */
    const carryKeyDownRef = useRef<(event: KeyboardEvent<HTMLElement>) => boolean>(() => false);
    /** The keyboard's carry, as the window's listeners and the pointer read it between renders. */
    const carryRef = useRef<Carry | null>(null);
    /** Puts a carried event back (`cancelCarry`), for the handlers drawn before it. */
    const cancelCarryRef = useRef<(focus: boolean) => void>(() => {});
    /** The day a key moved to, focused once the grid draws it and only from inside the grid. */
    const focusWanted = useRef<string | null>(null);
    useEffect(() => {
        const wanted = focusWanted.current;
        const grid = gridRef.current;
        if (wanted === null || !grid) return;
        const target = grid.querySelector<HTMLElement>(`[role="gridcell"][data-day="${wanted}"]`);
        if (!target) return;
        focusWanted.current = null;
        const holder = document.activeElement;
        if (holder && holder !== document.body && !grid.contains(holder)) return;
        target.focus();
    });

    /**
     * The date that shows `day` in the `days` view: the span's start moved by whole spans, so that
     * an arrow or a page key past an end turns the span rather than sliding it a day.
     */
    const spanAnchor = (day: string) => {
        const apart = Math.round((Date.parse(day) - Date.parse(range.start)) / 86_400_000);
        return addDays(range.start, Math.floor(apart / spanDays) * spanDays);
    };
    const moveTo = (day: string) => {
        setActive(day);
        focusWanted.current = day;
        if (!inRange(day)) askDate(view === 'days' ? spanAnchor(day) : day);
    };

    /**
     * Space already lifted or dropped an editable block on keydown; the click a button makes on its
     * keyup is not a press that opens it.
     */
    const onGridKeyUp = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== ' ' || !(event.target instanceof HTMLElement)) return;
        if (event.target.closest('[data-editable]') !== null) event.preventDefault();
    };
    const onGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (carryKeyDownRef.current(event)) return;
        const target = event.target as HTMLElement;
        if (target.getAttribute('role') !== 'gridcell') return;
        const day = target.getAttribute('data-day')!;
        let next: string | null = null;
        switch (event.key) {
            case 'ArrowUp':
            case 'ArrowDown':
                // In the week the browser keeps Up and Down, which scroll the hours.
                if (view !== 'month') return;
                break;
            case 'Home':
            case 'End':
                // The day view shows one day, so Home and End are the browser's.
                if (view === 'day' || (view === 'days' && spanDays === 1)) return;
                if (event.ctrlKey && !event.altKey && !event.metaKey) {
                    next = event.key === 'Home' ? range.start : range.end;
                } else if (
                    (view === 'workweek' || view === 'days') &&
                    !event.altKey &&
                    !event.metaKey
                ) {
                    // The work week's ends are its first and last shown day, never another range's.
                    next = event.key === 'Home' ? shownDays[0]! : shownDays[shownDays.length - 1]!;
                }
                break;
            case 'PageUp':
                next = stepOf(view, day, -1);
                break;
            case 'PageDown':
                next = stepOf(view, day, 1);
                break;
            case 'Enter':
                if (!event.repeat && onDayOpen) {
                    event.preventDefault();
                    onDayOpen(day);
                }
                return;
        }
        if (next === null) {
            // The arrows and Home and End are core's, one rule for both calendar grids; a
            // modified arrow is the browser's (Alt+Left is back) or the reader's own shortcut.
            const spot = calendarGridKey(
                event,
                { kind: 'day', day },
                { weekStart: weekStartDay, rtl: isRtl(target) },
            );
            if (spot?.kind === 'day') next = shownDayFor(day, spot.day);
        }
        if (next === null) return;
        event.preventDefault();
        moveTo(next);
    };
    /**
     * Where an arrow lands in an hours view that shows part of a week: the shown day
     * it points past, or across the range's end, the next or the previous range's first or last.
     */
    const shownDayFor = (from: string, to: string): string => {
        if (view !== 'workweek' || to === from) return to;
        if (shownDays.includes(to)) return to;
        if (to > from) {
            return (
                shownDays.find((day) => day > to) ??
                calendarShownDays(
                    'workweek',
                    stepOf('workweek', from, 1),
                    weekStartDay,
                    workDays,
                )[0]!
            );
        }
        const before = shownDays.filter((day) => day < to);
        if (before.length > 0) return before[before.length - 1]!;
        const previous = calendarShownDays(
            'workweek',
            stepOf('workweek', from, -1),
            weekStartDay,
            workDays,
        );
        return previous[previous.length - 1]!;
    };

    // --- the toolbar -------------------------------------------------------------------------------
    const goToday = () => {
        focusWanted.current = null;
        setActive(today);
        if (date === today) {
            // Nothing to move: the range is drawn already, and the reader still hears where it is.
            say(announced);
            return;
        }
        askDate(today);
    };
    const goBy = (n: number) => {
        focusWanted.current = null;
        askDate(stepOf(compact ? 'week' : view, date, n));
    };

    const previousLabel = compact
        ? labels.calendarViewPreviousWeek
        : view === 'month' || monthAgenda
          ? labels.calendarViewPreviousMonth
          : view === 'day' || (view === 'days' && spanDays === 1)
            ? labels.calendarViewPreviousDay
            : view === 'days'
              ? labels.calendarViewPreviousDays
              : labels.calendarViewPreviousWeek;
    const nextLabel = compact
        ? labels.calendarViewNextWeek
        : view === 'month' || monthAgenda
          ? labels.calendarViewNextMonth
          : view === 'day' || (view === 'days' && spanDays === 1)
            ? labels.calendarViewNextDay
            : view === 'days'
              ? labels.calendarViewNextDays
              : labels.calendarViewNextWeek;
    // The switch's options: the given views, in the fixed order Day, Work week, Week, Month, Agenda.
    const viewWords: Record<CalendarViewName, string> = {
        day: labels.calendarViewDay,
        days: labels.calendarViewDays,
        workweek: labels.calendarViewWorkWeek,
        week: labels.calendarViewWeek,
        month: labels.calendarViewMonth,
        agenda: labels.calendarViewAgenda,
    };
    const givenViews = new Set(views);
    const viewOptions = VIEW_ORDER.filter((name) => givenViews.has(name)).map((name) => ({
        value: name,
        label: viewWords[name],
    }));

    // --- names -------------------------------------------------------------------------------------
    const allDay = labels.calendarViewAllDay;
    const span = labels.calendarViewSpan;
    const continued = labels.calendarViewContinued;
    /**
     * An event's name on `day`, the day its piece is drawn on, as `eventLabel` extends it; with a
     * day's `piece`, the name says that part's time.
     */
    const eventName = (
        event: CalendarEvent,
        day?: string,
        piece?: CalendarDayPiece<CalendarEvent>,
    ) => {
        const state =
            event.state === 'tentative'
                ? labels.calendarViewTentative
                : event.state === 'cancelled'
                  ? labels.calendarViewCancelled
                  : undefined;
        const name = calendarEventName(event, text, allDay, {
            span,
            continued,
            day,
            piece,
            state,
        });
        const given: unknown = eventLabel?.({ event, day: day ?? '', name });
        return typeof given === 'string' && given !== '' ? given : name;
    };
    const weekNumberOf = (day: string) => text.number(isoWeek(addDays(day, 3)));
    const dayName = (day: string, count: number) => {
        const parts = [text.dayName(day)];
        if (day === today) parts.push(labels.calendarViewToday);
        if (count === 1) parts.push(labels.calendarViewEvent);
        else if (count > 1) parts.push(formatLabel(labels.calendarViewEvents, { count }));
        return parts.join(', ');
    };
    const weekdays = Array.from({ length: 7 }, (_, i) => text.weekday(addDays(range.start, i)));

    // A stable callback, so that a memoised event is not drawn again for a new function.
    const latestOpen = useRef(onEventOpen);
    useEffect(() => {
        latestOpen.current = onEventOpen;
    });
    const openEvent = useCallback((event: CalendarEvent) => latestOpen.current?.(event), []);

    // --- links ---------------------------------------------------------------------------------------
    const linkDoor = useLinkDoor();
    /** An event's address, or `undefined` for an event that is not a link (`''` included). */
    const hrefOf = (event: CalendarEvent) => {
        const href = eventHref?.(event);
        return href === undefined || href === '' ? undefined : href;
    };
    // A stable wrapper, so that a memoised event is not drawn again for a new function; passed
    // only when `onNavigate` is given, because a wrapper given always would take over the door.
    const latestNavigate = useRef(onNavigate);
    useEffect(() => {
        latestNavigate.current = onNavigate;
    });
    const stableNavigate = useCallback<LinkNavigate>(
        (to, event) => latestNavigate.current?.(to, event),
        [],
    );
    const navigate = onNavigate ? stableNavigate : undefined;

    // --- the views -----------------------------------------------------------------------------------
    // Laid out again only for new events, a new range, zone, language or week start.
    const monthKey = date.slice(0, 7);
    /** The month draws its timed rows on two lines. */
    const twoLines = eventLines === 2;
    const threeLines = eventLines === 3;
    const weekKey = range.start;
    const month = useMemo(
        () =>
            view === 'month'
                ? calendarMonth(
                      `${monthKey}-01`,
                      weekStartDay,
                      events,
                      zone,
                      showAllEvents || threeLines ? Number.POSITIVE_INFINITY : twoLines ? 6 : 3,
                      threeLines ? 3 : twoLines ? 2 : 1,
                  )
                : [],
        [view, monthKey, weekStartDay, events, zone, showAllEvents, twoLines, threeLines],
    );
    const week = useMemo(
        () =>
            hoursView
                ? calendarWeek(
                      weekKey,
                      weekStartDay,
                      events,
                      zone,
                      view === 'week'
                          ? undefined
                          : calendarShownDays(
                                view,
                                weekKey,
                                weekStartDay,
                                workKey === undefined ? undefined : workKey.split(',').map(Number),
                                { days: spanDays },
                            ),
                  )
                : null,
        [hoursView, view, weekKey, workKey, weekStartDay, events, zone, spanDays],
    );
    /** The hours grid's style: its column count, written only when it is not the week's seven. */
    const daysStyle =
        week && week.days.length !== 7
            ? ({ '--brix-calendar-days': String(week.days.length) } as CSSProperties)
            : undefined;
    // The agenda's days that have events, each with its part of every event that touches it.
    const rangeEnd = range.end;
    const agenda = useMemo(
        () =>
            view === 'agenda'
                ? daysFrom(weekKey, rangeEnd)
                      .map((day) => ({ day, pieces: calendarDayPieces(day, events, zone) }))
                      .filter((entry) => entry.pieces.length > 0)
                : [],
        [view, weekKey, rangeEnd, events, zone],
    );

    // --- the wall ---------------------------------------------------------------------------------
    // The wall's columns: each of its days, with its part of every event that touches it (W-9).
    const wallKey = wall
        ? calendarShownDays(wallView, date, weekStartDay, workDays, rangeOptions).join(' ')
        : '';
    const wallDays = useMemo(
        () =>
            wallKey === ''
                ? []
                : wallKey
                      .split(' ')
                      .map((day) => ({ day, pieces: calendarDayPieces(day, events, zone) })),
        [wallKey, events, zone],
    );
    // Today as the wall marks it: the clock is read only on the client, so a server and the
    // hydration of its markup mark nothing unless `now` is given.
    const wallMounted = useSyncExternalStore(noSubscription, onClient, onServer);
    const wallToday = now !== undefined || wallMounted ? today : null;
    /** Where a part of today stands on the wall: ended, under way, or neither. */
    const wallState = (piece: CalendarDayPiece<CalendarEvent>) =>
        piece.day === wallToday ? calendarPieceState(piece, nowMs) : null;
    /** The words a wall entry says without showing them: its state and the caller's `status`. */
    const wallHidden = (event: CalendarEvent) =>
        [
            event.state === 'tentative'
                ? labels.calendarViewTentative
                : event.state === 'cancelled'
                  ? labels.calendarViewCancelled
                  : undefined,
            event.status,
        ]
            .filter((word) => word)
            .join(', ');
    // What the wall does not draw, said once each in development when it is given (W-4).
    const wallUnused = wall
        ? [
              onEventOpen !== undefined && 'onEventOpen',
              onDayOpen !== undefined && 'onDayOpen',
              eventHref !== undefined && 'eventHref',
              editable && 'editable',
              selectable && 'selectable',
          ]
              .filter((name) => name)
              .join(' ')
        : '';
    useEffect(() => {
        for (const name of wallUnused.split(' ')) {
            if (name === '') continue;
            warnOnce(
                `wall ${name}`,
                `[brix] CalendarView: the wall draws nothing to press, so \`${name}\` is not used there.`,
            );
        }
    });

    const firstHour = Math.max(0, Math.min(23, Math.floor(hours[0])));
    const lastHour = Math.max(firstHour + 1, Math.min(24, Math.ceil(hours[1])));
    const hourList = Array.from({ length: lastHour - firstHour }, (_, i) =>
        text.hour(firstHour + i),
    );
    /** The px an hour, 40 unless the caller asks for more. */
    const perHour = calendarHourHeight(hourHeight);
    const tallHours = perHour !== CALENDAR_HOUR_HEIGHT;
    /** The hour box's height, every shown hour of it. */
    const hoursPx = minutesToPx((lastHour - firstHour) * 60, perHour);
    /**
     * A new height keeps the hour at the top of the hours where it was: the day head is sticky, so
     * the scroll is the hours' own and grows with them. The scroll is remembered as it happens,
     * because an effect runs after the new height is drawn and a shorter box has clamped it.
     */
    const hoursScroller = useRef<HTMLDivElement>(null);
    const hoursScrolled = useRef<{ of: HTMLElement; top: number } | null>(null);
    const lastPerHour = useRef(perHour);
    useLayoutEffect(() => {
        const last = lastPerHour.current;
        lastPerHour.current = perHour;
        const scroller = hoursScroller.current;
        const scrolled = hoursScrolled.current;
        if (last === perHour || !scroller || scrolled?.of !== scroller) return;
        scroller.scrollTop = (scrolled.top * perHour) / last;
        scrolled.top = scroller.scrollTop;
    }, [perHour]);
    const hourPx = (minutes: number) => {
        const from = firstHour * 60;
        const to = lastHour * 60;
        return Math.round(minutesToPx(Math.max(from, Math.min(to, minutes)) - from, perHour));
    };
    /** A block's place in the hour box, at least 14px high and never past its foot. */
    const blockBox = (top: number, height: number) => {
        const box = hoursPx;
        const at = Math.min(hourPx(top), box - 14);
        return {
            top: at,
            height: Math.max(Math.min(hourPx(top + height) - hourPx(top) - 2, box - at), 14),
        };
    };
    const lanes = week?.lanes ?? 0;
    /** The mark's handlers, which are drawn after the drag engine's options read them. */
    const markToRef = useRef<(state: DragState) => void>(() => {});
    const selectMarkRef = useRef<(by: CalendarRangeSelect['by']) => void>(() => {});
    const putMarkRef = useRef<(next: MarkRange | null) => void>(() => {});

    // --- editing -------------------------------------------------------------------------------
    const stepWarned = useRef(false);
    const stepValid = Number.isInteger(step) && step >= 5 && step <= 60 && 60 % step === 0;
    const editStep = stepValid ? step : 15;
    useEffect(() => {
        if (stepValid || stepWarned.current || process.env.NODE_ENV === 'production') return;
        stepWarned.current = true;
        console.warn(
            `[brix] CalendarView: step ${String(step)} is not a divisor of 60 from 5 to 60; 15 is used.`,
        );
    }, [stepValid, step]);

    /** A timed block that can be moved: under `editable`, whole on its day, not cancelled, not kept still. */
    const editableBlock = (block: {
        event: CalendarEvent;
        startsBefore: boolean;
        endsAfter: boolean;
    }) =>
        editable &&
        block.event.editable !== false &&
        block.event.state !== 'cancelled' &&
        !block.startsBefore &&
        !block.endsAfter;

    /** The hours body of each shown day, the drag's containers; filled by the bodies' refs. */
    const bodies = useRef(new Map<string, HTMLElement>());
    const [activeEvent, setActiveEvent] = useState<string | null>(null);
    /** Where a pointer drag would put its event: the day and the start and end minutes. */
    const [proposal, setProposal] = useState<Proposal | null>(null);
    const proposalRef = useRef<Proposal | null>(null);
    const pressKind = useRef<'move' | 'resize'>('move');
    /** The minutes under the pointer when a block was pressed, read from the hours as they lay then. */
    const pressMinutes = useRef<number | null>(null);
    const putProposal = (next: Proposal | null) => {
        proposalRef.current = next;
        setProposal(next);
    };

    /** The editable block an id names, with its day. */
    const blockOf = (id: string) => {
        if (!week) return null;
        const block = week.timed.find((t) => String(t.event.id) === id && editableBlock(t));
        return block ? { block, day: week.days[block.day]! } : null;
    };
    /** Minutes after midnight at `y`, a viewport coordinate, in the hours body of `day`. */
    const minutesAt = (day: string, y: number): number | null => {
        const body = bodies.current.get(day);
        if (!body) return null;
        return firstHour * 60 + pxToMinutes(y - body.getBoundingClientRect().top, perHour);
    };
    const propose = (state: DragState) => {
        const id = state.id === null ? null : eventIdOf(state.id);
        if (id === null || state.origin === null) return;
        const found = blockOf(id);
        if (!found) return;
        const { block, day } = found;
        // From the event's own minutes, not its drawn box, which has a floor and a gap; and from
        // the hours as they lie now, so a scroll while dragging is counted.
        const target = state.target?.container ?? proposalRef.current?.day ?? day;
        const now = state.point === null ? null : minutesAt(target, state.point.y);
        if (now === null || pressMinutes.current === null) return;
        const moved = now - pressMinutes.current;
        if (pressKind.current === 'resize') {
            const raw = block.top + block.height + moved;
            const end = Math.min(
                24 * 60,
                Math.max(block.top + editStep, calendarSnap(raw, editStep)),
            );
            putProposal({ id, kind: 'resize', day, start: block.top, end });
            return;
        }
        const low = firstHour * 60;
        const high = Math.max(low, Math.min(24 * 60, lastHour * 60) - block.height);
        const start = clampedStart(block.top, calendarSnap(block.top + moved, editStep), low, high);
        putProposal({ id, kind: 'move', day: target, start, end: start + block.height });
    };
    const placedOf = (event: CalendarEvent, wanted: Proposal) =>
        wanted.kind === 'move'
            ? calendarMoved(event, { day: wanted.day, minutes: wanted.start }, zone)
            : calendarResized(event, wanted.end, zone);
    const dropAt = (id: string) => {
        const wanted = proposalRef.current;
        putProposal(null);
        const found = blockOf(id);
        if (!wanted || wanted.id !== id || !found) return;
        const { block, day } = found;
        if (
            wanted.day === day &&
            wanted.start === block.top &&
            wanted.end === block.top + block.height
        ) {
            return;
        }
        const placed = placedOf(block.event, wanted);
        onEventChange?.({
            event: block.event,
            start: placed.start,
            end: placed.end,
            kind: wanted.kind,
            by: 'pointer',
        });
    };
    const drag = usePointerDrag(gridRef, {
        containers: () => {
            if (!(editable || selectable) || !week) return [];
            return week.days.flatMap((day) => {
                const body = bodies.current.get(day);
                if (!body) return [];
                const items = [
                    ...body.querySelectorAll<HTMLElement>(
                        ':scope > [data-slot="calendar-view-event"][data-editable]',
                    ),
                ].map((element) => ({ id: dragId(element.dataset.event ?? ''), element }));
                return [{ id: day, element: body, items }];
            });
        },
        axis: 'both',
        cursor: 'grabbing',
        onChange: (state) => {
            if (state.phase !== 'dragging') return;
            if (state.id === MARK) markToRef.current(state);
            else propose(state);
        },
        onDrop: ({ id }) => {
            if (id === MARK) return selectMarkRef.current('drag');
            const event = eventIdOf(id);
            if (event !== null) dropAt(event);
            pressKind.current = 'move';
        },
        onCancel: ({ id, reason }) => {
            if (id === MARK) {
                // Released outside every column: the range drawn is the one marked.
                if (reason === 'outside') selectMarkRef.current('drag');
                else putMarkRef.current(null);
                return;
            }
            putProposal(null);
            pressKind.current = 'move';
        },
    });
    // Stable, so a memoised block is not drawn again for a new function.
    const latestPress = useRef<
        (event: ReactPointerEvent<HTMLElement>, id: string, resize: boolean) => void
    >(() => {});
    useLayoutEffect(() => {
        latestPress.current = (event, id, resize) => {
            if (carryRef.current !== null) cancelCarryRef.current(false);
            if (drag.state.phase === 'idle') {
                pressKind.current = resize ? 'resize' : 'move';
                const found = blockOf(id);
                pressMinutes.current = found ? minutesAt(found.day, event.clientY) : null;
            }
            drag.press(event, dragId(id));
        };
    });
    const pressBlock = useCallback(
        (event: ReactPointerEvent<HTMLElement>, id: string, resize: boolean) =>
            latestPress.current(event, id, resize),
        [],
    );
    const activate = useCallback((id: string) => setActiveEvent(id), []);

    const copyFound = proposal ? blockOf(proposal.id) : null;
    const copyBox = proposal ? blockBox(proposal.start, proposal.end - proposal.start) : null;
    const copyTone = copyFound ? toneParts(copyFound.block.event.tone) : null;
    const copyTime =
        proposal && copyFound
            ? calendarEventTime(
                  { ...copyFound.block.event, ...placedOf(copyFound.block.event, proposal) },
                  text,
                  allDay,
              )
            : '';
    /** The copy's time line: the proposed range, on the span the block prints its time in. */
    const writeCopyTime = (element: HTMLElement, words: string) => {
        let time = [...element.children].find((child) =>
            child.classList.contains(CALENDAR_BLOCK_TIME.split(' ')[1]!),
        );
        if (!time) {
            time = document.createElement('span');
            time.className = CALENDAR_BLOCK_TIME;
            element.firstElementChild?.after(time);
        }
        time.textContent = words;
    };
    /**
     * Fills the copy with a picture of the dragged block (core's `dragCopyOf`, never the content
     * drawn a second time), without its grip, and writes the proposed range on its time line.
     */
    const fillCopy = (element: HTMLDivElement | null) => {
        const wanted = proposalRef.current;
        if (element === null || wanted === null) return;
        const found = blockOf(wanted.id);
        const body = found ? bodies.current.get(found.day) : undefined;
        const source = body
            ? [...body.children].find(
                  (child) =>
                      child instanceof HTMLElement &&
                      child.dataset.slot === 'calendar-view-event' &&
                      child.dataset.event === wanted.id,
              )
            : undefined;
        if (!source) return;
        const picture = dragCopyOf(source);
        picture.querySelector('[data-slot="calendar-view-grip"]')?.remove();
        element.replaceChildren(...picture.childNodes);
        writeCopyTime(element, copyTime);
    };
    // --- marking empty time ----------------------------------------------------------------------
    const [mark, setMark] = useState<MarkRange | null>(null);
    const markRef = useRef<MarkRange | null>(null);
    const putMark = (next: MarkRange | null) => {
        markRef.current = next;
        setMark(next);
    };
    /** The step a mark started on. */
    const markFrom = useRef(0);
    // A new events array is the caller's answer: the mark it was asked about goes.
    const [markEvents, setMarkEvents] = useState(events);
    if (markEvents !== events) {
        setMarkEvents(events);
        setMark(null);
    }
    useLayoutEffect(() => {
        markRef.current = mark;
    });

    /** The step of empty time under `y`, clamped to the shown hours. */
    const stepAt = (day: string, y: number): number | null => {
        const raw = minutesAt(day, y);
        if (raw === null) return null;
        const low = firstHour * 60;
        const high = Math.max(low, Math.min(24 * 60, lastHour * 60) - editStep);
        return Math.min(high, Math.max(low, Math.floor(raw / editStep) * editStep));
    };
    const onEmpty = (event: { target: EventTarget | null }) =>
        !(event.target instanceof Element) ||
        event.target.closest('[data-slot="calendar-view-event"]') === null;

    /** A press in a day's hours: the mark goes, and on empty time a new one may start. */
    const pressHours = (event: ReactPointerEvent<HTMLElement>, day: string) => {
        putMark(null);
        if (!selectable || !onEmpty(event)) return;
        const body = bodies.current.get(day);
        const from = stepAt(day, event.clientY);
        if (!body || from === null) return;
        markFrom.current = from;
        const box = body.getBoundingClientRect();
        const top = box.top + minutesToPx(from - firstHour * 60, perHour);
        const height = minutesToPx(editStep, perHour);
        drag.press(event, MARK, {
            origin: {
                container: day,
                rect: {
                    left: box.left,
                    right: box.right,
                    top,
                    bottom: top + height,
                    width: box.width,
                    height,
                },
            },
        });
    };
    /** The range from the step a mark started on to the step under the pointer, in its own column. */
    const markTo = (state: DragState) => {
        const day = state.from?.container;
        if (!day || !state.point) return;
        const raw = minutesAt(day, state.point.y);
        if (raw === null) return;
        const low = firstHour * 60;
        const high = Math.min(24 * 60, lastHour * 60);
        let start = markFrom.current;
        let end = markFrom.current + editStep;
        if (raw >= end) end = Math.min(high, Math.ceil(raw / editStep) * editStep);
        else if (raw < start) start = Math.max(low, Math.floor(raw / editStep) * editStep);
        putMark({ day, start, end });
    };
    /** The ISO start and end of a range of minutes on a day, in the zone. */
    const rangeOf = (range: MarkRange) => {
        const start = calendarMoved(
            { id: MARK, start: `${range.day}T00:00:00Z` },
            { day: range.day, minutes: range.start },
            zone,
        ).start;
        return calendarResized({ id: MARK, start }, range.end, zone);
    };
    const selectMark = (by: CalendarRangeSelect['by']) => {
        const range = markRef.current;
        if (!range) return;
        onRangeSelect?.({ ...rangeOf(range), day: range.day, by });
    };
    /** A press on empty time that did not travel: the one step under it. */
    const clickHours = (event: MouseEvent<HTMLElement>, day: string) => {
        if (!selectable || !onEmpty(event)) return;
        const start = stepAt(day, event.clientY);
        if (start === null) return;
        putMark({ day, start, end: start + editStep });
        selectMark('click');
    };
    useLayoutEffect(() => {
        markToRef.current = markTo;
        selectMarkRef.current = selectMark;
        putMarkRef.current = putMark;
    });
    const markTime = mark ? calendarEventTime({ id: MARK, ...rangeOf(mark) }, text, allDay) : '';

    // --- the keyboard carry ----------------------------------------------------------------------
    /** The keyboard's carry, drawn from the carried event's id rather than from the events array. */
    const [carryState, setCarryState] = useState<Carry | null>(null);
    /** Sets the carry, and at once the ref the window's listeners read between two renders. */
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };
    const carriedFound = carryState ? blockOf(carryState.id) : null;
    const instructionsId = `${rootId}-instructions`;

    /** The ISO start and end a carry's place gives its event; `kind` is `resize` when only the end moved. */
    const carryPlaced = (event: CalendarEvent, to: CarryPlace, home: Carry['home']) => {
        const moved = calendarMoved(event, { day: to.day, minutes: to.start }, zone);
        const resized = to.end - to.start !== home.end - home.start;
        const placed = resized ? calendarResized({ ...event, ...moved }, to.end, zone) : moved;
        const kind: CalendarEventChange['kind'] =
            resized && to.day === home.day && to.start === home.start ? 'resize' : 'move';
        return { ...placed, kind };
    };
    /** The words of a place: its day and its time. */
    const carryWords = (event: CalendarEvent, to: CarryPlace, home: Carry['home']) => {
        const placed = carryPlaced(event, to, home);
        return {
            event: event.title,
            day: text.dayName(to.day),
            time: calendarEventTime(
                { ...event, start: placed.start, end: placed.end },
                text,
                allDay,
            ),
        };
    };

    // The carried event leaving the events ends the carry, and says so, once the change is drawn;
    // until then the carry draws nothing, since its event is gone.
    const goneWords =
        carryState !== null && carriedFound === null
            ? formatLabel(
                  labels.calendarViewCarryCancelled,
                  carryWords(carryState.event, carryState.home, carryState.home),
              )
            : null;
    useLayoutEffect(() => {
        if (goneWords === null) return;
        // The carry ends after the render that dropped its event, as the Vue watcher does.
        // eslint-disable-next-line react-hooks/set-state-in-effect -- see the line above
        setCarryState(null);
        say(goneWords);
    }, [goneWords, say]);
    const carry = carriedFound ? carryState : null;
    useLayoutEffect(() => {
        carryRef.current = carry;
    });
    const carryTime =
        carry && carriedFound ? carryWords(carriedFound.block.event, carry, carry.home).time : '';

    /** A column's blocks, the carried one drawn where the carry has it, across its whole column. */
    const hourBlocks = (col: number) => {
        if (!week) return [];
        const day = week.days[col];
        const list: (typeof week.timed)[number][] = [];
        for (const block of week.timed) {
            if (carry !== null && String(block.event.id) === carry.id) {
                if (carry.day === day) {
                    list.push({
                        ...block,
                        day: col,
                        top: carry.start,
                        height: carry.end - carry.start,
                        column: 0,
                        columns: 1,
                    });
                }
                continue;
            }
            if (block.day === col) list.push(block);
        }
        return list;
    };

    const blockElement = (id: string) =>
        [
            ...(gridRef.current?.querySelectorAll<HTMLElement>(
                '[data-slot="calendar-view-event"][data-kind="block"]',
            ) ?? []),
        ].find((element) => element.dataset.event === id) ?? null;
    /** The carried block that wants the focus back once it is drawn in another place. */
    const refocusWanted = useRef<string | null>(null);
    useLayoutEffect(() => {
        const id = refocusWanted.current;
        if (id === null) return;
        refocusWanted.current = null;
        const element = blockElement(id);
        if (element !== null && document.activeElement !== element) element.focus();
    });

    const lift = (id: string) => {
        const found = blockOf(id);
        if (!found) return;
        const { block, day } = found;
        const home = { day, start: block.top, end: block.top + block.height };
        setCarry({ id, ...home, home, event: block.event });
        setActiveEvent(id);
        say(formatLabel(labels.calendarViewPickedUp, carryWords(block.event, home, home)));
    };
    /** Ends a carry where it is; the drop is emitted by key when the event moved. */
    const dropCarry = (focus: boolean) => {
        const current = carryRef.current;
        setCarry(null);
        const found = current ? blockOf(current.id) : null;
        if (!current || !found) return;
        const { home } = current;
        const event = found.block.event;
        say(formatLabel(labels.calendarViewDropped, carryWords(event, current, home)));
        if (current.day !== home.day || current.start !== home.start || current.end !== home.end) {
            const placed = carryPlaced(event, current, home);
            onEventChange?.({
                event,
                start: placed.start,
                end: placed.end,
                kind: placed.kind,
                by: 'key',
            });
        }
        if (focus) refocusWanted.current = current.id;
    };
    /** Puts a carried event back where it was picked up. */
    const cancelCarry = (focus: boolean) => {
        const current = carryRef.current;
        setCarry(null);
        const found = current ? blockOf(current.id) : null;
        if (!current || !found) return;
        const { home } = current;
        say(
            formatLabel(
                labels.calendarViewCarryCancelled,
                carryWords(found.block.event, home, home),
            ),
        );
        if (focus) refocusWanted.current = current.id;
    };
    /** Moves the carry by a key, clamped to the shown hours and days, and says where it is. */
    const moveCarry = (key: string, shift: boolean, rtl: boolean) => {
        const current = carryRef.current;
        const found = current ? blockOf(current.id) : null;
        if (!current || !found || !week) return;
        const next = { ...current };
        const down = key === 'ArrowDown';
        if ((key === 'ArrowUp' || down) && shift) {
            const end = down
                ? Math.floor(current.end / editStep) * editStep + editStep
                : Math.ceil(current.end / editStep) * editStep - editStep;
            next.end = Math.min(24 * 60, Math.max(current.start + editStep, end));
        } else if (key === 'ArrowUp' || down) {
            const length = current.end - current.start;
            const low = firstHour * 60;
            const high = Math.max(low, Math.min(24 * 60, lastHour * 60) - length);
            const start = down
                ? Math.floor(current.start / editStep) * editStep + editStep
                : Math.ceil(current.start / editStep) * editStep - editStep;
            next.start = clampedStart(current.start, start, low, high);
            next.end = next.start + length;
        } else {
            const forward = (key === 'ArrowRight') !== rtl;
            const at = week.days.indexOf(current.day);
            const to = Math.max(0, Math.min(week.days.length - 1, at + (forward ? 1 : -1)));
            next.day = week.days[to]!;
        }
        if (next.day === current.day && next.start === current.start && next.end === current.end) {
            return;
        }
        setCarry(next);
        say(
            formatLabel(
                labels.calendarViewMoved,
                carryWords(found.block.event, next, current.home),
            ),
        );
        if (next.day !== current.day) refocusWanted.current = current.id;
    };
    /**
     * The carry's keys on an editable block: Space lifts it; while it is carried the arrows move it,
     * Shift with Up or Down changes its end, Space or Enter drops it, Tab drops it and lets the
     * browser move on, and Home, End and the page keys do nothing. Escape is the guard's.
     */
    const carryKeyDown = (event: KeyboardEvent<HTMLElement>): boolean => {
        const target = event.target;
        if (!(target instanceof HTMLElement)) return false;
        if (
            target.dataset.slot !== 'calendar-view-event' ||
            !target.hasAttribute('data-editable')
        ) {
            return false;
        }
        const id = target.dataset.event ?? '';
        const current = carryRef.current;
        if (isHeldCarryKey(event) && (event.key === ' ' || current !== null)) {
            event.preventDefault();
            return true;
        }
        if (current === null || current.id !== id) {
            if (event.key !== ' ' || event.altKey || event.ctrlKey || event.metaKey) return false;
            if (drag.state.phase !== 'idle') return false;
            event.preventDefault();
            if (current !== null) cancelCarry(false);
            lift(id);
            return true;
        }
        switch (event.key) {
            case ' ':
            case 'Enter':
                event.preventDefault();
                dropCarry(true);
                return true;
            case 'Tab':
                dropCarry(false);
                return true;
            case 'Home':
            case 'End':
            case 'PageUp':
            case 'PageDown':
                event.preventDefault();
                return true;
            case 'ArrowUp':
            case 'ArrowDown':
            case 'ArrowLeft':
            case 'ArrowRight':
                if (event.altKey || event.ctrlKey || event.metaKey) return true;
                if (event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
                    return true;
                }
                event.preventDefault();
                moveCarry(event.key, event.shiftKey, isRtl(target));
                return true;
        }
        return true;
    };
    /** The focus leaving the carried block, by anything but Tab, puts the event back. */
    const carryBlurCheck = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(carryBlurCheck.current), []);
    useLayoutEffect(() => {
        cancelCarryRef.current = cancelCarry;
    });
    const onCarryBlur = () => {
        const current = carryRef.current;
        if (current === null) return;
        clearTimeout(carryBlurCheck.current);
        // Later than the refocus after a move to another day, which happens in a layout effect.
        carryBlurCheck.current = setTimeout(() => {
            const element = gridRef.current
                ? [
                      ...gridRef.current.querySelectorAll<HTMLElement>(
                          '[data-slot="calendar-view-event"][data-kind="block"]',
                      ),
                  ].find((block) => block.dataset.event === current.id)
                : undefined;
            if (carryRef.current === current && document.activeElement !== element) {
                cancelCarryRef.current(false);
            }
        }, 0);
    };

    // While an event is carried, an Escape from anywhere in the calendar puts it back and is hidden
    // from a dialog or a panel around it (core's `carryEscapeGuard`); the next Escape is theirs.
    const carryGuard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => gridRef.current?.closest('[data-slot="calendar-view"]') ?? null,
            (event) => {
                const current = carryRef.current;
                if (current === null) return;
                const element = gridRef.current
                    ? [
                          ...gridRef.current.querySelectorAll<HTMLElement>(
                              '[data-slot="calendar-view-event"][data-kind="block"]',
                          ),
                      ].find((block) => block.dataset.event === current.id)
                    : undefined;
                cancelCarryRef.current(event.target === element);
            },
        );
        carryGuard.current = made;
        return () => {
            made.dispose();
            carryGuard.current = null;
        };
    }, []);
    const carrying = carry !== null;
    useEffect(() => {
        if (carrying) carryGuard.current?.arm();
        else carryGuard.current?.disarm();
    }, [carrying]);

    useLayoutEffect(() => {
        carryKeyDownRef.current = carryKeyDown;
    });

    let nowTop: number | null = null;
    if (week && week.days.includes(today)) {
        const minutes = zonedMinutes(nowMs, zone);
        if (minutes >= firstHour * 60 && minutes <= lastHour * 60) nowTop = hourPx(minutes);
    }
    const Title = titleAs;
    const SubHeading = `h${Math.min(6, Number(titleAs.slice(1)) + 1)}` as Exclude<Heading, 'h1'>;

    // --- the "+n more" panels ---------------------------------------------------------------------------
    const [openMore, setOpenMore] = useState<string | null>(null);
    // The panel draws its heading's header in a portal, once it has opened.
    useEffect(() => {
        if (openMore === null) return undefined;
        const later = setTimeout(readHeads, 0);
        return () => clearTimeout(later);
    }, [openMore, readHeads]);
    /** What the header draws for a day and kind. */
    const headerOf = (day: string, kind: CalendarDayKind, outside = false): ReactNode =>
        typeof dayHeader === 'function'
            ? dayHeader({ day, view, kind, today: day === today, outside })
            : dayHeader;
    /** What the header draws for a wall day: today is the wall's own, so a server's markup marks none. */
    const wallHeaderOf = (day: string): ReactNode =>
        typeof dayHeader === 'function'
            ? dayHeader({ day, view, kind: 'heading', today: day === wallToday, outside: false })
            : dayHeader;
    const openFromList = useCallback((event: CalendarEvent) => {
        setOpenMore(null);
        latestOpen.current?.(event);
    }, []);
    const closeMore = useCallback(() => setOpenMore(null), []);

    const emptyText = formatLabel(labels.calendarViewEmptyText, {
        start: text.day(range.start),
        end: text.day(range.end),
    });

    const statusOf = (event: CalendarEvent): ReactNode =>
        typeof eventStatus === 'function' ? eventStatus({ event }) : eventStatus;

    // --- the compact presentation --------------------------------------------------------------
    const stripStart = stripRange.start;
    // The strip's days, each with its part of every event that touches it; read once per week.
    const stripPieces = useMemo(
        () =>
            compact
                ? Array.from({ length: 7 }, (_, i) => addDays(stripStart, i)).map((day) => ({
                      day,
                      pieces: calendarDayPieces(day, events, zone),
                  }))
                : [],
        [compact, stripStart, events, zone],
    );
    /** A tone's name, its dot class and, for a tone that owns one, its style. */
    const dotOf = (event: CalendarEvent) => {
        const tone = toneParts(event.tone);
        return {
            name: tone.name,
            dot: tone.dot,
            style: ownsStyle(tone.name) ? (tone.style as Record<string, string>) : undefined,
        };
    };
    const stripDays: CalendarStripDay[] = stripPieces.map(({ day, pieces }) => ({
        day,
        weekday: text.weekday(day),
        number: text.dayNumber(day),
        name: dayName(day, pieces.length),
        today: day === today,
        chosen: day === date,
        dots: pieces.slice(0, 3).map((piece) => {
            const { dot, style } = dotOf(piece.event);
            return { key: String(piece.event.id), dot, style };
        }),
    }));
    const dayRows: CalendarDayListRow[] = (
        stripPieces.find((entry) => entry.day === date)?.pieces ?? []
    ).map((piece) => {
        const { name, dot, style } = dotOf(piece.event);
        return {
            key: String(piece.event.id),
            event: piece.event,
            name: eventName(piece.event, date, piece),
            time: calendarPieceTime(piece, text, allDay),
            detail: piece.event.detail,
            href: hrefOf(piece.event),
            tone: name,
            dot,
            style,
        };
    });
    const EmptyTitleAs = `h${Math.min(6, Number(SubHeading.slice(1)) + 1)}` as Exclude<
        Heading,
        'h1'
    >;

    // Crossing between compact and full keeps the reader's place. Focus is tracked on the toolbar
    // and the inner containers (never the root, where a consumer's handlers land): whether it is inside the
    // view, and on which event. Focus that was inside and is no longer on the page goes to the
    // same event, when the new presentation draws it, or to the active day.
    const place = useRef<{ inside: boolean; event: string | null; root: HTMLElement | null }>({
        inside: false,
        event: null,
        root: null,
    });
    const trackFocus = (event: FocusEvent<HTMLElement>) => {
        const target = event.target as HTMLElement;
        place.current = {
            inside: true,
            event:
                target.closest('[data-slot="calendar-view-event"]')?.getAttribute('data-event') ??
                null,
            root: event.currentTarget.closest<HTMLElement>('[data-slot="calendar-view"]'),
        };
    };
    const blurCheck = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(blurCheck.current), []);
    const trackBlur = (event: FocusEvent<HTMLElement>) => {
        const root = place.current.root;
        const next = event.relatedTarget as Node | null;
        if (next !== null) {
            if (!root?.contains(next)) place.current.inside = false;
            return;
        }
        // No next element: the reader left the page's controls, or the element was taken out of
        // the page by a crossing, which refocuses before this check runs. The check is cleared
        // when the view unmounts.
        clearTimeout(blurCheck.current);
        blurCheck.current = setTimeout(() => {
            const holder = document.activeElement;
            if (!holder || !root?.contains(holder)) place.current.inside = false;
        }, 0);
    };
    const drawnCompact = useRef(compact);
    useLayoutEffect(() => {
        if (drawnCompact.current === compact) return;
        drawnCompact.current = compact;
        const { inside, event, root } = place.current;
        if (!inside || !root?.isConnected) return;
        const holder = document.activeElement;
        if (holder && holder !== document.body && root.contains(holder)) return;
        const same =
            event === null
                ? undefined
                : [...root.querySelectorAll<HTMLElement>('[data-slot="calendar-view-event"]')].find(
                      (element) => element.getAttribute('data-event') === event,
                  );
        const day = compact
            ? root.querySelector<HTMLElement>(
                  '[data-slot="calendar-view-strip-day"][aria-pressed="true"]',
              )
            : view === 'agenda'
              ? root.querySelector<HTMLElement>('[data-slot="calendar-view-event"]')
              : root.querySelector<HTMLElement>(
                    `[data-slot="calendar-view-day"][data-day="${date}"]`,
                );
        (same ?? day)?.focus();
    }, [compact, date, view]);

    return (
        <div
            {...rest}
            data-slot="calendar-view"
            data-view={view}
            data-layout={layoutName}
            data-lines={threeLines ? '3' : twoLines ? '2' : undefined}
            className={cn(CALENDAR_ROOT, className)}
            style={
                hasHeader
                    ? ({ ...style, '--brix-calendar-head': `${headHeight}px` } as CSSProperties)
                    : style
            }
        >
            {wall ? null : (
                <div
                    data-slot="calendar-view-toolbar"
                    className={CALENDAR_TOOLBAR}
                    onFocus={trackFocus}
                    onBlur={trackBlur}
                >
                    <Button type="button" variant="outline" size="sm" onClick={goToday}>
                        {labels.calendarViewTodayLabel}
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={previousLabel}
                        onClick={() => goBy(-1)}
                    >
                        <ChevronLeftIcon className="rtl:-scale-x-100" />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={nextLabel}
                        onClick={() => goBy(1)}
                    >
                        <ChevronRightIcon className="rtl:-scale-x-100" />
                    </Button>
                    <Title data-slot="calendar-view-title" className={CALENDAR_TITLE}>
                        {title}
                    </Title>
                    {weekNumbers && (compact || (view !== 'month' && !monthAgenda)) ? (
                        <span className={CALENDAR_TITLE_WEEK}>
                            {formatLabel(labels.calendarViewWeekNumber, {
                                // A span of days is numbered by its first day's week; a week by its middle day's.
                                n: isoWeek(
                                    addDays(shownRange.start, view === 'days' && !compact ? 0 : 3),
                                ),
                            })}
                        </span>
                    ) : null}
                    {compact || viewOptions.length < 2 ? null : (
                        <SegmentedChoice
                            className={CALENDAR_SWITCH}
                            value={view}
                            options={viewOptions}
                            groupLabel={labels.calendarViewViews}
                            testidPrefix="calendar-view-switch"
                            onValueChange={askView}
                        />
                    )}
                </div>
            )}

            {wall ? (
                <div data-slot="calendar-view-wall" className={CALENDAR_WALL}>
                    <div className={CALENDAR_WALL_TITLE_ROW}>
                        <Title data-slot="calendar-view-title" className={CALENDAR_WALL_TITLE}>
                            {title}
                        </Title>
                        {weekNumbers ? (
                            <span className={cn(CALENDAR_TITLE_WEEK, CALENDAR_WALL_WEEK)}>
                                {formatLabel(labels.calendarViewWeekNumber, {
                                    n: isoWeek(
                                        addDays(shownRange.start, wallView === 'days' ? 0 : 3),
                                    ),
                                })}
                            </span>
                        ) : null}
                    </div>
                    <div
                        data-slot="calendar-view-wall-days"
                        className={cn(CALENDAR_WALL_DAYS, calendarWallStack(wallDays.length).days)}
                        style={{ '--brix-calendar-days': String(wallDays.length) } as CSSProperties}
                    >
                        {wallDays.map((entry) => {
                            const isToday = entry.day === wallToday;
                            const headingId = `${rootId}-wall-${entry.day}`;
                            return (
                                <section
                                    key={entry.day}
                                    data-slot="calendar-view-wall-day"
                                    data-day={entry.day}
                                    data-today={isToday ? '' : undefined}
                                    aria-labelledby={headingId}
                                    className={cn(
                                        CALENDAR_WALL_DAY,
                                        calendarWallStack(wallDays.length).day,
                                        isToday && CALENDAR_WALL_TODAY,
                                    )}
                                >
                                    <div className={CALENDAR_WALL_HEAD}>
                                        <SubHeading
                                            id={headingId}
                                            className={cn(
                                                CALENDAR_WALL_HEADING,
                                                isToday && CALENDAR_WALL_HEADING_TODAY,
                                            )}
                                            aria-describedby={describedBy(entry.day, 'heading')}
                                        >
                                            {text.weekdayName?.(entry.day) ??
                                                text.weekday(entry.day)}{' '}
                                            <span
                                                className={cn(
                                                    CALENDAR_WALL_DATE,
                                                    isToday && CALENDAR_WALL_HEADING_TODAY,
                                                )}
                                            >
                                                {text.shortDay?.(entry.day) ?? text.day(entry.day)}
                                            </span>
                                            {isToday ? ' ' : null}
                                            {isToday ? (
                                                <Badge
                                                    tone="neutral"
                                                    className={CALENDAR_WALL_TODAY_BADGE}
                                                >
                                                    {labels.calendarViewTodayLabel}
                                                </Badge>
                                            ) : null}
                                        </SubHeading>
                                        {hasHeader ? (
                                            <div
                                                id={headId(entry.day, 'heading')}
                                                data-slot="calendar-view-day-header"
                                                data-kind="heading"
                                                aria-hidden="true"
                                                className={CALENDAR_WALL_HEADER}
                                            >
                                                {wallHeaderOf(entry.day)}
                                            </div>
                                        ) : null}
                                    </div>
                                    {entry.pieces.length > 0 ? (
                                        <ol className={CALENDAR_WALL_LIST}>
                                            {entry.pieces.map((piece) => {
                                                const { event } = piece;
                                                const tone = toneParts(event.tone);
                                                const state = wallState(piece);
                                                const hidden = wallHidden(event);
                                                const startMs =
                                                    typeof event.start === 'number'
                                                        ? event.start
                                                        : new Date(event.start).getTime();
                                                const at =
                                                    piece.allDay ||
                                                    piece.startsBefore ||
                                                    !Number.isFinite(startMs)
                                                        ? piece.day
                                                        : new Date(startMs).toISOString();
                                                return (
                                                    <li
                                                        key={String(event.id)}
                                                        data-slot="calendar-view-event"
                                                        data-kind="wall"
                                                        data-tone={tone.name}
                                                        data-event={String(event.id)}
                                                        data-state={event.state}
                                                        data-now={state ?? undefined}
                                                        className={cn(
                                                            CALENDAR_WALL_ITEM,
                                                            event.state === 'tentative' &&
                                                                CALENDAR_WALL_TENTATIVE,
                                                        )}
                                                        style={tone.style as CSSProperties}
                                                    >
                                                        <span className={CALENDAR_WALL_TIME}>
                                                            <time dateTime={at}>
                                                                <bdi dir="ltr">
                                                                    {calendarPieceTime(
                                                                        piece,
                                                                        text,
                                                                        allDay,
                                                                    )}
                                                                </bdi>
                                                            </time>
                                                            {state === 'now' ? (
                                                                <Badge
                                                                    tone="neutral"
                                                                    className={
                                                                        CALENDAR_WALL_NOW_BADGE
                                                                    }
                                                                >
                                                                    {labels.calendarViewNow}
                                                                </Badge>
                                                            ) : null}
                                                            {eventStatus === undefined
                                                                ? null
                                                                : statusOf(event)}
                                                        </span>
                                                        <span
                                                            className={cn(
                                                                CALENDAR_WALL_NAME,
                                                                state === 'ended' &&
                                                                    CALENDAR_WALL_ENDED,
                                                                event.state === 'cancelled' &&
                                                                    CALENDAR_CANCELLED,
                                                            )}
                                                        >
                                                            {eventContent === undefined
                                                                ? event.title
                                                                : (contentOf(eventContent, {
                                                                      event,
                                                                      view,
                                                                      day: entry.day,
                                                                      kind: 'wall',
                                                                  }) ?? event.title)}
                                                        </span>
                                                        {event.detail ? (
                                                            <span className={CALENDAR_WALL_DETAIL}>
                                                                {event.detail}
                                                            </span>
                                                        ) : null}
                                                        {hidden ? (
                                                            <span className={CALENDAR_STATUS}>
                                                                {hidden}
                                                            </span>
                                                        ) : null}
                                                    </li>
                                                );
                                            })}
                                        </ol>
                                    ) : (
                                        <p className={CALENDAR_WALL_EMPTY}>
                                            {labels.calendarViewEmptyTitle}
                                        </p>
                                    )}
                                </section>
                            );
                        })}
                    </div>
                </div>
            ) : compact ? (
                <div className={CALENDAR_BOX} onFocus={trackFocus} onBlur={trackBlur}>
                    <CalendarStrip
                        label={text.title('week', date, weekStartDay)}
                        days={stripDays}
                        onChoose={chooseDay}
                        onPage={(n) => askDate(calendarStep('week', date, n))}
                    />
                    <CalendarDayList
                        day={date}
                        view={view}
                        eventContent={eventContent}
                        onNavigate={navigate}
                        heading={text.dayName(date)}
                        today={date === today}
                        todayLabel={labels.calendarViewTodayLabel}
                        headingAs={SubHeading}
                        emptyTitleAs={EmptyTitleAs}
                        rows={dayRows}
                        emptyTitle={labels.calendarViewEmptyTitle}
                        emptyText={formatLabel(labels.calendarViewEmptyDay, {
                            day: text.dayName(date),
                        })}
                        eventStatus={eventStatus}
                        header={
                            hasHeader
                                ? {
                                      id: headId(date, 'heading'),
                                      content: headerOf(date, 'heading'),
                                      described: describedBy(date, 'heading') !== undefined,
                                  }
                                : undefined
                        }
                        onOpen={openEvent}
                    />
                </div>
            ) : view === 'month' ? (
                <div
                    ref={gridRef}
                    role="grid"
                    data-slot="calendar-view-grid"
                    aria-label={title}
                    className={CALENDAR_BOX}
                    onKeyDown={onGridKeyDown}
                    onFocus={trackFocus}
                    onBlur={trackBlur}
                >
                    <div
                        role="row"
                        className={cn(
                            weekNumbers ? CALENDAR_COLUMNS_WEEKS : CALENDAR_COLUMNS,
                            CALENDAR_HEAD,
                        )}
                    >
                        {weekNumbers ? (
                            <span role="columnheader" className={CALENDAR_HEAD_CELL}>
                                <span className="sr-only">{labels.calendarViewWeek}</span>
                            </span>
                        ) : null}
                        {weekdays.map((name) => (
                            <span key={name} role="columnheader" className={CALENDAR_HEAD_CELL}>
                                {name}
                            </span>
                        ))}
                    </div>
                    {month.map((row) => (
                        <div
                            key={row.days[0]!.day}
                            role="row"
                            data-slot="calendar-view-week"
                            className={cn(
                                weekNumbers ? CALENDAR_COLUMNS_WEEKS : CALENDAR_COLUMNS,
                                CALENDAR_WEEK,
                                twoLines && CALENDAR_WEEK_SIX,
                            )}
                            style={
                                showAllEvents || threeLines
                                    ? { gridTemplateRows: monthWeekTracks(weekLanes(row)) }
                                    : undefined
                            }
                        >
                            {weekNumbers ? (
                                <span
                                    role="rowheader"
                                    data-slot="calendar-view-week-number"
                                    aria-label={formatLabel(labels.calendarViewWeekNumber, {
                                        n: weekNumberOf(row.days[0]!.day),
                                    })}
                                    className={CALENDAR_WEEK_NUMBER}
                                >
                                    {weekNumberOf(row.days[0]!.day)}
                                </span>
                            ) : null}
                            {row.days.map((cell, col) => {
                                const isActive = cell.day === activeDay;
                                const number = (
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            CALENDAR_DAY_NUMBER,
                                            cell.outside && CALENDAR_DAY_NUMBER_OUTSIDE,
                                            cell.day === today && CALENDAR_TODAY_RING,
                                        )}
                                    >
                                        {text.dayNumber(cell.day)}
                                    </span>
                                );
                                return (
                                    <div
                                        key={cell.day}
                                        role="gridcell"
                                        data-slot="calendar-view-day"
                                        data-day={cell.day}
                                        data-today={cell.day === today ? '' : undefined}
                                        data-outside={cell.outside ? '' : undefined}
                                        aria-current={cell.day === today ? 'date' : undefined}
                                        aria-label={dayName(cell.day, cell.all.length)}
                                        tabIndex={isActive ? 0 : -1}
                                        className={cn(
                                            CALENDAR_DAY,
                                            col === 0 && !weekNumbers && CALENDAR_DAY_FIRST,
                                        )}
                                        aria-describedby={describedBy(cell.day, 'cell')}
                                        onFocus={() => setActive(cell.day)}
                                        onClick={
                                            onDayOpen
                                                ? (event) => {
                                                      if (
                                                          calendarCellGround(
                                                              event.currentTarget,
                                                              event.target,
                                                          )
                                                      ) {
                                                          onDayOpen(cell.day);
                                                      }
                                                  }
                                                : undefined
                                        }
                                    >
                                        {hasHeader ? (
                                            <div className={CALENDAR_DAY_HEAD}>
                                                {number}
                                                <span
                                                    id={headId(cell.day, 'cell')}
                                                    data-slot="calendar-view-day-header"
                                                    data-kind="cell"
                                                    aria-hidden="true"
                                                    className={CALENDAR_DAY_HEADER}
                                                >
                                                    {headerOf(cell.day, 'cell', cell.outside)}
                                                </span>
                                            </div>
                                        ) : (
                                            number
                                        )}
                                        {cell.rows.map((item) => (
                                            <EventButton
                                                key={String(item.event.id)}
                                                kind={item.kind}
                                                event={item.event}
                                                view="month"
                                                day={cell.day}
                                                content={eventContent}
                                                href={hrefOf(item.event)}
                                                onNavigate={navigate}
                                                name={eventName(item.event, cell.day)}
                                                time={
                                                    item.kind !== 'timed'
                                                        ? ''
                                                        : item.lanes !== 1
                                                          ? calendarEventTime(
                                                                item.event,
                                                                text,
                                                                allDay,
                                                            )
                                                          : text.time(item.event.start)
                                                }
                                                lanes={item.lanes}
                                                tabIndex={isActive ? 0 : -1}
                                                row={item.row}
                                                starts={item.starts}
                                                ends={item.ends}
                                                joinsBefore={item.joinsBefore}
                                                joinsAfter={item.joinsAfter}
                                                lead={item.lead}
                                                reach={item.reach}
                                                onOpen={openEvent}
                                            />
                                        ))}
                                        {cell.moreRow !== null ? (
                                            <PopoverPanel
                                                className={CALENDAR_MORE_PANEL}
                                                open={openMore === cell.day}
                                                onOpenChange={(open) =>
                                                    setOpenMore((current) =>
                                                        open
                                                            ? cell.day
                                                            : current === cell.day
                                                              ? null
                                                              : current,
                                                    )
                                                }
                                                trigger={
                                                    <button
                                                        type="button"
                                                        data-slot="calendar-view-more"
                                                        aria-label={formatLabel(
                                                            labels.calendarViewMoreName,
                                                            {
                                                                count: cell.hidden,
                                                                day: text.dayName(cell.day),
                                                            },
                                                        )}
                                                        tabIndex={isActive ? 0 : -1}
                                                        className={CALENDAR_MORE}
                                                        style={{
                                                            gridRow: String(cell.moreRow + 2),
                                                        }}
                                                    >
                                                        {formatLabel(labels.calendarViewMore, {
                                                            count: cell.hidden,
                                                        })}
                                                    </button>
                                                }
                                                panel={
                                                    <>
                                                        <p
                                                            className={CALENDAR_MORE_HEADING}
                                                            aria-describedby={describedBy(
                                                                cell.day,
                                                                'heading',
                                                            )}
                                                        >
                                                            {text.dayName(cell.day)}
                                                        </p>
                                                        {hasHeader ? (
                                                            <div
                                                                id={headId(cell.day, 'heading')}
                                                                data-slot="calendar-view-day-header"
                                                                data-kind="heading"
                                                                aria-hidden="true"
                                                                className={cn(
                                                                    CALENDAR_HEADING_HEADER,
                                                                    CALENDAR_MORE_HEADER,
                                                                )}
                                                            >
                                                                {headerOf(
                                                                    cell.day,
                                                                    'heading',
                                                                    cell.outside,
                                                                )}
                                                            </div>
                                                        ) : null}
                                                        <ul className={CALENDAR_MORE_LIST}>
                                                            {cell.all.map((item) => (
                                                                <li key={String(item.id)}>
                                                                    <ListRow
                                                                        event={item}
                                                                        day={cell.day}
                                                                        content={eventContent}
                                                                        href={hrefOf(item)}
                                                                        onNavigate={navigate}
                                                                        onClose={closeMore}
                                                                        name={eventName(
                                                                            item,
                                                                            cell.day,
                                                                        )}
                                                                        text={text}
                                                                        allDay={allDay}
                                                                        onOpen={openFromList}
                                                                    />
                                                                </li>
                                                            ))}
                                                        </ul>
                                                    </>
                                                }
                                            />
                                        ) : null}
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
            ) : hoursView && week ? (
                <div className={CALENDAR_BOX} onFocus={trackFocus} onBlur={trackBlur}>
                    <div
                        ref={hoursScroller}
                        className={CALENDAR_WEEK_SCROLL}
                        style={hourHeightStyle(perHour)}
                        onScroll={(event) => {
                            const of = event.currentTarget;
                            hoursScrolled.current = { of, top: of.scrollTop };
                        }}
                    >
                        <div aria-hidden="true" className={CALENDAR_HOURS}>
                            <div
                                className={CALENDAR_HOURS_HEAD}
                                style={{ height: hoursHeadHeight(lanes) }}
                            >
                                {allDay}
                            </div>
                            {hourList.map((hour, i) => (
                                <div
                                    key={hour}
                                    className={cn(
                                        CALENDAR_HOUR,
                                        tallHours && CALENDAR_HOUR_TALL,
                                        i === 0 && CALENDAR_HOUR_FIRST,
                                    )}
                                >
                                    {hour}
                                </div>
                            ))}
                        </div>
                        <div
                            ref={gridRef}
                            role="grid"
                            data-slot="calendar-view-grid"
                            aria-label={title}
                            className={CALENDAR_WEEK_GRID}
                            style={daysStyle}
                            onKeyDown={onGridKeyDown}
                            onKeyUp={onGridKeyUp}
                            onBlur={onCarryBlur}
                        >
                            <div role="row" className="contents">
                                {week.days.map((day, col) => {
                                    const isActive = day === activeDay;
                                    const blocks = hourBlocks(col);
                                    return (
                                        <div
                                            key={day}
                                            role="gridcell"
                                            data-slot="calendar-view-day"
                                            data-day={day}
                                            data-today={day === today ? '' : undefined}
                                            aria-current={day === today ? 'date' : undefined}
                                            aria-label={dayName(
                                                day,
                                                week.cells[col]!.all.length + blocks.length,
                                            )}
                                            tabIndex={isActive ? 0 : -1}
                                            className={CALENDAR_COLUMN}
                                            style={{ gridRow: '1', gridColumn: String(col + 1) }}
                                            aria-describedby={describedBy(day, 'column')}
                                            onFocus={() => setActive(day)}
                                        >
                                            <div className={CALENDAR_COLUMN_HEAD}>
                                                <div
                                                    aria-hidden="true"
                                                    className={cn(
                                                        CALENDAR_COLUMN_DAY,
                                                        hasHeader && CALENDAR_COLUMN_DAY_TWO,
                                                    )}
                                                >
                                                    {text.weekday(day)}
                                                    <b
                                                        className={cn(
                                                            CALENDAR_COLUMN_NUMBER,
                                                            day === today && CALENDAR_TODAY_RING,
                                                        )}
                                                    >
                                                        {text.dayNumber(day)}
                                                    </b>
                                                    {hasHeader ? (
                                                        <span
                                                            id={headId(day, 'column')}
                                                            data-slot="calendar-view-day-header"
                                                            data-kind="column"
                                                            aria-hidden="true"
                                                            className={CALENDAR_COLUMN_HEADER}
                                                        >
                                                            {headerOf(day, 'column')}
                                                        </span>
                                                    ) : null}
                                                </div>
                                                <div
                                                    className={CALENDAR_ALL_DAY}
                                                    style={{
                                                        height: allDayRowHeight(lanes),
                                                        gridTemplateRows: allDayRowTracks(lanes),
                                                    }}
                                                >
                                                    {week.cells[col]!.rows.map((item) => (
                                                        <EventButton
                                                            key={String(item.event.id)}
                                                            kind="bar"
                                                            event={item.event}
                                                            view={view}
                                                            day={day}
                                                            content={eventContent}
                                                            href={hrefOf(item.event)}
                                                            onNavigate={navigate}
                                                            name={eventName(item.event, day)}
                                                            tabIndex={isActive ? 0 : -1}
                                                            row={item.row}
                                                            rowBase={1}
                                                            starts={item.starts}
                                                            ends={item.ends}
                                                            joinsBefore={item.joinsBefore}
                                                            joinsAfter={item.joinsAfter}
                                                            lead={item.lead}
                                                            reach={item.reach}
                                                            titled={item.reach === 1}
                                                            onOpen={openEvent}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                            <div
                                                ref={(element) => {
                                                    if (element) bodies.current.set(day, element);
                                                    else bodies.current.delete(day);
                                                }}
                                                className={cn(
                                                    CALENDAR_HOURS_BODY,
                                                    tallHours && CALENDAR_HOURS_BODY_TALL,
                                                )}
                                                style={{ height: `${hoursPx}px` }}
                                                onPointerDown={(event) => pressHours(event, day)}
                                                onClick={(event) => clickHours(event, day)}
                                            >
                                                {tallHours
                                                    ? blocks.map((block) => {
                                                          const box = blockBox(
                                                              block.top,
                                                              block.height,
                                                          );
                                                          return (
                                                              <span
                                                                  key={`plate-${block.event.id}`}
                                                                  aria-hidden="true"
                                                                  data-slot="calendar-view-plate"
                                                                  className={CALENDAR_PLATE}
                                                                  style={blockPlace(
                                                                      box.top,
                                                                      box.height,
                                                                      block.column,
                                                                      block.columns,
                                                                  )}
                                                              />
                                                          );
                                                      })
                                                    : null}
                                                {blocks.map((block) => {
                                                    const box = blockBox(block.top, block.height);
                                                    return (
                                                        <EventButton
                                                            key={String(block.event.id)}
                                                            kind="block"
                                                            event={block.event}
                                                            blockLines={threeLines ? 3 : 1}
                                                            view={view}
                                                            day={day}
                                                            content={eventContent}
                                                            href={hrefOf(block.event)}
                                                            onNavigate={navigate}
                                                            name={eventName(block.event, day)}
                                                            time={
                                                                carry !== null &&
                                                                carry.id === String(block.event.id)
                                                                    ? carryTime
                                                                    : calendarEventTime(
                                                                          block.event,
                                                                          text,
                                                                          allDay,
                                                                      )
                                                            }
                                                            tabIndex={isActive ? 0 : -1}
                                                            starts={!block.startsBefore}
                                                            ends={!block.endsAfter}
                                                            top={box.top}
                                                            height={box.height}
                                                            column={block.column}
                                                            columns={block.columns}
                                                            editable={editableBlock(block)}
                                                            ghost={
                                                                proposal !== null &&
                                                                proposal.id ===
                                                                    String(block.event.id) &&
                                                                editableBlock(block)
                                                            }
                                                            active={
                                                                activeEvent ===
                                                                String(block.event.id)
                                                            }
                                                            onPress={pressBlock}
                                                            onActivate={activate}
                                                            lifted={
                                                                carry !== null &&
                                                                carry.id === String(block.event.id)
                                                            }
                                                            describedBy={
                                                                editableBlock(block)
                                                                    ? instructionsId
                                                                    : undefined
                                                            }
                                                            onOpen={openEvent}
                                                        />
                                                    );
                                                })}
                                                {mark !== null && mark.day === day ? (
                                                    <CalendarMark
                                                        time={markTime}
                                                        label={labels.calendarViewNewEvent}
                                                        top={
                                                            blockBox(
                                                                mark.start,
                                                                mark.end - mark.start,
                                                            ).top
                                                        }
                                                        height={
                                                            blockBox(
                                                                mark.start,
                                                                mark.end - mark.start,
                                                            ).height
                                                        }
                                                    />
                                                ) : null}
                                                {proposal !== null &&
                                                proposal.day === day &&
                                                copyBox &&
                                                copyTone ? (
                                                    <div
                                                        aria-hidden="true"
                                                        data-slot="calendar-view-copy"
                                                        className={cn(
                                                            CALENDAR_COPY,
                                                            CALENDAR_LIFTED,
                                                        )}
                                                        style={{
                                                            top: `${copyBox.top}px`,
                                                            height: `${copyBox.height}px`,
                                                        }}
                                                    >
                                                        <div
                                                            ref={fillCopy}
                                                            className={cn(
                                                                CALENDAR_BLOCK,
                                                                copyTone.wash,
                                                                copyFound!.block.event.state ===
                                                                    'tentative' &&
                                                                    CALENDAR_TENTATIVE,
                                                                CALENDAR_EDGE,
                                                                CALENDAR_COPY_BLOCK,
                                                            )}
                                                            style={copyTone.style as CSSProperties}
                                                        />
                                                    </div>
                                                ) : null}
                                                {nowTop !== null && day === today ? (
                                                    <span
                                                        aria-hidden="true"
                                                        data-slot="calendar-view-now"
                                                        className={CALENDAR_NOW}
                                                        style={{ top: `${nowTop}px` }}
                                                    >
                                                        <span className={CALENDAR_NOW_DOT} />
                                                    </span>
                                                ) : null}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                            <div
                                aria-hidden="true"
                                className={CALENDAR_RUN_ON_LAYER}
                                style={{ gridRow: '1', gridColumn: '1 / -1' }}
                            >
                                {week.cells.flatMap((cell, col) =>
                                    cell.rows
                                        .filter((r) => r.kind === 'bar' && r.lead && r.reach > 1)
                                        .map((r) => {
                                            const tone = toneParts(r.event.tone);
                                            return (
                                                <span
                                                    key={`${String(r.event.id)} ${col}`}
                                                    data-slot="calendar-view-run-on"
                                                    className={cn(
                                                        CALENDAR_RUN_ON_TITLE,
                                                        toneInk(tone.wash),
                                                    )}
                                                    style={
                                                        {
                                                            ...tone.style,
                                                            ...runOnBox(col, r.reach, r.row),
                                                        } as CSSProperties
                                                    }
                                                >
                                                    {eventContent === undefined
                                                        ? r.event.title
                                                        : (contentOf(eventContent, {
                                                              event: r.event,
                                                              view,
                                                              day: week.days[col]!,
                                                              kind: 'bar',
                                                          }) ?? r.event.title)}
                                                </span>
                                            );
                                        }),
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            ) : view === 'agenda' ? (
                <div className={CALENDAR_AGENDA} onFocus={trackFocus} onBlur={trackBlur}>
                    {agenda.length === 0 ? (
                        <EmptyState
                            title={labels.calendarViewEmptyTitle}
                            titleAs={SubHeading}
                            description={emptyText}
                        />
                    ) : null}
                    {agenda.map((entry) => (
                        <section
                            key={entry.day}
                            data-slot="calendar-view-agenda-day"
                            data-day={entry.day}
                        >
                            <SubHeading
                                className={agendaDayClass(
                                    describedBy(entry.day, 'heading') !== undefined,
                                )}
                                aria-describedby={describedBy(entry.day, 'heading')}
                            >
                                {text.dayName(entry.day)}
                                {entry.day === today ? (
                                    <Badge tone="neutral">{labels.calendarViewTodayLabel}</Badge>
                                ) : null}
                            </SubHeading>
                            {hasHeader ? (
                                <div
                                    id={headId(entry.day, 'heading')}
                                    data-slot="calendar-view-day-header"
                                    data-kind="heading"
                                    aria-hidden="true"
                                    className={CALENDAR_HEADING_HEADER}
                                >
                                    {headerOf(entry.day, 'heading')}
                                </div>
                            ) : null}
                            <ol className={CALENDAR_AGENDA_LIST}>
                                {entry.pieces.map((piece) => {
                                    const { event } = piece;
                                    const tone = toneParts(event.tone);
                                    const href = hrefOf(event);
                                    const link =
                                        href === undefined
                                            ? null
                                            : linkDoor(href, { onNavigate, pathOnly: true });
                                    const Root = link === null ? 'button' : link.as;
                                    return (
                                        <li key={String(event.id)}>
                                            <Root
                                                {...(link === null
                                                    ? { type: 'button' }
                                                    : link.props)}
                                                onClick={(press: MouseEvent<HTMLElement>) => {
                                                    if (link === null) openEvent(event);
                                                    else link.follow(press);
                                                }}
                                                data-slot="calendar-view-event"
                                                data-kind="agenda"
                                                data-tone={tone.name}
                                                data-event={String(event.id)}
                                                aria-label={eventName(event, entry.day, piece)}
                                                className={CALENDAR_AGENDA_ROW}
                                            >
                                                <span className={CALENDAR_AGENDA_TIME}>
                                                    {calendarPieceTime(piece, text, allDay)}
                                                </span>
                                                <span
                                                    className={cn(CALENDAR_AGENDA_DOT, tone.dot)}
                                                    style={
                                                        ownsStyle(tone.name)
                                                            ? (tone.style as CSSProperties)
                                                            : undefined
                                                    }
                                                />
                                                <span className={CALENDAR_LABEL}>
                                                    {eventContent === undefined
                                                        ? event.title
                                                        : (contentOf(eventContent, {
                                                              event,
                                                              view: 'agenda',
                                                              day: entry.day,
                                                              kind: 'agenda',
                                                          }) ?? event.title)}
                                                </span>
                                                {eventStatus === undefined ? null : (
                                                    <span>{statusOf(event)}</span>
                                                )}
                                                {event.detail ? (
                                                    <span className={CALENDAR_AGENDA_DETAIL}>
                                                        {event.detail}
                                                    </span>
                                                ) : null}
                                            </Root>
                                        </li>
                                    );
                                })}
                            </ol>
                        </section>
                    ))}
                </div>
            ) : null}

            {carry !== null ? (
                <CalendarHint
                    labels={{
                        move: labels.sortableListHintMove,
                        day: labels.calendarViewHintDay,
                        end: labels.calendarViewHintEnd,
                        drop: labels.sortableListHintDrop,
                        cancel: labels.sortableListHintCancel,
                        space: labels.sortableListKeySpace,
                    }}
                />
            ) : null}
            {editable && hoursView && !wall ? (
                <span id={instructionsId} className={CALENDAR_STATUS}>
                    {labels.calendarViewInstructions}
                </span>
            ) : null}
            {wall ? null : (
                <span
                    data-slot="calendar-view-status"
                    role="status"
                    aria-live="polite"
                    className={CALENDAR_STATUS}
                >
                    {status}
                </span>
            )}
        </div>
    );
}
