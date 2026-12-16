<script setup lang="ts">
import {
    DATE_RANGE_PICKER_LABELS,
    BREAKPOINTS,
    dateInvalidFor,
    formatRange,
    parseRangeInput,
    RANGE_PRESETS,
    rangePreset,
    readControlSize,
    zoneToday,
    type DateFormatPattern,
    type RangePresetKey,
    type DateRangePickerLabels,
    type WeekStart,
} from '@noix-dev/brix-core';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed, ref, useTemplateRef, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import CalendarPanel, { resolveWeekStart } from '../date-picker/CalendarPanel.vue';
import DateField from '../date-picker/DateField.vue';
import { resolveDateSettings, useDateDefaults } from '../date-picker/dateDefaults';
import { usePageLanguage } from '../../lib/pageLanguage';
import { useDateField } from '../date-picker/useDateField';
import { resolveTodayZone } from '../date-picker/todayZone';
import type { FieldPassThrough } from '../../lib/passThrough';

/**
 * Whether typed ISO (`2026-03-05`, at either end) is read whatever `format` is. On by default
 * (stage 3, decision O3); `false` here makes it opt-in again in one line.
 */
const READ_TYPED_ISO = true;

/**
 * A from/to date field for list filters: one text field (`01.10.2026 – 31.10.2026`, `from …`,
 * `until …`) that can be typed into, and a calendar with presets and two months, one at the
 * touch size. The models are two ISO dates ('YYYY-MM-DD'), `''` when empty, and either side may
 * be empty on its own.
 * `id`, `name`, `data-testid`, `aria-*` and `required` land on the inner text input.
 *
 * Picking the end day or a preset commits and closes. Closing after only a start was picked
 * commits that start alone. Nothing is committed on the first click, so a filter does not
 * reload on a half-finished choice, and a commit equal to the current range emits nothing.
 *
 * Imported from `@noix-dev/brix-vue/date-range-picker`, and not through the root barrel: it draws the
 * calendar, which carries `@internationalized/date` (ADR 0014).
 *
 * The language of the month and weekday names is `locale`, else the provided language
 * (`createUiLanguage`), else `<html lang>` once mounted, else German when that is empty or
 * refused. Each end is typed and shown in `format` (day first, `DD.MM.YYYY`, when not given;
 * `'locale'` for the language's own), ISO included. `week-start` sets the calendar's
 * first column and the week "This week" counts (Monday when not given).
 *
 * The words in the field come from the `dateRangeFrom` and `dateRangeTo` labels, and typed text
 * in those words is read back, as are the built-in `from` / `ab` and `until` / `bis`.
 *
 * At the touch size (`data-brix-control-size="touch"` on the document root) the popover draws one
 * month instead of two: two months of 48px days beside the presets are wider than a tablet's
 * screen, while one month fits a 768px one. This is the one family that reads the control size
 * in script, because a month count cannot be a stylesheet rule: the calendar pages by the number
 * of months it shows. It is read (`readControlSize`) each time the calendar opens, never while
 * rendering, so a server render and the first client render agree, and a size changed between
 * two opens is followed at the next one.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The start of the range as ISO `'YYYY-MM-DD'`, or `''` for an open start. */
            from: string;
            /** The end of the range as ISO `'YYYY-MM-DD'`, or `''` for an open end. */
            to: string;
            /** Greys the field out; it cannot be typed into and the calendar does not open. */
            disabled?: boolean;
            /**
             * The language (a BCP 47 tag) of the calendar's names and of `format="locale"`; when not
             * given, the provided language (`createUiLanguage`), else the document's `<html lang>` once
             * the field has mounted, German when that is empty or refused.
             */
            locale?: string;
            /**
             * The order and separator each end is typed and shown in, or `'locale'` for the one the
             * language writes; `'DD.MM.YYYY'` when not given.
             */
            format?: 'locale' | DateFormatPattern;
            /**
             * The calendar's first column and the first day of "This week", or `'locale'` for the
             * language's own; Monday when not given.
             */
            weekStart?: WeekStart;
            /**
             * The IANA zone whose date is today: the calendar's ring, the presets and the one the open
             * calendar marks, and the century of a typed two-digit year. The browser's own zone when not
             * given; a zone the browser does not know is the browser's own too, with a development
             * warning.
             */
            timeZone?: string;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<FieldPassThrough, 'disabled' | 'placeholder'>
    >(),
    {
        disabled: false,
        locale: undefined,
        format: undefined,
        weekStart: undefined,
        timeZone: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** The committed start, after `update:range`. */
    (e: 'update:from', value: string): void;
    /** The committed end, after `update:range` and `update:from`. */
    (e: 'update:to', value: string): void;
    /** Both ends in one event, once per commit: what a filter view binds. */
    (e: 'update:range', value: DateRange): void;
}>();

