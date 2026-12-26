<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * Two arrowheads pointing away from a vertical axis, the glyph of a left-to-right mirror.
 *
 * Every attribute below is a DEFAULT: `v-bind="$attrs"` is written last, so a caller's
 * `stroke-width` replaces the 2, and `class` is merged through `cn` so `size-3` beats the `size-4`.
 * Drawn inline because the package ships no icon set (ADR 0013).
 */
defineOptions({ inheritAttrs: false });
defineProps<IconPassThrough>();
</script>

<template>
    <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        focusable="false"
        v-bind="{ ...$attrs, class: cn('size-4', $attrs.class as string | undefined) }"
    >
        <path d="M12 3v18" />
        <path d="m16 7 5 5-5 5" />
        <path d="m8 7-5 5 5 5" />
    </svg>
</template>
