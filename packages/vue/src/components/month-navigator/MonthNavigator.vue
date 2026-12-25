<script setup lang="ts">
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
    computed,
    getCurrentInstance,
    nextTick,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    ref,
    useTemplateRef,
    watch,
} from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePageLanguage } from '../../lib/pageLanguage';
import type { ElementPassThrough } from '../../lib/passThrough';
import { resolveWeekStart } from '../date-picker/CalendarPanel.vue';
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

/**
 * A small month that moves a larger view: the date fields' panel's days, a mark under each day
 * that has something on it, and a band over the range the main view shows. It draws one month of
 * six weeks, always, from the week start; the days of the months either side are drawn faded and
 * can be pressed.
 *
 * Two models: `date`, the selected day ('YYYY-MM-DD'; none when not given, or when it is not a
 * day), and `month`, the month on show ('YYYY-MM'; the date's, else today's). The fill is the
 * `date` given and nothing else: a press, or Enter or Space, on an available day asks for that
 * day through `update:date`, and without a bound `date` nothing is filled, so a host that uses the
 * navigator only to move a view decides what a press means. When the date changes, the month
 * follows it and asks for it through `update:month`; the chevrons, the page keys and the arrows
 * past the month's edge ask for a month.
 *
 * `marks` are read raw, as the calendar view reads its events: give a new array to change them. A
 * day with several marks draws one dot in the most urgent tone among them, and its name says the
 * sum of their counts when every mark gave one, else that the day has events; a count of 0 marks
 * nothing. `calendarMarks(events, timeZone)` from `@noix-dev/brix-core` turns the calendar view's
 * events into marks. `visible` is the range the main view shows, drawn as a band when it is
 * shorter than the month on show; the calendar view's `range-change` payload fits it as it is.
 *
 * Today is the day `now` falls on in `timeZone` (else the date defaults' zone, else the
 * runtime's), read again every minute without `now`. The language and the week start are read as
 * the calendar view reads them. Nothing is read from the document while rendering.
 *
 * The grid is one tab stop: the selected day in the month on show, else today there, else the
 * month's first available day. The arrows move a day in the reading direction and Up and Down a
 * week, Home and End go to the week's ends, PageUp and PageDown a month keeping the day and a year
 * with Shift; a move past `min` or `max` stops at it, and an arrow with Alt, Ctrl or Meta is left to
 * the browser. With `weekNumbers` and a `week-select` listener, each week's number is a button in
 * the same tab stop: ArrowLeft on a week's first available day reaches it, ArrowRight returns, Up
 * and Down move between the six numbers and stop at the first and the last, and Enter or Space
 * asks for the week once however long it is held. A week wholly past `min` or `max` has its number
 * disabled. The chevrons mirror in a right-to-left reading direction. A polite status line says
 * the title when the month changes.
 *
 * @slot prev-icon - - The previous month's chevron, as the date fields' panel's (ADR 0013).
 * @slot next-icon - - The next month's chevron.
 */
const props = withDefaults(
    defineProps<
        {
            /** The selected day ('YYYY-MM-DD'), as `v-model:date`; none when not given. */
            date?: string;
            /** The month on show ('YYYY-MM'), as `v-model:month`; the date's, else today's. */
            month?: string;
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
            /** Draws the ISO week numbers in front of each week; pressable when `week-select` has a listener. */
            weekNumbers?: boolean;
            /** 40px days, the date fields' phone sheet size. */
            large?: boolean;
            /** The language of the title, the weekdays and the names. */
            locale?: string;
            /** The zone today is decided in (an IANA name). */
            timeZone?: string;
            /** The instant that is now, for tests and demos; the clock when not given. */
            now?: number | string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        date: undefined,
        month: undefined,
        visible: undefined,
        marks: () => [],
        min: undefined,
        max: undefined,
        weekStart: undefined,
        weekNumbers: false,
        large: false,
        locale: undefined,
        timeZone: undefined,
        now: undefined,
    },
);

const emit = defineEmits<{
    /** The day the reader asked for. */
    'update:date': [date: string];
    /** The month the reader turned to, or the selected day's month when the date moved it. */
    'update:month': [month: string];
    /** A week number was pressed; the week's first day. Offered only when something listens. */
    'week-select': [start: string];
}>();

defineSlots<{
    'prev-icon'?: () => unknown;
    'next-icon'?: () => unknown;
}>();

