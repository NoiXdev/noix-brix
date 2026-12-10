<script setup lang="ts">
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
    type WeekStart,
} from '@noix-dev/brix-core';
import {
    computed,
    getCurrentInstance,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    useTemplateRef,
    watch,
} from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { Badge } from '../badge';
import { Button } from '../button';
import { resolveWeekStart } from '../date-picker/CalendarPanel.vue';
import { useDateDefaults } from '../date-picker/dateDefaults';
import { EmptyState } from '../empty-state';
import { ChevronLeftIcon, ChevronRightIcon } from '../icon';
import { PopoverPanel } from '../popover-panel';
import { SegmentedChoice } from '../segmented-choice';
import CalendarEventButton from './CalendarEventButton.vue';
import type { CalendarEvent, CalendarRange, CalendarViewName } from './calendarEvent';
import {
    CALENDAR_AGENDA,
    CALENDAR_AGENDA_DAY,
    CALENDAR_AGENDA_DOT,
    CALENDAR_AGENDA_LIST,
    CALENDAR_AGENDA_ROW,
    CALENDAR_AGENDA_TIME,
    CALENDAR_ALL_DAY,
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

/**
 * A read-only display of the caller's events: a month grid, a week of hours, or an agenda of the
 * week's days. The range is the caller's: `date` (any day in it) and `view` are models, Today,
 * Previous, Next and the view switch ask for a new one, and `range-change` reports the first and
 * last day on mount and whenever either changes. Creating or moving events is not offered.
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
 * Enter calls `day-open` when it has a listener. Left and right follow the reading direction. Tab
 * from the active day walks its events, all-day first, then "+n more", then leaves; only the
 * active day's events are in the sequence. Escape on an event returns to its day. A month cell
 * draws three rows; a crowded day draws two and "+n more", which opens the day's whole list in a
 * panel and takes the focus back when it closes. A title is written as text, never as markup.
 *
 * The agenda is no grid: a heading per day that has events (one level below `titleAs`) and a list
 * of buttons, with the `event-status` slot at the end of each row, or the empty state.
 *
 * @slot event-status { event: CalendarEvent } - The end of an agenda row: the caller's status badge, say.
 */
const props = withDefaults(
    defineProps<{
        /** The caller's events, in any order; equal starts keep the order given. */
        events: CalendarEvent[];
        /** The view, as `v-model:view`; the month when not given. */
        view?: CalendarViewName;
        /** Any day of the range ('YYYY-MM-DD'), as `v-model:date`; today when not given. */
        date?: string;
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
        titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    }>(),
    {
        view: undefined,
        date: undefined,
        timeZone: undefined,
        locale: undefined,
        weekStart: undefined,
        weekNumbers: false,
        hours: () => [0, 24],
        now: undefined,
        titleAs: 'h2',
    },
);

const emit = defineEmits<{
    /** The view the reader asked for. */
    'update:view': [view: CalendarViewName];
    /** The day the reader asked for, any day of the range to show. */
    'update:date': [date: string];
    /** The view's first and last day, on mount and whenever view or date changes. */
    'range-change': [range: CalendarRange];
    /** The reader pressed an event, or Enter or Space on it. */
    'event-open': [event: CalendarEvent];
    /** Enter on a day; only offered when something listens. */
    'day-open': [day: string];
}>();

defineSlots<{
    'event-status'?: (scope: { event: CalendarEvent }) => unknown;
}>();

const instance = getCurrentInstance();
const labels = useUiLabels();
const defaults = useDateDefaults();

// --- the clock -------------------------------------------------------------------------------

const clock = ref(Date.now());
let ticking: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
    clock.value = Date.now();
    ticking = setInterval(() => {
        clock.value = Date.now();
    }, 60_000);
});
onBeforeUnmount(() => clearInterval(ticking));

const nowMs = computed(() =>
    props.now === undefined
        ? clock.value
        : typeof props.now === 'number'
          ? props.now
          : new Date(props.now).getTime(),
);

// --- language, zone and week start --------------------------------------------------------------

