import {
    MONTH_NAVIGATOR_LABELS,
    addMonths,
    calendarDate,
    calendarGridKey,
    calendarLocale,
    calendarMonthOf,
    calendarText,
    formatLabel,
    monthBand,
    monthGrid,
    readMonthMarks,
    zonedDay,
    type CalendarGridSpot,
    type MonthMark,
    type WeekStart,
} from '@noix-dev/brix-core';
import {
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type FocusEvent,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
import { resolveWeekStart } from '../date-picker/CalendarPanel';
import { useDateDefaults } from '../date-picker/dateDefaults';
import { ChevronLeftIcon, ChevronRightIcon } from '../icon';
import {
    MONTH_NAVIGATOR_CELL,
    MONTH_NAVIGATOR_CHEVRON,
    MONTH_NAVIGATOR_DAY,
    MONTH_NAVIGATOR_DAY_BAND,
    MONTH_NAVIGATOR_DAY_BAND_END,
    MONTH_NAVIGATOR_DAY_BAND_START,
    MONTH_NAVIGATOR_DAY_DISABLED,
    MONTH_NAVIGATOR_DAY_LARGE,
    MONTH_NAVIGATOR_DAY_OUTSIDE,
    MONTH_NAVIGATOR_DAY_SELECTED,
    MONTH_NAVIGATOR_DAY_TODAY,
    MONTH_NAVIGATOR_DAY_TODAY_SELECTED,
    MONTH_NAVIGATOR_GRID,
    MONTH_NAVIGATOR_HEAD,
    MONTH_NAVIGATOR_HIDDEN,
    MONTH_NAVIGATOR_MARK,
    MONTH_NAVIGATOR_MARK_DISABLED,
    MONTH_NAVIGATOR_MARK_LARGE,
    MONTH_NAVIGATOR_MARK_SELECTED,
    MONTH_NAVIGATOR_MARK_TONE,
    MONTH_NAVIGATOR_NAV,
    MONTH_NAVIGATOR_NUMBER,
    MONTH_NAVIGATOR_NUMBER_LARGE,
    MONTH_NAVIGATOR_ROOT,
    MONTH_NAVIGATOR_ROOT_LARGE,
    MONTH_NAVIGATOR_STATUS,
    MONTH_NAVIGATOR_TITLE,
    MONTH_NAVIGATOR_TITLE_LARGE,
    MONTH_NAVIGATOR_WEEK,
    MONTH_NAVIGATOR_WEEK_COL,
    MONTH_NAVIGATOR_WEEK_HEAD,
    MONTH_NAVIGATOR_WEEK_LARGE,
    MONTH_NAVIGATOR_WEEK_PLAIN,
    MONTH_NAVIGATOR_WEEKDAY,
} from './monthNavigatorClasses';

export type MonthNavigatorProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** The selected day ('YYYY-MM-DD'). Give it and the caller owns it; none when neither it nor `defaultDate` is given. */
    date?: string;
    /** The selected day to start on while the component keeps its own. */
    defaultDate?: string;
    /** Called with the day the reader asked for. */
    onDateChange?: (date: string) => void;
    /** The month on show ('YYYY-MM'). Give it and the caller owns it; the date's, else today's. */
    month?: string;
    /** The month to start on while the component keeps its own. */
    defaultMonth?: string;
    /** Called with the month the reader turned to, or the selected day's month when the date moved it. */
    onMonthChange?: (month: string) => void;
    /** The range the main view shows, drawn as a band; none when not given. */
    visible?: { start: string; end: string };
    /** The days that have something on them. Give a new array to change them. */
    marks?: MonthMark[];
    /** The first available day ('YYYY-MM-DD'). */
    min?: string;
    /** The last available day ('YYYY-MM-DD'). */
    max?: string;
    /** The first column of a week; the date defaults' (Monday), `'locale'` for the language's. */
    weekStart?: WeekStart;
    /** Draws the ISO week numbers in front of each week; pressable when `onWeekSelect` is given. */
    weekNumbers?: boolean;
    /** Called with a week's first day when its number is pressed; makes the numbers buttons. */
    onWeekSelect?: (start: string) => void;
    /** 40px days, the date fields' phone sheet size. */
    large?: boolean;
    /** The language of the title, the weekdays and the names. */
    locale?: string;
    /** The zone today is decided in (an IANA name). */
    timeZone?: string;
    /** The instant that is now, for tests and demos; the clock when not given. */
    now?: number | string;
    /** The previous month's chevron, as the date fields' panel's (ADR 0013). */
    prevIcon?: ReactNode;
    /** The next month's chevron. */
    nextIcon?: ReactNode;
};

const DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

function readSelected(given: string | undefined): string | null {
    if (typeof given !== 'string' || !DAY_SHAPE.test(given)) return null;
    return calendarDate(given);
}

function nowOf(now: number | string | undefined, clock: number): number {
    if (now === undefined) return clock;
    return typeof now === 'number' ? now : new Date(now).getTime();
}

/**
 * A small month that moves a larger view: the date fields' panel's days, a mark under each day
 * that has something on it, and a band over the range the main view shows. It draws one month of
 * six weeks, always, from the week start; the days of the months either side are drawn faded and
 * can be pressed.
 *
 * Two models under the fixed prop translation: `date`, the selected day ('YYYY-MM-DD'; none when
 * not given, or when it is not a day), and `month`, the month on show ('YYYY-MM'; the date's,
 * else today's). The fill is `date`, or with `defaultDate` the component's own day: a press, or
 * Enter or Space, on an available day asks for that day through `onDateChange`, and with neither
 * `date` nor `defaultDate` nothing is filled, so a host that uses the navigator only to move a
 * view decides what a press means. When the date changes, the month follows it before the next
 * paint and asks for it through `onMonthChange`; the chevrons, the page keys and the arrows past
 * the month's edge ask for a month.
 *
 * `marks` are read raw, as the calendar view reads its events: give a new array to change them. A
 * day with several marks draws one dot in the most urgent tone among them, and its name says the
 * sum of their counts when every mark gave one, else that the day has events; a count of 0 marks
 * nothing. `calendarMarks(events, timeZone)` from `@noix-dev/brix-core` turns the calendar view's
 * events into marks. `visible` is the range the main view shows, drawn as a band when it is
 * shorter than the month on show; the calendar view's `onRangeChange` payload fits it as it is.
 *
 * Today is the day `now` falls on in `timeZone` (else the date defaults' zone, else the
 * runtime's), read again every minute without `now`, and at once when `now` stops being given.
 * The language and the week start are read as the calendar view reads them.
 *
 * The grid is one tab stop: the selected day in the month on show, else today there, else the
 * month's first available day. The arrows move a day in the reading direction and Up and Down a
 * week, Home and End go to the week's ends, PageUp and PageDown a month keeping the day and a year
 * with Shift; a move past `min` or `max` stops at it, and an arrow with Alt, Ctrl or Meta is left to
 * the browser. With `weekNumbers` and `onWeekSelect`, each week's number is a button in the same
 * tab stop: ArrowLeft on a week's first available day reaches it, ArrowRight returns, Up and Down
 * move between the six numbers and stop at the first and the last, and Enter or Space asks for the
 * week once however long it is held. A week wholly past `min` or `max` has its number disabled.
 * The chevrons mirror in a right-to-left reading direction. A polite status line says the title
 * when the month changes. A consumer's `ref` and props land on the root.
 */
