<script setup lang="ts">
import { computed } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The square that opens a record's page: its picture, or its initials on a wash of the
 * theme's two accents when it has none. Presentational: it takes no focus and no input.
 *
 * Square and `rounded-xl`, not a circle: a circle reads as "a person's account" and this
 * stands for a record, which is as often a customer, a repair job or an invoice. 44px is the
 * page head's height anchor, so it sets the eyebrow-plus-title block beside it.
 *
 * THE ONE EXCEPTION is named rather than assumed: `shape="round"` draws the circle. It is for
 * the case the argument above describes, an avatar that stands for a *person's account*, which
 * is what the user menu's identity is. It is a prop and not a `rounded-full` class from the
 * caller so that the exception sits in the one place that holds the reason for the rule; a
 * class string would hide a deliberate departure inside a consumer. The default is `square`,
 * so nothing that draws a record changes.
 *
 * The gradient runs from `--primary` towards `--brand-alt` and stops short of it: the full
 * accent would put the primary ink at 2.3:1 under the initials in the dark mode of the
 * violet theme, and the 65/35 mix keeps them at 4.5:1 or better in all six theme and mode
 * pairs. The gradient stays behind the picture rather than being swapped out for it, so an
 * image that fails to load leaves a coloured square instead of a broken frame.
 */
const props = defineProps<
    {
        /** The record's picture. Null, undefined or empty all mean "no picture". */
        src?: string | null;
        /** Shown when there is no picture. One or two letters; the caller derives them. */
        initials: string;
        /**
         * Describes the picture. Leave it out when the name is already next to the square, which
         * is the normal case in a page head: repeating it makes a screen reader read the record
         * twice.
         */
        alt?: string;
        // The component docblock says why `round` is a named exception.

        /**
         * `square` (default) stands for a record. `round` is for a person's account only.
         */
        shape?: 'square' | 'round';
        class?: string;
    } & /* @vue-ignore */ ElementPassThrough
>();

const picture = computed(() =>
    props.src !== null && props.src !== undefined && props.src !== '' ? props.src : null,
);
</script>

<template>
    <div
        data-testid="record-avatar"
        data-slot="record-avatar"
        :class="
            cn(
                'text-primary-foreground flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden text-sm font-bold',
                props.shape === 'round' ? 'rounded-full' : 'rounded-xl',
                props.class,
            )
        "
        style="
            background: linear-gradient(
                135deg,
                var(--primary),
                color-mix(in oklab, var(--primary) 65%, var(--brand-alt))
            );
        "
    >
        <img
            v-if="picture"
            :src="picture"
            :alt="alt ?? ''"
            class="h-full w-full object-cover"
        /><template v-else>{{ initials }}</template>
    </div>
</template>
