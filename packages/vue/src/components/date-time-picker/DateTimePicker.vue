<script setup lang="ts">
import { computed, ref, useAttrs, useId, useTemplateRef, watch } from 'vue';
import {
    DATE_TIME_PICKER_LABELS,
    BREAKPOINTS,
    dateInvalidFor,
    dateTimePlaceholderFor,
    deviceTimeZone,
    formatIsoDate,
    formatLabel,
    formatWallDateTime,
    instantToWall,
    isTimeZone,
    sameTimeZone,
    maskDateTyping,
    parseDateInput,
    parseDateTimeInput,
    parseWallDateTime,
    wallToInstant,
    zoneLabel,
    zoneOffset,
    type DateFormatPattern,
    type WallDateTime,
    type WeekStart,
} from '@noix-dev/brix-core';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useFamilyLabels } from '../../lib/familyLabels';
import CalendarPanel, { resolveWeekStart } from '../date-picker/CalendarPanel.vue';
import DateField from '../date-picker/DateField.vue';
import { resolveDateSettings, useDateDefaults } from '../date-picker/dateDefaults';
import { usePageLanguage } from '../../lib/pageLanguage';
import { useDateField } from '../date-picker/useDateField';
import { cn } from '../../lib/cn';
import type { FieldPassThrough } from '../../lib/passThrough';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * Whether typed ISO (`2026-03-05T14:30`, `2026-03-05 14:30`) is read whatever `format` is. On by
 * default (stage 3, decision O3); `false` here makes it opt-in again in one line.
 */
const READ_TYPED_ISO = true;