export function MonthNavigator({
    date: dateProp,
    defaultDate,
    onDateChange,
    month: monthProp,
    defaultMonth,
    onMonthChange,
    visible,
    marks,
    min,
    max,
    weekStart,
    weekNumbers = false,
    onWeekSelect,
    large = false,
    locale: localeProp,
    timeZone,
    now,
    prevIcon,
    nextIcon,
    className,
    ...rest
}: MonthNavigatorProps) {
    const labels = useFamilyLabels(MONTH_NAVIGATOR_LABELS);
    const provided = useUiLanguage();
    const defaults = useDateDefaults();

    // --- the clock -------------------------------------------------------------------------
    const [navigatorClock, setNavigatorClock] = useState(() => Date.now());
    const ticks = now === undefined;
    // When `now` goes away the clock is read at once, while rendering (React's pattern for state
    // that follows a prop), rather than a minute later at the next tick.
    const [tickedFor, setTickedFor] = useState(ticks);
    if (tickedFor !== ticks) {
        setTickedFor(ticks);
        if (ticks) setNavigatorClock(() => Date.now());
    }
    useEffect(() => {
        if (!ticks) return undefined;
        const ticking = setInterval(() => setNavigatorClock(Date.now()), 60_000);
        return () => clearInterval(ticking);
    }, [ticks]);

    // --- language, zone and week start ----------------------------------------------------------
    const navigatorZone = timeZone ?? defaults.timeZone;
    const navigatorLocale = `${calendarLocale(
        localeProp ??
            defaults.locale ??
            (provided ||
                (typeof document !== 'undefined' ? document.documentElement.lang : undefined)),
    )}`;
    const firstWeekday = +resolveWeekStart(
        weekStart ?? defaults.weekStart ?? 'mon',
        navigatorLocale,
    );
    const words = useMemo(
        () => calendarText(navigatorLocale, navigatorZone),
        [navigatorLocale, navigatorZone],
    );
    const todayDay = zonedDay(nowOf(now, navigatorClock), navigatorZone);

    // --- the models ------------------------------------------------------------------------------
    // The fill is `date`, or with `defaultDate` the component's own day; with neither a press asks
    // through `onDateChange` and fills nothing, so the host decides what it means. Not
    // `useControllableState`, which would keep a pressed day with no `defaultDate` given.
    const [keepsOwnDate] = useState(() => defaultDate !== undefined);
    const [ownDate, setOwnDate] = useState(defaultDate);
    const givenDate = dateProp !== undefined ? dateProp : keepsOwnDate ? ownDate : undefined;
    const selected = readSelected(givenDate);
    const setDate = (day: string) => {
        if (dateProp === undefined && keepsOwnDate) setOwnDate(day);
        onDateChange?.(day);
    };

    const [givenMonth, setMonth] = useControllableState<string>({
        value: calendarMonthOf(monthProp) ?? undefined,
        defaultValue:
            calendarMonthOf(defaultMonth) ?? calendarMonthOf(selected) ?? todayDay.slice(0, 7),
        onChange: onMonthChange,
    });
    const shownMonth = givenMonth;

    const askMonth = (next: string) => {
        if (next === shownMonth) return;
        setMonth(next);
    };

    // The month follows the selected day, before the browser paints the old month beside it.
    const followed = useRef(selected);
    useLayoutEffect(() => {
        if (followed.current === selected) return;
        followed.current = selected;
        const month = calendarMonthOf(selected);
        if (month !== null && month !== shownMonth) setMonth(month);
    });

    // --- the grid --------------------------------------------------------------------------------
    const weeks = useMemo(
        () => monthGrid(shownMonth, firstWeekday, { min, max }),
        [shownMonth, firstWeekday, min, max],
    );
    const band = monthBand(visible, shownMonth, firstWeekday);
    const readMarks = useMemo(() => readMonthMarks(marks ?? []), [marks]);
    const navigatorTitle = words.title('month', `${shownMonth}-01`, firstWeekday);
    const weekdayNames = weeks[0]?.days.map((d) => words.weekday(d.day)) ?? [];

    const prevDisabled = min !== undefined && min >= `${shownMonth}-01`;
    const nextDisabled = max !== undefined && max < `${addMonths(shownMonth, 1)}-01`;
    const weekButtons = weekNumbers && onWeekSelect !== undefined;
    /** A week whose every day is past `min` or `max`: its number is disabled and never reached. */
    const weekOut = (start: string): boolean =>
        weeks.find((w) => w.start === start)?.days.every((d) => d.disabled) ?? true;

    const dayName = (day: string): string => {
        const parts = [words.fullDate(day)];
        if (day === todayDay) parts.push(labels.calendarViewToday);
        const mark = readMarks.get(day);
        if (mark !== undefined) {
            if (mark.count === undefined) parts.push(labels.monthNavigatorMarked);
            else if (mark.count === 1) parts.push(labels.calendarViewEvent);
            else parts.push(formatLabel(labels.calendarViewEvents, { count: mark.count }));
        }
        return parts.join(', ');
    };

    const weekName = (week: number): string =>
        formatLabel(labels.calendarViewWeekNumber, { n: words.number(week) });

    const dayClass = (day: string, outside: boolean, disabled: boolean, column: number): string => {
        const inBand = band !== null && day >= band.start && day <= band.end;
        return cn(
            MONTH_NAVIGATOR_DAY,
            large && MONTH_NAVIGATOR_DAY_LARGE,
            outside && MONTH_NAVIGATOR_DAY_OUTSIDE,
            day === todayDay &&
                (day === selected ? MONTH_NAVIGATOR_DAY_TODAY_SELECTED : MONTH_NAVIGATOR_DAY_TODAY),
            inBand && MONTH_NAVIGATOR_DAY_BAND,
            inBand && (day === band.start || column === 0) && MONTH_NAVIGATOR_DAY_BAND_START,
            inBand && (day === band.end || column === 6) && MONTH_NAVIGATOR_DAY_BAND_END,
            day === selected && MONTH_NAVIGATOR_DAY_SELECTED,
            disabled && MONTH_NAVIGATOR_DAY_DISABLED,
        );
    };

    const markClass = (day: string, disabled: boolean): string => {
        const mark = readMarks.get(day)!;
        return cn(
            MONTH_NAVIGATOR_MARK,
            large && MONTH_NAVIGATOR_MARK_LARGE,
            day === selected ? MONTH_NAVIGATOR_MARK_SELECTED : MONTH_NAVIGATOR_MARK_TONE[mark.tone],
            disabled && MONTH_NAVIGATOR_MARK_DISABLED,
        );
    };

    // --- the tab stop and the keys ---------------------------------------------------------------
    const available = (day: string) =>
        !((min !== undefined && day < min) || (max !== undefined && day > max));

    const restingDay = ((): string | null => {
        for (const day of [selected, todayDay]) {
            if (day !== null && day.startsWith(shownMonth) && available(day)) return day;
        }
        const days = weeks.flatMap((w) => w.days);
        return (
            days.find((d) => !d.outside && !d.disabled)?.day ??
            days.find((d) => !d.disabled)?.day ??
            null
        );
    })();

    const [ownSpot, setOwnSpot] = useState<CalendarGridSpot | null>(null);
    const activeSpot = ((): CalendarGridSpot | null => {
        const spot = ownSpot;
        if (
            spot?.kind === 'day' &&
            weeks.some((w) => w.days.some((d) => d.day === spot.day && !d.disabled))
        )
            return spot;
        if (spot?.kind === 'week' && weekButtons && !weekOut(spot.start)) return spot;
        return restingDay === null ? null : { kind: 'day', day: restingDay };
    })();

    const isActive = (spot: CalendarGridSpot): boolean => {
        if (activeSpot === null) return false;
        return activeSpot.kind === 'day'
            ? spot.kind === 'day' && spot.day === activeSpot.day
            : spot.kind === 'week' && spot.start === activeSpot.start;
    };

    const gridElement = useRef<HTMLTableElement>(null);
    const wantedSpot = useRef<CalendarGridSpot | null>(null);
    // The month on show when a day in another month was asked for: while it is still on show, the
    // parent has not applied the month yet, so the request waits for the render that draws it.
    const wantedFrom = useRef<string | null>(null);
    // The element that held the focus when the spot was asked for. The request is honoured with
    // the focus in the grid, or on the body only when a render removed that element.
    const wantedHolder = useRef<Element | null>(null);
    // Drops a waiting request: the user acted elsewhere, so it must not take the focus later. One
    // function for the component's life, so the document listeners it adds can be removed.
    const [dropWanted] = useState(() => {
        const drop = () => {
            wantedSpot.current = null;
            wantedFrom.current = null;
            wantedHolder.current = null;
            if (typeof document === 'undefined') return;
            document.removeEventListener('keydown', drop, true);
            document.removeEventListener('pointerdown', drop, true);
        };
        return drop;
    });
    useEffect(() => dropWanted, [dropWanted]);

    /** A request waits only while the focus stays in the grid and the user does nothing else. */
    const onGridBlur = (event: FocusEvent<HTMLTableElement>) => {
        if (wantedSpot.current === null) return;
        const to = event.relatedTarget as Node | null;
        const holder = wantedHolder.current;
        // Read after the render that may be removing the focused day has finished.
        queueMicrotask(() => {
            if (wantedSpot.current === null || wantedHolder.current !== holder) return;
            if (to && gridElement.current?.contains(to)) return;
            // Focus lost because a render removed the day that held it: the request goes on.
            if (!to && holder && !holder.isConnected) return;
            dropWanted();
        });
    };

    useEffect(() => {
        const wanted = wantedSpot.current;
        const grid = gridElement.current;
        if (wanted === null || !grid) return;
        const selector =
            wanted.kind === 'day'
                ? `[data-slot="month-navigator-day"][data-day="${wanted.day}"]`
                : `[data-slot="month-navigator-week"][data-week="${wanted.start}"]`;
        const target = grid.querySelector<HTMLElement>(selector);
        // A day whose month was asked for and is not drawn yet keeps waiting while the month that
        // was on show when it was asked still is (a parent may apply the month a tick later).
        if (!target && wanted.kind === 'day' && wantedFrom.current === shownMonth) return;
        const holder = wantedHolder.current;
        // Otherwise asked once: a spot that is not drawn now is dropped, so a later render cannot
        // take focus.
        dropWanted();
        if (!target) return;
        const active = document.activeElement;
        const inGrid = active !== null && grid.contains(active);
        const removed = active === document.body && holder !== null && !holder.isConnected;
        if (inGrid || removed) target.focus();
    });

    const moveSpot = (spot: CalendarGridSpot) => {
        setOwnSpot(spot);
        dropWanted();
        wantedSpot.current = spot;
        wantedHolder.current = document.activeElement;
        if (spot.kind === 'day') {
            const month = spot.day.slice(0, 7);
            if (month !== shownMonth) {
                wantedFrom.current = shownMonth;
                // Added while this keydown is past the document, so only a later key or press
                // drops it.
                document.addEventListener('keydown', dropWanted, true);
                document.addEventListener('pointerdown', dropWanted, true);
                askMonth(month);
            }
        }
    };

    const readsRtl = (element: HTMLElement) =>
        element.closest('[dir]')?.getAttribute('dir') === 'rtl';

    const onGridKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
        const target = event.target as HTMLElement;
        const slot = target.getAttribute('data-slot');
        let from: CalendarGridSpot;
        if (slot === 'month-navigator-day')
            from = { kind: 'day', day: target.getAttribute('data-day')! };
        else if (slot === 'month-navigator-week')
            from = { kind: 'week', start: target.getAttribute('data-week')! };
        else return;
        if ((event.key === 'Enter' || event.key === ' ') && from.kind === 'week') {
            // Taken whole, so a held key's repeats cannot activate the button again with a click.
            event.preventDefault();
            if (!event.repeat) onWeekPress(from.start);
            return;
        }
        const next = calendarGridKey(event, from, {
            weekStart: firstWeekday,
            rtl: readsRtl(target),
            min,
            max,
            weekColumn: weekButtons,
            weeks: { first: weeks[0]!.start, last: weeks[weeks.length - 1]!.start },
        });
        if (next === null) return;
        event.preventDefault();
        moveSpot(next);
    };

    /**
     * A Space keyup on a button makes a native click in some engines even when its keydown was
     * cancelled; the keydown already asked for the week, so that click is cancelled here. A
     * pointer's click makes no keyup and still asks.
     */
    const onGridKeyUp = (event: KeyboardEvent<HTMLTableElement>) => {
        const target = event.target as HTMLElement;
        if (event.key === ' ' && target.getAttribute('data-slot') === 'month-navigator-week')
            event.preventDefault();
    };

    const onDayPress = (day: string) => {
        setOwnSpot({ kind: 'day', day });
        setDate(day);
    };

    const onWeekPress = (start: string) => {
        if (weekOut(start)) return;
        setOwnSpot({ kind: 'week', start });
        onWeekSelect?.(start);
    };

    const turn = (by: number) => {
        setOwnSpot(null);
        dropWanted();
        askMonth(addMonths(shownMonth, by));
    };

    // --- the status line ---------------------------------------------------------------------------
    const [status, setStatus] = useState('');
    const saidTitle = useRef(navigatorTitle);
    useEffect(() => {
        if (saidTitle.current === navigatorTitle) return;
        saidTitle.current = navigatorTitle;
        setStatus((last) => (last === navigatorTitle ? `${navigatorTitle}\u200B` : navigatorTitle));
    }, [navigatorTitle]);

    return (
        <div
            {...rest}
            data-slot="month-navigator"
            className={cn(MONTH_NAVIGATOR_ROOT, large && MONTH_NAVIGATOR_ROOT_LARGE, className)}
        >
            <div className={MONTH_NAVIGATOR_HEAD}>
                <button
                    type="button"
                    data-slot="month-navigator-nav"
                    data-direction="previous"
                    aria-label={labels.calendarViewPreviousMonth}
                    disabled={prevDisabled}
                    className={MONTH_NAVIGATOR_NAV}
                    onClick={() => turn(-1)}
                >
                    {prevIcon ?? <ChevronLeftIcon className={MONTH_NAVIGATOR_CHEVRON} />}
                </button>
                <span
                    data-slot="month-navigator-title"
                    className={cn(MONTH_NAVIGATOR_TITLE, large && MONTH_NAVIGATOR_TITLE_LARGE)}
                >
                    {navigatorTitle}
                </span>
                <button
                    type="button"
                    data-slot="month-navigator-nav"
                    data-direction="next"
                    aria-label={labels.calendarViewNextMonth}
                    disabled={nextDisabled}
                    className={MONTH_NAVIGATOR_NAV}
                    onClick={() => turn(1)}
                >
                    {nextIcon ?? <ChevronRightIcon className={MONTH_NAVIGATOR_CHEVRON} />}
                </button>
            </div>
            <table
                ref={gridElement}
                role="grid"
                data-slot="month-navigator-grid"
                aria-label={navigatorTitle}
                className={MONTH_NAVIGATOR_GRID}
                onKeyDown={onGridKeyDown}
                onKeyUp={onGridKeyUp}
                onBlur={onGridBlur}
            >
                <colgroup>
                    {weekNumbers ? (
                        <col
                            data-slot="month-navigator-week-col"
                            className={MONTH_NAVIGATOR_WEEK_COL}
                        />
                    ) : null}
                    {Array.from({ length: 7 }, (_, n) => (
                        <col key={n} />
                    ))}
                </colgroup>
                <thead>
                    <tr>
                        {weekNumbers ? (
                            <th scope="col" className={MONTH_NAVIGATOR_WEEKDAY}>
                                <span className={MONTH_NAVIGATOR_HIDDEN}>
                                    {labels.calendarViewWeek}
                                </span>
                            </th>
                        ) : null}
                        {weekdayNames.map((name) => (
                            <th key={name} scope="col" className={MONTH_NAVIGATOR_WEEKDAY}>
                                {name}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {weeks.map((week) => (
                        <tr key={week.start}>
                            {weekNumbers ? (
                                <th scope="row" className={MONTH_NAVIGATOR_WEEK_HEAD}>
                                    {weekButtons ? (
                                        <button
                                            type="button"
                                            data-slot="month-navigator-week"
                                            data-week={week.start}
                                            aria-label={weekName(week.week)}
                                            disabled={weekOut(week.start)}
                                            tabIndex={
                                                isActive({ kind: 'week', start: week.start })
                                                    ? 0
                                                    : -1
                                            }
                                            className={cn(
                                                MONTH_NAVIGATOR_WEEK,
                                                large && MONTH_NAVIGATOR_WEEK_LARGE,
                                            )}
                                            onClick={() => onWeekPress(week.start)}
                                            onFocus={() =>
                                                setOwnSpot({ kind: 'week', start: week.start })
                                            }
                                        >
                                            {words.number(week.week)}
                                        </button>
                                    ) : (
                                        <span
                                            className={cn(
                                                MONTH_NAVIGATOR_WEEK_PLAIN,
                                                large && MONTH_NAVIGATOR_WEEK_LARGE,
                                            )}
                                        >
                                            <span className={MONTH_NAVIGATOR_HIDDEN}>
                                                {weekName(week.week)}
                                            </span>
                                            <span aria-hidden="true">
                                                {words.number(week.week)}
                                            </span>
                                        </span>
                                    )}
                                </th>
                            ) : null}
                            {week.days.map((cell, column) => (
                                <td
                                    key={cell.day}
                                    role="gridcell"
                                    aria-selected={cell.day === selected ? 'true' : 'false'}
                                    className={MONTH_NAVIGATOR_CELL}
                                >
                                    <button
                                        type="button"
                                        data-slot="month-navigator-day"
                                        data-day={cell.day}
                                        data-outside={cell.outside ? '' : undefined}
                                        disabled={cell.disabled}
                                        aria-label={dayName(cell.day)}
                                        aria-current={cell.day === todayDay ? 'date' : undefined}
                                        tabIndex={isActive({ kind: 'day', day: cell.day }) ? 0 : -1}
                                        className={dayClass(
                                            cell.day,
                                            cell.outside,
                                            cell.disabled,
                                            column,
                                        )}
                                        onClick={() => onDayPress(cell.day)}
                                        onFocus={() => setOwnSpot({ kind: 'day', day: cell.day })}
                                    >
                                        <span
                                            data-slot="month-navigator-number"
                                            className={cn(
                                                MONTH_NAVIGATOR_NUMBER,
                                                large && MONTH_NAVIGATOR_NUMBER_LARGE,
                                            )}
                                        >
                                            {words.dayNumber(cell.day)}
                                        </span>
                                        {readMarks.has(cell.day) ? (
                                            <span
                                                data-slot="month-navigator-mark"
                                                aria-hidden="true"
                                                className={markClass(cell.day, cell.disabled)}
                                            />
                                        ) : null}
                                    </button>
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            <span
                data-slot="month-navigator-status"
                role="status"
                aria-live="polite"
                className={MONTH_NAVIGATOR_STATUS}
            >
                {status}
            </span>
        </div>
    );
}
