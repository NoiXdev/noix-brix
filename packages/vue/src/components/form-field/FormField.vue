<script setup lang="ts">
import type { FormFieldSlotProps } from './types';
import { computed, createCommentVNode, h, provide, ref, useId, useSlots, watchEffect } from 'vue';
import { FORM_FIELD_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Label } from '../label';
import { FORM_FIELD_CONTEXT } from './formFieldContext';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { FormFieldProps } from './props';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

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
 * The hint and the note are drawn and named whether or not an error shows: a hint often says
 * how to fix the error, so it stays above it. (Until this release the error replaced the hint;
 * a field with both now draws both, hint first.)
 *
 * A group (`RadioGroup`, `ChoiceCards`) is no labelable element, so the label's `for` reaches
 * nothing there: `attrs` names the label by `aria-labelledby`, which is how its text names the
 * group (the group's own `groupLabel` stays the fallback). On any control it outranks the
 * control's own `aria-label` in the name, where `<label for>` does not, so a control that names
 * itself more precisely (`Combobox`'s `label`, say) leaves `aria-labelledby` out of what it binds.
 * The label carries `id="<id>-label"` for it; with the hint, note and error that reserves the
 * suffixes `-label`, `-hint`, `-note` and `-error` on the field's id.
 *
 * `required` draws an asterisk after the label in the label's own ink (`font-semibold`, not the
 * destructive colour: a red mark before anything is typed makes an untouched form read broken),
 * hidden from assistive technology. `optional` draws "(optional)" after the label instead, from
 * the label contract's `formFieldOptional`, in `--muted-foreground`; it is part of the label's
 * text and so of the control's name. The two are exclusive: with both, `required` wins and a
 * development build warns. `disabled` reaches the control, which fades itself, and fades the
 * label with it (`opacity-50`); the hint, the note and the error stay at full strength, because
 * they are often the reason. Without `label` no label is drawn and the control must be named
 * another way, by its own `aria-label`; with `labelHidden` the label stays in the document for
 * assistive technology (`sr-only`), still pointing at the control.
 *
 * The field also provides its slot props to the components inside it, through a private
 * injection key. `TimePicker`, `ColourPicker`, `IconPicker` and `PinField` draw their own label,
 * hint and error when they stand alone; inside a `FormField` each takes the field's wiring instead
 * and draws none of its own, and hides the field from everything inside it. Every other control in
 * the catalogue expects one. These four wire themselves, so they need no `v-bind="attrs"`, and
 * binding it on them as well is harmless: what the field supplies is taken once.
 *
 * The `label-end` slot is a place at the end of the label's line, for a short value that belongs
 * beside the label (a slider's current value, say): it is drawn in the label's size at weight 600
 * with tabular figures, in `--foreground`, and fades with the label while the field is disabled.
 * It is not part of the label, so it is not part of the control's name. A control inside the
 * field can fill the same place through the field's private wiring, which is how `Slider` puts
 * its value there; the slot wins when both are given. Without either, the field draws exactly
 * the markup it drew before the place existed.
 *
 * A control inside the field can ask the field to show an error of its own the same way, which
 * is how `Slider`'s number field names a text that is not a number. It is drawn and named as
 * `error` is, and `error` wins over it, but it leaves `invalid` and `aria-invalid` the caller's:
 * the control marks the part it refused itself.
 *
 * The `id` prop only fixes the value the slot receives (for an external `<label for>` or a
 * test hook); it does not put the id on anything. Without it one is generated.
 *
 * The field is one column that never grows past the space it is given (`minmax(0,1fr)`), so a
 * wide control (a date field at the touch size, a select with a long chosen label) shrinks inside
 * it rather than pushing the field, and every field stacked with it, past its container.
 * Its minimum content width is therefore 0: in a flex row, which would squeeze it below its
 * control, the caller gives the field a width, a basis or a `min-w-*` of its own.
 */
const props = defineProps<FormFieldProps & /* @vue-ignore */ Omit<ElementPassThrough, 'id'>>();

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
    /**
     * A short value at the end of the label's line, beside the label and not part of it. A
     * control inside the field that fills the place itself (`Slider`) gives way to this slot.
     */
    'label-end'?: () => unknown;
}>();

const slots = useSlots();
const generatedId = useId();
const fieldId = computed(() => props.id ?? generatedId);
const labelId = computed(() => `${fieldId.value}-label`);
const hintId = computed(() => `${fieldId.value}-hint`);
const errorId = computed(() => `${fieldId.value}-error`);
const noteId = computed(() => `${fieldId.value}-note`);
const invalid = computed(() => Boolean(props.error));
/** The error a control inside the field asked to have shown; the caller's own `error` wins. */
const controlError = ref<string>();
function setControlError(text: string | undefined): void {
    controlError.value = text || undefined;
}
const shownError = computed(() => props.error || controlError.value);
const showsHint = computed(() => Boolean(props.hint));
const describedBy = computed(
    () =>
        [
            showsHint.value ? hintId.value : undefined,
            slots.note ? noteId.value : undefined,
            shownError.value ? errorId.value : undefined,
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

/** The text a control inside the field asked to have drawn at the end of the label's line. */
const registeredEnd = ref<string>();
function setLabelEnd(text: string | undefined): void {
    registeredEnd.value = text;
}
const hasEnd = computed(
    () =>
        Boolean(slots['label-end']) ||
        (registeredEnd.value !== undefined && registeredEnd.value !== ''),
);

provide(
    FORM_FIELD_CONTEXT,
    computed(() => ({ ...slotProps.value, label: props.label, setLabelEnd, setControlError })),
);

const labels = useFamilyLabels(FORM_FIELD_LABELS);
/**
 * The space before "(optional)" is part of the label's own text, not of the word's span, so the
 * name reads "Frame number (optional)" in every name computation, which trim inside an element.
 */
const labelText = computed(() =>
    props.optional && !props.required ? `${props.label} ` : props.label,
);

let warned = false;
watchEffect(() => {
    if (warned || !props.required || !props.optional || process.env.NODE_ENV === 'production')
        return;
    warned = true;
    console.warn(
        'Warning: a `FormField` is both `required` and `optional`.\n\n' +
            'The two are exclusive; the field draws the required marker. Give it one of them.',
    );
});

const CAPS_LABEL = 'text-[10.5px] font-extrabold tracking-[0.1em] text-muted-foreground uppercase';

/**
 * The label, drawn alone or as the first part of the label's line. A render function rather than
 * a second copy in the template, so the two places cannot drift apart.
 */
function FieldLabel() {
    return h(
        Label,
        {
            id: labelId.value,
            for: fieldId.value,
            class:
                cn(
                    props.labelVariant === 'caps' && CAPS_LABEL,
                    props.labelHidden && 'sr-only',
                    props.disabled && 'opacity-50',
                ) || undefined,
        },
        () => [
            labelText.value,
            props.required
                ? h(
                      'span',
                      {
                          'data-slot': 'form-field-required',
                          'aria-hidden': 'true',
                          class: 'font-semibold',
                      },
                      '*',
                  )
                : props.optional
                  ? h(
                        'span',
                        {
                            'data-slot': 'form-field-optional',
                            class: 'font-normal text-muted-foreground',
                        },
                        labels.value.formFieldOptional,
                    )
                  : // The comment the template's `v-if` drew, so the markup stays what it was.
                    createCommentVNode('v-if', true),
        ],
    );
}
</script>

<template>
    <div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
        <div
            v-if="hasEnd"
            data-slot="form-field-label-line"
            class="flex min-w-0 items-baseline justify-between gap-3"
        >
            <FieldLabel v-if="label" />
            <span
                data-slot="form-field-label-end"
                :class="
                    cn(
                        'ms-auto flex-none text-sm leading-none font-semibold text-foreground tabular-nums',
                        disabled && 'opacity-50',
                    )
                "
                ><slot name="label-end">{{ registeredEnd }}</slot></span
            >
        </div>
        <FieldLabel v-else-if="label" />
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
        <p v-if="shownError" :id="errorId" role="alert" class="text-destructive text-sm">
            {{ shownError }}
        </p>
    </div>
</template>