const zone = computed(() => props.timeZone ?? defaults.value.timeZone);
const locale = computed(() =>
    calendarLocale(
        props.locale ??
            defaults.value.locale ??
            (typeof document !== 'undefined' ? document.documentElement.lang : undefined),
    ),
);
// The date defaults' week start is not read: its built-in Monday cannot be told apart from a
// setting, and the calendar's own default is the language's week.
const weekStartDay = computed(() => resolveWeekStart(props.weekStart ?? 'locale', locale.value));
const text = computed(() => calendarText(locale.value, zone.value));
const today = computed(() => zonedDay(nowMs.value, zone.value));

// --- the models ------------------------------------------------------------------------------

const ownView = ref<CalendarViewName>(props.view ?? 'month');
const ownDate = ref<string>(props.date ?? today.value);
const view = computed<CalendarViewName>(() => props.view ?? ownView.value);
const date = computed(() => props.date ?? ownDate.value);

function askView(next: string): void {
    const value = next as CalendarViewName;
    ownView.value = value;
    emit('update:view', value);
    announceSoon();
}

function askDate(next: string): void {
    ownDate.value = next;
    emit('update:date', next);
    announceSoon();
}

const range = computed(() => calendarRange(view.value, date.value, weekStartDay.value));

watch(
    () => [view.value, range.value.start, range.value.end] as const,
    ([v, start, end]) => emit('range-change', { view: v, start, end }),
    { immediate: true },
);

// --- the status line ---------------------------------------------------------------------------

const title = computed(() => text.value.title(view.value, date.value, weekStartDay.value));
const status = ref('');
let pending = false;

/** Says `words`; a message equal to the last takes or loses a zero-width mark, so it is said again. */
function say(words: string): void {
    status.value = status.value === words ? `${words}\u200B` : words;
}

/** Announces the title once the range the reader asked for is drawn. */
function announceSoon(): void {
    pending = true;
    void nextTick(() => {
        if (!pending) return;
        pending = false;
        say(title.value);
    });
}

watch(title, (next) => {
    if (pending) return;
    say(next);
});

// --- the active day ------------------------------------------------------------------------------

/** The days the grid's tab stop may rest on: the whole grid in the month, the week otherwise. */
function inRange(day: string): boolean {
    return day >= range.value.start && day <= range.value.end;
}

function startDay(): string {
    if (inRange(today.value)) return today.value;
    return view.value === 'month' ? `${date.value.slice(0, 7)}-01` : range.value.start;
}

const activeDay = ref(startDay());
watch(range, () => {
    if (!inRange(activeDay.value)) activeDay.value = startDay();
});

const gridRef = useTemplateRef<HTMLElement>('grid');

function focusActive(): void {
    void nextTick(() => {
        gridRef.value
            ?.querySelector<HTMLElement>(
                `[data-slot="calendar-view-day"][data-day="${activeDay.value}"]`,
            )
            ?.focus();
    });
}

function moveTo(day: string): void {
    activeDay.value = day;
    if (!inRange(day)) askDate(day);
    focusActive();
}

function isRtl(element: HTMLElement): boolean {
    const holder = element.closest('[dir]');
    return holder?.getAttribute('dir') === 'rtl';
}

function listened(name: 'onDayOpen'): boolean {
    const given = instance?.vnode.props;
    return given?.[name] !== undefined || given?.[`${name}Once`] !== undefined;
}

function onGridKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (target.getAttribute('data-slot') !== 'calendar-view-day') return;
    const day = target.getAttribute('data-day')!;
    const back = isRtl(target) ? 1 : -1;
    const weekFirst = addDays(
        day,
        -((new Date(`${day}T00:00:00Z`).getUTCDay() - weekStartDay.value + 7) % 7),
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
            if (view.value === 'month') next = addDays(day, -7);
            else event.preventDefault();
            break;
        case 'ArrowDown':
            if (view.value === 'month') next = addDays(day, 7);
            else event.preventDefault();
            break;
        case 'Home':
            next = event.ctrlKey ? range.value.start : weekFirst;
            break;
        case 'End':
            next = event.ctrlKey ? range.value.end : addDays(weekFirst, 6);
            break;
        case 'PageUp':
            next = calendarStep(view.value, day, -1);
            break;
        case 'PageDown':
            next = calendarStep(view.value, day, 1);
            break;
        case 'Enter':
            if (!event.repeat && listened('onDayOpen')) {
                event.preventDefault();
                emit('day-open', day);
            }
            return;
        default:
            return;
    }
    if (next === null) return;
    event.preventDefault();
    moveTo(next);
}

