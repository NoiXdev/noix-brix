<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * Three lines with numbers, the glyph of a numbered list.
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
        <path d="M10 6h10M10 12h10M10 18h10" />
        <path d="M4 5.5 5.5 4.6V9" />
        <path d="M3.4 14.2c.1-.8.8-1.3 1.6-1.2.7.1 1.2.7 1.1 1.4-.1.9-2.3 1.8-2.7 3.4h2.9" />
    </svg>
</template>
