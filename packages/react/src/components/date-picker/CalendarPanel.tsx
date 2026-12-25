import {
    CalendarDate,
    DateFormatter,
    endOfWeek,
    getDayOfWeek,
    getLocalTimeZone,
    GregorianCalendar,
    parseDate,
    startOfWeek,
    today as todayIn,
} from '@internationalized/date';
import {
    DATE_PICKER_LABELS,
    isWithin,
    resolveDateLocale,
    type WeekStart,
    type Weekday,
} from '@noix-dev/brix-core';
import {
    useImperativeHandle,
    useMemo,
    useRef,
    useState,
    type ChangeEvent,
    type HTMLAttributes,
    type KeyboardEvent,
    type ReactNode,
    type Ref,
    type RefObject,
} from 'react';
import { I18nProvider } from 'react-aria/I18nProvider';
import { useCalendar, useCalendarCell, useCalendarGrid } from 'react-aria/useCalendar';
import { useCalendarState, type CalendarState } from 'react-stately/useCalendarState';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { ChevronLeftIcon, ChevronRightIcon } from '../icon';

/** What a picker can do with the panel it holds. */
export interface CalendarPanelHandle {
    /** Moves focus into the grid, onto the selected (or focused) day. */
    focus(): void;
}

export interface CalendarPanelProps {
    selected: string;
    min?: string;
    max?: string;
    months?: 1 | 2;
    /** Shows a range instead of one selected day; the caller drives the selection. */
    range?: { from: string; to: string };
    /** Larger day cells, for the phone bottom sheet. */
    large?: boolean;
    /** Footer text on the left in range mode (e.g. "pick the end"); range mode has no "Today". */
    hint?: string;
    /**
     * The language of the month and weekday names, already resolved by the field. Without one
     * the panel takes the provided language, else `<html lang>` as it mounts, German when that is
     * empty or refused.
     */
    locale?: string;
    /** The first column of the grid, 0 for Sunday; Monday by default. */
    weekStart?: Weekday;
    /** The IANA zone whose date is "today"; the browser's own when absent or unknown. */
    timeZone?: string;
    className?: string;
    onPick?: (iso: string) => void;
    onToday?: () => void;
    onClear?: () => void;
    /** The previous-month glyph; anything that draws nothing draws the package's chevron. */
    prevIcon?: ReactNode;
    /** The next-month glyph; anything that draws nothing draws the package's chevron. */
    nextIcon?: ReactNode;
    ref?: Ref<CalendarPanelHandle>;
}

const WEEKDAYS: Record<Exclude<WeekStart, 'locale'>, Weekday> = {
    sun: 0,
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
};

/** React Aria's names for the first day of the week, by weekday number. */
const FIRST_DAY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

/**
 * The first column of the calendar as a weekday number (0 is Sunday). `'locale'` takes the first
 * day of the week `locale` uses, from `@internationalized/date`'s own data, so both packages read
 * one table; a `-u-fw-` extension in the tag is honoured as that library honours it.
 */
export function resolveWeekStart(weekStart: WeekStart, locale: string): Weekday {
    if (weekStart !== 'locale') {
        return WEEKDAYS[weekStart] ?? 1;
    }
    // 7 January 2024 was a Sunday: its place in the locale's week says where the week begins.
    return ((7 - getDayOfWeek(new CalendarDate(2024, 1, 7), locale)) % 7) as Weekday;
}

/** The zone whose date is today: the given one when `Intl` knows it, else the browser's. */
function todayZone(zone: string | undefined): string {
    if (zone) {
        try {
            new Intl.DateTimeFormat('en', { timeZone: zone });
            return zone;
        } catch {
            // An unknown zone is no zone.
        }
    }
    return getLocalTimeZone();
}

/** The first year the year list offers when no `min` narrows it. */
const FIRST_YEAR = 1920;
/** How far past the current year the year list reaches when no `max` narrows it. */
const YEARS_AHEAD = 20;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function toDate(iso: string | undefined): CalendarDate | undefined {
    return iso && ISO_DATE.test(iso) ? parseDate(iso) : undefined;
}

