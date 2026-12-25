<script lang="ts">
// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };
</script>

<script
    setup
    lang="ts"
    generic="T extends string = string, E extends string | undefined = undefined"
>
import type { PlainButtonPassThrough } from '../../lib/passThrough';
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { SELECT_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import Select from './Select.vue';
import SelectContent from './SelectContent.vue';
import SelectItem from './SelectItem.vue';
import SelectTrigger from './SelectTrigger.vue';
import SelectValue from './SelectValue.vue';
import type { SelectFieldModel, SelectFieldOption } from './types';

/**
 * A select from an `options` array, in one tag: it composes `Select`, `SelectTrigger`,
 * `SelectValue`, `SelectContent` and one `SelectItem` per option. Its trigger is full width,
 * which is the only thing it draws differently from that composition.
 *
 * Every attribute, `class` included, lands on the trigger, so a `FormField`'s `id` names it,
 * its `describedBy` describes it, and `aria-invalid` draws its invalid edge. `name` and
 * `required` go to the root, which draws a hidden native `<select>` for a form.
 *
 * An option whose value is `''` is not drawn: the engine reserves the empty value for "nothing
 * chosen", and `''`, `null` or no value all show the placeholder. To offer that empty choice, as
 * in "Category: All", give `emptyLabel`: the list then starts with a row of that label which
 * stands for no value. Choosing it emits `null`, and the model's type takes `null` only then;
 * while the value is `null`, `undefined` or `''` the trigger shows that label (not the
 * placeholder) and the row is the checked one. A blank `emptyLabel` counts as none. Whether the
 * row is drawn is fixed when the field is created (a later change is warned about once in
 * development); its words follow the prop.
 *
 * With `emptyLabel` and `name`, the field draws its own hidden native select for the form, which
 * submits `''` for the row and fires one bubbling `change` per choice; with `required` the row is
 * an invalid submit, as a native select's empty first option is. A form reset puts that select
 * back on the field's value, which a reset does not change. A `modelValue` given at the start
 * makes the field follow it, `undefined` included; left out at the start, the field keeps its own
 * value and still takes a later one the parent passes. `SelectFieldModel<T, E>` is the value's
 * type. A caller that names `T` names `E` too, and `<T, string>` is what lets it pass
 * `emptyLabel` (`E` defaults to `undefined`).
 *
 * A value the options do not hold is
 * kept and never rewritten, and the trigger shows the placeholder's words for it, as the React
 * field does (without marking itself `data-placeholder`, because a value is held).
 *
 * To pick an option in a test: find the trigger by its role and name
 * (`getByRole('combobox', { name })`), open it with a pointer press or with focus and Enter,
 * then press the option found by `getByRole('option', { name })`. `selectOption()` does not
 * apply, because there is no native `<select>` to drive.
 */

defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /**
             * The chosen option's value. Left out, the field keeps its own. `null` (with
             * `emptyLabel`) is the empty entry.
             */
            modelValue?: E extends string ? T | null : T;
            /** The options, drawn in this order. */
            options: readonly SelectFieldOption[];
            /** The trigger's text while nothing is chosen. Defaults to the label contract's. */
            placeholder?: string;
            /**
             * The label of a leading entry that stands for no value ("All", "None"). Choosing it
             * emits `null`, and the trigger shows it while the value is empty. Left out or blank,
             * there is no such entry. Whether there is one is fixed when the field is created.
             */
            emptyLabel?: E;
            /** Shuts the whole field. */
            disabled?: boolean;
            /** The form field name of the hidden native select. */
            name?: string;
            /** Marks the hidden native select required. */
            required?: boolean;
            /** The trigger's height: `default`, or `sm` for a toolbar. */
            size?: 'sm' | 'default';
        } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'disabled' | 'name'>
    >(),
    {
        modelValue: undefined,
        placeholder: undefined,
        emptyLabel: undefined,
        name: undefined,
        size: 'default',
    },
);

const emit = defineEmits<{
    /** The value of the option a person chose, or `null` for the `emptyLabel` entry. */
    (e: 'update:modelValue', value: E extends string ? T | null : T): void;
}>();

const labels = useFamilyLabels(SELECT_LABELS);
const drawn = computed(() => props.options.filter((option) => option.value !== ''));

type Model = SelectFieldModel<T, E>;

/**
 * The item value that stands for the `emptyLabel` entry inside the engine, which refuses `''`.
 * It never leaves the field: it is mapped back to `null` on a choice, and with `name` the field
 * draws its own native select, so the form never sees it.
 */
const EMPTY_ENTRY = '__brix-select-empty-entry__';

const hasEmptyLabel = (label: string | undefined): boolean =>
    label !== undefined && label.trim() !== '';