function onDayFocus(day: string): void {
    activeDay.value = day;
}

// --- the toolbar ------------------------------------------------------------------------------

function goToday(): void {
    activeDay.value = today.value;
    if (date.value === today.value) {
        // Nothing to move: the range is drawn already, and the reader still hears where it is.
        say(title.value);
        return;
    }
    askDate(today.value);
}

function goBy(n: number): void {
    askDate(calendarStep(view.value, date.value, n));
}

const previousLabel = computed(() =>
    view.value === 'month'
        ? labels.value.calendarViewPreviousMonth
        : labels.value.calendarViewPreviousWeek,
);
const nextLabel = computed(() =>
    view.value === 'month' ? labels.value.calendarViewNextMonth : labels.value.calendarViewNextWeek,
);
const viewOptions = computed(() => [
    { value: 'month', label: labels.value.calendarViewMonth },
    { value: 'week', label: labels.value.calendarViewWeek },
    { value: 'agenda', label: labels.value.calendarViewAgenda },
]);
const weekNumberLabel = computed(() =>
    formatLabel(labels.value.calendarViewWeekNumber, { n: isoWeek(addDays(range.value.start, 3)) }),
);

// --- names ------------------------------------------------------------------------------------

function eventName(event: CalendarEvent): string {
    return calendarEventName(event, text.value, labels.value.calendarViewAllDay);
}

function rowTime(event: CalendarEvent): string {
    return text.value.time(event.start);
}

function dayName(day: string, count: number): string {
    const parts = [text.value.dayName(day)];
    if (day === today.value) parts.push(labels.value.calendarViewToday);
    if (count === 1) parts.push(labels.value.calendarViewEvent);
    else if (count > 1) parts.push(formatLabel(labels.value.calendarViewEvents, { count }));
    return parts.join(', ');
}

const weekdays = computed(() =>
    Array.from({ length: 7 }, (_, i) => text.value.weekday(addDays(range.value.start, i))),
);

// --- the views -----------------------------------------------------------------------------------

const month = shallowRef(calendarMonth(date.value, weekStartDay.value, props.events, zone.value));
watch(
    () => [date.value, weekStartDay.value, props.events, zone.value, view.value] as const,
    () => {
        if (view.value === 'month') {
            month.value = calendarMonth(date.value, weekStartDay.value, props.events, zone.value);
        }
    },
);

const week = computed(() =>
    view.value === 'week'
        ? calendarWeek(date.value, weekStartDay.value, props.events, zone.value)
        : null,
);
const agenda = computed(() =>
    view.value === 'agenda'
        ? calendarAgenda(date.value, weekStartDay.value, props.events, zone.value)
        : [],
);

const firstHour = computed(() => Math.max(0, Math.min(23, Math.floor(props.hours[0]))));
const lastHour = computed(() =>
    Math.max(firstHour.value + 1, Math.min(24, Math.ceil(props.hours[1]))),
);
const hourList = computed(() =>
    Array.from({ length: lastHour.value - firstHour.value }, (_, i) =>
        text.value.hour(firstHour.value + i),
    ),
);
const hourPx = (minutes: number) => {
    const from = firstHour.value * 60;
    const to = lastHour.value * 60;
    return Math.round(((Math.max(from, Math.min(to, minutes)) - from) * 40) / 60);
};
const allDayHeight = computed(() => Math.max(26, (week.value?.lanes ?? 0) * 20 + 6));
const nowTop = computed(() => {
    if (!week.value || !week.value.days.includes(today.value)) return null;
    const minutes = zonedMinutes(nowMs.value, zone.value);
    if (minutes < firstHour.value * 60 || minutes > lastHour.value * 60) return null;
    return hourPx(minutes);
});

const subHeading = computed(
    () => `h${Math.min(6, Number(props.titleAs.slice(1)) + 1)}` as 'h2' | 'h3' | 'h4' | 'h5' | 'h6',
);

// --- the "+n more" panels ---------------------------------------------------------------------------

