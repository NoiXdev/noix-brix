<script setup lang="ts">
import { CheckboxIndicator, CheckboxRoot } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { CheckIcon } from '../icon';
import type { PlainButtonPassThrough } from '../../lib/passThrough';

/**
 * A box a person ticks to turn one option on or off, with an indeterminate state for a partly
 * chosen group.
 */

const props = defineProps<
    {
        // 'indeterminate' is display-only: the box reports `aria-checked="mixed"`, and a click
        // still emits a plain boolean for the caller to interpret.
        modelValue: boolean | 'indeterminate';
        /** Greys the box out and ignores presses. */
        disabled?: boolean;
        /** The id of the box, so a `<label for>` can name it. */
        id?: string;
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'id' | 'disabled' | 'role' | 'type'>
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
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-muted-foreground transition',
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
