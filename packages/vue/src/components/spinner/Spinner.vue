<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { useSlots } from 'vue';
import { cn } from '../../lib/cn';

/**
 * A small turning arc that says work is under way, alone or beside a few words.
 *
 * The drawing is a track and an arc on a 16 grid, both in the surrounding ink
 * (`stroke="currentColor"`): the track at 25% is decoration, the arc is whatever ink the spinner
 * sits in, so on a button it is that button's gated ink and on a status line it is the line's
 * `--muted-foreground`. It names no colour of its own and adds no pairing to the contract.
 *
 * **The drawing is always hidden** (`aria-hidden`): a turning arc has nothing to say to a screen
 * reader. Alone it announces nothing; the caller that wants something said gives it words.
 *
 * **With words** (the default slot) the arc and the words are wrapped in a `status` region
 * (`data-slot="spinner-status"`), so the words are announced politely when they appear or
 * change: "Saving…", "Loading more jobs…". The wrapper is quiet secondary text at 12.5px.
 *
 * **Reduced motion.** The arc turns only where motion is allowed
 * (`motion-reduce:animate-none`); under reduced motion it stays drawn and still, and the words or
 * the busy control beside it carry the state.
 *
 * `size` is `sm` (14px, the size `Button` draws inside itself) or `default` (16px, alone). The
 * class and any attribute land on the outermost element: the drawing alone, or the wrapper with
 * words.
 *
 * @slot default - - The words beside the spinner. Given, they make the spinner a status line.
 */
const props = withDefaults(
    defineProps<{
        /** `sm` (14px, inside a button) or `default` (16px, alone). */
        size?: 'sm' | 'default';
        class?: HTMLAttributes['class'];
    }>(),
    { size: 'default' },
);

const slots = useSlots();
</script>

<template>
    <span
        v-if="slots.default"
        data-slot="spinner-status"
        role="status"
        :class="
            cn('text-muted-foreground inline-flex items-center gap-1.5 text-[12.5px]', props.class)
        "
    >
        <svg
            data-slot="spinner"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            :class="
                cn(
                    'shrink-0 animate-[spin_0.8s_linear_infinite] motion-reduce:animate-none',
                    props.size === 'sm' ? 'size-3.5' : 'size-4',
                )
            "
        >
            <circle
                class="opacity-25"
                cx="8"
                cy="8"
                r="6"
                stroke="currentColor"
                stroke-width="2.5"
            />
            <circle
                class="[stroke-dasharray:15_100]"
                cx="8"
                cy="8"
                r="6"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
            />
        </svg>
        <slot />
    </span>
    <svg
        v-else
        data-slot="spinner"
        viewBox="0 0 16 16"
        fill="none"
        aria-hidden="true"
        :class="
            cn(
                'shrink-0 animate-[spin_0.8s_linear_infinite] motion-reduce:animate-none',
                props.size === 'sm' ? 'size-3.5' : 'size-4',
                props.class,
            )
        "
    >
        <circle class="opacity-25" cx="8" cy="8" r="6" stroke="currentColor" stroke-width="2.5" />
        <circle
            class="[stroke-dasharray:15_100]"
            cx="8"
            cy="8"
            r="6"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
        />
    </svg>
</template>
