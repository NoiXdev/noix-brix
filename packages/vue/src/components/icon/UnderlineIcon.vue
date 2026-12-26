<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * A letter U over a line, the glyph of underlined text.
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
        <path d="M7 4v6a5 5 0 0 0 10 0V4" />
        <path d="M6 20h12" />
    </svg>
</template>
