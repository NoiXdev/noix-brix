<script setup lang="ts">
import { computed, useAttrs, useId } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import type { Listener } from '../../lib/consumerFirst';
import Switch from './Switch.vue';
import {
    SWITCH_FIELD_DESCRIPTION,
    SWITCH_FIELD_LABEL,
    SWITCH_FIELD_LABEL_DISABLED,
    SWITCH_FIELD_ROW,
    SWITCH_FIELD_SMALL,
} from './switchClasses';

defineOptions({ inheritAttrs: false });

/**
 * A switch in a row with its label and an optional description: the radio option row's shape,
 * with the switch in the leading column. The label is a `<label for>` the switch, so it names
 * it (`getByRole('switch', { name: label })`) and a press on it toggles; the description is
 * named by the switch's `aria-describedby`, joined after one a consumer passes, and a press on
 * it toggles too. Disabled, nothing toggles and the label fades. The keyboard is the switch's.
 *
 * Without `modelValue` the row keeps its own state, starting off. `class` and `style` land on
 * the row; every other attribute (`id`, `aria-*`, `data-*`, listeners) on the switch, so a
 * `FormField` that hands out an `id` and an `aria-describedby` reaches it. It is meant for a row
 * with no field label of its own above it.
 */
const props = withDefaults(
    defineProps<{
        /** Whether the switch is on. Leave it out and the row keeps its own state. */
        modelValue?: boolean;
        /** The visible name of the switch. */
        label: string;
        /** A line under the label, read as the switch's description. */
        description?: string;
        /** Greys the row out and ignores presses. */
        disabled?: boolean;
        /** `sm` draws the smaller switch. */
        size?: 'default' | 'sm';
        /** The id of the switch; generated when left out. */
        id?: string;
        class?: HTMLAttributes['class'];
    }>(),
    {
        modelValue: undefined,
        description: undefined,
        disabled: false,
        size: 'default',
        id: undefined,
        class: undefined,
    },
);
const emit = defineEmits<{
    /** Called with the new state after a press on the switch, its label or its description. */
    (e: 'update:modelValue', value: boolean): void;
}>();

const attrs = useAttrs();
const fallbackId = useId();
const descriptionId = useId();
const switchId = computed(() => props.id ?? fallbackId);

const switchAttrs = computed(() => {
    const rest = Object.fromEntries(
        Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style'),
    );
    const describedBy =
        [rest['aria-describedby'], props.description ? descriptionId : undefined]
            .filter(Boolean)
            .join(' ') || undefined;
    return { ...rest, 'aria-describedby': describedBy };
});

/**
 * A press on the description (or on the row between the parts) toggles through the switch. A
 * press on the switch acts by itself and one on the label is handed to the switch natively, so
 * those two are left alone, which is what keeps a press from toggling twice.
 */
function onRowClick(event: MouseEvent): void {
    // A press that ends a text selection in the description is a selection, not a toggle.
    if (props.disabled || window.getSelection()?.toString()) {
        return;
    }
    const row = event.currentTarget as HTMLElement;
    const target = event.target as Node;
    const control = row.querySelector<HTMLButtonElement>('[role="switch"]');
    const label = row.querySelector('label');
    if (!control || control.contains(target) || label?.contains(target)) {
        return;
    }
    control.click();
}

/** The row's own `click` runs after a consumer's; a consumer's listeners land on the switch. */
const rowAttrs = () => consumerFirst({}, { onClick: onRowClick as Listener });
</script>

<template>
    <div
        v-bind="rowAttrs()"
        data-slot="switch-field"
        :class="cn(SWITCH_FIELD_ROW, props.class)"
        :style="attrs.style as HTMLAttributes['style']"
    >
        <Switch
            v-bind="switchAttrs"
            :id="switchId"
            :model-value="props.modelValue"
            :disabled="props.disabled"
            :size="props.size"
            :class="props.size === 'sm' ? SWITCH_FIELD_SMALL : undefined"
            @update:model-value="(value: boolean) => emit('update:modelValue', value)"
        />
        <label
            :for="switchId"
            :class="cn(SWITCH_FIELD_LABEL, props.disabled && SWITCH_FIELD_LABEL_DISABLED)"
            >{{ props.label }}</label
        >
        <p
            v-if="props.description"
            :id="descriptionId"
            data-slot="switch-field-description"
            :class="SWITCH_FIELD_DESCRIPTION"
        >
            {{ props.description }}
        </p>
    </div>
</template>