/**
 * Always the Gregorian calendar, whatever the language's own default is: the values are ISO
 * strings and the year list counts Gregorian years, so a document in a language whose calendar
 * is another one must not change what a pick emits. One function for the module, so the state
 * hook's memo on it holds.
 */
function gregorian(): GregorianCalendar {
    return new GregorianCalendar();
}

/** One month and one day: the state pages by a month in the two-month view, as the Vue panel does. */
const ONE_MONTH = { months: 1 } as const;
const TWO_MONTHS = { months: 2 } as const;

/**
 * The language a panel names its months and days in, and the names. Month and weekday names
 * follow the field's language, else the document's, read when a panel mounts, as the Vue panel
 * reads it (probed: a `lang` set after the import shows on the next mount), so an application
 * that sets `<html lang>` at runtime gets its language on the next calendar.
 */
interface PanelNames {
    locale: string;
    /** A day's accessible name, formatted as the Vue engine formats it (weekday, day, month, year). */
    dayLabel: DateFormatter;
    /** "Oktober 2026": the plain title above each month of the two-month view. */
    monthTitle: (month: CalendarDate) => string;
    /**
     * What the calendar is named after its label, as the Vue engine words it: "November 2026",
     * "November - Dezember 2026", "Dezember 2026 - Januar 2027". The hook's own wording joins
     * two months with the library's word for "to", so the family writes this over it.
     */
    heading: (first: CalendarDate, last: CalendarDate) => string;
    months: string[];
    weekdays: string[];
}

/**
 * The document language, or German when it is empty or a tag `Intl` refuses (the underscore form
 * a server writes, `en_US`). Tested once, through core's `resolveDateLocale`, because every
 * formatter below, and React Aria's under the provider, would otherwise throw while the panel
 * renders, and a throw in a render unmounts the application. The Vue panel tests it the same way.
 */
function documentLocale(): string {
    return resolveDateLocale(typeof document !== 'undefined' ? document.documentElement.lang : '');
}

function readNames(locale: string, weekStart: Weekday): PanelNames {
    const titleFormat = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
    const monthFormat = new Intl.DateTimeFormat(locale, { month: 'long' });
    const yearFormat = new Intl.DateTimeFormat(locale, { year: 'numeric' });
    const asDate = (month: CalendarDate) => new Date(month.year, month.month - 1, 1);
    // 1 January 2024 was a Monday; the header starts at the week's first day. Some locales end
    // the short form with a dot ("Mo."); the grid header does without.
    const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    const sinceMonday = (weekStart + 6) % 7;
    return {
        locale,
        dayLabel: new DateFormatter(locale, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
        }),
        monthTitle: (month) => titleFormat.format(asDate(month)),
        heading: (first, last) => {
            if (first.compare(last) === 0) {
                return titleFormat.format(asDate(first));
            }
            const [startName, endName] = [first, last].map((m) => monthFormat.format(asDate(m)));
            const [startYear, endYear] = [first, last].map((m) => yearFormat.format(asDate(m)));
            return startYear === endYear
                ? `${startName} - ${endName} ${endYear}`
                : `${startName} ${startYear} - ${endName} ${endYear}`;
        },
        months: Array.from({ length: 12 }, (_, i) => monthFormat.format(new Date(2024, i, 1))),
        weekdays: Array.from({ length: 7 }, (_, i) =>
            weekdayFormat.format(new Date(2024, 0, 1 + sinceMonday + i)).replace(/\.$/, ''),
        ),
    };
}

const navButton =
    'text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50';
const headerSelect =
    'border-border bg-popover text-foreground focus-visible:ring-ring focus-visible:ring-inset rounded-md border px-1 py-0.5 text-[12.5px] font-semibold outline-none focus-visible:ring-2';
const footerButton =
    'hover:bg-primary/10 rounded-md px-1.5 py-1 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50';

