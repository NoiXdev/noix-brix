<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * An open folder, the glyph of a folder whose contents are shown.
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
        <path d="M4 20a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h4.6a2 2 0 0 1 1.5.7L12 7h5a2 2 0 0 1 2 2v2" />
        <path
            d="m4 20 2.5-7.6A2 2 0 0 1 8.4 11h12.2a1.4 1.4 0 0 1 1.3 1.8l-1.8 5.8A2 2 0 0 1 18.2 20Z"
        />
    </svg>
</template>
