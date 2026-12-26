<script setup lang="ts">
import { computed } from 'vue';
import { cn } from '../../lib/cn';
import { badgeVariants, BADGE_SHAPE, resolveBadgeTone } from '.';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { BadgeProps } from './props';

/**
 * A small rounded label for a status or a count. A `tone` says which state it names, on the
 * theme's roles; a `hue` colours a label that is a category rather than a state.
 *
 * @slot default - - The badge's text.
 */

const props = withDefaults(defineProps<BadgeProps & /* @vue-ignore */ ElementPassThrough>(), {
    tone: undefined,
    hue: 'neutral',
    dot: false,
});

// The template has two branches (v-if/v-else on the root) so that a badge with no tone has no
// placeholder comment inside it, which keeps its output byte for byte what it was.
const resolved = computed(() => resolveBadgeTone(props.tone));
</script>

<template>
    <span
        v-if="!resolved"
        data-slot="badge"
        :data-tone="props.hue"
        :class="cn(badgeVariants({ tone: props.hue }), props.class)"
    >
        <slot />
    </span>
    <span
        v-else
        data-slot="badge"
        :data-tone="resolved.name"
        :style="resolved.style"
        :class="cn(BADGE_SHAPE, resolved.classes, props.class)"
    >
        <span
            v-if="props.dot && resolved.dot"
            data-slot="badge-dot"
            aria-hidden="true"
            :class="cn('size-1.5 shrink-0 rounded-full', resolved.dot)"
        />
        <slot />
    </span>
</template>
