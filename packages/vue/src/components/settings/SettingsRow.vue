<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { HTMLAttributes } from 'vue';
import { computed, useId, useSlots, type Slot } from 'vue';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import Label from '../label/Label.vue';
import type { SettingsRowSlotProps } from './types';

/**
 * One setting: its label and a hint on the left, the control on the right, and an error
 * under the control. Below `sm` the two columns stack, the label first. Rows are drawn inside a
 * `SettingsCard`, each under a `--border` rule but the first.
 *
 * The control goes in the default slot, which receives `{ id, labelId, describedBy, invalid,
 * attrs }`. `v-bind="attrs"` is the whole wiring for an input: the label's `for` is `id`, and
 * `attrs` names the label by `aria-labelledby` as well, which is what names a `Switch` or a group
 * no `<label for>` reaches; it outranks a control's own `aria-label`, so the row's label is the
 * control's name. `describedBy` names the hint, then the error; both stay drawn while the error
 * shows. The hint is named, suffixed (`-hint`) and sized (12px) as `FormField`'s hint is, so the
 * two read as one rule.
 *
 * A `label-aside` slot puts a short note after the label, outside it (a `Badge`, "Required"), so
 * the control's name stays the label alone; a label that wraps takes its line and the aside goes
 * under it. A `hint` slot draws the hint from nodes, in place of the `hint` prop, which is how a
 * `SettingsFigure` goes in it; it keeps the hint's id and stays the first `aria-describedby`
 * target. A slot that renders nothing draws the row as it is without one.
 *
 * Which of three a row is follows from its control:
 *
 * - **By default** the control is one labelable field (an `Input`, a `Switch`) and the label is
 *   its name: `for` points at `id`, and `attrs` carries `aria-labelledby` as well.
 * - **`group`** is for a control that is a group of controls rather than one labelable element
 *   (checkboxes under `role="group"`, a `SegmentedChoice`, a `RadioGroup`): the label then has no
 *   `for`, which would point at nothing, and the group is named by `aria-labelledby` from `attrs`
 *   alone.
 * - **`namesItself`** is for a control that has a name of its own, such as a button ("Make new
 *   codes", "Add passkey"): the label is a heading for the row, not the control's name. It is
 *   drawn without `for`, so a press on it presses nothing, and `attrs` carries no
 *   `aria-labelledby`, so the control keeps its own name. `aria-describedby` stays, so the hint
 *   still describes the control. `attrs` keeps `id`, which nothing points at then: it is harmless,
 *   keeps the control's id stable for a caller that reads it, and keeps `attrs` the one shape in
 *   every mode. With `group` beside it, `namesItself` wins.
 *
 * `align="end"` puts the control at the row's end, the place for a switch. The attributes you pass
 * and `class` land on the row.
 *
 * @slot default - SettingsRowSlotProps - The control.
 * @slot label-aside - - A short note after the label, outside it: a `Badge`.
 * @slot hint - - The hint, in place of the `hint` prop: text with a `SettingsFigure` in it.
 */
