<script setup lang="ts">
import {
    DURATION_FIELD_LABELS,
    formatDuration,
    formatDurationSeconds,
    formatLabel,
    parseDuration,
    parseDurationSeconds,
} from '@noix-dev/brix-core';
import {
    computed,
    onBeforeUnmount,
    ref,
    useAttrs,
    useId,
    watch,
    watchEffect,
    type HTMLAttributes,
} from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { latchedModel } from '../../lib/latchedModel';
import { FIELD_ADORNMENT, FIELD_BOX, FIELD_BOX_INPUT, FIELD_STATUS } from './fieldBoxClasses';
import type { FieldPassThrough } from '../../lib/passThrough';
import type { DurationFieldProps } from './props';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

defineOptions({ inheritAttrs: false });

/**
 * A text field for a duration in hours and minutes. Its value is whole minutes, or `null` while
 * it is empty (never 0). It reads what people type in the forms core's `parseDuration` lists
 * (`1:30`, `1,5`, `1.5`, `90m`, `1h 30m`; `1.30` is 78 minutes, because only a colon separates
 * hours from minutes) and writes `h:mm` on blur and on Enter. Hours past 24 stay hours.
 *
 * With `unit="seconds"` its value, `min`, `max` and `step` are whole seconds. It reads core's
 * `parseDurationSeconds` forms, every number with its unit (`30s`, `1m 30s`, `1,5 h`, `1d`), and
 * writes them back (`90s` becomes `1m 30s`); a bare number and `1:30` are refused, because neither
 * says what it counts. The text carries its units, so nothing is drawn beside it at rest. A `unit`
 * that changes writes the same number again in the new one; it converts nothing.
 *
 * While the field has focus and its text reads as a duration it would write differently, the unit
 * beside the text shows the reading (`= 1:30 h`) instead, hidden from assistive technology, which
 * hears the written form after blur. The name carries the unit: a hidden "hours and minutes" is
 * appended to an `aria-labelledby` (a `FormField`'s `attrs` carries one) or else joined to the
 * description.
 *
 * `step` rounds a reading UP to the next multiple of that many minutes or seconds, and says so: a status line
 * under the box, joined to the description, until the next edit. Text it cannot read, and a
 * reading past `max` or under `min`, is a refusal: the text stays as typed, the value does not
 * change, the box draws the invalid edge and `refusal-change` carries the message, then `null` on
 * the next keystroke, on a new value from the parent (which is shown) and on unmount. The field
 * never draws the message: hand it to a `FormField`'s `error`. While it refuses, the input
 * carries the message as its custom validity, so a native submit is blocked. `name` posts the
 * whole number through a hidden input (`90`, or the empty string), never the text; the visible
 * input carries no `name`, and a `form` attribute goes on both, so a field outside its form posts
 * into it.
 *
 * Both lines reach assistive technology through one polite live region per field, there from the
 * first render: the rounding is said when a commit makes it, and the reading while typing is said
 * once the typing pauses for 700 ms, never per keystroke.
 *
 * Only an edit writes: a blur or an Enter after the text was typed in reads it, while tabbing
 * through, or a blur of a read-only field, writes, rounds and refuses nothing. A new value from
 * the parent is shown at once, even over typed text and with focus in the field: the typed text
 * is dropped and a blur writes nothing; only an echo of the field's own last write keeps it. A value that is not a whole number from 0 (`90.5`, `-5`) is
 * drawn as an empty field with a development warning naming the prop; the field never throws
 * while it renders.
 *
 * A text input with `inputmode="text"`, not `type="number"` (which takes no letters) and no
 * `spinbutton`. `class` and `style` land on the root; every other attribute (`id`, `aria-*`,
 * `disabled`, listeners) on the input, so `v-bind="attrs"` from a `FormField` reaches it.
 */
