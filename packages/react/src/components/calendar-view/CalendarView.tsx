import {
    addDays,
    calendarAgenda,
    calendarEventName,
    calendarEventTime,
    calendarLocale,
    calendarMonth,
    calendarRange,
    calendarStep,
    calendarText,
    calendarWeek,
    formatLabel,
    isoWeek,
    zonedDay,
    zonedMinutes,
    type CalendarText,
    type WeekStart,
} from '@noix-dev/brix-core';
import {
    memo,
    useCallback,
    useEffect,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type CSSProperties,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { Badge } from '../badge';
import { Button } from '../button';
import { resolveWeekStart } from '../date-picker/CalendarPanel';
import { useDateDefaults } from '../date-picker/dateDefaults';
import { EmptyState } from '../empty-state';
import { ChevronLeftIcon, ChevronRightIcon } from '../icon';
import { PopoverPanel } from '../popover-panel';
import { SegmentedChoice } from '../segmented-choice';
import type { CalendarEvent, CalendarRange, CalendarViewName } from './calendarEvent';
import {
    CALENDAR_AGENDA,
    CALENDAR_AGENDA_DAY,
    CALENDAR_AGENDA_DOT,
    CALENDAR_AGENDA_LIST,
    CALENDAR_AGENDA_ROW,
    CALENDAR_AGENDA_TIME,
    CALENDAR_ALL_DAY,
    CALENDAR_BAR,
    CALENDAR_BAR_FROM,
    CALENDAR_BAR_JOIN_AFTER,
    CALENDAR_BAR_JOIN_BEFORE,
    CALENDAR_BAR_ON,
    CALENDAR_BLOCK,
    CALENDAR_BLOCK_TIME,
    CALENDAR_BLOCK_TITLE,
    CALENDAR_BOX,
    CALENDAR_COLUMN,
    CALENDAR_COLUMN_DAY,
    CALENDAR_COLUMN_HEAD,
    CALENDAR_COLUMN_NUMBER,
    CALENDAR_COLUMNS,
    CALENDAR_COLUMNS_WEEKS,
    CALENDAR_DAY,
    CALENDAR_DAY_FIRST,
    CALENDAR_DAY_NUMBER,
    CALENDAR_DAY_NUMBER_OUTSIDE,
    CALENDAR_DOT,
    CALENDAR_EDGE,
    CALENDAR_HEAD,
    CALENDAR_HEAD_CELL,
    CALENDAR_HOUR,
    CALENDAR_HOURS,
    CALENDAR_HOURS_BODY,
    CALENDAR_HOURS_HEAD,
    CALENDAR_LABEL,
    CALENDAR_MORE,
    CALENDAR_MORE_HEADING,
    CALENDAR_MORE_LIST,
    CALENDAR_MORE_PANEL,
    CALENDAR_NOW,
    CALENDAR_NOW_DOT,
    CALENDAR_ROOT,
    CALENDAR_ROW,
    CALENDAR_STATUS,
    CALENDAR_SWITCH,
    CALENDAR_TIME,
    CALENDAR_TITLE,
    CALENDAR_TITLE_WEEK,
    CALENDAR_TODAY_RING,
    CALENDAR_TOOLBAR,
    CALENDAR_WEEK,
    CALENDAR_WEEK_GRID,
    CALENDAR_WEEK_NUMBER,
    CALENDAR_WEEK_SCROLL,
    toneParts,
} from './calendarClasses';

type Heading = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

export type CalendarViewProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** The caller's events, in any order; equal starts keep the order given. */
    events: CalendarEvent[];
    /** The view. Give it and the caller owns it; the month when neither it nor `defaultView` is given. */
    view?: CalendarViewName;
    /** The view to start on while the component keeps its own. */
    defaultView?: CalendarViewName;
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
    /** The first column of a week; the language's own when not given. */
    weekStart?: WeekStart;
    /** Draws ISO week numbers in the month and beside a week's title. */
    weekNumbers?: boolean;
    /** The week's first and last hour, 0 to 24. Events outside are clamped to the edge. */
    hours?: [number, number];
    /** The instant that is now, for tests and demos; the clock when not given. */
    now?: number | string;
    /** The level of the range title; day headings are one level below. */
    titleAs?: Heading;
    /** Called when the reader presses an event, or Enter or Space on it. */
    onEventOpen?: (event: CalendarEvent) => void;
    /** Called with a day on Enter; the day takes Enter only when this is given. */
    onDayOpen?: (day: string) => void;
    /** The end of an agenda row: a node, or a function of the event. */
    eventStatus?: ReactNode | ((scope: { event: CalendarEvent }) => ReactNode);
};

