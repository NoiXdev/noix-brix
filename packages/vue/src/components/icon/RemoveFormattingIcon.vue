<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * A letter T struck through, the glyph of clearing text formatting.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. `v-bind` is written last so a
 * caller's attributes win, and `class` is merged through `cn`.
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
        <path d="M4 7V4h16v3" />
        <path d="M5 20h6" />
        <path d="M13 4 8 20" />
        <path d="m15 15 5 5" />
        <path d="m20 15-5 5" />
    </svg>
</template>