/**
 * The calendar the date fields open: header variant A (‹ month ▾ year ▾ ›), a grid whose week
 * starts on `weekStart` (Monday unless the field says otherwise) and the "Today" / "Clear" footer. It only reports what was chosen; the field decides
 * what a pick means (commit and close, set one end of a range, stay open for a time).
 *
 * Dates go in and out as 'YYYY-MM-DD' strings and are only ever converted through
 * `@internationalized/date`'s CalendarDate, which has no time and no timezone. This is the one
 * file in the package that imports that library and React Aria's calendar hooks, which is why
 * all three are optional peers and the family is behind its own door (ADR 0014).
 *
 * React Aria replaces exactly what `reka-ui` supplies in the Vue panel: the grid's state, its
 * roving tab stop and its arrow, Enter, Space and plain page keys. Everything the Vue panel draws
 * itself is drawn here from the same strings: the selects, the names, the two-month titles and
 * blank cells, the range marks, the today ring and the footer. The wording is the label
 * contract's, never the library's: the month buttons are this panel's own, and the calendar's
 * name and each day's name are written over the hook's.
 *
 * Two announcements are the hooks' and have no option to turn them off, both in the library's
 * wording and the panel's language. The selected date is read politely when it changes while the
 * panel is open: a day pick, a typed commit, a parent's value (range mode holds no selection, so
 * never there). The month or months on show are read assertively when they change while focus is
 * outside the grid: the month buttons, the selects, a typed commit, a parent's value (two months
 * joined by the library's word for "to", "bis" or "to"). The Vue panel makes neither. Both go to
 * a live region React Aria adds to `document.body` on the first announcement and leaves there
 * after the last calendar unmounts.
 *
 * The chevrons are the `prevIcon` and `nextIcon` props (ADR 0013); each is used at both of the
 * places the header can sit (above one month, or on either side of two).
 */
export function CalendarPanel({ ref, locale, weekStart = 1, ...props }: CalendarPanelProps) {
    const [mountLocale] = useState(documentLocale);
    // Its own `locale`, then the provided language, then the document's, read once on mount.
    const provided = useUiLanguage();
    const shown = locale ?? (provided ? resolveDateLocale(provided) : mountLocale);
    // Not named `names`: the parity check reads a constant by its name, and the day context's
    // `names` key would then read this one's initialiser, the heading's words included.
    const panelNames = useMemo(() => readNames(shown, weekStart), [shown, weekStart]);
    return (
        <I18nProvider locale={panelNames.locale}>
            <PanelBody {...props} weekStart={weekStart} names={panelNames} handle={ref} />
        </I18nProvider>
    );
}

