<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core';
import { computed, ref, useTemplateRef, watch } from 'vue';
import { formatIsoDate, maskDateTyping, parseDateTimeInput } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import CalendarPanel from '../date-picker/CalendarPanel.vue';
import DateField from '../date-picker/DateField.vue';
import { useDateField } from '../date-picker/useDateField';
import { cn } from '../../lib/cn';

/**
 * A date and time field: type `DD.MM.YYYY HH:MM` (any minute; a date alone means 09:00) or
 * pick a day from the calendar and a time from the list beside it (00:00–23:45 in quarter
 * hours). The model is an ISO 8601 instant or `null`; the field shows and takes local time.
 * `id`, `name`, `data-testid`, `aria-*`, `required` and `disabled` land on the inner text input.
 *
 * It owns the calendar (`CalendarPanel`), which needs the optional peer
 * `@internationalized/date`; this is why the component is published on its own subpath,
 * `@noix-dev/brix-vue/date-time-picker`, and not through the root barrel (ADR 0014).
 *
 * Picking a day commits it (with the time already set, else 09:00) and keeps the calendar
 * open for the time. Picking a time commits and closes. A time picked before any day waits
 * for the day, which then commits both and closes.
 *
 * Hidden default: when `document.documentElement.lang` is empty, the calendar panel falls back
 * to the `'de'` locale for its month and weekday names. Set `<html lang>` to get another one.
 * The typed format is day first (`DD.MM.YYYY HH:MM`) whatever the language.
 * The time list is 24-hour.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<{
    /** The moment as an ISO 8601 instant, or `null` for none; shown and typed in local time. */
    modelValue: string | null;
    /** The id of the inner text input, so a `<label for>` can name it. */
    id?: string;
    class?: string;
}>();
const emit = defineEmits<{
    /** The committed moment as an ISO 8601 instant, or `null` when the field is cleared. */
    (e: 'update:modelValue', value: string | null): void;
}>();

const labels = useUiLabels();

const fieldRef = useTemplateRef<InstanceType<typeof DateField>>('field');
const panelRef = useTemplateRef<InstanceType<typeof CalendarPanel>>('panel');
const timesEl = useTemplateRef<HTMLElement>('times');

const { open, error } = useDateField(() => fieldRef.value?.input, seed);

/** A local wall-clock moment: 'YYYY-MM-DD' and 'HH:MM'. */
interface LocalDateTime {
    date: string;
    time: string;
}

/** What picking a day without a time sets (as a typed date without a time means). */
const DEFAULT_TIME = '09:00';
/** Where the time list scrolls when no time is set. */
const SCROLL_DEFAULT = '08:00';

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** The time list: 00:00 to 23:45 in 15-minute steps. */
const TIMES = Array.from(
    { length: 96 },
    (_, i) => `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`,
);