type EventButtonProps = {
    kind: 'timed' | 'bar' | 'block';
    event: CalendarEvent;
    name: string;
    time?: string;
    tabIndex: number;
    row?: number;
    rowBase?: number;
    starts?: boolean;
    ends?: boolean;
    joinsBefore?: boolean;
    joinsAfter?: boolean;
    lead?: boolean;
    top?: number;
    height?: number;
    column?: number;
    columns?: number;
    onOpen: (event: CalendarEvent) => void;
};

function onEventKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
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
 * One event as the month and the week draw it: a timed row, a day's piece of a bar, or a block of
 * the week's hours. Every prop is a plain value, the caller's own event object or a stable
 * callback, so `memo` leaves it alone when another event changes.
 */
const EventButton = memo(function EventButton({
    kind,
    event,
    name,
    time = '',
    tabIndex,
    row = 0,
    rowBase = 2,
    starts = true,
    ends = true,
    joinsBefore = false,
    joinsAfter = false,
    lead = true,
    top = 0,
    height = 0,
    column = 0,
    columns = 1,
    onOpen,
}: EventButtonProps) {
    const tone = toneParts(event.tone);
    const classes =
        kind === 'timed'
            ? CALENDAR_ROW
            : cn(
                  kind === 'bar' ? CALENDAR_BAR : CALENDAR_BLOCK,
                  tone.wash,
                  starts && CALENDAR_EDGE,
                  kind === 'bar' && !starts && CALENDAR_BAR_FROM,
                  kind === 'bar' && !ends && CALENDAR_BAR_ON,
                  kind === 'bar' && joinsBefore && CALENDAR_BAR_JOIN_BEFORE,
                  kind === 'bar' && joinsAfter && CALENDAR_BAR_JOIN_AFTER,
              );
    const own = kind === 'timed' ? {} : tone.style;
    const share = `(100% - 6px) / ${columns}`;
    const style =
        kind === 'block'
            ? {
                  ...own,
                  top: `${top}px`,
                  height: `${height}px`,
                  insetInlineStart: `calc(3px + ${share} * ${column})`,
                  width: `calc(${share})`,
              }
            : { ...own, gridRow: String(row + rowBase) };
    return (
        <button
            type="button"
            data-slot="calendar-view-event"
            data-kind={kind}
            data-tone={tone.name}
            data-event={String(event.id)}
            aria-label={name}
            tabIndex={tabIndex}
            className={classes}
            style={style as CSSProperties}
            onClick={() => onOpen(event)}
            onKeyDown={onEventKeyDown}
        >
            {kind === 'timed' ? (
                <>
                    <span
                        className={cn(CALENDAR_DOT, tone.dot)}
                        style={tone.name === 'custom' ? (tone.style as CSSProperties) : undefined}
                    />
                    <span className={CALENDAR_TIME}>{time}</span>
                    <span className={CALENDAR_LABEL}>{event.title}</span>
                </>
            ) : kind === 'bar' ? (
                <span className={CALENDAR_LABEL}>{lead ? event.title : ''}</span>
            ) : (
                <>
                    <span className={CALENDAR_BLOCK_TITLE}>{event.title}</span>
                    <span className={CALENDAR_BLOCK_TIME}>{time}</span>
                </>
            )}
        </button>
    );
});

