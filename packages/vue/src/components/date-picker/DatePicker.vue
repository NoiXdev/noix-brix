<script setup lang="ts">
import {
    DATE_PICKER_LABELS,
    BREAKPOINTS,
    dateInvalidFor,
    dateLimitBroken,
    dateLimitText,
    datePlaceholderFor,
    formatIsoDate,
    isWithin,
    maskDateTyping,
    parseDateInput,
    zoneToday,
    type DateFormatPattern,
    type WeekStart,
} from '@noix-dev/brix-core';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed, ref, useTemplateRef, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import CalendarPanel, { resolveWeekStart } from './CalendarPanel.vue';
import DateField from './DateField.vue';
import { resolveDateSettings, useDateDefaults } from './dateDefaults';
import { usePageLanguage } from '../../lib/pageLanguage';
import { useDateField } from './useDateField';
import { resolveTodayZone } from './todayZone';
import type { FieldPassThrough } from '../../lib/passThrough';

/**
 * Whether typed ISO text (`2026-03-05`) is read in every format. On by default: it reads only text
 * that was refused before. `false` here is the one line that makes it refused again.
 */
const READ_TYPED_ISO = true;

/**
 * A single date field: type `DD.MM.YYYY` (the dots go in by themselves where they can only go,
 * see `maskDateTyping`; short forms are normalised when the field is left) or pick from the
 * calendar. `format` takes another order and separator (`MM/DD/YYYY`, `YYYY-MM-DD`), or
 * `'locale'` for the one `locale` writes; the placeholder and the error follow it. Typed ISO
 * (`2026-03-05`) is read in every format. A drop-in for `<input type="date">`: the model is the ISO date ('YYYY-MM-DD'),
 * `''` when empty, and `id`, `name`, `data-testid`, `aria-*` and `required` land on the inner text
 * input.
 *
 * A typed date that does not parse, or lies outside `min`/`max`, keeps its text, shows the
 * field's own error and leaves the model as it was. A date that reads but breaks a limit says
 * which one and writes it in the field's format ("Choose a date on or before 03.11.2026.");
 * a typo keeps the invalid-date words.
 *
 * It owns the calendar (`CalendarPanel`), which needs the optional peer
 * `@internationalized/date`; this is why the component is published on its own subpath,
 * `@noix-dev/brix-vue/date-picker`, and not through the root barrel (ADR 0014).
 *
 * The language of the month and weekday names is `locale`, else the provided language
 * (`createUiLanguage`), else `<html lang>` once mounted, else German when that is empty or a tag
 * `Intl` refuses. `week-start` sets the calendar's first column (Monday by
 * default; `'locale'` for the language's own).
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The date as ISO `'YYYY-MM-DD'`, or `''` for none. */
            modelValue: string;
            /**
             * The earliest date that can be typed or picked, as a plain ISO date `'YYYY-MM-DD'`; no
             * limit when empty. A `min` after `max` leaves no date to accept. A bound in another
             * form is still enforced, but a refusal then says the date is invalid.
             */
            min?: string;
            /**
             * The latest date that can be typed or picked, as a plain ISO date `'YYYY-MM-DD'`; no
             * limit when empty. A `min` after `max` leaves no date to accept. A bound in another
             * form is still enforced, but a refusal then says the date is invalid.
             */
            max?: string;
            /** Greys the field out; it cannot be typed into and the calendar does not open. */
            disabled?: boolean;
            /**
             * The language (a BCP 47 tag) of the calendar's names and of `format="locale"`; when not
             * given, the provided language (`createUiLanguage`), else the document's `<html lang>` once
             * the field has mounted, German when that is empty or refused.
             */
            locale?: string;
            /**
             * The order and separator a date is typed and shown in, or `'locale'` for the one the
             * language writes; `'DD.MM.YYYY'` when not given.
             */
            format?: 'locale' | DateFormatPattern;
            /** The calendar's first column, or `'locale'` for the language's own; Monday when not given. */
            weekStart?: WeekStart;
            /**
             * The IANA zone whose date is today: the calendar's ring and Today button, the century of a
             * typed two-digit year. The browser's own zone when not given; a zone the browser does
             * not know is the browser's own too, with a development warning.
             */
            timeZone?: string;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<FieldPassThrough, 'min' | 'max' | 'disabled' | 'placeholder'>
    >(),
    {
        min: '',
        max: '',
        disabled: false,
        locale: undefined,
        format: undefined,
        weekStart: undefined,
        timeZone: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** The committed date as ISO `'YYYY-MM-DD'`, or `''` when the field is cleared. */
    (e: 'update:modelValue', value: string): void;
}>();