/**
 * A date and time field: type `DD.MM.YYYY HH:MM` (any minute; a date alone keeps the time the
 * field holds, else `default-time`, 09:00 when not given) or pick a day from the calendar and a
 * time from the list beside it (00:00–23:45 in quarter hours). Typed ISO (`2026-03-05T14:30`) is
 * read in any format.
 * `id`, `name`, `data-testid`, `aria-*`, `required` and `disabled` land on the inner text input.
 *
 * The model is an ISO 8601 instant or the empty value (`null`, or `''` with `empty-value=""`).
 * The field shows and takes it as wall time in `time-zone`, or in the browser's own zone when none
 * is given. With `model="wall"` the model is a wall time instead, `'YYYY-MM-DDTHH:MM'` (seconds
 * read and dropped), with no zone at all. A zone the browser does not know, or a zone given with
 * `model="wall"`, is ignored with a warning in development.
 *
 * `min` and `max` are in the model's own form, or a date alone (`'2026-11-05'`) in either model:
 * then `min` is the start of that day (00:00) and `max` its end (23:59), as wall time in the field's
 * zone, so one date means the same day in both models. A day outside them cannot be picked; on a
 * bound's day the times outside it are disabled; a typed date and time outside them keeps its text,
 * shows the error and emits nothing; a picked day, or a date typed alone, whose time falls outside
 * takes the bound's time. A bound the field cannot read is no bound.
 *
 * It owns the calendar (`CalendarPanel`), which needs the optional peer
 * `@internationalized/date`; this is why the component is published on its own subpath,
 * `@noix-dev/brix-vue/date-time-picker`, and not through the root barrel (ADR 0014).
 *
 * Picking a day commits it (with the time already set, else the default time) and keeps the
 * calendar open for the time. Picking a time commits and closes. A time picked before any day
 * waits for the day, which then commits both and closes.
 *
 * The language of the month and weekday names is `locale`, else the provided language
 * (`createUiLanguage`), else `<html lang>` once mounted, else German when that is empty or
 * refused. The date part is typed and shown in `format` (`DD.MM.YYYY` when not given); the time
 * part is always `HH:MM` on a 24-hour clock. `week-start` sets the calendar's first column
 * (Monday when not given).
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The moment in the form `model` names, or the empty value for none. */
            modelValue: string | null;
            /** The id of the inner text input, so a `<label for>` can name it. */
            id?: string;
            /**
             * `'instant'`: the model is an ISO 8601 instant, shown in `time-zone`. `'wall'`: it is a
             * wall time, `'YYYY-MM-DDTHH:MM'`, with no zone.
             */
            model?: 'instant' | 'wall';
            /** The IANA zone the field shows and takes an instant in; the browser's own when not given. */
            timeZone?: string;
            /**
             * The earliest moment that can be chosen, in the model's form, or a date alone for the
             * start of that day in the field's zone; `''` for none.
             */
            min?: string;
            /**
             * The latest moment that can be chosen, in the model's form, or a date alone for the end
             * of that day (23:59) in the field's zone; `''` for none.
             */
            max?: string;
            /**
             * The time a day takes when it is picked or typed alone over an empty field,
             * `'HH:MM'`; 09:00 when not given. Over a field that holds a value, the day keeps
             * that value's time.
             */
            defaultTime?: string;
            /** What a cleared field emits: `null`, or `''`. */
            emptyValue?: null | '';
            /**
             * The language (a BCP 47 tag) of the calendar's names and of `format="locale"`; when not
             * given, the provided language (`createUiLanguage`), else the document's `<html lang>` once
             * the field has mounted, German when that is empty or refused.
             */
            locale?: string;
            /**
             * The order and separator the date part is typed and shown in, or `'locale'` for the one
             * the language writes; `'DD.MM.YYYY'` when not given.
             */
            format?: 'locale' | DateFormatPattern;
            /** The calendar's first column, or `'locale'` for the language's own; Monday when not given. */
            weekStart?: WeekStart;
            /**
             * Whether the box names the zone the time is shown in: `'auto'` when it is not the reader's
             * own (under any spelling of it), `'always'` (the reader's own zone when none is given), or
             * `'never'`. A wall time has no zone and never shows one.
             */
            showTimeZone?: 'auto' | 'always' | 'never';
            class?: string;
        } & /* @vue-ignore */ Omit<FieldPassThrough, 'id' | 'min' | 'max' | 'placeholder'>
    >(),
    {
        id: undefined,
        model: 'instant',
        timeZone: undefined,
        min: '',
        max: '',
        defaultTime: undefined,
        emptyValue: null,
        locale: undefined,
        format: undefined,
        weekStart: undefined,
        showTimeZone: 'auto',
        class: undefined,
    },
);
const emit = defineEmits<{
    /** The committed moment in the model's form, or the empty value when the field is cleared. */
    (e: 'update:modelValue', value: string | null): void;
}>();

const labels = useFamilyLabels(DATE_TIME_PICKER_LABELS);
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
const placeholder = computed(() => dateTimePlaceholderFor(typedFormat.value, labels.value));
const errorText = computed(() => dateInvalidFor(typedFormat.value, labels.value));

/** Zones already warned about, so a re-render does not repeat a warning. */
const warned = new Set<string>();

function warnOnce(key: string, message: string): void {
    if (process.env.NODE_ENV === 'production' || warned.has(key)) {
        return;
    }
    warned.add(key);
    console.warn(message);
}

/** The zone conversions use: none in the wall model, and none for a zone `Intl` refuses. */
const zone = computed<string | undefined>(() => {
    const given = props.timeZone;
    if (given === undefined || given === '') {
        return undefined;
    }
    if (props.model === 'wall') {
        warnOnce(
            `wall:${given}`,
            `Warning: \`DateTimePicker\` was given \`time-zone="${given}"\` with \`model="wall"\`.\n\n` +
                'A wall time has no zone, so the zone is ignored.',
        );
        return undefined;
    }
    if (!isTimeZone(given)) {
        warnOnce(
            `unknown:${given}`,
            `Warning: \`DateTimePicker\` was given \`time-zone="${given}"\`, which this browser does ` +
                "not know.\n\nThe field shows and takes the browser's own zone instead.",
        );
        return undefined;
    }
    return given;
});

const fieldRef = useTemplateRef<InstanceType<typeof DateField>>('field');
const panelRef = useTemplateRef<InstanceType<typeof CalendarPanel>>('panel');
const timesEl = useTemplateRef<HTMLElement>('times');