const instance = getCurrentInstance();
const labels = useFamilyLabels(MONTH_NAVIGATOR_LABELS);
const defaults = useDateDefaults();

// --- the clock -------------------------------------------------------------------------------

const navigatorClock = ref(Date.now());
let navigatorTicking: ReturnType<typeof setInterval> | undefined;
function tickNavigator(): void {
    clearInterval(navigatorTicking);
    navigatorTicking = undefined;
    if (props.now !== undefined) return;
    navigatorClock.value = Date.now();
    navigatorTicking = setInterval(() => {
        navigatorClock.value = Date.now();
    }, 60_000);
}
onMounted(tickNavigator);
watch(() => props.now === undefined, tickNavigator);
onBeforeUnmount(() => {
    clearInterval(navigatorTicking);
    navigatorTicking = undefined;
});

const navigatorNow = computed(() =>
    props.now === undefined
        ? navigatorClock.value
        : typeof props.now === 'number'
          ? props.now
          : new Date(props.now).getTime(),
);

// --- language, zone and week start ----------------------------------------------------------

const navigatorZone = computed(() => props.timeZone ?? defaults.value.timeZone);
const pageLanguage = usePageLanguage();
const navigatorLocale = computed(() =>
    calendarLocale(props.locale ?? defaults.value.locale ?? pageLanguage.value),
);
const firstWeekday = computed(() =>
    resolveWeekStart(props.weekStart ?? defaults.value.weekStart ?? 'mon', navigatorLocale.value),
);
const words = computed(() => calendarText(navigatorLocale.value, navigatorZone.value));
const todayDay = computed(() => zonedDay(navigatorNow.value, navigatorZone.value));

// --- the models ------------------------------------------------------------------------------

// The fill is the given date only: a press asks, and the host answers by binding `date`.
const selected = computed(() => {
    const given = props.date;
    if (typeof given !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(given)) return null;
    return calendarDate(given);
});

const ownMonth = ref<string>(
    calendarMonthOf(props.month) ?? calendarMonthOf(selected.value) ?? todayDay.value.slice(0, 7),
);
const shownMonth = computed(() => calendarMonthOf(props.month) ?? ownMonth.value);

function askMonth(next: string): void {
    if (next === shownMonth.value) return;
    ownMonth.value = next;
    emit('update:month', next);
}

function askDate(day: string): void {
    emit('update:date', day);
}

// The month follows the selected day.
watch(selected, (day) => {
    const month = calendarMonthOf(day);
    if (month !== null) askMonth(month);
});

// --- the grid --------------------------------------------------------------------------------

const weeks = computed(() =>
    monthGrid(shownMonth.value, firstWeekday.value, { min: props.min, max: props.max }),
);
const band = computed(() => monthBand(props.visible, shownMonth.value, firstWeekday.value));
const readMarks = computed(() => readMonthMarks(props.marks));
const navigatorTitle = computed(() =>
    words.value.title('month', `${shownMonth.value}-01`, firstWeekday.value),
);
const weekdayNames = computed(
    () => weeks.value[0]?.days.map((d) => words.value.weekday(d.day)) ?? [],
);

const prevDisabled = computed(
    () => props.min !== undefined && props.min >= `${shownMonth.value}-01`,
);
const nextDisabled = computed(
    () => props.max !== undefined && props.max < `${addMonths(shownMonth.value, 1)}-01`,
);

function listened(name: 'onWeekSelect'): boolean {
    const given = instance?.vnode.props;
    return given?.[name] !== undefined || given?.[`${name}Once`] !== undefined;
}
const weekButtons = computed(() => props.weekNumbers && listened('onWeekSelect'));

function dayName(day: string): string {
    const parts = [words.value.fullDate(day)];
    if (day === todayDay.value) parts.push(labels.value.calendarViewToday);
    const mark = readMarks.value.get(day);
    if (mark !== undefined) {
        if (mark.count === undefined) parts.push(labels.value.monthNavigatorMarked);
        else if (mark.count === 1) parts.push(labels.value.calendarViewEvent);
        else parts.push(formatLabel(labels.value.calendarViewEvents, { count: mark.count }));
    }
    return parts.join(', ');
}

/** A week whose every day is past `min` or `max`: its number is disabled and never reached. */
function weekOut(start: string): boolean {
    return weeks.value.find((w) => w.start === start)?.days.every((d) => d.disabled) ?? true;
}

