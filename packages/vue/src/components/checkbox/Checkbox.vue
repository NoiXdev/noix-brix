<script setup lang="ts">
import { CheckboxIndicator, CheckboxRoot } from 'reka-ui';
import { cn } from '../../lib/cn';
import { CheckIcon } from '../icon';
import type { PlainButtonPassThrough } from '../../lib/passThrough';
import type { CheckboxProps } from './props';

/**
 * A box a person ticks to turn one option on or off, with an indeterminate state for a partly
 * chosen group. The box library copies the text of a `<label for>` into the box's `aria-label`
 * once, as it mounts, so a label whose words change later should also name the box by
 * `aria-labelledby` (its id), which outranks the copy.
 */

const props = defineProps<
    CheckboxProps &
        /* @vue-ignore */ Omit<PlainButtonPassThrough, 'id' | 'disabled' | 'role' | 'type'>
>();
const emits = defineEmits<{
    /** A press: the new state, always a plain boolean (a press on a half-ticked box is `true`). */
    (e: 'update:modelValue', value: boolean): void;
}>();

defineSlots<{
    /** The tick drawn when the box is checked. Defaults to the package's own glyph. */
    check?: () => unknown;
    /** The dash drawn when the box is indeterminate. Defaults to a plain dash. */
    indeterminate?: () => unknown;
}>();
</script>

<template>
    <CheckboxRoot
        :id="id"
        data-slot="checkbox"
        :model-value="modelValue"
        :disabled="disabled"
        :class="
            cn(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-[min(var(--radius)-2px,6px)] border border-muted-foreground transition',
                'data-[state=checked]:border-primary data-[state=checked]:bg-primary',
                'data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                'disabled:cursor-not-allowed disabled:opacity-50',
                props.class,
            )
        "
        @update:model-value="(v) => emits('update:modelValue', v === true)"
    >
        <CheckboxIndicator data-slot="checkbox-indicator" class="text-primary-foreground">
            <slot v-if="modelValue === 'indeterminate'" name="indeterminate">
                <svg
                    class="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="3"
                    aria-hidden="true"
                    focusable="false"
                >
                    <path stroke-linecap="round" stroke-linejoin="round" d="M6 12h12" />
                </svg>
            </slot>
            <slot v-else name="check">
                <CheckIcon class="h-3.5 w-3.5" stroke-width="3" />
            </slot>
        </CheckboxIndicator>
    </CheckboxRoot>
</template>