/** The model's instant in local time. Read from the local parts, never via toISOString(). */
function fromModel(value: string | null): LocalDateTime | null {
    if (!value) {
        return null;
    }
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) {
        return null;
    }
    return {
        date: `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    };
}

function format(value: LocalDateTime | null): string {
    return value ? `${formatIsoDate(value.date)} ${value.time}` : '';
}

function same(a: LocalDateTime | null, b: LocalDateTime | null): boolean {
    return a === null || b === null ? a === b : a.date === b.date && a.time === b.time;
}

/** The value this field last showed as committed: the model, or what it just emitted. */
const current = ref<LocalDateTime | null>(fromModel(props.modelValue));
const text = ref(format(current.value));
/** A time picked while no day is set yet: it waits for the day (this opening only). */
const pendingTime = ref<string | null>(null);

/** Shows the model and drops a pending error. Also a date field guard's `reset()`. */
function seed(): void {
    current.value = fromModel(props.modelValue);
    text.value = format(current.value);
    error.value = false;
}

// A form that re-seeds or resets replaces what is shown and drops a pending error.
watch(() => props.modelValue, seed);

/** Commits a value; one equal to the current one only tidies the text up. */
function commitValue(next: LocalDateTime | null): void {
    const unchanged = same(next, current.value);
    current.value = next;
    text.value = format(next);
    error.value = false;
    // A time picked before any day no longer waits: this value carries its own time.
    pendingTime.value = null;
    if (!unchanged) {
        emit(
            'update:modelValue',
            next === null ? null : new Date(`${next.date}T${next.time}`).toISOString(),
        );
    }
}

/** Reads the typed text. Synchronous, so an Enter that submits a form submits this value. */
function commit(): void {
    if (text.value.trim() === format(current.value)) {
        text.value = format(current.value);
        error.value = false;
        return;
    }
    // Pasted digits ('9999') read the way typed ones would have been masked; with a time after
    // the date the text has a space, which the mask leaves alone.
    const parsed = parseDateTimeInput(maskDateTyping(text.value));
    if (parsed.kind === 'empty') {
        commitValue(null);
    } else if (parsed.kind === 'invalid') {
        error.value = true;
    } else {
        commitValue({ date: parsed.date, time: parsed.time });
    }
}

// --- The calendar and the time list: a popover, or a bottom sheet on a phone. ---

const narrow = useMediaQuery('(max-width: 639px)');

watch(open, () => {
    pendingTime.value = null;
});

/** A day was picked: it keeps the time already set (else 09:00) and waits for a time. */
function pickDay(iso: string): void {
    const waiting = pendingTime.value;
    commitValue({ date: iso, time: waiting ?? current.value?.time ?? DEFAULT_TIME });
    if (waiting !== null) {
        // The time came first: the choice is complete.
        open.value = false;
    }
}

function pickToday(): void {
    const now = new Date();
    pickDay(`${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
}

function pickTime(time: string): void {
    if (current.value === null) {
        pendingTime.value = time;
        return;
    }
    commitValue({ date: current.value.date, time });
    open.value = false;
}

function reset(): void {
    commitValue(null);
    open.value = false;
}

/** The time the list marks: one picked this opening, else the committed one. */
const selectedTime = computed(() => pendingTime.value ?? current.value?.time ?? null);

/**
 * The row the list scrolls to and the one tab stop in it: the selected time (the quarter
 * hour before an off-list one such as 14:07), else 08:00.
 */
const anchorTime = computed(() => {
    const selected = selectedTime.value;
    if (selected === null) {
        return SCROLL_DEFAULT;
    }
    const [hours = 0, minutes = 0] = selected.split(':').map(Number);
    return `${pad(hours)}:${pad(minutes - (minutes % 15))}`;
});

/** Centres the anchor row in the list (the list only, never the page). */
function scrollTimes(): void {
    const list = timesEl.value;
    const row = list?.querySelector<HTMLElement>(`[data-time="${anchorTime.value}"]`);
    if (list && row) {
        list.scrollTop = Math.max(0, row.offsetTop - (list.clientHeight - row.offsetHeight) / 2);
    }
}

/** ↑ / ↓ walk the times, so the list costs one Tab rather than 96. */
function onTimesKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
        return;
    }
    const row = event.target instanceof HTMLElement ? event.target.closest('[data-time]') : null;
    const next = event.key === 'ArrowDown' ? row?.nextElementSibling : row?.previousElementSibling;
    event.preventDefault();
    if (next instanceof HTMLElement) {
        next.focus();
    }
}

function onOpened(): void {
    panelRef.value?.focus();
    scrollTimes();
}
</script>

<template>
    <DateField
        :id="props.id"
        ref="field"
        v-bind="$attrs"
        v-model:open="open"
        v-model:text="text"
        slot-name="date-time-picker"
        keyboard="text"
        :class="props.class"
        :placeholder="labels.dateTimePlaceholder"
        :mask="maskDateTyping"
        :narrow="narrow"
        :error="error"
        @commit="commit"
        @clear="commitValue(null)"
        @opened="onOpened"
    >
        <div :class="cn('flex', narrow ? 'gap-3' : 'gap-2.5')">
            <CalendarPanel
                ref="panel"
                :large="narrow"
                :class="narrow && 'min-w-0 flex-1'"
                :selected="current?.date ?? ''"
                @pick="pickDay"
                @today="pickToday"
                @clear="reset"
            />
            <!-- As tall as the calendar beside it; the list scrolls inside. -->
            <div class="border-border relative w-19 shrink-0 border-l">
                <div class="absolute inset-0 flex flex-col pl-2">
                    <div
                        data-testid="date-time-picker-time-heading"
                        aria-hidden="true"
                        class="text-muted-foreground py-1 text-center text-[10.5px] font-semibold"
                    >
                        {{ labels.dateTime }}
                    </div>
                    <div
                        ref="times"
                        role="group"
                        data-testid="date-time-picker-times"
                        :aria-label="labels.dateTime"
                        class="relative min-h-0 flex-1 overflow-y-auto"
                        @keydown="onTimesKeydown"
                    >
                        <button
                            v-for="time in TIMES"
                            :key="time"
                            type="button"
                            :data-time="time"
                            :aria-pressed="selectedTime === time ? 'true' : 'false'"
                            :tabindex="time === anchorTime ? 0 : -1"
                            :class="
                                cn(
                                    'hover:bg-primary/10 block w-full rounded-md py-1.25 text-center tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                                    narrow ? 'text-sm' : 'text-[12.5px]',
                                    selectedTime === time &&
                                        'bg-primary text-primary-foreground hover:bg-primary focus-visible:ring-primary-foreground font-bold',
                                )
                            "
                            @click="pickTime(time)"
                        >
                            {{ time }}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </DateField>
</template>