function weekName(week: number): string {
    return formatLabel(labels.value.calendarViewWeekNumber, { n: words.value.number(week) });
}

function dayClass(day: string, outside: boolean, disabled: boolean, column: number): string {
    const inBand = band.value !== null && day >= band.value.start && day <= band.value.end;
    return cn(
        MONTH_NAVIGATOR_DAY,
        props.large && MONTH_NAVIGATOR_DAY_LARGE,
        outside && MONTH_NAVIGATOR_DAY_OUTSIDE,
        day === todayDay.value &&
            (day === selected.value
                ? MONTH_NAVIGATOR_DAY_TODAY_SELECTED
                : MONTH_NAVIGATOR_DAY_TODAY),
        inBand && MONTH_NAVIGATOR_DAY_BAND,
        inBand && (day === band.value!.start || column === 0) && MONTH_NAVIGATOR_DAY_BAND_START,
        inBand && (day === band.value!.end || column === 6) && MONTH_NAVIGATOR_DAY_BAND_END,
        day === selected.value && MONTH_NAVIGATOR_DAY_SELECTED,
        disabled && MONTH_NAVIGATOR_DAY_DISABLED,
    );
}

function markClass(day: string, disabled: boolean): string {
    const mark = readMarks.value.get(day)!;
    return cn(
        MONTH_NAVIGATOR_MARK,
        props.large && MONTH_NAVIGATOR_MARK_LARGE,
        day === selected.value
            ? MONTH_NAVIGATOR_MARK_SELECTED
            : MONTH_NAVIGATOR_MARK_TONE[mark.tone],
        disabled && MONTH_NAVIGATOR_MARK_DISABLED,
    );
}

// --- the tab stop and the keys ---------------------------------------------------------------

function available(day: string): boolean {
    return !(
        (props.min !== undefined && day < props.min) ||
        (props.max !== undefined && day > props.max)
    );
}

/** The day the grid's tab stop rests on when the reader has not moved it. */
const restingDay = computed(() => {
    const month = shownMonth.value;
    for (const day of [selected.value, todayDay.value]) {
        if (day !== null && day.startsWith(month) && available(day)) return day;
    }
    const days = weeks.value.flatMap((w) => w.days);
    return (
        days.find((d) => !d.outside && !d.disabled)?.day ??
        days.find((d) => !d.disabled)?.day ??
        null
    );
});

// The spot last moved to, kept only while the grid draws it.
const ownSpot = ref<CalendarGridSpot | null>(null);
const activeSpot = computed<CalendarGridSpot | null>(() => {
    const spot = ownSpot.value;
    if (
        spot?.kind === 'day' &&
        weeks.value.some((w) => w.days.some((d) => d.day === spot.day && !d.disabled))
    )
        return spot;
    if (spot?.kind === 'week' && weekButtons.value && !weekOut(spot.start)) return spot;
    return restingDay.value === null ? null : { kind: 'day', day: restingDay.value };
});

function isActive(spot: CalendarGridSpot): boolean {
    const active = activeSpot.value;
    if (active === null) return false;
    return active.kind === 'day'
        ? spot.kind === 'day' && spot.day === active.day
        : spot.kind === 'week' && spot.start === active.start;
}

const gridElement = useTemplateRef<HTMLElement>('grid');
let wantedSpot: CalendarGridSpot | null = null;
// The month on show when a day in another month was asked for: while it is still on show, the
// parent has not applied the month yet, so the request waits for the render that draws it.
let wantedFrom: string | null = null;
// The element that held the focus when the spot was asked for. The request is honoured with the
// focus in the grid, or on the body only when a render removed that element.
let wantedHolder: Element | null = null;

/** Drops a waiting request: the user acted elsewhere, so it must not take the focus later. */
function dropWanted(): void {
    wantedSpot = null;
    wantedFrom = null;
    wantedHolder = null;
    if (typeof document === 'undefined') return;
    document.removeEventListener('keydown', dropWanted, true);
    document.removeEventListener('pointerdown', dropWanted, true);
}

/** A request waits only while the focus stays in the grid and the user does nothing else. */
function onGridFocusout(event: FocusEvent): void {
    if (wantedSpot === null) return;
    const to = event.relatedTarget as Node | null;
    const holder = wantedHolder;
    // Read after the render that may be removing the focused day has finished.
    queueMicrotask(() => {
        if (wantedSpot === null || wantedHolder !== holder) return;
        if (to && gridElement.value?.contains(to)) return;
        // Focus lost because a render removed the day that held it: the request goes on.
        if (!to && holder && !holder.isConnected) return;
        dropWanted();
    });
}