const { open, error } = useDateField(
    () => fieldRef.value?.input,
    seed,
    () => errorText.value,
);

/** What picking a day without a time sets when no `default-time` is given. */
const DEFAULT_TIME = '09:00';
/** Where the time list scrolls when no time is set and no `default-time` is given. */
const SCROLL_DEFAULT = '08:00';
const WALL_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** The time list: 00:00 to 23:45 in 15-minute steps. */
const TIMES = Array.from(
    { length: 96 },
    (_, i) => `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`,
);

/** The default time when it is one the field can use, else none. */
const givenDefault = computed(() =>
    props.defaultTime !== undefined && WALL_TIME.test(props.defaultTime)
        ? props.defaultTime
        : undefined,
);
const dayTime = computed(() => givenDefault.value ?? DEFAULT_TIME);

/** A model value (or a bound) as wall time, read in the model's form. */
function fromModel(value: string | null): WallDateTime | null {
    if (!value) {
        return null;
    }
    return props.model === 'wall' ? parseWallDateTime(value) : instantToWall(value, zone.value);
}

function toModel(value: WallDateTime | null): string | null {
    if (value === null) {
        return props.emptyValue;
    }
    return props.model === 'wall' ? formatWallDateTime(value) : wallToInstant(value, zone.value);
}

function written(value: WallDateTime | null): string {
    return value ? `${formatIsoDate(value.date, typedFormat.value)} ${value.time}` : '';
}