const props = withDefaults(
    defineProps<
        DurationFieldProps &
            /* @vue-ignore */ Omit<
                FieldPassThrough,
                | 'min'
                | 'max'
                | 'step'
                | 'placeholder'
                | 'disabled'
                | 'type'
                | 'inputmode'
                | 'autocomplete'
            >
    >(),
    {
        modelValue: undefined,
        unit: 'minutes',
        min: undefined,
        max: undefined,
        step: undefined,
        placeholder: undefined,
        disabled: false,
        class: undefined,
    },
);
const emit = defineEmits<{
    /** Called with the duration in `unit`, or `null`, when a blur or Enter writes a new duration. */
    (e: 'update:modelValue', value: number | null): void;
    /** Called with a refusal's message, and with `null` when the next keystroke clears it. */
    (e: 'refusal-change', message: string | null): void;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(DURATION_FIELD_LABELS);
const unitId = useId();
const statusId = useId();

const model = latchedModel<number | null>(() => props.modelValue, null);
const holdable = (value: number | null | undefined): value is number =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
/** How each unit reads and writes its text: a reading is the number, or why there is none. */
const FORMS = {
    minutes: {
        read(text: string) {
            const reading = parseDuration(text);
            return reading.kind === 'minutes' ? reading.minutes : reading.kind;
        },
        write: formatDuration,
    },
    seconds: {
        read(text: string) {
            const reading = parseDurationSeconds(text);
            return reading.kind === 'seconds' ? reading.seconds : reading.kind;
        },
        write: formatDurationSeconds,
    },
};
const inSeconds = computed(() => props.unit === 'seconds');
const form = computed(() => (inSeconds.value ? FORMS.seconds : FORMS.minutes));
/** The words of the unit in force. */
const words = computed(() =>
    inSeconds.value
        ? {
              unit: labels.value.durationFieldSecondsUnit,
              short: '',
              reading: labels.value.durationFieldSecondsReading,
              rounded: labels.value.durationFieldSecondsRounded,
              atMost: labels.value.durationFieldSecondsAtMost,
              atLeast: labels.value.durationFieldSecondsAtLeast,
              unreadable: labels.value.durationFieldSecondsUnreadable,
          }
        : {
              unit: labels.value.durationFieldUnit,
              short: labels.value.durationFieldUnitShort,
              reading: labels.value.durationFieldReading,
              rounded: labels.value.durationFieldRounded,
              atMost: labels.value.durationFieldAtMost,
              atLeast: labels.value.durationFieldAtLeast,
              unreadable: labels.value.durationFieldUnreadable,
          },
);
const written = (value: number | null | undefined) =>
    holdable(value) ? form.value.write(value) : '';
const text = ref(written(model.current.value));
const focused = ref(false);
/** Whether the text was typed in since it was last written; only then does a blur read it. */
const dirty = ref(false);
/**
 * The value the field last wrote, until the parent's next value arrives. Only that next value,
 * when it is this one, is the echo that keeps typed text; any value from the parent clears it,
 * so a later reset to the same number is a reset.
 */
let lastWritten: { value: number | null } | null = null;
const refusal = ref<string | null>(null);
const rounded = ref<string | null>(null);
/** What the live region says: a rounding on commit, or the reading after a pause in typing. */
const announcement = ref('');
const inputEl = ref<HTMLInputElement | null>(null);
const hiddenEl = ref<HTMLInputElement | null>(null);
let pause: ReturnType<typeof setTimeout> | undefined;

let warned = false;
watchEffect(() => {
    const value = model.current.value;
    if (warned || value === null || value === undefined || holdable(value)) return;
    if (process.env.NODE_ENV === 'production') return;
    warned = true;
    console.warn(
        `Warning: a \`DurationField\`'s \`modelValue\` is ${value}, not a whole number of ` +
            `${inSeconds.value ? 'seconds' : 'minutes'} from 0; the field shows it empty.`,
    );
});

// The same number in the other unit: text nobody is typing in is written again.
watch(inSeconds, () => {
    if (dirty.value) return;
    rounded.value = null;
    text.value = written(model.current.value);
});

watch(
    () => model.current.value,
    (value) => {
        // A new value from the parent wins over typed text and clears a refusal: the field wrote
        // nothing since. Only the echo of the field's own last write, as the parent's answer to
        // it, keeps the typed text.
        const echo = lastWritten !== null && value === lastWritten.value;
        lastWritten = null;
        if (refusal.value || (dirty.value && !echo)) {
            dirty.value = false;
            clearTimeout(pause);
            refuse(null);
        } else if (dirty.value) {
            return;
        }
        text.value = written(value);
        post(value);
    },
);

onBeforeUnmount(() => {
    clearTimeout(pause);
    if (refusal.value) emit('refusal-change', null);
});

function refuse(message: string | null): void {
    // Set at once, not after a render: the submit an Enter starts reads it in the same task.
    inputEl.value?.setCustomValidity(message ?? '');
    if (refusal.value === message) return;
    refusal.value = message;
    emit('refusal-change', message);
}

/** What the hidden input posts: the number as a decimal string, else nothing. */
const posted = (value: number | null | undefined) => (holdable(value) ? String(value) : '');
/** Written into the hidden input at once, so a submit in the same task posts the new value. */
function post(value: number | null | undefined): void {
    if (hiddenEl.value) hiddenEl.value.value = posted(value);
}

const readOnly = computed(() => attrs.readonly !== undefined && attrs.readonly !== false);

/** Reads the typed text and writes it, or refuses it; on blur and on Enter after an edit. */
function commit(): void {
    if (!dirty.value || readOnly.value) return;
    clearTimeout(pause);
    announcement.value = '';
    const typed = text.value.trim();
    const reading = form.value.read(typed);
    if (reading === 'empty') {
        dirty.value = false;
        text.value = '';
        refuse(null);
        setValue(null);
        return;
    }
    if (reading === 'unreadable') {
        refuse(words.value.unreadable);
        return;
    }
    const step = props.step && props.step > 0 ? props.step : 1;
    const value = Math.ceil(reading / step) * step;
    if (props.max !== undefined && value > props.max) {
        refuse(formatLabel(words.value.atMost, { max: form.value.write(props.max) }));
        return;
    }
    if (props.min !== undefined && value < props.min) {
        refuse(formatLabel(words.value.atLeast, { min: form.value.write(props.min) }));
        return;
    }
    dirty.value = false;
    refuse(null);
    rounded.value =
        value === reading
            ? null
            : formatLabel(words.value.rounded, {
                  step: inSeconds.value ? form.value.write(step) : step,
                  typed,
              });
    announcement.value = rounded.value ?? '';
    text.value = form.value.write(value);
    setValue(value);
}

function setValue(value: number | null): void {
    if (model.current.value === value) return;
    lastWritten = { value };
    model.set(value);
    post(value);
    emit('update:modelValue', value);
}

/** The reading while it differs from the text, as the unit beside the text says it. */
function readingOf(value: string): string | null {
    const reading = form.value.read(value);
    if (typeof reading !== 'number') return null;
    const duration = form.value.write(reading);
    return duration === value.trim() ? null : formatLabel(words.value.reading, { duration });
}

const own: Record<string, Listener> = {
    onInput(event) {
        text.value = (event.target as HTMLInputElement).value;
        dirty.value = true;
        rounded.value = null;
        announcement.value = '';
        clearTimeout(pause);
        pause = setTimeout(() => {
            announcement.value = readingOf(text.value) ?? '';
        }, 700);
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
const adornment = computed(() => (focused.value && readingOf(text.value)) || words.value.short);

const invalid = computed(
    () =>
        Boolean(refusal.value) ||
        attrs['aria-invalid'] === 'true' ||
        attrs['aria-invalid'] === true,
);

const inputAttrs = computed(() => {
    const rest = Object.fromEntries(
        Object.entries(attrs).filter(([key]) => !['class', 'style', 'name'].includes(key)),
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
        :class="cn('grid grid-cols-[minmax(0,1fr)] gap-1.5', props.class)"
        :style="attrs.style as HTMLAttributes['style']"
    >
        <div data-slot="input" :aria-invalid="invalid ? 'true' : undefined" :class="FIELD_BOX">
            <input
                v-bind="inputAttrs"
                ref="inputEl"
                data-slot="duration-field-input"
                type="text"
                inputmode="text"
                autocomplete="off"
                :value="text"
                :placeholder="props.placeholder"
                :class="FIELD_BOX_INPUT"
            />
            <span
                v-if="!inSeconds || adornment"
                data-slot="duration-field-unit"
                aria-hidden="true"
                :class="FIELD_ADORNMENT"
                >{{ adornment }}</span
            >
            <span :id="unitId" class="sr-only">{{ words.unit }}</span>
            <span role="status" aria-live="polite" class="sr-only">{{ announcement }}</span>
        </div>
        <p v-if="rounded" :id="statusId" data-slot="duration-field-status" :class="FIELD_STATUS">
            {{ rounded }}
        </p>
        <input
            v-if="attrs.name !== undefined"
            ref="hiddenEl"
            type="hidden"
            :name="attrs.name as string"
            :form="attrs.form as string"
            :value="posted(model.current.value)"
            :disabled="props.disabled || inputAttrs.disabled ? true : undefined"
        />
    </div>
</template>