function toMs(now: number | string | undefined, clock: number): number {
    if (now === undefined) return clock;
    return typeof now === 'number' ? now : new Date(now).getTime();
}

function isRtl(element: HTMLElement): boolean {
    return element.closest('[dir]')?.getAttribute('dir') === 'rtl';
}

/** A list row of a crowded day's panel: the event's dot, its time and its title. */
function ListRow({
    event,
    name,
    text,
    allDay,
    onOpen,
}: {
    event: CalendarEvent;
    name: string;
    text: CalendarText;
    allDay: string;
    onOpen: (event: CalendarEvent) => void;
}) {
    const tone = toneParts(event.tone);
    return (
        <button
            type="button"
            data-slot="calendar-view-event"
            data-kind="timed"
            data-tone={tone.name}
            data-event={String(event.id)}
            aria-label={name}
            className={cn(CALENDAR_ROW, 'w-full')}
            onClick={() => onOpen(event)}
        >
            <span
                className={cn(CALENDAR_DOT, tone.dot)}
                style={tone.name === 'custom' ? (tone.style as CSSProperties) : undefined}
            />
            <span className={CALENDAR_TIME}>{calendarEventTime(event, text, allDay)}</span>
            <span className={CALENDAR_LABEL}>{event.title}</span>
        </button>
    );
}

/**
 * A read-only display of the caller's events: a month grid, a week of hours, or an agenda of the
 * week's days. The range is the caller's: `date` (any day in it) and `view` follow the fixed prop
 * translation, Today, Previous, Next and the view switch ask for a new one, and `onRangeChange`
 * reports the first and last day on mount and whenever either changes. Creating or moving events
 * is not offered.
 *
 * ONE zone decides every day: `timeZone`, else the date defaults' zone, else the runtime's own.
 * An event's instants are read in it, today is the day `now` falls on in it, and an event that
 * ends after midnight there covers the next day as well (a timed event over two days is a bar). An
 * end is exclusive, so an event that ends at midnight stays on its day; an event with no end lasts
 * 30 minutes for layout and prints its start alone, and so does one whose end is not after its
 * start. ONE language writes every heading, weekday, date and time: `locale`, else the date
 * defaults', else the document's `lang`, else the runtime's default. The week starts where that
 * language starts it unless `weekStart` says otherwise. Words come from the label contract.
 *
 * Today and the now line follow the clock: without `now`, the clock is read again every minute
 * while the view is mounted. Nothing is read before the view is mounted on a server, and nothing
 * is promised there.
 *
 * Month and week are one `grid` with a single tab stop, the active day: today when it is in the
 * range, else the month's first day (the week's first day). The arrow keys move a day, Up and Down
 * a week (in the month; in the week they do nothing), Home and End to the week's ends, Ctrl+Home
 * and Ctrl+End to the range's ends, PageUp and PageDown a range back or on (asking for `date`), and
 * Enter calls `onDayOpen` when it is given. Left and right follow the reading direction. Tab from
 * the active day walks its events, all-day first, then "+n more", then leaves; only the active
 * day's events are in the sequence. Escape on an event returns to its day. A month cell draws
 * three rows; a crowded day draws two and "+n more", which opens the day's whole list in a panel
 * and takes the focus back when it closes. A title is written as text, never as markup.
 *
 * The agenda is no grid: a heading per day that has events (one level below `titleAs`) and a list
 * of buttons, with `eventStatus` at the end of each row, or the empty state. A consumer's `ref`
 * and props land on the root.
 */
