<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { computed, useId } from 'vue';
import { cn } from '../../lib/cn';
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
 * `align="end"` puts the control at the row's end, the place for a switch. The attributes you pass
 * and `class` land on the row.
 *
 * @slot default - SettingsRowSlotProps - The control.
 */
const props = withDefaults(
    defineProps<{
        /** The setting's name. */
        label: string;
        /** A line under the label that says what the setting does. */
        hint?: string;
        /** An error under the control. The row is invalid while it is set. */
        error?: string;
        /** `end` puts the control at the row's end. */
        align?: 'fill' | 'end';
        /** The control's id. A generated one by default. */
        id?: string;
        class?: HTMLAttributes['class'];
    }>(),
    { hint: undefined, error: undefined, align: 'fill', id: undefined },
);

defineSlots<{ default?: (props: SettingsRowSlotProps) => unknown }>();

const generatedId = useId();
const controlId = computed(() => props.id ?? generatedId);
const labelId = computed(() => `${controlId.value}-label`);
const hintId = computed(() => `${controlId.value}-hint`);
const errorId = computed(() => `${controlId.value}-error`);
const invalid = computed(() => Boolean(props.error));
const describedBy = computed(
    () =>
        [props.hint ? hintId.value : undefined, invalid.value ? errorId.value : undefined]
            .filter(Boolean)
            .join(' ') || undefined,
);
const slotProps = computed<SettingsRowSlotProps>(() => {
    const attrs: SettingsRowSlotProps['attrs'] = {
        id: controlId.value,
        'aria-labelledby': labelId.value,
    };
    if (describedBy.value) attrs['aria-describedby'] = describedBy.value;
    if (invalid.value) attrs['aria-invalid'] = 'true';
    return {
        id: controlId.value,
        labelId: labelId.value,
        describedBy: describedBy.value,
        invalid: invalid.value,
        attrs,
    };
});

const ROW =
    'border-border grid grid-cols-1 items-start gap-x-8 gap-y-2 border-t px-[18px] py-3.5 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]';
const LABEL = 'text-[13.5px] font-medium';
const HINT = 'text-muted-foreground mt-0.5 text-xs';
const ERROR = 'text-destructive mt-1 text-xs';
const CONTROL = 'flex min-w-0 items-center gap-2';
const CONTROL_END = 'justify-end';
const CONTROL_COLUMN = 'min-w-0';
</script>

<template>
    <div data-slot="settings-row" :class="cn(ROW, props.class)">
        <div>
            <Label :id="labelId" :for="controlId" :class="LABEL">{{ label }}</Label>
            <p v-if="hint" :id="hintId" :class="HINT">{{ hint }}</p>
        </div>
        <div :class="CONTROL_COLUMN">
            <div :class="cn(CONTROL, align === 'end' && CONTROL_END)">
                <slot v-bind="slotProps" />
            </div>
            <p v-if="error" :id="errorId" role="alert" :class="ERROR">{{ error }}</p>
        </div>
    </div>
</template>