const labels = useFamilyLabels(DATE_PICKER_LABELS);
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
const placeholder = computed(() => datePlaceholderFor(typedFormat.value, labels.value));
/** The refused date as ISO when it lay outside `min` or `max`; `null` for a typo. */
const refused = ref<string | null>(null);
// Read only while `error` is set, and every commit that sets it sets `refused` first. The bound it
// broke is worked out here, from the current `min`, `max`, format and labels.
const errorText = computed(() => {
    const broken =
        refused.value === null ? undefined : dateLimitBroken(refused.value, props.min, props.max);
    return (
        (broken === undefined
            ? undefined
            : dateLimitText(broken, props.min, props.max, typedFormat.value, labels.value)) ??
        dateInvalidFor(typedFormat.value, labels.value)
    );
});
/** The zone whose date is today, or none for the browser's own. */
const zone = computed(() => resolveTodayZone('DatePicker', props.timeZone));
const mask = (text: string) => maskDateTyping(text, typedFormat.value);
const show = (iso: string) => formatIsoDate(iso, typedFormat.value);

const fieldRef = useTemplateRef<InstanceType<typeof DateField>>('field');
const panelRef = useTemplateRef<InstanceType<typeof CalendarPanel>>('panel');

const { open, error } = useDateField(
    () => fieldRef.value?.input,
    seed,
    () => errorText.value,
);

/** The value this field last showed as committed: the model, or what it just emitted. */
const current = ref(props.modelValue);
const text = ref(show(props.modelValue));

/** Shows the model and drops a pending error. Also a date field guard's `reset()`. */
function seed(): void {
    current.value = props.modelValue;
    text.value = show(props.modelValue);
    error.value = false;
}

// A form that re-seeds or resets replaces what is shown and drops a pending error. A new typed
// format shows the committed value again in it, the same way, and emits nothing.
watch(() => props.modelValue, seed);
watch(typedFormat, () => {
    text.value = show(current.value);
    error.value = false;
});

// A bound that moves past the date the error refused leaves nothing to refuse: the error goes,
// the text stays for the next commit, and nothing is emitted, as with a new typed format.
watch([() => props.min, () => props.max], () => {
    if (error.value && refused.value !== null && isWithin(refused.value, props.min, props.max)) {
        refused.value = null;
        error.value = false;
    }
});

function emitValue(iso: string): void {
    current.value = iso;
    text.value = show(iso);
    error.value = false;
    emit('update:modelValue', iso);
}

/** Reads the typed text. Synchronous, so an Enter that submits a form submits this value. */
function commit(): void {
    // Untouched text is left alone: a stored date outside min/max (an old record) stays
    // without an error until someone edits it.
    if (text.value.trim() === show(current.value)) {
        text.value = show(current.value);
        error.value = false;
        return;
    }
    // Pasted digits ('9999') read the way typed ones would have been masked.
    const parsed = parseDateInput(
        mask(text.value),
        zoneToday(zone.value),
        typedFormat.value,
        READ_TYPED_ISO,
    );
    if (parsed.kind === 'empty') {
        emitValue('');
        return;
    }
    if (parsed.kind === 'invalid' || !isWithin(parsed.iso, props.min, props.max)) {
        refused.value = parsed.kind === 'invalid' ? null : parsed.iso;
        error.value = true;
        return;
    }
    emitValue(parsed.iso);
}

// --- The calendar: a popover, or a bottom sheet on a phone. ---

// The shared table's `sm`, asked as "narrower than sm" rather than `!useBreakpoint('sm')`:
// without matchMedia (on the server, in jsdom) the answer is false either way, and here that
// must mean the popover, as it always has.
const narrow = useBreakpoint(`(max-width: ${BREAKPOINTS.sm - 1}px)`);

function pick(iso: string): void {
    emitValue(iso);
    open.value = false;
}

function pickToday(): void {
    const now = zoneToday(zone.value);
    pick(
        `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
    );
}

function reset(): void {
    pick('');
}
</script>

<template>
    <DateField
        ref="field"
        v-bind="$attrs"
        v-model:open="open"
        v-model:text="text"
        slot-name="date-picker"
        :class="props.class"
        :placeholder="placeholder"
        :error-text="errorText"
        :mask="mask"
        :narrow="narrow"
        :error="error"
        :disabled="props.disabled"
        @commit="commit"
        @clear="emitValue('')"
        @opened="panelRef?.focus()"
    >
        <!-- On a phone (the sheet) with larger days. -->
        <CalendarPanel
            ref="panel"
            :large="narrow"
            :selected="current"
            :min="props.min"
            :max="props.max"
            :locale="settings.panelLocale"
            :week-start="weekday"
            :time-zone="zone"
            @pick="pick"
            @today="pickToday"
            @clear="reset"
        />
    </DateField>
</template>