function PanelBody({
    selected,
    min = '',
    max = '',
    months = 1,
    range,
    large = false,
    hint = '',
    className,
    onPick,
    onToday,
    onClear,
    prevIcon,
    nextIcon,
    weekStart,
    timeZone,
    names,
    handle,
}: Omit<CalendarPanelProps, 'ref' | 'locale' | 'weekStart'> & {
    weekStart: Weekday;
    names: PanelNames;
    handle?: Ref<CalendarPanelHandle>;
}) {
    const { locale } = names;
    const labels = useFamilyLabels(DATE_PICKER_LABELS);
    const firstDay = FIRST_DAY[weekStart];

    // Today as the panel opened, in the given zone, and again only when the zone changes: the
    // prop is live, as in the Vue panel.
    const todayDate = useMemo(() => todayIn(todayZone(timeZone)), [timeZone]);
    const todayIso = todayDate.toString();

    const minDate = useMemo(() => toDate(min), [min]);
    const maxDate = useMemo(() => toDate(max), [max]);
    const selectedDate = useMemo(() => toDate(selected), [selected]);

    /** Where the calendar opens: the selection, else today kept inside the bounds. */
    function initialView(): CalendarDate {
        const anchor = selectedDate ?? toDate(range?.from) ?? toDate(range?.to);
        if (anchor) {
            return anchor;
        }
        if (minDate && todayDate.compare(minDate) < 0) {
            return minDate;
        }
        if (maxDate && todayDate.compare(maxDate) > 0) {
            return maxDate;
        }
        return todayDate;
    }

    const twoMonths = months === 2;

    // In range mode the state holds no selection (`null` keeps it controlled, so a press does
    // not select the pressed day inside the state): the ends are marked and styled from `range`.
    const state = useCalendarState({
        locale,
        createCalendar: gregorian,
        value: range ? null : (selectedDate ?? null),
        onChange: (date) => {
            if (date) onPick?.(date.toString());
        },
        minValue: minDate ?? null,
        maxValue: maxDate ?? null,
        defaultFocusedValue: initialView(),
        firstDayOfWeek: firstDay,
        weeksInMonth: 6,
        visibleDuration: twoMonths ? TWO_MONTHS : ONE_MONTH,
        pageBehavior: 'single',
        selectionAlignment: 'start',
    });

    // The focused day is the view, as reka's placeholder is in Vue: a changed selection moves
    // it. Set during render, the way state derived from a prop is (the hook does the same).
    const [shownSelected, setShownSelected] = useState(selected);
    if (shownSelected !== selected) {
        setShownSelected(selected);
        if (selectedDate) state.setFocusedDate(selectedDate);
    }

    const { calendarProps } = useCalendar({ 'aria-label': labels.dateCalendar }, state);

    const view = state.focusedDate;

    /** Newest first. Stretched to the month on show, so an old stored date still has its year. */
    const first = Math.min(minDate?.year ?? FIRST_YEAR, view.year);
    const last = Math.max(maxDate?.year ?? todayDate.year + YEARS_AHEAD, view.year);
    const years = Array.from({ length: last - first + 1 }, (_, i) => last - i);

    function setMonth(event: ChangeEvent<HTMLSelectElement>): void {
        state.setFocusedDate(view.set({ month: Number(event.target.value) }));
    }

    function setYear(event: ChangeEvent<HTMLSelectElement>): void {
        state.setFocusedDate(view.set({ year: Number(event.target.value) }));
    }

    const todayAllowed = isWithin(todayIso, min, max);

    const root = useRef<HTMLDivElement>(null);

    // The day the state keeps in the tab order: the selection, or the focused day after paging.
    useImperativeHandle(
        handle,
        () => ({
            focus() {
                root.current?.querySelector<HTMLElement>('[data-date][tabindex="0"]')?.focus();
            },
        }),
        [],
    );

    // Home and End go to the first and last day of the WEEK, and Shift does not turn a month step
    // into a year step: the Vue panel's keys (probed), where the hook's own go to the ends of the
    // month and page by a year. Caught in the capture phase, on a day only, so the hook never
    // sees them; plain PageUp and PageDown are the hook's, which already match.
    function onKeyDownCapture(event: KeyboardEvent<HTMLDivElement>): void {
        const cell =
            event.target instanceof Element
                ? event.target.closest<HTMLElement>('[data-date]')
                : null;
        const iso = cell?.getAttribute('data-date') ?? '';
        if (!ISO_DATE.test(iso)) {
            return;
        }
        const from = parseDate(iso);
        if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault();
            event.stopPropagation();
            state.setFocusedDate(
                event.key === 'Home'
                    ? startOfWeek(from, locale, firstDay)
                    : endOfWeek(from, locale, firstDay),
            );
        } else if (event.shiftKey && (event.key === 'PageUp' || event.key === 'PageDown')) {
            event.preventDefault();
            event.stopPropagation();
            if (event.key === 'PageUp') {
                state.focusPreviousSection();
            } else {
                state.focusNextSection();
            }
        }
    }

    const prevDisabled = state.isPreviousVisibleRangeInvalid();
    const nextDisabled = state.isNextVisibleRangeInvalid();
    const visibleMonths = Array.from({ length: months }, (_, i) =>
        state.visibleRange.start.add({ months: i }),
    );

    const day: DayContext = {
        state,
        selected,
        min,
        max,
        range,
        large,
        todayIso,
        onPick,
        names,
        firstDay,
    };

    return (
        <div
            ref={root}
            data-testid="date-picker-panel"
            data-slot="calendar-panel"
            data-layout={large ? 'sheet' : twoMonths ? 'two' : 'one'}
            className={cn(
                'text-popover-foreground',
                large ? 'w-full' : twoMonths ? 'w-130' : 'w-63',
                className,
            )}
            onKeyDownCapture={onKeyDownCapture}
        >
            <div
                {...calendarProps}
                aria-label={`${labels.dateCalendar}, ${names.heading(visibleMonths[0]!, visibleMonths[visibleMonths.length - 1]!)}`}
            >
                {!twoMonths ? (
                    <div className="mb-1.5 flex items-center gap-1">
                        <button
                            type="button"
                            aria-label={labels.datePrevMonth}
                            data-slot="calendar-nav"
                            disabled={prevDisabled}
                            className={navButton}
                            onClick={() => state.focusPreviousPage()}
                        >
                            {nodeOr(prevIcon, <ChevronLeftIcon />)}
                        </button>
                        <div className="flex flex-1 justify-center gap-1">
                            <select
                                data-testid="date-picker-month"
                                data-slot="calendar-select"
                                aria-label={labels.dateMonth}
                                value={view.month}
                                className={headerSelect}
                                onChange={setMonth}
                            >
                                {names.months.map((name, i) => (
                                    <option key={i} value={i + 1}>
                                        {name}
                                    </option>
                                ))}
                            </select>
                            <select
                                data-testid="date-picker-year"
                                data-slot="calendar-select"
                                aria-label={labels.dateYear}
                                value={view.year}
                                className={headerSelect}
                                onChange={setYear}
                            >
                                {years.map((year) => (
                                    <option key={year} value={year}>
                                        {year}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <button
                            type="button"
                            aria-label={labels.dateNextMonth}
                            data-slot="calendar-nav"
                            disabled={nextDisabled}
                            className={navButton}
                            onClick={() => state.focusNextPage()}
                        >
                            {nodeOr(nextIcon, <ChevronRightIcon />)}
                        </button>
                    </div>
                ) : null}

                <div className={cn(twoMonths && 'flex gap-3.5')}>
                    {visibleMonths.map((month, index) => (
                        <div key={month.toString()} className="min-w-0 flex-1">
                            {twoMonths ? (
                                <div className="mb-1.5 flex items-center gap-1">
                                    {index === 0 ? (
                                        <button
                                            type="button"
                                            aria-label={labels.datePrevMonth}
                                            data-slot="calendar-nav"
                                            disabled={prevDisabled}
                                            className={navButton}
                                            onClick={() => state.focusPreviousPage()}
                                        >
                                            {nodeOr(prevIcon, <ChevronLeftIcon />)}
                                        </button>
                                    ) : (
                                        <span
                                            aria-hidden="true"
                                            data-slot="calendar-nav-spacer"
                                            className="size-7 shrink-0"
                                        />
                                    )}
                                    <div
                                        data-testid="date-picker-month-title"
                                        className="flex-1 text-center text-[12.5px] font-semibold"
                                    >
                                        {names.monthTitle(month)}
                                    </div>
                                    {index === visibleMonths.length - 1 ? (
                                        <button
                                            type="button"
                                            aria-label={labels.dateNextMonth}
                                            data-slot="calendar-nav"
                                            disabled={nextDisabled}
                                            className={navButton}
                                            onClick={() => state.focusNextPage()}
                                        >
                                            {nodeOr(nextIcon, <ChevronRightIcon />)}
                                        </button>
                                    ) : (
                                        <span
                                            aria-hidden="true"
                                            data-slot="calendar-nav-spacer"
                                            className="size-7 shrink-0"
                                        />
                                    )}
                                </div>
                            ) : null}
                            <MonthGrid month={month} twoMonths={twoMonths} day={day} />
                        </div>
                    ))}
                </div>
            </div>

            <div className="border-border mt-2 flex items-center justify-between border-t pt-2">
                {!range ? (
                    <button
                        type="button"
                        data-testid="date-picker-today"
                        data-slot="calendar-footer-button"
                        disabled={!todayAllowed}
                        className={cn(footerButton, 'text-primary')}
                        onClick={() => onToday?.()}
                    >
                        {labels.dateToday}
                    </button>
                ) : (
                    <span className="text-muted-foreground px-1.5 text-xs">{hint}</span>
                )}
                <button
                    type="button"
                    data-testid="date-picker-reset"
                    data-slot="calendar-footer-button"
                    className={cn(footerButton, 'text-muted-foreground hover:text-foreground')}
                    onClick={() => onClear?.()}
                >
                    {labels.dateClear}
                </button>
            </div>
        </div>
    );
}

/** What every day of the panel reads, handed down once. */
interface DayContext {
    state: CalendarState;
    selected: string;
    min: string;
    max: string;
    range: { from: string; to: string } | undefined;
    large: boolean;
    todayIso: string;
    onPick: ((iso: string) => void) | undefined;
    names: PanelNames;
    firstDay: (typeof FIRST_DAY)[number];
}

/** One month's grid: the weekday row and six weeks, under the hook's grid props. */
function MonthGrid({
    month,
    twoMonths,
    day,
}: {
    month: CalendarDate;
    twoMonths: boolean;
    day: DayContext;
}) {
    const { state, large } = day;
    const { gridProps, headerProps } = useCalendarGrid(
        {
            startDate: month,
            endDate: month.add({ months: 1 }).subtract({ days: 1 }),
            firstDayOfWeek: day.firstDay,
        },
        state,
    );
    const weeks = Array.from({ length: 6 }, (_, w) => state.getDatesInWeek(w, month));

    return (
        <table {...gridProps} className="w-full border-separate border-spacing-0.5">
            <thead {...headerProps}>
                <tr>
                    {day.names.weekdays.map((name, i) => (
                        <th
                            // By position: two short names can be the same string once a
                            // trailing dot is dropped, and a key must be unique.
                            key={i}
                            className="text-muted-foreground py-1 text-center text-[10.5px] font-semibold"
                        >
                            {name}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {weeks.map((week, w) => (
                    <tr key={`${month.toString()}-${w}`}>
                        {week.map((date, d) =>
                            date === null ? (
                                <td key={`${w}-${d}`} />
                            ) : twoMonths && date.month !== month.month ? (
                                // Two months side by side show each day once: the days spilling
                                // in from a neighbour stay blank.
                                <td
                                    key={date.toString()}
                                    aria-hidden="true"
                                    className={cn('p-0', large ? 'h-10' : 'h-8')}
                                />
                            ) : date.month !== month.month ? (
                                <NeighbourDay
                                    key={date.toString()}
                                    date={date}
                                    viewMonth={month.month}
                                    day={day}
                                />
                            ) : (
                                <GridDay
                                    key={date.toString()}
                                    date={date}
                                    viewMonth={month.month}
                                    day={day}
                                />
                            ),
                        )}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

/** A day of the month on show, under the hook: its tab stop, its keys and its press. */
function GridDay({
    date,
    viewMonth,
    day,
}: {
    date: CalendarDate;
    viewMonth: number;
    day: DayContext;
}) {
    const ref = useRef<HTMLButtonElement>(null);
    const { cellProps, buttonProps } = useCalendarCell({ date }, day.state, ref);
    return (
        <DayCell
            date={date}
            viewMonth={viewMonth}
            day={day}
            cellProps={cellProps}
            buttonProps={buttonProps}
            buttonRef={ref}
        />
    );
}

/**
 * A day of a neighbouring month in the one-month view. The state disables those, but the Vue
 * panel lets a pointer pick one (probed: a press on 26 October in a November grid reports it),
 * so this cell is drawn without the hook: out of the tab order, with a press of its own that
 * reports the day when it is inside the bounds.
 */
function NeighbourDay({
    date,
    viewMonth,
    day,
}: {
    date: CalendarDate;
    viewMonth: number;
    day: DayContext;
}) {
    const iso = date.toString();
    return (
        <DayCell
            date={date}
            viewMonth={viewMonth}
            day={day}
            cellProps={{ role: 'gridcell' }}
            buttonProps={{
                tabIndex: -1,
                onClick: () => {
                    if (isWithin(iso, day.min, day.max)) day.onPick?.(iso);
                },
            }}
        />
    );
}

/**
 * The look of one day. Worked out here from the strings, as in the Vue panel; the marks the
 * playground and the suites read are written on the button beside it.
 */
function dayClass(day: DayContext, iso: string, viewMonth: number, dayMonth: number): string {
    const marks = rangeAttrs(day.range, iso);
    const start = 'data-range-start' in marks;
    const end = 'data-range-end' in marks;
    const bothEnds = Boolean(day.range?.from && day.range?.to);
    const selected = !day.range && iso === day.selected;
    const filled = selected || start || end;
    return cn(
        'text-foreground hover:bg-primary/10 w-full rounded-lg tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        day.large ? 'h-10 text-sm' : 'h-8 text-[12.5px]',
        dayMonth !== viewMonth && 'text-muted-foreground/60',
        // Today: an orange ring, next to the aria-current mark. On the selected fill the ring is
        // the fill's ink, which the fill's own pair holds (5.79 at worst, noix light): the orange
        // read 1.05 to 3.08 against it in light and 1.03 to 1.53 in dark. It stands 2px in from
        // the edge behind a strip of the fill, so the 2px inset focus ring never covers it and
        // the two are not taken for each other (the owner's decision of 2026-12-25).
        iso === day.todayIso &&
            (filled
                ? 'shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_var(--primary-foreground)]'
                : 'shadow-[inset_0_0_0_1.5px_var(--brand-alt)] dark:shadow-[inset_0_0_0_1.5px_var(--brand-alt-light)]'),
        'data-in-range' in marks && 'bg-primary/20 rounded-none',
        bothEnds && start && !end && 'rounded-r-none',
        bothEnds && end && !start && 'rounded-l-none',
        filled &&
            'bg-primary text-primary-foreground hover:bg-primary focus-visible:ring-primary-foreground font-bold',
        !isWithin(iso, day.min, day.max) &&
            'text-muted-foreground/50 cursor-not-allowed line-through hover:bg-transparent',
    );
}

/** Range marks for one day, as data attributes (empty when no range is shown). */
function rangeAttrs(range: DayContext['range'], iso: string): Record<string, string> {
    const from = range?.from ?? '';
    const to = range?.to ?? '';
    const attrs: Record<string, string> = {};
    if (from !== '' && iso === from) {
        attrs['data-range-start'] = '';
    }
    if (to !== '' && iso === to) {
        attrs['data-range-end'] = '';
    }
    if (from !== '' && to !== '' && iso > from && iso < to) {
        attrs['data-in-range'] = '';
    }
    return attrs;
}

/** In range mode, the ends are the selected days: the marks on the cell and on the day. */
function isRangeEnd(range: DayContext['range'], iso: string): boolean {
    return range !== undefined && iso !== '' && (iso === range.from || iso === range.to);
}

/**
 * One cell and its day button, for both kinds of day. The hook's props go first and the
 * family's own after them, so the type, the native `disabled`, the name, the marks and the
 * class are this family's whatever the hook writes.
 */
function DayCell({
    date,
    viewMonth,
    day,
    cellProps,
    buttonProps,
    buttonRef,
}: {
    date: CalendarDate;
    viewMonth: number;
    day: DayContext;
    cellProps: HTMLAttributes<HTMLElement>;
    buttonProps: HTMLAttributes<HTMLElement>;
    buttonRef?: RefObject<HTMLButtonElement | null>;
}) {
    const iso = date.toString();
    const rangeEnd = isRangeEnd(day.range, iso);
    const within = isWithin(iso, day.min, day.max);
    const label = day.names.dayLabel.format(date.toDate(getLocalTimeZone()));
    return (
        <td {...cellProps} {...(rangeEnd ? { 'aria-selected': true } : {})} className="p-0">
            <button
                {...buttonProps}
                ref={buttonRef}
                type="button"
                data-slot="calendar-day"
                data-date={iso}
                {...rangeAttrs(day.range, iso)}
                data-selected={
                    rangeEnd || (!day.range && iso === day.selected) ? 'true' : undefined
                }
                data-today={iso === day.todayIso ? '' : undefined}
                data-outside-view={date.month !== viewMonth ? '' : undefined}
                data-disabled={within ? undefined : ''}
                disabled={!within}
                aria-label={label}
                aria-current={iso === day.todayIso ? 'date' : undefined}
                className={dayClass(day, iso, viewMonth, date.month)}
            >
                {date.day.toLocaleString(day.names.locale)}
            </button>
        </td>
    );
}