/** Focuses the spot the keyboard moved to once it is drawn, while the focus is in the grid. */
function focusWantedSpot(): void {
    if (wantedSpot === null) return;
    const grid = gridElement.value;
    const selector =
        wantedSpot.kind === 'day'
            ? `[data-slot="month-navigator-day"][data-day="${wantedSpot.day}"]`
            : `[data-slot="month-navigator-week"][data-week="${wantedSpot.start}"]`;
    const target = grid?.querySelector<HTMLElement>(selector);
    // A day whose month was asked for and is not drawn yet keeps waiting while the month that was
    // on show when it was asked still is (a parent may apply the month a tick later).
    if (!target && wantedSpot.kind === 'day' && wantedFrom === shownMonth.value) return;
    const holder = wantedHolder;
    // Otherwise asked once: a spot that is not drawn now is dropped, so a later render cannot take
    // focus.
    dropWanted();
    if (!grid || !target) return;
    const active = document.activeElement;
    const inGrid = active !== null && grid.contains(active);
    const removed = active === document.body && holder !== null && !holder.isConnected;
    if (inGrid || removed) target.focus();
}
onUpdated(focusWantedSpot);
onBeforeUnmount(dropWanted);

function moveSpot(spot: CalendarGridSpot): void {
    ownSpot.value = spot;
    dropWanted();
    wantedSpot = spot;
    wantedHolder = document.activeElement;
    if (spot.kind === 'day') {
        const month = spot.day.slice(0, 7);
        if (month !== shownMonth.value) {
            wantedFrom = shownMonth.value;
            // Added while this keydown is past the document, so only a later key or press drops it.
            document.addEventListener('keydown', dropWanted, true);
            document.addEventListener('pointerdown', dropWanted, true);
            askMonth(month);
        }
    }
    void nextTick(focusWantedSpot);
}

function readsRtl(element: HTMLElement): boolean {
    return element.closest('[dir]')?.getAttribute('dir') === 'rtl';
}

function onGridKeydown(event: KeyboardEvent): void {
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
        weekStart: firstWeekday.value,
        rtl: readsRtl(target),
        min: props.min,
        max: props.max,
        weekColumn: weekButtons.value,
        weeks: { first: weeks.value[0]!.start, last: weeks.value[weeks.value.length - 1]!.start },
    });
    if (next === null) return;
    event.preventDefault();
    moveSpot(next);
}

/**
 * A Space keyup on a button makes a native click in some engines even when its keydown was
 * cancelled; the keydown already asked for the week, so that click is cancelled here. A pointer's
 * click makes no keyup and still asks.
 */
function onGridKeyup(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (event.key === ' ' && target.getAttribute('data-slot') === 'month-navigator-week')
        event.preventDefault();
}

function onDayPress(day: string): void {
    ownSpot.value = { kind: 'day', day };
    askDate(day);
}

function onWeekPress(start: string): void {
    if (weekOut(start)) return;
    ownSpot.value = { kind: 'week', start };
    emit('week-select', start);
}

function turn(by: number): void {
    ownSpot.value = null;
    dropWanted();
    askMonth(addMonths(shownMonth.value, by));
}

// --- the status line ---------------------------------------------------------------------------

const status = ref('');
watch(navigatorTitle, (next) => {
    status.value = status.value === next ? `${next}\u200B` : next;
});
</script>

