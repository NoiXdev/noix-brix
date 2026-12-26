<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * Two angle brackets, the glyph of inline code.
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
        <path d="m16 18 6-6-6-6" />
        <path d="m8 6-6 6 6 6" />
    </svg>
</template>
