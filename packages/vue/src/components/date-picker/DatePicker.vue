<script setup lang="ts">
import { formatIsoDate, isWithin, maskDateTyping, parseDateInput } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { useMediaQuery } from '@vueuse/core';
import { ref, useTemplateRef, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import CalendarPanel from './CalendarPanel.vue';
import DateField from './DateField.vue';
import { useDateField } from './useDateField';

/**
 * A single date field: type `DD.MM.YYYY` (the dots go in by themselves where they can only go,
 * see `maskDateTyping`; short forms are normalised when the field is left) or pick from the
 * calendar. A drop-in for `<input type="date">`: the model is the ISO date ('YYYY-MM-DD'),
 * `''` when empty, and `id`, `name`, `data-testid`, `aria-*` and `required` land on the inner text
 * input.
 *
 * A typed date that does not parse, or lies outside `min`/`max`, keeps its text, shows the
 * field's own error and leaves the model as it was.
 *
 * It owns the calendar (`CalendarPanel`), which needs the optional peer
 * `@internationalized/date`; this is why the component is published on its own subpath,
 * `@noix-dev/brix-vue/date-picker`, and not through the root barrel (ADR 0014).
 *
 * Hidden default: when `document.documentElement.lang` is empty, the calendar panel falls back
 * to the `'de'` locale for its month and weekday names. Set `<html lang>` to get another one.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        /** The date as ISO `'YYYY-MM-DD'`, or `''` for none. */
        modelValue: string;
        /** The earliest date that can be typed or picked, as ISO; no limit when empty. */
        min?: string;
        /** The latest date that can be typed or picked, as ISO; no limit when empty. */
        max?: string;
        /** Greys the field out; it cannot be typed into and the calendar does not open. */
        disabled?: boolean;
        class?: HTMLAttributes['class'];
    }>(),
    { min: '', max: '', disabled: false, class: undefined },
);

const emit = defineEmits<{
    /** The committed date as ISO `'YYYY-MM-DD'`, or `''` when the field is cleared. */
    (e: 'update:modelValue', value: string): void;
}>();

const labels = useUiLabels();

const fieldRef = useTemplateRef<InstanceType<typeof DateField>>('field');
const panelRef = useTemplateRef<InstanceType<typeof CalendarPanel>>('panel');

const { open, error } = useDateField(() => fieldRef.value?.input, seed);

/** The value this field last showed as committed: the model, or what it just emitted. */
const current = ref(props.modelValue);
const text = ref(formatIsoDate(props.modelValue));

/** Shows the model and drops a pending error. Also a date field guard's `reset()`. */
function seed(): void {
    current.value = props.modelValue;
    text.value = formatIsoDate(props.modelValue);
    error.value = false;
}

// A form that re-seeds or resets replaces what is shown and drops a pending error.
watch(() => props.modelValue, seed);

function emitValue(iso: string): void {
    current.value = iso;
    text.value = formatIsoDate(iso);
    error.value = false;
    emit('update:modelValue', iso);
}

/** Reads the typed text. Synchronous, so an Enter that submits a form submits this value. */
function commit(): void {
    // Untouched text is left alone: a stored date outside min/max (an old record) stays
    // without an error until someone edits it.
    if (text.value.trim() === formatIsoDate(current.value)) {
        text.value = formatIsoDate(current.value);
        error.value = false;
        return;
    }
    // Pasted digits ('9999') read the way typed ones would have been masked.
    const parsed = parseDateInput(maskDateTyping(text.value));
    if (parsed.kind === 'empty') {
        emitValue('');
        return;
    }
    if (parsed.kind === 'invalid' || !isWithin(parsed.iso, props.min, props.max)) {
        error.value = true;
        return;
    }
    emitValue(parsed.iso);
}

// --- The calendar: a popover, or a bottom sheet on a phone. ---

const narrow = useMediaQuery('(max-width: 639px)');

function pick(iso: string): void {
    emitValue(iso);
    open.value = false;
}

function pickToday(): void {
    const now = new Date();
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
        :placeholder="labels.datePlaceholder"
        :mask="maskDateTyping"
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
            @pick="pick"
            @today="pickToday"
            @clear="reset"
        />
    </DateField>
</template>