/** Whether the row is drawn: fixed when the field is created. */
const withEmpty = hasEmptyLabel(props.emptyLabel);
let emptyWarned = false;
watch(
    () => hasEmptyLabel(props.emptyLabel),
    (now) => {
        if (now === withEmpty || emptyWarned || process.env.NODE_ENV === 'production') return;
        emptyWarned = true;
        console.warn(
            '[brix] SelectField: whether emptyLabel is given is fixed when the field is created; the change is ignored.',
        );
    },
);

// Decided at the start, as the engine decides it: a field given a value follows it, `undefined`
// included; one given none keeps its own and takes a later value the parent passes.
const controlled = props.modelValue !== undefined;
const kept = ref(props.modelValue) as { value: Model | undefined };
watch(
    () => props.modelValue,
    (value) => {
        kept.value = value as Model | undefined;
    },
);
const held = computed(() => (controlled ? props.modelValue : kept.value));
const isEmpty = (value: unknown): boolean => value === undefined || value === null || value === '';
const engineValue = computed(() => {
    if (!withEmpty) return props.modelValue;
    return isEmpty(held.value) ? EMPTY_ENTRY : held.value;
});
/** What the field's own native select submits: `''` while empty. */
const nativeValue = computed(() => (isEmpty(held.value) ? '' : (held.value as string)));
// The empty row and the field's own native select are drawn through a `v-for` over a list of
// one or none, because an empty list leaves no node behind where a `v-if` leaves a comment: so
// without `emptyLabel` the markup is what it was. With `emptyLabel` the engine holds a sentinel
// while empty, so the form is given that select instead of the engine's: it submits `''` for the
// empty entry.
const emptyRow = computed(() => (withEmpty ? [props.emptyLabel as string] : []));
const native = computed(() => (withEmpty && props.name !== undefined ? [props.name] : []));
const nativeElement = ref<HTMLSelectElement[]>([]);

function onChange(value: unknown, fromNative = false): void {
    const next = (value === EMPTY_ENTRY ? null : value) as Model;
    const from = nativeValue.value;
    kept.value = next;
    emit('update:modelValue', next);
    if (native.value.length === 0) return;
    // The native select is the form's control, so a choice is announced from it, once, and only
    // when its value moved: a refused or repeated choice says nothing, and a change the native
    // select fired itself has reached the form already.
    void nextTick(() => {
        const select = nativeElement.value[0];
        if (!select) return;
        select.value = nativeValue.value;
        if (fromNative || nativeValue.value === from) return;
        select.dispatchEvent(new Event('change', { bubbles: true }));
    });
}

function onNativeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    // The field's own announcement, or a change that leaves the value as it is: nothing to say.
    if (value === nativeValue.value) return;
    onChange(value === '' ? EMPTY_ENTRY : value, true);
}

// A form reset puts a select back on its default option; the field's value does not move, so the
// select is put back on it once the reset is done. A timer and not a microtask: the reset event of
// a person's press on a reset button runs its microtasks before the browser resets the controls.
// The listener follows the native select, which comes and goes with `name`.
function onReset(): void {
    setTimeout(() => {
        const select = nativeElement.value[0];
        if (select) select.value = nativeValue.value;
    }, 0);
}
let resetForm: HTMLFormElement | null = null;
watch(
    () => nativeElement.value[0]?.form ?? null,
    (form) => {
        resetForm?.removeEventListener('reset', onReset);
        resetForm = form;
        resetForm?.addEventListener('reset', onReset);
    },
    { flush: 'post' },
);
onBeforeUnmount(() => resetForm?.removeEventListener('reset', onReset));
</script>

<template>
    <Select
        :model-value="engineValue"
        :disabled="disabled"
        :name="withEmpty ? undefined : name"
        :required="required"
        @update:model-value="onChange"
    >
        <SelectTrigger v-bind="$attrs" :size="size" :class="cn('w-full', $attrs.class as string)">
            <SelectValue :placeholder="placeholder ?? labels.selectPlaceholder" />
        </SelectTrigger>
        <SelectContent>
            <SelectItem v-for="label in emptyRow" :key="label" :value="EMPTY_ENTRY">
                {{ label }}
            </SelectItem>
            <SelectItem
                v-for="option in drawn"
                :key="option.value"
                :value="option.value"
                :disabled="option.disabled"
            >
                {{ option.label }}
            </SelectItem>
        </SelectContent>
        <select
            v-for="nativeName in native"
            ref="nativeElement"
            :key="nativeName"
            data-slot="select-native"
            class="sr-only"
            aria-hidden="true"
            tabindex="-1"
            :name="nativeName"
            :required="required"
            :disabled="disabled"
            :value="nativeValue"
            @change="onNativeChange"
        >
            <option value="">{{ emptyLabel }}</option>
            <option
                v-for="option in drawn"
                :key="option.value"
                :value="option.value"
                :disabled="option.disabled"
            >
                {{ option.label }}
            </option>
        </select>
    </Select>
</template>
