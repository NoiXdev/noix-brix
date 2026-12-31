<script setup lang="ts">
import type { PlainButtonPassThrough } from '../../lib/passThrough';
import { computed, useAttrs, useId, watchEffect } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import type { Listener } from '../../lib/consumerFirst';
import { latchedModel } from '../../lib/latchedModel';
import Checkbox from './Checkbox.vue';
import { FieldBox } from './fieldBox';
import {
    CHECKBOX_FIELD_DESCRIPTION,
    CHECKBOX_FIELD_ERROR,
    CHECKBOX_FIELD_FADED,
    CHECKBOX_FIELD_INVALID,
    CHECKBOX_FIELD_LABEL,
    CHECKBOX_FIELD_LABEL_DISABLED,
    CHECKBOX_FIELD_REASON,
    CHECKBOX_FIELD_ROW,
} from './checkboxClasses';
import type { CheckboxFieldProps } from './props';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

defineOptions({ inheritAttrs: false });

/**
 * A checkbox in a row with its label beside it and an optional description under the label:
 * `SwitchField`'s leading row (`side="start"`) with the family's `Checkbox` in the first column,
 * for an option that takes effect when its form is saved rather than at once. The row draws no
 * horizontal padding and no hover fill. The label is a `<label for>` the box, so a press on it
 * toggles, and the box names it by `aria-labelledby` (`getByRole('checkbox', { name: label })`),
 * so a label that changes while the row is drawn renames the box: the box library copies the text
 * of a `<label for>` into `aria-label` once, as it mounts, and `aria-labelledby` outranks that
 * copy. A consumer's `aria-label` or non-empty `aria-labelledby` names the box; otherwise the
 * label does, by reference. The description is named by the box's `aria-describedby`, joined
 * after one a consumer passes, and a press on it toggles too. Disabled, nothing toggles and the
 * label fades. The keyboard is the box's (Space).
 *
 * Only the box, the label's words and the description toggle. The row forwards a press to the box
 * when it lands on the description, which is text, or on the row's own room around the box and the
 * label: the gap between the two, and at the touch size what the 48px row leaves over and under
 * them. The room beside a short label or a short description is not theirs, and a press there does
 * nothing, as a press on the reason or on the error does.
 *
 * `disabledReason` disables the row and says why, and wins over `disabled` given beside it: the
 * box is not natively `disabled` but `aria-disabled="true"`, so it stays focusable and its
 * description, which carries the reason, is still read; every press and key is ignored, the label
 * fades (`opacity-50`) and the box fades by its edge, its fill and its tick, never by the box's
 * own opacity, so its focus ring stays at full strength. The reason is drawn as a line after the
 * description at full strength and joined to `aria-describedby`. `disabled` alone is the native,
 * unfocusable state. In a form, `disabled` with a reason posts nothing, as `disabled` alone does;
 * a reason alone posts the box's value.
 *
 * `error` draws a line after the reason in `FormField`'s error look, `role="alert"`, joined last
 * to `aria-describedby`, and makes the box `aria-invalid` with the recipe's invalid edge at full
 * strength and its halo; the focus ring still wins over the halo while the box holds focus.
 *
 * Without `modelValue` the row keeps its own state, starting unticked; the field is two-state and
 * never half-ticked. `class` and `style` land on the row; every other attribute (`id`, `name`,
 * `aria-*`, `data-*`, listeners) on the box, so it posts under `name` in a form (`on` while
 * ticked, nothing while not) and a `FormField` that hands out an `id` and an `aria-describedby`
 * reaches it; `required` holds the form back until the box is ticked, by the browser's own check.
 * A development build logs an error for a row with no name at all, and a warning for one with
 * both `label` and `aria-label`, which are exclusive.
 *
 * It is meant for a row with no field label of its own above it. Inside a `FormField` the field's
 * label names a group of rows (a `div role="group"` bound to its `attrs`), not each box: bound on
 * the box itself, the field's `aria-labelledby` takes over the box's name from the row's label.
 * The red edge comes from the row's own `error` alone, never from a `FormField`'s, so a row inside
 * a field that is in error is given `error` itself.
 */
const props = withDefaults(
    defineProps<
        CheckboxFieldProps &
            /* @vue-ignore */ Omit<PlainButtonPassThrough, 'id' | 'disabled' | 'role' | 'type'>
    >(),
    {
        modelValue: undefined,
        label: undefined,
        description: undefined,
        disabled: false,
        disabledReason: undefined,
        error: undefined,
        required: false,
        id: undefined,
        class: undefined,
    },
);
const emit = defineEmits<{
    /** Called with the new state after a press on the box, its label or its description. */
    (e: 'update:modelValue', value: boolean): void;
}>();

const attrs = useAttrs();
const fallbackId = useId();
const descriptionId = useId();
const reasonId = useId();
const errorId = useId();
const labelId = useId();
const boxId = computed(() => props.id ?? fallbackId);

/**
 * The row holds the value and hands it to the box controlled, so that a press on a row disabled
 * with a reason can be dropped: the box then shows the value it had.
 */
const model = latchedModel(() => props.modelValue, false);

function onBoxChange(value: boolean): void {
    if (props.disabledReason) return;
    model.set(value);
    emit('update:modelValue', value);
}

