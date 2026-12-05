<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import type { BadgeVariants } from '.';
import { cn } from '../../lib/cn';
import { badgeVariants } from '.';

const props = withDefaults(
    defineProps<{ tone?: BadgeVariants['tone']; class?: HTMLAttributes['class'] }>(),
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
