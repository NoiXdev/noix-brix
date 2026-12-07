<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import type { BadgeVariants } from '.';
import { cn } from '../../lib/cn';
import { badgeVariants } from '.';

/**
 * A small rounded label for a status or a count, coloured by its tone.
 *
 * @slot default - - The badge's text.
 */

const props = withDefaults(
    defineProps<{
        /** The colour of the badge; `neutral` when not given. */
        tone?: BadgeVariants['tone'];
        class?: HTMLAttributes['class'];
    }>(),
    {
        tone: 'neutral',
    },
);
</script>

<template>
    <span
        data-slot="badge"
        :data-tone="props.tone"
        :class="cn(badgeVariants({ tone: props.tone }), props.class)"
    >
        <slot />
    </span>
</template>