let warned = false;
watchEffect(() => {
    if (warned || process.env.NODE_ENV === 'production') return;
    const named = Boolean(attrs['aria-label'] || attrs['aria-labelledby']);
    if (!props.label && !named) {
        warned = true;
        console.error(
            'Error: a `CheckboxField` has no name.\n\n' +
                'Give it `label`, or `aria-label` or `aria-labelledby` for a box with no visible label.',
        );
    } else if (props.label && attrs['aria-label']) {
        warned = true;
        console.warn(
            'Warning: a `CheckboxField` has both `label` and `aria-label`.\n\n' +
                'The two are exclusive; give it one of them.',
        );
    }
});

const boxAttrs = computed(() => {
    // Disabled and given a reason, the box posts nothing, as a natively disabled one does.
    const unposted = props.disabled && Boolean(props.disabledReason);
    const rest = Object.fromEntries(
        Object.entries(attrs).filter(
            ([key]) => key !== 'class' && key !== 'style' && !(unposted && key === 'name'),
        ),
    );
    const describedBy =
        [
            rest['aria-describedby'],
            props.description ? descriptionId : undefined,
            props.disabledReason ? reasonId : undefined,
            props.error ? errorId : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined;
    // The library drops a handed `aria-disabled`; the box is drawn as `FieldBox` in every state,
    // so that a reason arriving keeps it mounted, and with a reason it writes that attribute.
    const inert = { as: FieldBox, reasoned: Boolean(props.disabledReason) };
    const invalid = props.error ? { 'aria-invalid': 'true' } : {};
    // `required` is no button attribute, so the box's props type leaves it out; the box library
    // reads it from the attributes it is handed.
    const required = props.required ? { required: true } : {};
    // The label names the box by reference, so that its current words are the name. A
    // consumer's own name wins, as the browser ranks it: `aria-labelledby` is left as given and no
    // reference to the label is written beside an `aria-label`.
    const filled = (value: unknown) => typeof value === 'string' && value.trim() !== '';
    const own = rest['aria-labelledby'];
    const labelledBy = filled(own)
        ? own
        : props.label && !filled(rest['aria-label'])
          ? labelId
          : undefined;
    return {
        ...rest,
        'aria-labelledby': labelledBy,
        'aria-describedby': describedBy,
        ...inert,
        ...invalid,
        ...required,
    };
});

/**
 * Whether a press on the row's own ground is on the room around the box and the label rather than
 * beside the label's words: within their two outer edges, in either reading direction, and, with
 * a line under the label, not below it.
 */
function aroundLabel(event: MouseEvent, control: HTMLElement, label: HTMLElement): boolean {
    const box = control.getBoundingClientRect();
    const words = label.getBoundingClientRect();
    return (
        event.clientX >= Math.min(box.left, words.left) &&
        event.clientX <= Math.max(box.right, words.right) &&
        (label.nextElementSibling === null || event.clientY <= words.bottom)
    );
}

/**
 * A press on the description or on the row around the box and the label toggles through the box,
 * once. Nothing else is forwarded: the box acts by itself, and the label hands its press to the
 * box natively. A press on the reason does nothing, because the reason is drawn only with
 * `disabledReason`, which returns first; a press on the error is not on the description.
 */
function onRowClick(event: MouseEvent): void {
    // A press that ends a text selection in the description is a selection, not a toggle.
    if (
        props.disabled ||
        props.disabledReason ||
        !props.label ||
        window.getSelection()?.toString()
    ) {
        return;
    }
    const row = event.currentTarget as HTMLElement;
    const target = event.target as Node;
    const control = row.querySelector<HTMLButtonElement>('[role="checkbox"]');
    const description = row.querySelector('[data-slot="checkbox-field-description"]');
    const words = row.querySelector('label');
    if (!control || !words) return;
    if (!(target === row ? aroundLabel(event, control, words) : description?.contains(target)))
        return;
    control.click();
}

/** The row's own `click` runs after a consumer's; a consumer's listeners land on the box. */
const rowAttrs = () => consumerFirst({}, { onClick: onRowClick as Listener });
</script>

<template>
    <div
        v-bind="rowAttrs()"
        data-slot="checkbox-field"
        :class="cn(CHECKBOX_FIELD_ROW, props.class)"
        :style="attrs.style as HTMLAttributes['style']"
    >
        <Checkbox
            v-bind="boxAttrs"
            :id="boxId"
            :model-value="model.current.value ?? false"
            :disabled="props.disabled && !props.disabledReason"
            :class="
                cn(
                    props.error && CHECKBOX_FIELD_INVALID,
                    props.disabledReason && CHECKBOX_FIELD_FADED,
                ) || undefined
            "
            @update:model-value="onBoxChange"
        />
        <label
            v-if="props.label"
            :id="labelId"
            :for="boxId"
            :class="
                cn(
                    CHECKBOX_FIELD_LABEL,
                    (props.disabled || props.disabledReason) && CHECKBOX_FIELD_LABEL_DISABLED,
                )
            "
            >{{ props.label }}</label
        >
        <p
            v-if="props.description"
            :id="descriptionId"
            data-slot="checkbox-field-description"
            :class="CHECKBOX_FIELD_DESCRIPTION"
        >
            {{ props.description }}
        </p>
        <p
            v-if="props.disabledReason"
            :id="reasonId"
            data-slot="checkbox-field-reason"
            :class="CHECKBOX_FIELD_REASON"
        >
            {{ props.disabledReason }}
        </p>
        <p
            v-if="props.error"
            :id="errorId"
            data-slot="checkbox-field-error"
            role="alert"
            :class="CHECKBOX_FIELD_ERROR"
        >
            {{ props.error }}
        </p>
    </div>
</template>