<template>
    <div
        data-slot="month-navigator"
        :class="cn(MONTH_NAVIGATOR_ROOT, large && MONTH_NAVIGATOR_ROOT_LARGE)"
    >
        <div :class="MONTH_NAVIGATOR_HEAD">
            <button
                type="button"
                data-slot="month-navigator-nav"
                data-direction="previous"
                :aria-label="labels.calendarViewPreviousMonth"
                :disabled="prevDisabled"
                :class="MONTH_NAVIGATOR_NAV"
                @click="turn(-1)"
            >
                <slot name="prev-icon"><ChevronLeftIcon :class="MONTH_NAVIGATOR_CHEVRON" /></slot>
            </button>
            <span
                data-slot="month-navigator-title"
                :class="cn(MONTH_NAVIGATOR_TITLE, large && MONTH_NAVIGATOR_TITLE_LARGE)"
                >{{ navigatorTitle }}</span
            >
            <button
                type="button"
                data-slot="month-navigator-nav"
                data-direction="next"
                :aria-label="labels.calendarViewNextMonth"
                :disabled="nextDisabled"
                :class="MONTH_NAVIGATOR_NAV"
                @click="turn(1)"
            >
                <slot name="next-icon"><ChevronRightIcon :class="MONTH_NAVIGATOR_CHEVRON" /></slot>
            </button>
        </div>
        <table
            ref="grid"
            role="grid"
            data-slot="month-navigator-grid"
            :aria-label="navigatorTitle"
            :class="MONTH_NAVIGATOR_GRID"
            @keydown="onGridKeydown"
            @keyup="onGridKeyup"
            @focusout="onGridFocusout"
        >
            <colgroup>
                <col
                    v-if="weekNumbers"
                    data-slot="month-navigator-week-col"
                    :class="MONTH_NAVIGATOR_WEEK_COL"
                />
                <col v-for="n in 7" :key="n" />
            </colgroup>
            <thead>
                <tr>
                    <th v-if="weekNumbers" scope="col" :class="MONTH_NAVIGATOR_WEEKDAY">
                        <span :class="MONTH_NAVIGATOR_HIDDEN">{{ labels.calendarViewWeek }}</span>
                    </th>
                    <th
                        v-for="name in weekdayNames"
                        :key="name"
                        scope="col"
                        :class="MONTH_NAVIGATOR_WEEKDAY"
                    >
                        {{ name }}
                    </th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="week in weeks" :key="week.start">
                    <th v-if="weekNumbers" scope="row" :class="MONTH_NAVIGATOR_WEEK_HEAD">
                        <button
                            v-if="weekButtons"
                            type="button"
                            data-slot="month-navigator-week"
                            :data-week="week.start"
                            :aria-label="weekName(week.week)"
                            :disabled="weekOut(week.start)"
                            :tabindex="isActive({ kind: 'week', start: week.start }) ? 0 : -1"
                            :class="cn(MONTH_NAVIGATOR_WEEK, large && MONTH_NAVIGATOR_WEEK_LARGE)"
                            @click="onWeekPress(week.start)"
                            @focus="ownSpot = { kind: 'week', start: week.start }"
                        >
                            {{ words.number(week.week) }}
                        </button>
                        <span
                            v-else
                            :class="
                                cn(MONTH_NAVIGATOR_WEEK_PLAIN, large && MONTH_NAVIGATOR_WEEK_LARGE)
                            "
                            ><span :class="MONTH_NAVIGATOR_HIDDEN">{{ weekName(week.week) }}</span
                            ><span aria-hidden="true">{{ words.number(week.week) }}</span></span
                        >
                    </th>
                    <td
                        v-for="(cell, column) in week.days"
                        :key="cell.day"
                        role="gridcell"
                        :aria-selected="cell.day === selected ? 'true' : 'false'"
                        :class="MONTH_NAVIGATOR_CELL"
                    >
                        <button
                            type="button"
                            data-slot="month-navigator-day"
                            :data-day="cell.day"
                            :data-outside="cell.outside ? '' : undefined"
                            :disabled="cell.disabled"
                            :aria-label="dayName(cell.day)"
                            :aria-current="cell.day === todayDay ? 'date' : undefined"
                            :tabindex="isActive({ kind: 'day', day: cell.day }) ? 0 : -1"
                            :class="dayClass(cell.day, cell.outside, cell.disabled, column)"
                            @click="onDayPress(cell.day)"
                            @focus="ownSpot = { kind: 'day', day: cell.day }"
                        >
                            <span
                                data-slot="month-navigator-number"
                                :class="
                                    cn(
                                        MONTH_NAVIGATOR_NUMBER,
                                        large && MONTH_NAVIGATOR_NUMBER_LARGE,
                                    )
                                "
                                >{{ words.dayNumber(cell.day) }}</span
                            >
                            <span
                                v-if="readMarks.has(cell.day)"
                                data-slot="month-navigator-mark"
                                aria-hidden="true"
                                :class="markClass(cell.day, cell.disabled)"
                            />
                        </button>
                    </td>
                </tr>
            </tbody>
        </table>
        <span
            data-slot="month-navigator-status"
            role="status"
            aria-live="polite"
            :class="MONTH_NAVIGATOR_STATUS"
            >{{ status }}</span
        >
    </div>
</template>