const props = withDefaults(
    defineProps<
        {
            /** The setting's name. */
            label: string;
            /** A line under the label that says what the setting does. The `hint` slot wins over it. */
            hint?: string;
            /** An error under the control. The row is invalid while it is set. */
            error?: string;
            /** `end` puts the control at the row's end. */
            align?: 'fill' | 'end';
            /** The control's id. A generated one by default. */
            id?: string;
            /**
             * The control is a group of controls rather than one labelable element: checkboxes
             * under `role="group"`, a `SegmentedChoice`, a `RadioGroup`. The label is drawn
             * without `for`, and `attrs` still names the group by `aria-labelledby`.
             */
            group?: boolean;
            /**
             * The control names itself, such as a button: the label is a heading for the row.
             * The label is drawn without `for`, and `attrs` carries no `aria-labelledby`;
             * `aria-describedby` stays. Wins over `group`.
             */
            namesItself?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'id'>
    >(),
    {
        hint: undefined,
        error: undefined,
        align: 'fill',
        id: undefined,
        group: false,
        namesItself: false,
    },
);

defineSlots<{
    default?: (props: SettingsRowSlotProps) => unknown;
    'label-aside'?: () => unknown;
    hint?: () => unknown;
}>();
const slots = useSlots();

const generatedId = useId();
const controlId = computed(() => props.id ?? generatedId);
const labelId = computed(() => `${controlId.value}-label`);
const hintId = computed(() => `${controlId.value}-hint`);
const errorId = computed(() => `${controlId.value}-error`);
// A group holds no labelable element with the control's id, so a `for` would point at nothing;
// a control that names itself must not be pressed, or renamed, by the label.
const labelFor = computed(() => (props.group || props.namesItself ? undefined : controlId.value));
const invalid = computed(() => Boolean(props.error));

// Read per render, never in a `computed`: a slot's content is not reactive state.
function hintSlotHasContent(): boolean {
    return hasContent(slots.hint as Slot | undefined);
}
function hasHint(): boolean {
    return hintSlotHasContent() || Boolean(props.hint);
}
function hasAside(): boolean {
    return hasContent(slots['label-aside'] as Slot | undefined);
}
function slotProps(): SettingsRowSlotProps {
    const describedBy =
        [hasHint() ? hintId.value : undefined, invalid.value ? errorId.value : undefined]
            .filter(Boolean)
            .join(' ') || undefined;
    const attrs: SettingsRowSlotProps['attrs'] = { id: controlId.value };
    // A control that names itself keeps its name: `aria-labelledby` would replace it.
    if (!props.namesItself) attrs['aria-labelledby'] = labelId.value;
    if (describedBy) attrs['aria-describedby'] = describedBy;
    if (invalid.value) attrs['aria-invalid'] = 'true';
    return {
        id: controlId.value,
        labelId: labelId.value,
        describedBy,
        invalid: invalid.value,
        attrs,
    };
}

const ROW =
    'border-border grid grid-cols-1 items-start gap-x-8 gap-y-2 border-t px-[18px] py-3.5 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]';
const LABEL = 'text-[13.5px] font-medium';
const LABEL_LINE = 'flex flex-wrap items-center gap-x-2 gap-y-1';
const LABEL_BESIDE_ASIDE = 'min-w-0 text-[13.5px] font-medium';
const ASIDE = 'shrink-0';
const HINT = 'text-muted-foreground mt-0.5 text-xs';
const ERROR = 'text-destructive mt-1 text-xs';
const CONTROL = 'flex min-w-0 items-center gap-2';
const CONTROL_END = 'justify-end';
const CONTROL_COLUMN = 'min-w-0';
</script>

<template>
    <div data-slot="settings-row" :class="cn(ROW, props.class)">
        <div>
            <div v-if="hasAside()" data-slot="settings-row-label-line" :class="LABEL_LINE">
                <Label :id="labelId" :for="labelFor" :class="LABEL_BESIDE_ASIDE">{{ label }}</Label>
                <span data-slot="settings-row-aside" :class="ASIDE"
                    ><slot name="label-aside"
                /></span>
            </div>
            <Label v-else :id="labelId" :for="labelFor" :class="LABEL">{{ label }}</Label>
            <p v-if="hasHint()" :id="hintId" :class="HINT">
                <slot v-if="hintSlotHasContent()" name="hint" /><template v-else>{{
                    hint
                }}</template>
            </p>
        </div>
        <div :class="CONTROL_COLUMN">
            <div :class="cn(CONTROL, align === 'end' && CONTROL_END)">
                <slot v-bind="slotProps()" />
            </div>
            <p v-if="error" :id="errorId" role="alert" :class="ERROR">{{ error }}</p>
        </div>
    </div>
</template>
