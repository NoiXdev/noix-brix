<script setup lang="ts">
import type { PlainButtonPassThrough } from '../../lib/passThrough';
import { SwitchRoot, SwitchThumb } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { latchedModel } from '../../lib/latchedModel';

/**
 * An on/off switch for a single boolean setting. Picking items from a list and accepting terms
 * stay checkboxes. Renders `<button role="switch">` with `aria-checked`, `data-state` and
 * `data-disabled`; `id` and any test id land on the button, so a `<label for>` or a wrapping
 * `<label>` names and toggles it, and so does an `aria-label`. A test finds it with
 * `getByRole('switch', { name })`.
 *
 * Without `modelValue` the switch keeps its own state, starting off. Once a parent has given a
 * value, the parent owns it from then on.
 *
 * `SwitchField` is the switch in a row with its label and an optional description.
 *
 * The off track is the switch's only boundary, so it has to clear 3:1 non-text contrast
 * against the card in both modes. That is why it is `muted-foreground` and not `input`: the
 * resting edge of a field is about 1.3:1 in light, which leaves an off switch nearly invisible.
 */
const props = withDefaults(
    defineProps<
        {
            /** Whether the switch is on. Leave it out and the switch keeps its own state. */
            modelValue?: boolean;
            /** Greys the switch out and ignores presses. */
            disabled?: boolean;
            /** The id of the button, so a `<label for>` can name it. */
            id?: string;
            /** `sm` draws a smaller track and thumb. */
            size?: 'default' | 'sm';
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'id' | 'disabled'>
    >(),
    // `undefined`, so Vue's boolean casting does not turn an absent model into a controlled `false`.
    { modelValue: undefined, size: 'default' },
);
const emits = defineEmits<{
    /** Called with the new state after a press. */
    (e: 'update:modelValue', value: boolean): void;
}>();

const model = latchedModel(() => props.modelValue, false);

function onChange(value: boolean): void {
    model.set(value);
    emits('update:modelValue', value);
}
</script>

<template>
    <SwitchRoot
        :id="id"
        data-slot="switch"
        :model-value="model.current.value ?? false"
        :disabled="disabled"
        :class="
            cn(
                'relative inline-flex shrink-0 cursor-pointer items-center rounded-full bg-muted-foreground transition-colors',
                'data-[state=checked]:bg-primary',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                // `opacity-50` is the recipe's shared disabled fade (CLAUDE.md), not this
                // control's own number.
                'disabled:cursor-not-allowed disabled:opacity-50',
                props.size === 'sm' ? 'h-4 w-7' : 'h-5 w-9',
                props.class,
            )
        "
        @update:model-value="onChange"
    >
        <SwitchThumb
            data-slot="switch-thumb"
            :class="
                cn(
                    'pointer-events-none block rounded-full bg-background shadow transition-transform',
                    'translate-x-0.5 data-[state=checked]:bg-primary-foreground',
                    props.size === 'sm'
                        ? 'h-3 w-3 data-[state=checked]:translate-x-3.5'
                        : 'h-4 w-4 data-[state=checked]:translate-x-4.5',
                )
            "
        />
    </SwitchRoot>
</template>
