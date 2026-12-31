<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * A drive with a person in front, the glyph of a drive several people share.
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
        <path d="M10.5 18H4a2 2 0 0 1-2-2v-4l3.4-6.8A2 2 0 0 1 7.2 4h9.6a2 2 0 0 1 1.8 1.2L20 8" />
        <path d="M2 12h10.5" />
        <path d="M6 15h.01" />
        <circle cx="18" cy="14" r="2.5" />
        <path d="M14 22a4 4 0 0 1 8 0" />
    </svg>
</template>
