<script setup lang="ts">
import type { SvgPassThrough } from './passThrough';
/**
 * The package's one caret: a chevron outline on a 24 by 24 grid, pointing `down`, `right`, `left`
 * or `up`, for any family that draws a caret beside a label (a group that opens, a row that
 * expands, a separator). Private to the package: it is in no barrel and no `exports` entry, so the
 * glyph can change shape in one place without being API.
 *
 * It is separate from `components/icon`, which holds chevrons of the same shape, on purpose: the
 * icon door is a family's public glyph set with its own size default, and a caret is part of the
 * control that draws it, sized and weighted by that control. Do not fold the two together.
 *
 * It owns the geometry (the box, the stroke colour and cap, the path), a default stroke width of
 * 2, and hides itself from assistive technology. Everything else is the caller's and falls through
 * to the `svg`: size, `data-slot`, the turn, and a weight of its own, which replaces the default.
 */
defineProps<
    {
        /** Which way the chevron points before any turn the caller gives it. */
        direction: 'down' | 'right' | 'left' | 'up';
    } & /* @vue-ignore */ SvgPassThrough
>();

const PATHS = {
    down: 'm6 9 6 6 6-6',
    right: 'm9 18 6-6-6-6',
    left: 'm15 18-6-6 6-6',
    up: 'm18 15-6-6-6 6',
} as const;
</script>

<template>
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        aria-hidden="true"
        stroke-width="2"
    >
        <path :d="PATHS[direction]" />
    </svg>
</template>