export function CalendarView({
    events,
    view: viewProp,
    defaultView = 'month',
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
    now,
    titleAs = 'h2',
    onEventOpen,
    onDayOpen,
    eventStatus,
    className,
    ...rest
}: CalendarViewProps) {
    const labels = useUiLabels();
    const defaults = useDateDefaults();

    // --- the clock -------------------------------------------------------------------------
    const [clock, setClock] = useState(() => Date.now());
    useEffect(() => {
        const ticking = setInterval(() => setClock(Date.now()), 60_000);
        return () => clearInterval(ticking);
    }, []);
    const nowMs = toMs(now, clock);

    // --- language, zone and week start ----------------------------------------------------------
    const zone = timeZone ?? defaults.timeZone;
    const locale = calendarLocale(
        localeProp ??
            defaults.locale ??
            (typeof document !== 'undefined' ? document.documentElement.lang : undefined),
    );
    // The date defaults' week start is not read: its built-in Monday cannot be told apart from a
    // setting, and the calendar's own default is the language's week.
    const weekStartDay = resolveWeekStart(weekStart ?? 'locale', locale);
    const text = calendarText(locale, zone);
    const today = zonedDay(nowMs, zone);

    // --- the models ------------------------------------------------------------------------------
    const [status, setStatus] = useState('');
    const pending = useRef(false);
    const say = useCallback((words: string) => {
        // A message equal to the last takes or loses a zero-width mark, so it is said again.
        setStatus((last) => (last === words ? `${words}\u200B` : words));
    }, []);

    const [view, setView] = useControllableState<CalendarViewName>({
        value: viewProp,
        defaultValue: defaultView,
        onChange: onViewChange,
    });
    const [date, setDate] = useControllableState<string>({
        value: dateProp,
        defaultValue: defaultDate ?? today,
        onChange: onDateChange,
    });
    const [sayAgain, setSayAgain] = useState(0);
    const askView = (next: string) => {
        pending.current = true;
        setSayAgain((n) => n + 1);
        setView(next as CalendarViewName);
    };
    const askDate = (next: string) => {
        pending.current = true;
        setSayAgain((n) => n + 1);
        setDate(next);
    };

    const range = calendarRange(view, date, weekStartDay);
    const title = text.title(view, date, weekStartDay);

    const latestRange = useRef(onRangeChange);
    useEffect(() => {
        latestRange.current = onRangeChange;
    });
    useEffect(() => {
        latestRange.current?.({ view, start: range.start, end: range.end });
    }, [view, range.start, range.end]);

    const shownTitle = useRef<string | null>(null);
    useEffect(() => {
        const first = shownTitle.current === null;
        const changed = shownTitle.current !== title;
        shownTitle.current = title;
        if (pending.current) {
            pending.current = false;
            say(title);
        } else if (!first && changed) {
            say(title);
        }
    }, [title, sayAgain, say]);

    // --- the active day --------------------------------------------------------------------------
    const inRange = (day: string) => day >= range.start && day <= range.end;
    const startDay = (): string => {
        if (inRange(today)) return today;
        return view === 'month' ? `${date.slice(0, 7)}-01` : range.start;
    };
    const [activeOwn, setActive] = useState<string>(startDay);
    const activeDay = inRange(activeOwn) ? activeOwn : startDay();

    const gridRef = useRef<HTMLDivElement>(null);
    const [focusWanted, setFocusWanted] = useState(0);
    useEffect(() => {
        if (focusWanted === 0) return;
        gridRef.current
            ?.querySelector<HTMLElement>(`[role="gridcell"][data-day="${activeDay}"]`)
            ?.focus();
    }, [focusWanted, activeDay]);

    const moveTo = (day: string) => {
        setActive(day);
        if (!inRange(day)) askDate(day);
        setFocusWanted((n) => n + 1);
    };

    const onGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const target = event.target as HTMLElement;
        if (target.getAttribute('role') !== 'gridcell') return;
        const day = target.getAttribute('data-day')!;
        const back = isRtl(target) ? 1 : -1;
        const weekFirst = addDays(
            day,
            -((new Date(`${day}T00:00:00Z`).getUTCDay() - weekStartDay + 7) % 7),
        );
        let next: string | null = null;
        switch (event.key) {
            case 'ArrowLeft':
                next = addDays(day, back);
                break;
            case 'ArrowRight':
                next = addDays(day, -back);
                break;
            case 'ArrowUp':
                if (view === 'month') next = addDays(day, -7);
                else event.preventDefault();
                break;
            case 'ArrowDown':
                if (view === 'month') next = addDays(day, 7);
                else event.preventDefault();
                break;
            case 'Home':
                next = event.ctrlKey ? range.start : weekFirst;
                break;
            case 'End':
                next = event.ctrlKey ? range.end : addDays(weekFirst, 6);
                break;
            case 'PageUp':
                next = calendarStep(view, day, -1);
                break;
            case 'PageDown':
                next = calendarStep(view, day, 1);
                break;
            case 'Enter':
                if (!event.repeat && onDayOpen) {
                    event.preventDefault();
                    onDayOpen(day);
                }
                return;
            default:
                return;
        }
        if (next === null) return;
        event.preventDefault();
        moveTo(next);
    };

    // --- the toolbar -------------------------------------------------------------------------------
    const goToday = () => {
        setActive(today);
        if (date === today) {
            // Nothing to move: the range is drawn already, and the reader still hears where it is.
            say(title);
            return;
        }
        askDate(today);
    };
    const goBy = (n: number) => askDate(calendarStep(view, date, n));

    const previousLabel =
        view === 'month' ? labels.calendarViewPreviousMonth : labels.calendarViewPreviousWeek;
    const nextLabel = view === 'month' ? labels.calendarViewNextMonth : labels.calendarViewNextWeek;
    const viewOptions = [
        { value: 'month', label: labels.calendarViewMonth },
        { value: 'week', label: labels.calendarViewWeek },
        { value: 'agenda', label: labels.calendarViewAgenda },
    ];

    // --- names -------------------------------------------------------------------------------------
    const allDay = labels.calendarViewAllDay;
    const eventName = (event: CalendarEvent) => calendarEventName(event, text, allDay);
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

    // --- the views -----------------------------------------------------------------------------------
    const month = view === 'month' ? calendarMonth(date, weekStartDay, events, zone) : [];
    const week = view === 'week' ? calendarWeek(date, weekStartDay, events, zone) : null;
    const agenda = view === 'agenda' ? calendarAgenda(date, weekStartDay, events, zone) : [];

    const firstHour = Math.max(0, Math.min(23, Math.floor(hours[0])));
    const lastHour = Math.max(firstHour + 1, Math.min(24, Math.ceil(hours[1])));
    const hourList = Array.from({ length: lastHour - firstHour }, (_, i) =>
        text.hour(firstHour + i),
    );
    const hourPx = (minutes: number) => {
        const from = firstHour * 60;
        const to = lastHour * 60;
        return Math.round(((Math.max(from, Math.min(to, minutes)) - from) * 40) / 60);
    };
    const allDayHeight = Math.max(26, (week?.lanes ?? 0) * 20 + 6);
    let nowTop: number | null = null;
    if (week && week.days.includes(today)) {
        const minutes = zonedMinutes(nowMs, zone);
        if (minutes >= firstHour * 60 && minutes <= lastHour * 60) nowTop = hourPx(minutes);
    }
    const Title = titleAs;
    const SubHeading = `h${Math.min(6, Number(titleAs.slice(1)) + 1)}` as Heading;

    // --- the "+n more" panels ---------------------------------------------------------------------------
    const [openMore, setOpenMore] = useState<string | null>(null);
    const openFromList = useCallback((event: CalendarEvent) => {
        setOpenMore(null);
        latestOpen.current?.(event);
    }, []);

    const emptyText = formatLabel(labels.calendarViewEmptyText, {
        start: text.day(range.start),
        end: text.day(range.end),
    });

    const statusOf = (event: CalendarEvent): ReactNode =>
        typeof eventStatus === 'function' ? eventStatus({ event }) : eventStatus;

    return (
        <div
            {...rest}
            data-slot="calendar-view"
            data-view={view}
            className={cn(CALENDAR_ROOT, className)}
        >
            <div data-slot="calendar-view-toolbar" className={CALENDAR_TOOLBAR}>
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
                {weekNumbers && view !== 'month' ? (
                    <span className={CALENDAR_TITLE_WEEK}>
                        {formatLabel(labels.calendarViewWeekNumber, {
                            n: isoWeek(addDays(range.start, 3)),
                        })}
                    </span>
                ) : null}
                <SegmentedChoice
                    className={CALENDAR_SWITCH}
                    value={view}
                    options={viewOptions}
                    groupLabel={labels.calendarViewViews}
                    testidPrefix="calendar-view-switch"
                    onValueChange={askView}
                />
            </div>

            {view === 'month' ? (
                <div
                    ref={gridRef}
                    role="grid"
                    data-slot="calendar-view-grid"
                    aria-label={title}
                    className={CALENDAR_BOX}
                    onKeyDown={onGridKeyDown}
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
                            className={cn(
                                weekNumbers ? CALENDAR_COLUMNS_WEEKS : CALENDAR_COLUMNS,
                                CALENDAR_WEEK,
                            )}
                        >
                            {weekNumbers ? (
                                <span
                                    role="rowheader"
                                    data-slot="calendar-view-week-number"
                                    className={CALENDAR_WEEK_NUMBER}
                                >
                                    {isoWeek(addDays(row.days[0]!.day, 3))}
                                </span>
                            ) : null}
                            {row.days.map((cell, col) => {
                                const isActive = cell.day === activeDay;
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
                                        onFocus={(event) => {
                                            if (event.target === event.currentTarget)
                                                setActive(cell.day);
                                        }}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                CALENDAR_DAY_NUMBER,
                                                cell.outside && CALENDAR_DAY_NUMBER_OUTSIDE,
                                                cell.day === today && CALENDAR_TODAY_RING,
                                            )}
                                        >
                                            {Number(cell.day.slice(8))}
                                        </span>
                                        {cell.rows.map((item) => (
                                            <EventButton
                                                key={String(item.event.id)}
                                                kind={item.kind}
                                                event={item.event}
                                                name={eventName(item.event)}
                                                time={
                                                    item.kind === 'timed'
                                                        ? text.time(item.event.start)
                                                        : ''
                                                }
                                                tabIndex={isActive ? 0 : -1}
                                                row={item.row}
                                                starts={item.starts}
                                                ends={item.ends}
                                                joinsBefore={item.joinsBefore}
                                                joinsAfter={item.joinsAfter}
                                                lead={item.lead}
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
                                                        <p className={CALENDAR_MORE_HEADING}>
                                                            {text.dayName(cell.day)}
                                                        </p>
                                                        <ul className={CALENDAR_MORE_LIST}>
                                                            {cell.all.map((item) => (
                                                                <li key={String(item.id)}>
                                                                    <ListRow
                                                                        event={item}
                                                                        name={eventName(item)}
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
            ) : view === 'week' && week ? (
                <div className={CALENDAR_BOX}>
                    <div className={CALENDAR_WEEK_SCROLL}>
                        <div aria-hidden="true" className={CALENDAR_HOURS}>
                            <div
                                className={CALENDAR_HOURS_HEAD}
                                style={{ height: `${36 + allDayHeight}px` }}
                            >
                                {allDay}
                            </div>
                            {hourList.map((hour) => (
                                <div key={hour} className={CALENDAR_HOUR}>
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
                            onKeyDown={onGridKeyDown}
                        >
                            <div role="row" className="contents">
                                {week.days.map((day, col) => {
                                    const isActive = day === activeDay;
                                    const blocks = week.timed.filter((t) => t.day === col);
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
                                            onFocus={(event) => {
                                                if (event.target === event.currentTarget)
                                                    setActive(day);
                                            }}
                                        >
                                            <div className={CALENDAR_COLUMN_HEAD}>
                                                <div
                                                    aria-hidden="true"
                                                    className={CALENDAR_COLUMN_DAY}
                                                >
                                                    {weekdays[col]}
                                                    <b
                                                        className={cn(
                                                            CALENDAR_COLUMN_NUMBER,
                                                            day === today && CALENDAR_TODAY_RING,
                                                        )}
                                                    >
                                                        {Number(day.slice(8))}
                                                    </b>
                                                </div>
                                                <div
                                                    className={CALENDAR_ALL_DAY}
                                                    style={{
                                                        height: `${allDayHeight}px`,
                                                        gridTemplateRows: `repeat(${Math.max(1, week.lanes)}, 20px)`,
                                                    }}
                                                >
                                                    {week.cells[col]!.rows.map((item) => (
                                                        <EventButton
                                                            key={String(item.event.id)}
                                                            kind="bar"
                                                            event={item.event}
                                                            name={eventName(item.event)}
                                                            tabIndex={isActive ? 0 : -1}
                                                            row={item.row}
                                                            rowBase={1}
                                                            starts={item.starts}
                                                            ends={item.ends}
                                                            joinsBefore={item.joinsBefore}
                                                            joinsAfter={item.joinsAfter}
                                                            lead={item.lead}
                                                            onOpen={openEvent}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                            <div
                                                className={CALENDAR_HOURS_BODY}
                                                style={{
                                                    height: `${(lastHour - firstHour) * 40}px`,
                                                }}
                                            >
                                                {blocks.map((block) => (
                                                    <EventButton
                                                        key={String(block.event.id)}
                                                        kind="block"
                                                        event={block.event}
                                                        name={eventName(block.event)}
                                                        time={calendarEventTime(
                                                            block.event,
                                                            text,
                                                            allDay,
                                                        )}
                                                        tabIndex={isActive ? 0 : -1}
                                                        top={hourPx(block.top)}
                                                        height={Math.max(
                                                            hourPx(block.top + block.height) -
                                                                hourPx(block.top) -
                                                                2,
                                                            14,
                                                        )}
                                                        column={block.column}
                                                        columns={block.columns}
                                                        onOpen={openEvent}
                                                    />
                                                ))}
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
                        </div>
                    </div>
                </div>
            ) : view === 'agenda' ? (
                <div className={CALENDAR_AGENDA}>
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
                            <SubHeading className={CALENDAR_AGENDA_DAY}>
                                {text.dayName(entry.day)}
                                {entry.day === today ? (
                                    <Badge tone="neutral">{labels.calendarViewTodayLabel}</Badge>
                                ) : null}
                            </SubHeading>
                            <ol className={CALENDAR_AGENDA_LIST}>
                                {entry.events.map((event) => {
                                    const tone = toneParts(event.tone);
                                    return (
                                        <li key={String(event.id)}>
                                            <button
                                                type="button"
                                                data-slot="calendar-view-event"
                                                data-kind="agenda"
                                                data-tone={tone.name}
                                                data-event={String(event.id)}
                                                aria-label={eventName(event)}
                                                className={CALENDAR_AGENDA_ROW}
                                                onClick={() => openEvent(event)}
                                            >
                                                <span className={CALENDAR_AGENDA_TIME}>
                                                    {calendarEventTime(event, text, allDay)}
                                                </span>
                                                <span
                                                    className={cn(CALENDAR_AGENDA_DOT, tone.dot)}
                                                    style={
                                                        tone.name === 'custom'
                                                            ? (tone.style as CSSProperties)
                                                            : undefined
                                                    }
                                                />
                                                <span className={CALENDAR_LABEL}>
                                                    {event.title}
                                                </span>
                                                <span>{statusOf(event)}</span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ol>
                        </section>
                    ))}
                </div>
            ) : null}

            <span
                data-slot="calendar-view-status"
                role="status"
                aria-live="polite"
                className={CALENDAR_STATUS}
            >
                {status}
            </span>
        </div>
    );
}
