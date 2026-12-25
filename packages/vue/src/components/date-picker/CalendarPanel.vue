<script lang="ts">
import { CalendarDate, getDayOfWeek } from '@internationalized/date';
import type { WeekStart, Weekday } from '@noix-dev/brix-core';

const WEEKDAYS: Record<Exclude<WeekStart, 'locale'>, Weekday> = {
    sun: 0,
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
};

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
</script>

<script setup lang="ts">
import {
    getLocalTimeZone,
    parseDate,
    today as todayIn,
    type DateValue,
} from '@internationalized/date';
import {
    CalendarCell,
    CalendarCellTrigger,
    CalendarGrid,
    CalendarGridBody,
    CalendarGridHead,
    CalendarGridRow,
    CalendarHeadCell,
    CalendarNext,
    CalendarPrev,
    CalendarRoot,
} from 'reka-ui';
import { DATE_PICKER_LABELS, isWithin, resolveDateLocale } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue';
import { cn } from '../../lib/cn';
import { usePageLanguage } from '../../lib/pageLanguage';
import { ChevronLeftIcon, ChevronRightIcon } from '../icon';

/**
 * The calendar the date fields open: header variant A (‹ month ▾ year ▾ ›), a grid whose week
 * starts on `weekStart` (Monday unless the field says otherwise) and the "Today" / "Clear" footer. It only reports what was chosen; the field decides
 * what a pick means (commit and close, set one end of a range, stay open for a time).
 *
 * Dates go in and out as 'YYYY-MM-DD' strings and are only ever converted through
 * `@internationalized/date`'s CalendarDate, which has no time and no timezone. This is the one
 * file in the package that imports that library, which is why it is an optional peer.
 *
 * The chevrons are the `prev-icon` and `next-icon` slots (ADR 0013); each is used at both of the
 * places the header can sit (above one month, or on either side of two).
 */
const props = withDefaults(
    defineProps<{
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
         * The language of the month and weekday names, already resolved by the field. Without
         * one the panel takes the provided language, else `<html lang>` once it has mounted,
         * German when that is empty or refused.
         */
        locale?: string;
        /** The first column of the grid, 0 for Sunday; Monday by default. */
        weekStart?: Weekday;
        /** The IANA zone whose date is "today"; the browser's own when absent or unknown. */
        timeZone?: string;
    }>(),
    {
        min: '',
        max: '',
        months: 1,
        range: undefined,
        large: false,
        hint: '',
        locale: undefined,
        weekStart: 1,
        timeZone: undefined,
    },
);

const emit = defineEmits<{
    (e: 'pick', iso: string): void;
    (e: 'today'): void;
    (e: 'clear'): void;
}>();

const labels = useFamilyLabels(DATE_PICKER_LABELS);

/** The first year the year list offers when no `min` narrows it. */
const FIRST_YEAR = 1920;
/** How far past the current year the year list reaches when no `max` narrows it. */
const YEARS_AHEAD = 20;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function toDate(iso: string | undefined): CalendarDate | undefined {
    return iso && ISO_DATE.test(iso) ? parseDate(iso) : undefined;
}

// Month and weekday names follow the field's language, else the page's (`usePageLanguage`: the
// provided language, else the document's once the panel has mounted). A tag `Intl` refuses (the
// underscore form a server writes) gives German rather than a throw.
const pageLanguage = usePageLanguage();
const locale = computed(() => props.locale ?? resolveDateLocale(pageLanguage.value));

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

// Taken as the panel opens, and again only when the zone changes: the prop is live.
const todayDate = computed(() => todayIn(todayZone(props.timeZone)));
const todayIso = computed(() => todayDate.value.toString());

const minDate = computed(() => toDate(props.min));
const maxDate = computed(() => toDate(props.max));
const selectedDate = computed(() => toDate(props.selected));

/** Where the calendar opens: the selection, else today kept inside the bounds. */
function initialView(): CalendarDate {
    const anchor = selectedDate.value ?? toDate(props.range?.from) ?? toDate(props.range?.to);
    if (anchor) {
        return anchor;
    }
    if (minDate.value && todayDate.value.compare(minDate.value) < 0) {
        return minDate.value;
    }
    if (maxDate.value && todayDate.value.compare(maxDate.value) > 0) {
        return maxDate.value;
    }
    return todayDate.value;
}

// reka's "placeholder": the focused day, which also decides the month on show.
const view = shallowRef<DateValue>(initialView());

