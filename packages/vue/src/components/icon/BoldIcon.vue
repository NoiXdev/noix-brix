<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * A heavy letter B, the glyph of bold text.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. `v-bind` is written last so a
 * caller's attributes win, and `class` is merged through `cn`.
 *
 * Deviation from the shared contract: `stroke-width` is 2.4, not 2. A bold glyph drawn at the
 * shared weight is hardly heavier than its neighbours in a 16px toolbar; 2.4 is the weight the
 * approved design (docs/design/slice-e.html) uses. Still only a default.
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
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        focusable="false"
        v-bind="{ ...$attrs, class: cn('size-4', $attrs.class as string | undefined) }"
    >
        <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z" />
        <path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z" />
    </svg>
</template>
