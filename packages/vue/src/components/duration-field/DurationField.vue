<script setup lang="ts">
import { formatDuration, formatLabel, parseDuration } from '@noix-dev/brix-core';
import { computed, ref, useAttrs, useId, watch, type HTMLAttributes } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { latchedModel } from '../../lib/latchedModel';
import { FIELD_ADORNMENT, FIELD_BOX, FIELD_BOX_INPUT, FIELD_STATUS } from './fieldBoxClasses';

defineOptions({ inheritAttrs: false });

/**
 * A text field for a duration in hours and minutes. Its value is whole minutes, or `null` while
 * it is empty (never 0). It reads what people type in the forms core's `parseDuration` lists
 * (`1:30`, `1,5`, `1.5`, `90m`, `1h 30m`; `1.30` is 78 minutes, because only a colon separates
 * hours from minutes) and writes `h:mm` on blur and on Enter. Hours past 24 stay hours.
 *
 * While the field has focus and its text reads as a duration it would write differently, the unit
 * beside the text shows the reading (`= 1:30 h`) instead, hidden from assistive technology, which
 * hears the written form after blur. The name carries the unit: a hidden "hours and minutes" is
 * appended to an `aria-labelledby` (a `FormField`'s `attrs` carries one) or else joined to the
 * description.
 *
 * `step` rounds a reading UP to the next multiple of that many minutes, and says so: a status line
 * under the box, joined to the description, until the next edit. Text it cannot read, and a
 * reading past `max` or under `min`, is a refusal: the text stays as typed, the value does not
 * change, the box draws the invalid edge and `refusal-change` carries the message, then `null` on
 * the next keystroke. The field never draws the message: hand it to a `FormField`'s `error`.
 *
 * A text input with `inputmode="text"`, not `type="number"` (which takes no letters) and no
 * `spinbutton`. `class` and `style` land on the root; every other attribute (`id`, `aria-*`,
 * `disabled`, listeners) on the input, so `v-bind="attrs"` from a `FormField` reaches it.
 */
const props = withDefaults(
    defineProps<{
        /** The duration in whole minutes, `null` when empty. Leave it out and the field keeps its own. */
        modelValue?: number | null;
        /** The shortest duration taken, in minutes; a shorter one is refused. */
        min?: number;
        /** The longest duration taken, in minutes; a longer one is refused. */
        max?: number;
        /** Rounds a reading up to the next multiple of this many minutes, and says so. */
        step?: number;
        /** Shown while the field is empty. */
        placeholder?: string;
        /** Greys the field out. */
        disabled?: boolean;
        class?: HTMLAttributes['class'];
    }>(),
    {
        modelValue: undefined,
        min: undefined,
        max: undefined,
        step: undefined,
        placeholder: undefined,
        disabled: false,
        class: undefined,
    },
);
const emit = defineEmits<{
    /** Called with the minutes, or `null`, when a blur or Enter writes a new duration. */
    (e: 'update:modelValue', value: number | null): void;
    /** Called with a refusal's message, and with `null` when the next keystroke clears it. */
    (e: 'refusal-change', message: string | null): void;
}>();

const attrs = useAttrs();
const labels = useUiLabels();
const unitId = useId();
const statusId = useId();

const model = latchedModel<number | null>(() => props.modelValue, null);
const written = (value: number | null | undefined) =>
    value === null || value === undefined ? '' : formatDuration(value);
const text = ref(written(model.current.value));
const focused = ref(false);
const refusal = ref<string | null>(null);
const rounded = ref<string | null>(null);

watch(
    () => model.current.value,
    (value) => {
        if (!focused.value) text.value = written(value);
    },
);

function refuse(message: string | null): void {
    if (refusal.value === message) return;
    refusal.value = message;
    emit('refusal-change', message);
}

/** Reads the text and writes it, or refuses it; on blur and on Enter. */
function commit(): void {
    const typed = text.value.trim();
    const reading = parseDuration(typed);
    if (reading.kind === 'empty') {
        text.value = '';
        refuse(null);
        setValue(null);
        return;
    }
    if (reading.kind === 'unreadable') {
        refuse(labels.value.durationFieldUnreadable);
        return;
    }
    const step = props.step && props.step > 0 ? props.step : 1;
    const value = Math.ceil(reading.minutes / step) * step;
    if (props.max !== undefined && value > props.max) {
        refuse(formatLabel(labels.value.durationFieldAtMost, { max: formatDuration(props.max) }));
        return;
    }
    if (props.min !== undefined && value < props.min) {
        refuse(formatLabel(labels.value.durationFieldAtLeast, { min: formatDuration(props.min) }));
        return;
    }
    refuse(null);
    rounded.value =
        value === reading.minutes
            ? null
            : formatLabel(labels.value.durationFieldRounded, { step, typed });
    text.value = formatDuration(value);
    setValue(value);
}

function setValue(value: number | null): void {
    if (model.current.value === value) return;
    model.set(value);
    emit('update:modelValue', value);
}

const own: Record<string, Listener> = {
    onInput(event) {
        text.value = (event.target as HTMLInputElement).value;
        rounded.value = null;
        refuse(null);
    },
    onFocus() {
        focused.value = true;
    },
    onBlur() {
        focused.value = false;
        commit();
    },
    onKeydown(event) {
        if ((event as KeyboardEvent).key === 'Enter') commit();
    },
};

/** What the unit beside the text says: the reading while it differs from the text, else the unit. */
const adornment = computed(() => {
    if (focused.value) {
        const reading = parseDuration(text.value);
        if (reading.kind === 'minutes') {
            const form = formatDuration(reading.minutes);
            if (form !== text.value.trim()) {
                return formatLabel(labels.value.durationFieldReading, { duration: form });
            }
        }
    }
    return labels.value.durationFieldUnitShort;
});

const invalid = computed(
    () =>
        Boolean(refusal.value) ||
        attrs['aria-invalid'] === 'true' ||
        attrs['aria-invalid'] === true,
);

const inputAttrs = computed(() => {
    const rest = Object.fromEntries(
        Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style'),
    );
    const labelledBy = rest['aria-labelledby'] as string | undefined;
    const describedBy =
        [
            rest['aria-describedby'] as string | undefined,
            labelledBy ? undefined : unitId,
            rounded.value ? statusId : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined;
    return consumerFirst(
        {
            ...rest,
            'aria-labelledby': labelledBy ? `${labelledBy} ${unitId}` : undefined,
            'aria-describedby': describedBy,
            'aria-invalid': invalid.value ? 'true' : undefined,
            disabled: props.disabled || rest.disabled ? true : undefined,
        },
        own,
    );
});
</script>

<template>
    <div
        data-slot="duration-field"
        :class="cn('grid gap-1.5', props.class)"
        :style="attrs.style as HTMLAttributes['style']"
    >
        <div data-slot="input" :aria-invalid="invalid ? 'true' : undefined" :class="FIELD_BOX">
            <input
                v-bind="inputAttrs"
                data-slot="duration-field-input"
                type="text"
                inputmode="text"
                autocomplete="off"
                :value="text"
                :placeholder="props.placeholder"
                :class="FIELD_BOX_INPUT"
            />
            <span data-slot="duration-field-unit" aria-hidden="true" :class="FIELD_ADORNMENT">{{
                adornment
            }}</span>
            <span :id="unitId" class="sr-only">{{ labels.durationFieldUnit }}</span>
        </div>
        <p v-if="rounded" :id="statusId" data-slot="duration-field-status" :class="FIELD_STATUS">
            {{ rounded }}
        </p>
    </div>
</template>