watch(selectedDate, (date) => {
    if (date) {
        view.value = date;
    }
});

const monthNames = computed(() => {
    const format = new Intl.DateTimeFormat(locale.value, { month: 'long' });
    return Array.from({ length: 12 }, (_, i) => format.format(new Date(2024, i, 1)));
});

// 1 January 2024 was a Monday; the header starts at the week's first day. Some locales end the
// short form with a dot ("Mo."); the grid header does without.
const weekdayNames = computed(() => {
    const format = new Intl.DateTimeFormat(locale.value, { weekday: 'short' });
    const sinceMonday = (props.weekStart + 6) % 7;
    return Array.from({ length: 7 }, (_, i) =>
        format.format(new Date(2024, 0, 1 + sinceMonday + i)).replace(/\.$/, ''),
    );
});

/** Newest first. Stretched to the month on show, so an old stored date still has its year. */
const years = computed(() => {
    const first = Math.min(minDate.value?.year ?? FIRST_YEAR, view.value.year);
    const last = Math.max(
        maxDate.value?.year ?? todayDate.value.year + YEARS_AHEAD,
        view.value.year,
    );
    return Array.from({ length: last - first + 1 }, (_, i) => last - i);
});

/** "Oktober 2026": the plain title above each month of the two-month view. */
const titleFormat = computed(
    () => new Intl.DateTimeFormat(locale.value, { month: 'long', year: 'numeric' }),
);

function monthTitle(month: DateValue): string {
    return titleFormat.value.format(new Date(month.year, month.month - 1, 1));
}

/** Two months side by side show each day once: the days spilling in from a neighbour stay blank. */
const twoMonths = computed(() => props.months === 2);

function setMonth(event: Event): void {
    view.value = view.value.set({ month: Number((event.target as HTMLSelectElement).value) });
}

function setYear(event: Event): void {
    view.value = view.value.set({ year: Number((event.target as HTMLSelectElement).value) });
}

const todayAllowed = computed(() => isWithin(todayIso.value, props.min, props.max));

// In range mode reka holds no selection (`null` keeps it controlled, so a click does not
// select the clicked day inside reka): the ends are marked and styled from `range`.
const model = computed(() => (props.range ? null : selectedDate.value));

function onPick(value: DateValue | DateValue[] | undefined): void {
    if (value && !Array.isArray(value)) {
        emit('pick', value.toString());
    }
}

