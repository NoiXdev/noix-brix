<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * An envelope with a dot, the glyph of marking a message unread.
 *
 * Every attribute below is a DEFAULT: `v-bind="$attrs"` is written last, so a caller's
 * `stroke-width` replaces the 2, and `class` is merged through `cn` so `size-3` beats the `size-4`.
 * Drawn inline because the package ships no icon set (ADR 0013).
 *
 * Deviation from the shared contract: the dot is filled (`fill="currentColor"`, no stroke),
 * because it is the unread mark and has to read as a solid point. The envelope keeps the 2px stroke.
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
        <rect x="3" y="6" width="15" height="12" rx="2" />
        <path d="m3 8 7.5 5L18 8" />
        <circle cx="19.5" cy="5.5" r="2.5" fill="currentColor" stroke="none" />
    </svg>
</template>