function same(a: WallDateTime | null, b: WallDateTime | null): boolean {
    return a === null || b === null ? a === b : a.date === b.date && a.time === b.time;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A bound as wall time: a date alone is the start (`min`) or the end (`max`) of that day in the
 * field's zone, in either model; anything else is read in the model's form.
 */
function fromBound(value: string, side: 'min' | 'max'): WallDateTime | null {
    const day = value.trim();
    if (DATE_ONLY.test(day)) {
        return parseWallDateTime(`${day}T${side === 'min' ? '00:00' : '23:59'}`);
    }
    return fromModel(value);
}

const minWall = computed(() => fromBound(props.min, 'min'));
const maxWall = computed(() => fromBound(props.max, 'max'));

const key = (value: WallDateTime) => `${value.date}T${value.time}`;

/** Whether a wall time lies outside `min` / `max`. */
function outside(value: WallDateTime): boolean {
    return (
        (minWall.value !== null && key(value) < key(minWall.value)) ||
        (maxWall.value !== null && key(value) > key(maxWall.value))
    );
}

/** `time` on `date`, moved to the bound's time when it falls outside on the bound's day. */
function within(date: string, time: string): WallDateTime {
    const min = minWall.value;
    const max = maxWall.value;
    if (min !== null && date === min.date && time < min.time) {
        return { date, time: min.time };
    }
    if (max !== null && date === max.date && time > max.time) {
        return { date, time: max.time };
    }
    return { date, time };
}

/** The value this field last showed as committed: the model, or what it just emitted. */
const current = ref<WallDateTime | null>(fromModel(props.modelValue));
const text = ref(written(current.value));
/** A time picked while no day is set yet: it waits for the day (this opening only). */
const pendingTime = ref<string | null>(null);

/** Shows the model and drops a pending error. Also a date field guard's `reset()`. */
function seed(): void {
    current.value = fromModel(props.modelValue);
    text.value = written(current.value);
    error.value = false;
}

// --- The zone in the box: named when it is not the reader's own (or always, when asked to). ---

const attrs = useAttrs();
const zoneId = `${useId()}-zone`;

/** The zone the box names, or none. */
const shownZone = computed<string | null>(() => {
    if (props.model === 'wall' || props.showTimeZone === 'never') {
        return null;
    }
    const device = deviceTimeZone();
    const own = zone.value ?? device;
    if (own === null) {
        return null;
    }
    return props.showTimeZone === 'always' || !sameTimeZone(own, device) ? own : null;
});

/** The zone's city, its offset at the value (now when there is none), and that offset short. */
const zoneParts = computed(() => {
    const shown = shownZone.value;
    if (shown === null) {
        return null;
    }
    const model = current.value === null ? null : toModel(current.value);
    const at = model ? new Date(model) : new Date();
    const offset = zoneOffset(shown, Number.isNaN(at.getTime()) ? new Date() : at);
    return {
        city: zoneLabel(shown),
        offset,
        short: offset.replace(/([+\u2212])0?(\d+):00$/, '$1$2'),
    };
});

/** The input's description: the caller's, then the zone's (an error's is joined by the field). */
const describedBy = computed(
    () =>
        [attrs['aria-describedby'], zoneParts.value ? zoneId : null].filter(Boolean).join(' ') ||
        undefined,
);

// A form that re-seeds or resets replaces what is shown and drops a pending error; so does a new
// zone, model or typed format, which shows the same model differently.
watch([() => props.modelValue, zone, () => props.model, typedFormat], seed);

/** Commits a value; one equal to the current one only tidies the text up. */
function commitValue(next: WallDateTime | null): void {
    const unchanged = same(next, current.value);
    current.value = next;
    text.value = written(next);
    error.value = false;
    // A time picked before any day no longer waits: this value carries its own time.
    pendingTime.value = null;
    if (!unchanged) {
        emit('update:modelValue', toModel(next));
    }
}

/** Reads the typed text. Synchronous, so an Enter that submits a form submits this value. */
function commit(): void {
    if (text.value.trim() === written(current.value)) {
        text.value = written(current.value);
        error.value = false;
        return;
    }
    // Pasted digits ('9999') read the way typed ones would have been masked; with a time after
    // the date the text has a space, which the mask leaves alone.
    const masked = mask(text.value);
    const today = new Date();
    const parsed = parseDateTimeInput(masked, today, {
        format: typedFormat.value,
        defaultTime: dayTime.value,
        iso: READ_TYPED_ISO,
    });
    if (parsed.kind === 'empty') {
        commitValue(null);
        return;
    }
    if (parsed.kind === 'invalid') {
        error.value = true;
        return;
    }
    // A date alone takes the time a picked day would: the one waiting, the one the field holds,
    // else the default, moved onto a bound's time on the bound's day.
    const alone = parseDateInput(masked, today, typedFormat.value, READ_TYPED_ISO).kind === 'date';
    const next = alone
        ? within(parsed.date, pendingTime.value ?? current.value?.time ?? dayTime.value)
        : { date: parsed.date, time: parsed.time };
    if (outside(next)) {
        error.value = true;
    } else {
        commitValue(next);
    }
}

function mask(value: string): string {
    return maskDateTyping(value, typedFormat.value);
}

// --- The calendar and the time list: a popover, or a bottom sheet on a phone. ---

// The shared table's `sm`, asked as "narrower than sm" rather than `!useBreakpoint('sm')`:
// without matchMedia (on the server, in jsdom) the answer is false either way, and here that
// must mean the popover, as it always has.
const narrow = useBreakpoint(`(max-width: ${BREAKPOINTS.sm - 1}px)`);

watch(open, () => {
    pendingTime.value = null;
});

/** A day was picked: it keeps the time already set (else the default) and waits for a time. */
function pickDay(iso: string): void {
    const waiting = pendingTime.value;
    commitValue(within(iso, waiting ?? current.value?.time ?? dayTime.value));
    if (waiting !== null) {
        // The time came first: the choice is complete.
        open.value = false;
    }
}

function pickToday(): void {
    const today = instantToWall(new Date().toISOString(), zone.value);
    if (today !== null) {
        pickDay(today.date);
    }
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

/** Whether the list's row for `time` is outside the bounds on the committed day. */
function timeDisabled(time: string): boolean {
    const date = current.value?.date;
    return date !== undefined && outside({ date, time });
}

/** The time the list marks: one picked this opening, else the committed one. */
const selectedTime = computed(() => pendingTime.value ?? current.value?.time ?? null);

/**
 * The row the list scrolls to and the one tab stop in it: the selected time (the quarter hour
 * before an off-list one such as 14:07), else the default time when one is given, else 08:00;
 * when that row is disabled, the nearest enabled one.
 */
const anchorTime = computed(() => {
    const selected = selectedTime.value ?? givenDefault.value;
    if (selected === undefined || selected === null) {
        return nearestEnabled(SCROLL_DEFAULT);
    }
    const [hours = 0, minutes = 0] = selected.split(':').map(Number);
    return nearestEnabled(`${pad(hours)}:${pad(minutes - (minutes % 15))}`);
});

/** `time` when its row is enabled, else the enabled row closest to it. */
function nearestEnabled(time: string): string {
    if (!timeDisabled(time)) {
        return time;
    }
    const at = TIMES.indexOf(time);
    for (let step = 1; step < TIMES.length; step += 1) {
        for (const index of [at - step, at + step]) {
            const nearby = TIMES[index];
            if (nearby !== undefined && !timeDisabled(nearby)) {
                return nearby;
            }
        }
    }
    return time;
}

/** Centres the anchor row in the list (the list only, never the page). */
function scrollTimes(): void {
    const list = timesEl.value;
    const row = list?.querySelector<HTMLElement>(`[data-time="${anchorTime.value}"]`);
    if (list && row) {
        list.scrollTop = Math.max(0, row.offsetTop - (list.clientHeight - row.offsetHeight) / 2);
    }
}

/** ↑ / ↓ walk the enabled times, so the list costs one Tab rather than 96. */
function onTimesKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
        return;
    }
    const row = event.target instanceof HTMLElement ? event.target.closest('[data-time]') : null;
    const step = (element: Element | null | undefined) =>
        event.key === 'ArrowDown' ? element?.nextElementSibling : element?.previousElementSibling;
    let next = step(row);
    while (next instanceof HTMLButtonElement && next.disabled) {
        next = step(next);
    }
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
        :placeholder="placeholder"
        :error-text="errorText"
        :mask="mask"
        :narrow="narrow"
        :error="error"
        :aria-describedby="describedBy"
        @commit="commit"
        @clear="commitValue(null)"
        @opened="onOpened"
    >
        <template v-if="zoneParts" #adornment>
            <span
                data-slot="date-time-zone"
                aria-hidden="true"
                class="text-muted-foreground grid max-w-[30%] min-w-0 shrink-0 grid-cols-[minmax(0,auto)] pe-1 text-end text-[12.5px] whitespace-nowrap"
            >
                <span
                    data-zone-part="size"
                    class="invisible col-start-1 row-start-1 h-0 min-w-[5.4rem] overflow-hidden"
                    >{{ zoneParts.city }}</span
                >
                <span class="@container col-start-1 row-start-1 min-w-0 truncate">
                    <span data-zone-part="city" class="hidden @[5.4rem]:inline">{{
                        zoneParts.city
                    }}</span>
                    <span data-zone-part="offset" class="@[5.4rem]:hidden">{{
                        zoneParts.short
                    }}</span>
                </span>
            </span>
            <span :id="zoneId" class="sr-only">{{
                formatLabel(labels.dateTimeZone, { city: zoneParts.city, offset: zoneParts.offset })
            }}</span>
        </template>
        <div :class="cn('flex', narrow ? 'gap-3' : 'gap-2.5')">
            <CalendarPanel
                ref="panel"
                :large="narrow"
                :class="narrow && 'min-w-0 flex-1'"
                :selected="current?.date ?? ''"
                :min="minWall?.date ?? ''"
                :max="maxWall?.date ?? ''"
                :locale="settings.panelLocale"
                :week-start="weekday"
                :time-zone="zone"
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
                            :disabled="timeDisabled(time)"
                            :class="
                                cn(
                                    'enabled:hover:bg-primary/10 block w-full rounded-md py-1.25 text-center tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-50 disabled:cursor-not-allowed',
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