const labels = useFamilyLabels(DATE_RANGE_PICKER_LABELS);
const defaults = useDateDefaults();
const pageLanguage = usePageLanguage();

const settings = computed(() =>
    resolveDateSettings(
        { locale: props.locale, format: props.format, weekStart: props.weekStart },
        defaults.value,
        pageLanguage.value,
    ),
);
const typedFormat = computed(() => settings.value.format);
const weekday = computed(() => resolveWeekStart(settings.value.weekStart, settings.value.locale));
/** The zone whose date is today, or none for the browser's own. */
const zone = computed(() => resolveTodayZone('DateRangePicker', props.timeZone));
const errorText = computed(() => dateInvalidFor(typedFormat.value, labels.value));

/** A range as the field writes it, in the typed format. */
function written(from: string, to: string): string {
    return formatRange(from, to, labels.value, typedFormat.value);
}

const fieldRef = useTemplateRef<InstanceType<typeof DateField>>('field');
const panelRef = useTemplateRef<InstanceType<typeof CalendarPanel>>('panel');

const { open, error } = useDateField(
    () => fieldRef.value?.input,
    seed,
    () => errorText.value,
);

interface DateRange {
    from: string;
    to: string;
}

/** The range this field last showed as committed: the models, or what it just emitted. */
const current = ref<DateRange>({ from: props.from, to: props.to });
/** Set between the first and the second click: a start that is picked but not committed. */
const draft = ref<DateRange | null>(null);
/** What the field and the calendar show: the draft while a start is being picked. */
const shown = computed<DateRange>(() => draft.value ?? current.value);

const text = ref(written(props.from, props.to));

function show(range: DateRange): void {
    text.value = written(range.from, range.to);
}

/** Shows the models and drops a pending error or pick. Also a date field guard's `reset()`. */
function seed(): void {
    current.value = { from: props.from, to: props.to };
    draft.value = null;
    show(current.value);
    error.value = false;
}

// A form that re-seeds or resets replaces what is shown, and drops a pending error or pick.
watch([() => props.from, () => props.to], seed);
// A new typed format shows the range again in it and emits nothing.
watch(typedFormat, () => {
    show(shown.value);
    error.value = false;
});

/** Commits a range. One equal to the current one only tidies up: a filter would reload for nothing. */
function emitRange(range: DateRange): void {
    const unchanged = range.from === current.value.from && range.to === current.value.to;
    current.value = range;
    draft.value = null;
    show(range);
    error.value = false;
    if (unchanged) {
        return;
    }
    emit('update:range', { from: range.from, to: range.to });
    emit('update:from', range.from);
    emit('update:to', range.to);
}

/** Reads the typed text. Synchronous, so an Enter that submits a form submits this value. */
function commit(): void {
    const unchanged = written(shown.value.from, shown.value.to);
    if (text.value.trim() === unchanged) {
        text.value = unchanged;
        error.value = false;
        return;
    }
    const parsed = parseRangeInput(text.value, zoneToday(zone.value), {
        format: typedFormat.value,
        labels: labels.value,
        iso: READ_TYPED_ISO,
    });
    if (parsed.kind === 'empty') {
        emitRange({ from: '', to: '' });
    } else if (parsed.kind === 'invalid') {
        error.value = true;
    } else {
        emitRange({ from: parsed.from, to: parsed.to });
    }
}

// --- The calendar: a popover, or a bottom sheet below 768px (the popover is about 724px wide,
// and one month at the touch size). ---

