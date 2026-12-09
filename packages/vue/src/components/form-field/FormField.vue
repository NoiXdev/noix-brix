<script setup lang="ts">
import type { FormFieldLabelVariant, FormFieldSlotProps } from './types';
import { computed, useId, useSlots } from 'vue';
import { cn } from '../../lib/cn';
import { Label } from '../label';

/**
 * A label and its control. The root carries `data-slot="form-field"` and the label
 * `data-slot="label"`: the page-density rules in the token package address the pair by those
 * hooks, so they are part of the contract.
 *
 * The control goes in the default slot, which receives `{ id, describedBy, required, invalid,
 * disabled, attrs }`. The shortest wiring is `v-bind="attrs"`: it carries the `id`, the
 * `aria-describedby`, `aria-invalid` while an error shows, `aria-required` while the field is
 * required, `disabled` while it is disabled and `aria-labelledby` while a label is drawn, and
 * leaves every key but `id` out while it does not apply. `attrs` never carries the native
 * `required`, which starts the browser's own validation: a form that wants it binds the
 * `required` slot prop itself.
 *
 * A control that binds by hand MUST BIND BOTH `:id="id"`, which is what the label points at, and
 * `:aria-describedby="describedBy"`, which ties the control to its description, which
 * `role="alert"` only announces once. `describedBy` names the hint, the note and the error, in
 * that order, which is reading order, while each is drawn, and is `undefined` when there is none.
 * While an error shows the hint is neither drawn nor named: the error replaces it. The note is
 * drawn and named whether or not an error shows.
 *
 * A group (`RadioGroup`, `ChoiceCards`) is no labelable element, so the label's `for` reaches
 * nothing there: `attrs` names the label by `aria-labelledby`, which is how its text names the
 * group (the group's own `groupLabel` stays the fallback). On any control it outranks the
 * control's own `aria-label` in the name, where `<label for>` does not, so a control that names
 * itself more precisely (`Combobox`'s `label`, say) leaves `aria-labelledby` out of what it binds.
 * The label carries `id="<id>-label"` for it; with the hint, note and error that reserves the
 * suffixes `-label`, `-hint`, `-note` and `-error` on the field's id.
 *
 * `required` draws an asterisk after the label, hidden from assistive technology; `disabled`
 * only reaches the control, which fades itself, and the label is drawn as it is. Without
 * `label` no label is drawn and the control must be named another way, by its own `aria-label`;
 * with `labelHidden` the label stays in the document for assistive technology (`sr-only`), still
 * pointing at the control.
 *
 * `TimePicker`, `ColourPicker`, `IconPicker` and `PinField` draw their own label, hint and
 * error and are not put in a `FormField`. Every other control in the catalogue expects one.
 *
 * The `id` prop only fixes the value the slot receives (for an external `<label for>` or a
 * test hook); it does not put the id on anything. Without it one is generated.
 */
const props = defineProps<{
    /** The label's text; it names the control. Without it no label is drawn. */
    label?: string;
    /** The id handed to the control; generated when not given. It is not put on anything itself. */
    id?: string;
    /** A validation message under the control, announced with it as an alert. It replaces the hint. */
    error?: string;
    /** A line under the control, announced with it; not drawn while an error shows. */
    hint?: string;
    /** Draws an asterisk after the label and hands `required` to the control. */
    required?: boolean;
    /** Keeps the label for assistive technology only. */
    labelHidden?: boolean;
    /** Hands `disabled` to the control; the field itself draws nothing differently. */
    disabled?: boolean;
    /**
     * `caps` is `uppercase` through CSS only, so the DOM text and the accessible name stay as
     * written.
     */
    labelVariant?: FormFieldLabelVariant;
}>();

/**
 * Typed so the contract is discoverable from the component rather than from the prose above:
 * thirteen families are wired to `{ id, describedBy }` today and twenty-eight more will be.
 */
defineSlots<{
    /**
     * The control. It binds `v-bind="attrs"`, or at least `:id="id"` and
     * `:aria-describedby="describedBy"`. The `aria-labelledby` in `attrs` outranks the control's
     * own `aria-label`; a control that names itself more precisely leaves it out.
     */
    default: (props: FormFieldSlotProps) => unknown;
    /**
     * A hint under the control, announced with it: a wrapper carries an id that joins
     * `describedBy`, so the slot's own content needs no id of its own.
     */
    note?: () => unknown;
}>();

const slots = useSlots();
const generatedId = useId();
const fieldId = computed(() => props.id ?? generatedId);
const labelId = computed(() => `${fieldId.value}-label`);
const hintId = computed(() => `${fieldId.value}-hint`);
const errorId = computed(() => `${fieldId.value}-error`);
const noteId = computed(() => `${fieldId.value}-note`);
const invalid = computed(() => Boolean(props.error));
const showsHint = computed(() => Boolean(props.hint) && !invalid.value);
const describedBy = computed(
    () =>
        [
            showsHint.value ? hintId.value : undefined,
            slots.note ? noteId.value : undefined,
            invalid.value ? errorId.value : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined,
);
const slotProps = computed<FormFieldSlotProps>(() => {
    const attrs: FormFieldSlotProps['attrs'] = { id: fieldId.value };
    if (props.label) attrs['aria-labelledby'] = labelId.value;
    if (describedBy.value) attrs['aria-describedby'] = describedBy.value;
    if (invalid.value) attrs['aria-invalid'] = 'true';
    if (props.required) attrs['aria-required'] = 'true';
    if (props.disabled) attrs.disabled = true;
    return {
        id: fieldId.value,
        describedBy: describedBy.value,
        required: props.required,
        invalid: invalid.value,
        disabled: props.disabled,
        attrs,
    };
});

const CAPS_LABEL = 'text-[10.5px] font-extrabold tracking-[0.1em] text-muted-foreground uppercase';
</script>

<template>
    <div data-slot="form-field" class="grid gap-1.5">
        <Label
            v-if="label"
            :id="labelId"
            :for="fieldId"
            :class="
                cn(labelVariant === 'caps' && CAPS_LABEL, labelHidden && 'sr-only') || undefined
            "
            >{{ label
            }}<span
                v-if="required"
                data-slot="form-field-required"
                aria-hidden="true"
                class="text-destructive"
                >*</span
            ></Label
        >
        <slot v-bind="slotProps" />
        <p
            v-if="showsHint"
            :id="hintId"
            data-slot="form-field-hint"
            class="text-muted-foreground text-xs"
        >
            {{ hint }}
        </p>
        <!-- The wrapper exists to carry the id `describedBy` names; the slot's content stays
             whatever the caller wrote. -->
        <div v-if="$slots.note" :id="noteId"><slot name="note" /></div>
        <p v-if="error" :id="errorId" role="alert" class="text-destructive text-sm">{{ error }}</p>
    </div>
</template>