/** Range marks for one day, as data attributes (empty when no range is shown). */
function rangeAttrs(iso: string): Record<string, string> {
    const from = props.range?.from ?? '';
    const to = props.range?.to ?? '';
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

/** In range mode, the ends are the selected days: reka's own marks on the cell and the day. */
function isRangeEnd(iso: string): boolean {
    return (
        props.range !== undefined &&
        iso !== '' &&
        (iso === props.range.from || iso === props.range.to)
    );
}

function rangeCellAttrs(iso: string): Record<string, string> {
    return isRangeEnd(iso) ? { 'aria-selected': 'true' } : {};
}

function rangeDayAttrs(iso: string): Record<string, string> {
    return isRangeEnd(iso) ? { ...rangeAttrs(iso), 'data-selected': 'true' } : rangeAttrs(iso);
}

/**
 * The look of one day. Worked out here rather than from reka's slot props, which only reach
 * the cell's content, not the button itself; reka's data attributes (data-today,
 * data-selected, data-disabled …) are set on the button all the same.
 */
function dayClass(iso: string, viewMonth: number, dayMonth: number): string {
    const marks = rangeAttrs(iso);
    const start = 'data-range-start' in marks;
    const end = 'data-range-end' in marks;
    const bothEnds = Boolean(props.range?.from && props.range?.to);
    const selected = !props.range && iso === props.selected;
    const filled = selected || start || end;
    return cn(
        'text-foreground hover:bg-primary/10 w-full rounded-lg tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
        props.large ? 'h-10 text-sm' : 'h-8 text-[12.5px]',
        dayMonth !== viewMonth && 'text-muted-foreground/60',
        // Today: an orange ring, next to the aria-current mark. On the selected fill the ring is
        // the fill's ink, which the fill's own pair holds (5.79 at worst, noix light): the orange
        // read 1.05 to 3.08 against it in light and 1.03 to 1.53 in dark. It stands 2px in from
        // the edge behind a strip of the fill, so the 2px inset focus ring never covers it and
        // the two are not taken for each other (the owner's decision of 2026-12-25).
        iso === todayIso.value &&
            (filled
                ? 'shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_var(--primary-foreground)]'
                : 'shadow-[inset_0_0_0_1.5px_var(--brand-alt)] dark:shadow-[inset_0_0_0_1.5px_var(--brand-alt-light)]'),
        'data-in-range' in marks && 'bg-primary/20 rounded-none',
        bothEnds && start && !end && 'rounded-r-none',
        bothEnds && end && !start && 'rounded-l-none',
        filled &&
            'bg-primary text-primary-foreground hover:bg-primary focus-visible:ring-primary-foreground font-bold',
        !isWithin(iso, props.min, props.max) &&
            'text-muted-foreground/50 cursor-not-allowed line-through hover:bg-transparent',
    );
}

const root = useTemplateRef<HTMLElement>('root');

/** The day reka keeps in the tab order: the selection, or the focused day after paging. */
function focusDay(): void {
    root.value
        ?.querySelector<HTMLElement>('[data-reka-calendar-cell-trigger][tabindex="0"]')
        ?.focus();
}

// reka moves by day and week; PageUp / PageDown on a day move by a month, keeping the day.
// Elsewhere (the month and year selects) the keys keep their native meaning. Caught in the
// capture phase: reka (2.11+) pages on its own, but only when the target day lies outside the
// visible weeks, so 10 April from a March grid stayed in March.
function onKeydown(event: KeyboardEvent): void {
    const onDay =
        event.target instanceof Element &&
        event.target.closest('[data-reka-calendar-cell-trigger]') !== null;
    if (onDay && (event.key === 'PageUp' || event.key === 'PageDown')) {
        event.preventDefault();
        event.stopPropagation();
        void page(event.key === 'PageUp' ? -1 : 1);
    }
}

async function page(delta: number): Promise<void> {
    view.value = view.value.add({ months: delta });
    await nextTick();
    focusDay();
}

defineExpose({
    /** Moves focus into the grid, onto the selected (or focused) day. */
    focus: focusDay,
});

const navButton =
    'text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50';
const headerSelect =
    'border-border bg-popover text-foreground focus-visible:ring-ring focus-visible:ring-inset rounded-md border px-1 py-0.5 text-[12.5px] font-semibold outline-none focus-visible:ring-2';
const footerButton =
    'hover:bg-primary/10 rounded-md px-1.5 py-1 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50';
</script>

<template>
    <div
        ref="root"
        data-testid="date-picker-panel"
        data-slot="calendar-panel"
        :data-layout="props.large ? 'sheet' : twoMonths ? 'two' : 'one'"
        :class="
            cn('text-popover-foreground', props.large ? 'w-full' : twoMonths ? 'w-130' : 'w-63')
        "
        @keydown.capture="onKeydown"
    >
        <CalendarRoot
            v-slot="{ grid }"
            v-model:placeholder="view"
            :model-value="model"
            :min-value="minDate"
            :max-value="maxDate"
            :locale="locale"
            :week-starts-on="props.weekStart"
            :number-of-months="props.months"
            :calendar-label="labels.dateCalendar"
            prevent-deselect
            fixed-weeks
            @update:model-value="onPick"
        >
            <div v-if="!twoMonths" class="mb-1.5 flex items-center gap-1">
                <CalendarPrev
                    :aria-label="labels.datePrevMonth"
                    data-slot="calendar-nav"
                    :class="navButton"
                >
                    <slot name="prev-icon"><ChevronLeftIcon /></slot>
                </CalendarPrev>
                <div class="flex flex-1 justify-center gap-1">
                    <select
                        data-testid="date-picker-month"
                        data-slot="calendar-select"
                        :aria-label="labels.dateMonth"
                        :value="view.month"
                        :class="headerSelect"
                        @change="setMonth"
                    >
                        <option v-for="(name, i) in monthNames" :key="i" :value="i + 1">
                            {{ name }}
                        </option>
                    </select>
                    <select
                        data-testid="date-picker-year"
                        data-slot="calendar-select"
                        :aria-label="labels.dateYear"
                        :value="view.year"
                        :class="headerSelect"
                        @change="setYear"
                    >
                        <option v-for="year in years" :key="year" :value="year">
                            {{ year }}
                        </option>
                    </select>
                </div>
                <CalendarNext
                    :aria-label="labels.dateNextMonth"
                    data-slot="calendar-nav"
                    :class="navButton"
                >
                    <slot name="next-icon"><ChevronRightIcon /></slot>
                </CalendarNext>
            </div>

            <div :class="cn(twoMonths && 'flex gap-3.5')">
                <div
                    v-for="(month, index) in grid"
                    :key="month.value.toString()"
                    class="min-w-0 flex-1"
                >
                    <div v-if="twoMonths" class="mb-1.5 flex items-center gap-1">
                        <CalendarPrev
                            v-if="index === 0"
                            :aria-label="labels.datePrevMonth"
                            data-slot="calendar-nav"
                            :class="navButton"
                        >
                            <slot name="prev-icon"><ChevronLeftIcon /></slot>
                        </CalendarPrev>
                        <span
                            v-else
                            aria-hidden="true"
                            data-slot="calendar-nav-spacer"
                            class="size-7 shrink-0"
                        />
                        <div
                            data-testid="date-picker-month-title"
                            class="flex-1 text-center text-[12.5px] font-semibold"
                        >
                            {{ monthTitle(month.value) }}
                        </div>
                        <CalendarNext
                            v-if="index === grid.length - 1"
                            :aria-label="labels.dateNextMonth"
                            data-slot="calendar-nav"
                            :class="navButton"
                        >
                            <slot name="next-icon"><ChevronRightIcon /></slot>
                        </CalendarNext>
                        <span
                            v-else
                            aria-hidden="true"
                            data-slot="calendar-nav-spacer"
                            class="size-7 shrink-0"
                        />
                    </div>
                    <CalendarGrid class="w-full border-separate border-spacing-0.5">
                        <CalendarGridHead>
                            <CalendarGridRow>
                                <CalendarHeadCell
                                    v-for="name in weekdayNames"
                                    :key="name"
                                    class="text-muted-foreground py-1 text-center text-[10.5px] font-semibold"
                                >
                                    {{ name }}
                                </CalendarHeadCell>
                            </CalendarGridRow>
                        </CalendarGridHead>
                        <CalendarGridBody>
                            <CalendarGridRow
                                v-for="(week, w) in month.rows"
                                :key="`${month.value.toString()}-${w}`"
                            >
                                <template v-for="date in week" :key="date.toString()">
                                    <td
                                        v-if="twoMonths && date.month !== month.value.month"
                                        aria-hidden="true"
                                        :class="cn('p-0', props.large ? 'h-10' : 'h-8')"
                                    />
                                    <CalendarCell
                                        v-else
                                        :date="date"
                                        class="p-0"
                                        v-bind="rangeCellAttrs(date.toString())"
                                    >
                                        <!-- @vue-ignore: the engine's day trigger declares neither
                                             `type` nor `disabled`; both fall through to the button
                                             it draws (`as`), so a strict template check is told to
                                             accept them here. -->
                                        <CalendarCellTrigger
                                            as="button"
                                            type="button"
                                            :day="date"
                                            :month="month.value"
                                            data-slot="calendar-day"
                                            :data-date="date.toString()"
                                            v-bind="rangeDayAttrs(date.toString())"
                                            :disabled="
                                                !isWithin(date.toString(), props.min, props.max)
                                            "
                                            :aria-current="
                                                date.toString() === todayIso ? 'date' : undefined
                                            "
                                            :class="
                                                dayClass(
                                                    date.toString(),
                                                    month.value.month,
                                                    date.month,
                                                )
                                            "
                                        />
                                    </CalendarCell>
                                </template>
                            </CalendarGridRow>
                        </CalendarGridBody>
                    </CalendarGrid>
                </div>
            </div>
        </CalendarRoot>

        <div class="border-border mt-2 flex items-center justify-between border-t pt-2">
            <button
                v-if="!props.range"
                type="button"
                data-testid="date-picker-today"
                data-slot="calendar-footer-button"
                :disabled="!todayAllowed"
                :class="cn(footerButton, 'text-primary')"
                @click="emit('today')"
            >
                {{ labels.dateToday }}
            </button>
            <span v-else class="text-muted-foreground px-1.5 text-xs">{{ props.hint }}</span>
            <button
                type="button"
                data-testid="date-picker-reset"
                data-slot="calendar-footer-button"
                :class="cn(footerButton, 'text-muted-foreground hover:text-foreground')"
                @click="emit('clear')"
            >
                {{ labels.dateClear }}
            </button>
        </div>
    </div>
</template>