// The shared table's `md`, asked as "narrower than md" rather than `!useBreakpoint('md')`:
// without matchMedia (on the server, in jsdom) the answer is false either way, and here that
// must mean the popover, as it always has.
const narrow = useBreakpoint(`(max-width: ${BREAKPOINTS.md - 1}px)`);

/** Whether the calendar was opened at the touch size: one month then (see the docblock). */
const touchSize = ref(false);

watch(open, (isOpen) => {
    if (isOpen) {
        // Read as the calendar opens, before it renders: never during a render.
        touchSize.value = readControlSize() === 'touch';
    }
    if (!isOpen && draft.value !== null) {
        // Closed with only a start picked (Escape, a click outside): that start is the value.
        emitRange({ from: draft.value.from, to: '' });
    }
});

/** A day was clicked: the first click starts a range, the second ends it (earlier = swapped). */
function pick(iso: string): void {
    const start = draft.value;
    if (start === null) {
        draft.value = { from: iso, to: '' };
        show(draft.value);
        error.value = false;
        return;
    }
    emitRange(iso < start.from ? { from: iso, to: start.from } : { from: start.from, to: iso });
    open.value = false;
}

function pickPreset(key: RangePresetKey): void {
    emitRange(rangePreset(key, zoneToday(zone.value), weekday.value));
    open.value = false;
}

function reset(): void {
    emitRange({ from: '', to: '' });
    open.value = false;
}

const presetLabels = computed<Record<RangePresetKey, string>>(() => {
    const l: DateRangePickerLabels = labels.value;
    return {
        today: l.datePresetToday,
        thisWeek: l.datePresetThisWeek,
        thisMonth: l.datePresetThisMonth,
        lastMonth: l.datePresetLastMonth,
        last30Days: l.datePresetLast30Days,
        thisYear: l.datePresetThisYear,
        lastYear: l.datePresetLastYear,
    };
});

/** The preset the shown range equals, if any (the open calendar marks it). */
const activePreset = computed<RangePresetKey | null>(() => {
    const now = zoneToday(zone.value);
    const { from, to } = shown.value;
    return (
        RANGE_PRESETS.find((key) => {
            const range = rangePreset(key, now, weekday.value);
            return range.from === from && range.to === to;
        }) ?? null
    );
});
</script>

<template>
    <DateField
        ref="field"
        v-bind="$attrs"
        v-model:open="open"
        v-model:text="text"
        slot-name="date-range-picker"
        :class="props.class"
        :placeholder="labels.dateRangePlaceholder"
        :error-text="errorText"
        :narrow="narrow"
        keyboard="text"
        :error="error"
        :disabled="props.disabled"
        @commit="commit"
        @clear="emitRange({ from: '', to: '' })"
        @opened="panelRef?.focus()"
    >
        <!-- On a phone (the sheet): one month, and the presets as chips above it. -->
        <div :class="cn('flex', narrow ? 'flex-col gap-2.5' : 'gap-3.5')">
            <div
                :class="
                    cn(
                        'flex gap-0.5',
                        narrow
                            ? 'flex-wrap'
                            : 'border-border min-w-37.5 shrink-0 flex-col border-r pr-2.5',
                    )
                "
            >
                <button
                    v-for="key in RANGE_PRESETS"
                    :key="key"
                    type="button"
                    data-slot="date-range-picker-preset"
                    :data-testid="`date-range-preset-${key}`"
                    :aria-pressed="activePreset === key ? 'true' : 'false'"
                    :class="
                        cn(
                            'hover:bg-primary/10 rounded-md px-2 py-1.5 text-left text-[12.5px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                            narrow && 'px-2.5 py-1.5',
                            activePreset === key && 'bg-primary/10 text-primary font-semibold',
                        )
                    "
                    @click="pickPreset(key)"
                >
                    {{ presetLabels[key] }}
                </button>
            </div>
            <CalendarPanel
                ref="panel"
                :large="narrow"
                :months="narrow || touchSize ? 1 : 2"
                selected=""
                :range="shown"
                :hint="draft !== null ? labels.dateRangePickEnd : ''"
                :locale="settings.panelLocale"
                :week-start="weekday"
                :time-zone="zone"
                @pick="pick"
                @clear="reset"
            />
        </div>
    </DateField>
</template>
