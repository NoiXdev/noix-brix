<script setup lang="ts">
import { computed, useAttrs } from 'vue';
import { type ClassValue, cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A placeholder in the shape of what is on its way: `line` (the default) is a bar of text,
 * `block` a panel, `circle` an avatar. It is `--muted` on its host and pulses while motion is
 * allowed (`motion-safe:`, so nothing moves under reduced motion). The tint is deliberately
 * faint, 1.09 to 1.18 against a card: the shape and the pulse say a value is coming, and the
 * pairing is a recorded, unenforced entry in the contract.
 *
 * A `line` is one line box tall (`h-[1lh]`) around a 10px bar, so a skeleton in a table cell takes
 * exactly the height its text will and the row does not shift when the text arrives. `lines`
 * draws several (at most 20; a count that is not a finite number is 1), each after the first at
 * full width and the last at 60%. `width` is a CSS length on the root. Any other size is the
 * caller's `class`, which replaces what it collides with.
 *
 * It is `aria-hidden` always and says nothing. One announcement for a set of them is
 * `SkeletonGroup`'s.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();

const props = withDefaults(
    defineProps<
        {
            /** `line` is a bar of text, `block` a panel, `circle` an avatar. */
            shape?: 'line' | 'block' | 'circle';
            /** How many lines a `line` draws. Ignored by the other shapes. */
            lines?: number;
            /** A CSS length for the root's width. Unset, the root is as wide as its host. */
            width?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { shape: 'line', lines: 1, width: undefined },
);

/** The most lines one skeleton draws: a finite, sane count whatever the caller passes. */
const MAX_LINES = 20;
function clampLines(lines: number): number {
    return Number.isFinite(lines) ? Math.min(MAX_LINES, Math.max(1, Math.floor(lines))) : 1;
}

const PULSE = 'bg-muted motion-safe:animate-pulse';
const SHAPES = {
    block: 'h-16 rounded-lg',
    circle: 'size-8 rounded-full',
} as const;

const count = computed(() => clampLines(props.lines));
const style = computed(() => [attrs.style, props.width ? { width: props.width } : undefined]);
const rootClass = computed(() =>
    cn('block', props.shape !== 'line' && [PULSE, SHAPES[props.shape]], attrs.class as ClassValue),
);
</script>

<template>
    <span
        v-bind="{ ...attrs, class: undefined, style: undefined }"
        data-slot="skeleton"
        :data-shape="props.shape"
        aria-hidden="true"
        :class="rootClass"
        :style="style"
    >
        <template v-if="props.shape === 'line'">
            <span
                v-for="n in count"
                :key="n"
                data-slot="skeleton-line"
                class="flex h-[1lh] items-center"
                :style="count > 1 && n === count ? { width: '60%' } : undefined"
            >
                <span :class="cn('block h-2.5 w-full rounded-[5px]', PULSE)" />
            </span>
        </template>
    </span>
</template>
