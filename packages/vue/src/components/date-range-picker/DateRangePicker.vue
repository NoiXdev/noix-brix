<script setup lang="ts">
import {
    formatRange,
    parseRangeInput,
    RANGE_PRESETS,
    rangePreset,
    type RangePresetKey,
    type UiLabels,
} from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { useMediaQuery } from '@vueuse/core';
import { computed, ref, useTemplateRef, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import CalendarPanel from '../date-picker/CalendarPanel.vue';
import DateField from '../date-picker/DateField.vue';
import { useDateField } from '../date-picker/useDateField';

/**
 * A from/to date field for list filters: one text field (`01.10.2026 – 31.10.2026`, `from …`,
 * `until …`) that can be typed into, and a calendar with presets and two months. The models are
 * two ISO dates ('YYYY-MM-DD'), `''` when empty, and either side may be empty on its own.
 * `id`, `name`, `data-testid`, `aria-*` and `required` land on the inner text input.
 *
 * Picking the end day or a preset commits and closes. Closing after only a start was picked
 * commits that start alone. Nothing is committed on the first click, so a filter does not
 * reload on a half-finished choice, and a commit equal to the current range emits nothing.
 *
 * Imported from `@noix-dev/brix-vue/date-range-picker`, and not through the root barrel: it draws the
 * calendar, which carries `@internationalized/date` (ADR 0014).
 *
 * Hidden default: when `document.documentElement.lang` is empty, the calendar panel falls back
 * to the `'de'` locale for its month and weekday names. Set `<html lang>` to get another one.
 * The typed format is day first (`DD.MM.YYYY`) whatever the language.
 *
 * The words in the field come from the `dateRangeFrom` and `dateRangeTo` labels, but typing is
 * parsed by the core with `from` / `ab` and `until` / `bis` only: a catalogue that words them
 * differently shows text this field then rejects.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        /** The start of the range as ISO `'YYYY-MM-DD'`, or `''` for an open start. */
        from: string;
        /** The end of the range as ISO `'YYYY-MM-DD'`, or `''` for an open end. */
        to: string;
        /** Greys the field out; it cannot be typed into and the calendar does not open. */
        disabled?: boolean;
        class?: HTMLAttributes['class'];
    }>(),
    { disabled: false, class: undefined },
);

const emit = defineEmits<{
    /** The committed start, after `update:range`. */
    (e: 'update:from', value: string): void;
    /** The committed end, after `update:range` and `update:from`. */
    (e: 'update:to', value: string): void;
    /** Both ends in one event, once per commit: what a filter view binds. */
    (e: 'update:range', value: DateRange): void;
}>();

const labels = useUiLabels();

const fieldRef = useTemplateRef<InstanceType<typeof DateField>>('field');
const panelRef = useTemplateRef<InstanceType<typeof CalendarPanel>>('panel');

const { open, error } = useDateField(() => fieldRef.value?.input, seed);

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

const text = ref(formatRange(props.from, props.to, labels.value));

function show(range: DateRange): void {
    text.value = formatRange(range.from, range.to, labels.value);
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
    const unchanged = formatRange(shown.value.from, shown.value.to, labels.value);
    if (text.value.trim() === unchanged) {
        text.value = unchanged;
        error.value = false;
        return;
    }
    const parsed = parseRangeInput(text.value);
    if (parsed.kind === 'empty') {
        emitRange({ from: '', to: '' });
    } else if (parsed.kind === 'invalid') {
        error.value = true;
    } else {
        emitRange({ from: parsed.from, to: parsed.to });
    }
}

// --- The calendar: a popover, or a bottom sheet below 768px (the popover is about 724px wide). ---

const narrow = useMediaQuery('(max-width: 767px)');

watch(open, (isOpen) => {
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
    emitRange(rangePreset(key, new Date()));
    open.value = false;
}

function reset(): void {
    emitRange({ from: '', to: '' });
    open.value = false;
}

const presetLabels = computed<Record<RangePresetKey, string>>(() => {
    const l: UiLabels = labels.value;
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
    const now = new Date();
    const { from, to } = shown.value;
    return (
        RANGE_PRESETS.find((key) => {
            const range = rangePreset(key, now);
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
                :months="narrow ? 1 : 2"
                selected=""
                :range="shown"
                :hint="draft !== null ? labels.dateRangePickEnd : ''"
                @pick="pick"
                @clear="reset"
            />
        </div>
    </DateField>
</template>