const openMore = ref<string | null>(null);

function setMore(day: string, open: boolean): void {
    if (open) openMore.value = day;
    else if (openMore.value === day) openMore.value = null;
}

function openEvent(event: CalendarEvent): void {
    emit('event-open', event);
}

function openFromList(event: CalendarEvent): void {
    openMore.value = null;
    emit('event-open', event);
}

const emptyText = computed(() =>
    formatLabel(labels.value.calendarViewEmptyText, {
        start: text.value.day(range.value.start),
        end: text.value.day(range.value.end),
    }),
);
</script>

<template>
    <div data-slot="calendar-view" :data-view="view" :class="CALENDAR_ROOT">
        <div data-slot="calendar-view-toolbar" :class="CALENDAR_TOOLBAR">
            <Button type="button" variant="outline" size="sm" @click="goToday">
                {{ labels.calendarViewTodayLabel }}
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :aria-label="previousLabel"
                @click="goBy(-1)"
            >
                <ChevronLeftIcon class="rtl:-scale-x-100" />
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :aria-label="nextLabel"
                @click="goBy(1)"
            >
                <ChevronRightIcon class="rtl:-scale-x-100" />
            </Button>
            <component :is="titleAs" data-slot="calendar-view-title" :class="CALENDAR_TITLE">{{
                title
            }}</component>
            <span v-if="weekNumbers && view !== 'month'" :class="CALENDAR_TITLE_WEEK">{{
                weekNumberLabel
            }}</span>
            <SegmentedChoice
                :class="CALENDAR_SWITCH"
                :model-value="view"
                :options="viewOptions"
                :group-label="labels.calendarViewViews"
                testid-prefix="calendar-view-switch"
                @update:model-value="askView"
            />
        </div>

        <div
            v-if="view === 'month'"
            ref="grid"
            role="grid"
            data-slot="calendar-view-grid"
            :aria-label="title"
            :class="CALENDAR_BOX"
            @keydown="onGridKeydown"
        >
            <div
                role="row"
                :class="cn(weekNumbers ? CALENDAR_COLUMNS_WEEKS : CALENDAR_COLUMNS, CALENDAR_HEAD)"
            >
                <span v-if="weekNumbers" role="columnheader" :class="CALENDAR_HEAD_CELL">
                    <span class="sr-only">{{ labels.calendarViewWeek }}</span>
                </span>
                <span
                    v-for="name in weekdays"
                    :key="name"
                    role="columnheader"
                    :class="CALENDAR_HEAD_CELL"
                    >{{ name }}</span
                >
            </div>
            <div
                v-for="row in month"
                :key="row.days[0]!.day"
                role="row"
                :class="cn(weekNumbers ? CALENDAR_COLUMNS_WEEKS : CALENDAR_COLUMNS, CALENDAR_WEEK)"
            >
                <span
                    v-if="weekNumbers"
                    role="rowheader"
                    data-slot="calendar-view-week-number"
                    :class="CALENDAR_WEEK_NUMBER"
                    >{{ isoWeek(addDays(row.days[0]!.day, 3)) }}</span
                >
                <div
                    v-for="(cell, col) in row.days"
                    :key="cell.day"
                    role="gridcell"
                    data-slot="calendar-view-day"
                    :data-day="cell.day"
                    :data-today="cell.day === today ? '' : undefined"
                    :data-outside="cell.outside ? '' : undefined"
                    :aria-current="cell.day === today ? 'date' : undefined"
                    :aria-label="dayName(cell.day, cell.all.length)"
                    :tabindex="cell.day === activeDay ? 0 : -1"
                    :class="cn(CALENDAR_DAY, col === 0 && !weekNumbers && CALENDAR_DAY_FIRST)"
                    @focus="onDayFocus(cell.day)"
                >
                    <span
                        aria-hidden="true"
                        :class="
                            cn(
                                CALENDAR_DAY_NUMBER,
                                cell.outside && CALENDAR_DAY_NUMBER_OUTSIDE,
                                cell.day === today && CALENDAR_TODAY_RING,
                            )
                        "
                        >{{ Number(cell.day.slice(8)) }}</span
                    >
                    <CalendarEventButton
                        v-for="item in cell.rows"
                        :key="String(item.event.id)"
                        :kind="item.kind"
                        :event="item.event"
                        :name="eventName(item.event)"
                        :time="item.kind === 'timed' ? rowTime(item.event) : ''"
                        :tabindex="cell.day === activeDay ? 0 : -1"
                        :row="item.row"
                        :starts="item.starts"
                        :ends="item.ends"
                        :joins-before="item.joinsBefore"
                        :joins-after="item.joinsAfter"
                        :lead="item.lead"
                        @open="openEvent"
                    />
                    <PopoverPanel
                        v-if="cell.moreRow !== null"
                        :class="CALENDAR_MORE_PANEL"
                        :open="openMore === cell.day"
                        @update:open="(open: boolean) => setMore(cell.day, open)"
                    >
                        <template #trigger>
                            <button
                                type="button"
                                data-slot="calendar-view-more"
                                :tabindex="cell.day === activeDay ? 0 : -1"
                                :class="CALENDAR_MORE"
                                :style="{ gridRow: String(cell.moreRow + 2) }"
                            >
                                {{ formatLabel(labels.calendarViewMore, { count: cell.hidden }) }}
                            </button>
                        </template>
                        <template #panel>
                            <p :class="CALENDAR_MORE_HEADING">{{ text.dayName(cell.day) }}</p>
                            <ul :class="CALENDAR_MORE_LIST">
                                <li v-for="item in cell.all" :key="String(item.id)">
                                    <button
                                        type="button"
                                        data-slot="calendar-view-event"
                                        data-kind="timed"
                                        :data-tone="toneParts(item.tone).name"
                                        :data-event="String(item.id)"
                                        :aria-label="eventName(item)"
                                        :class="cn(CALENDAR_ROW, 'w-full')"
                                        @click="openFromList(item)"
                                    >
                                        <span
                                            :class="cn(CALENDAR_DOT, toneParts(item.tone).dot)"
                                            :style="
                                                toneParts(item.tone).name === 'custom'
                                                    ? toneParts(item.tone).style
                                                    : undefined
                                            "
                                        />
                                        <span :class="CALENDAR_TIME">{{
                                            calendarEventTime(item, text, labels.calendarViewAllDay)
                                        }}</span>
                                        <span :class="CALENDAR_LABEL">{{ item.title }}</span>
                                    </button>
                                </li>
                            </ul>
                        </template>
                    </PopoverPanel>
                </div>
            </div>
        </div>

        <div v-else-if="view === 'week' && week" :class="CALENDAR_BOX">
            <div :class="CALENDAR_WEEK_SCROLL">
                <div aria-hidden="true" :class="CALENDAR_HOURS">
                    <div :class="CALENDAR_HOURS_HEAD" :style="{ height: `${36 + allDayHeight}px` }">
                        {{ labels.calendarViewAllDay }}
                    </div>
                    <div v-for="hour in hourList" :key="hour" :class="CALENDAR_HOUR">
                        {{ hour }}
                    </div>
                </div>
                <div
                    ref="grid"
                    role="grid"
                    data-slot="calendar-view-grid"
                    :aria-label="title"
                    :class="CALENDAR_WEEK_GRID"
                    @keydown="onGridKeydown"
                >
                    <div role="row" class="contents">
                        <div
                            v-for="(day, col) in week.days"
                            :key="day"
                            role="gridcell"
                            data-slot="calendar-view-day"
                            :data-day="day"
                            :data-today="day === today ? '' : undefined"
                            :aria-current="day === today ? 'date' : undefined"
                            :aria-label="
                                dayName(
                                    day,
                                    week.cells[col]!.all.length +
                                        week.timed.filter((t) => t.day === col).length,
                                )
                            "
                            :tabindex="day === activeDay ? 0 : -1"
                            :class="CALENDAR_COLUMN"
                            @focus="onDayFocus(day)"
                        >
                            <div :class="CALENDAR_COLUMN_HEAD">
                                <div aria-hidden="true" :class="CALENDAR_COLUMN_DAY">
                                    {{ weekdays[col]
                                    }}<b
                                        :class="
                                            cn(
                                                CALENDAR_COLUMN_NUMBER,
                                                day === today && CALENDAR_TODAY_RING,
                                            )
                                        "
                                        >{{ Number(day.slice(8)) }}</b
                                    >
                                </div>
                                <div
                                    :class="CALENDAR_ALL_DAY"
                                    :style="{
                                        height: `${allDayHeight}px`,
                                        gridTemplateRows: `repeat(${Math.max(1, week.lanes)}, 20px)`,
                                    }"
                                >
                                    <CalendarEventButton
                                        v-for="item in week.cells[col]!.rows"
                                        :key="String(item.event.id)"
                                        kind="bar"
                                        :event="item.event"
                                        :name="eventName(item.event)"
                                        :tabindex="day === activeDay ? 0 : -1"
                                        :row="item.row"
                                        :row-base="1"
                                        :starts="item.starts"
                                        :ends="item.ends"
                                        :joins-before="item.joinsBefore"
                                        :joins-after="item.joinsAfter"
                                        :lead="item.lead"
                                        @open="openEvent"
                                    />
                                </div>
                            </div>
                            <div
                                :class="CALENDAR_HOURS_BODY"
                                :style="{ height: `${(lastHour - firstHour) * 40}px` }"
                            >
                                <CalendarEventButton
                                    v-for="block in week.timed.filter((t) => t.day === col)"
                                    :key="String(block.event.id)"
                                    kind="block"
                                    :event="block.event"
                                    :name="eventName(block.event)"
                                    :time="
                                        calendarEventTime(
                                            block.event,
                                            text,
                                            labels.calendarViewAllDay,
                                        )
                                    "
                                    :tabindex="day === activeDay ? 0 : -1"
                                    :top="hourPx(block.top)"
                                    :height="
                                        Math.max(
                                            hourPx(block.top + block.height) -
                                                hourPx(block.top) -
                                                2,
                                            14,
                                        )
                                    "
                                    :column="block.column"
                                    :columns="block.columns"
                                    @open="openEvent"
                                />
                                <span
                                    v-if="nowTop !== null && day === today"
                                    aria-hidden="true"
                                    data-slot="calendar-view-now"
                                    :class="CALENDAR_NOW"
                                    :style="{ top: `${nowTop}px` }"
                                    ><span :class="CALENDAR_NOW_DOT"
                                /></span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div v-else-if="view === 'agenda'" :class="CALENDAR_AGENDA">
            <EmptyState
                v-if="agenda.length === 0"
                :title="labels.calendarViewEmptyTitle"
                :title-as="subHeading"
                :description="emptyText"
            />
            <section
                v-for="entry in agenda"
                :key="entry.day"
                data-slot="calendar-view-agenda-day"
                :data-day="entry.day"
            >
                <component :is="subHeading" :class="CALENDAR_AGENDA_DAY"
                    >{{ text.dayName(entry.day)
                    }}<Badge v-if="entry.day === today" tone="neutral">{{
                        labels.calendarViewTodayLabel
                    }}</Badge></component
                >
                <ol :class="CALENDAR_AGENDA_LIST">
                    <li v-for="event in entry.events" :key="String(event.id)">
                        <button
                            type="button"
                            data-slot="calendar-view-event"
                            data-kind="agenda"
                            :data-tone="toneParts(event.tone).name"
                            :data-event="String(event.id)"
                            :aria-label="eventName(event)"
                            :class="CALENDAR_AGENDA_ROW"
                            @click="openEvent(event)"
                        >
                            <span :class="CALENDAR_AGENDA_TIME">{{
                                calendarEventTime(event, text, labels.calendarViewAllDay)
                            }}</span>
                            <span
                                :class="cn(CALENDAR_AGENDA_DOT, toneParts(event.tone).dot)"
                                :style="
                                    toneParts(event.tone).name === 'custom'
                                        ? toneParts(event.tone).style
                                        : undefined
                                "
                            />
                            <span :class="CALENDAR_LABEL">{{ event.title }}</span>
                            <span><slot name="event-status" :event="event" /></span>
                        </button>
                    </li>
                </ol>
            </section>
        </div>

        <span
            data-slot="calendar-view-status"
            role="status"
            aria-live="polite"
            :class="CALENDAR_STATUS"
            >{{ status }}</span
        >
    </div>
</template>
