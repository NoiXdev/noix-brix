<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * A grid of cells, the glyph of a table.
 *
 * Every attribute below is a DEFAULT. `v-bind="$attrs"` is written last on purpose: the compiler
 * emits `mergeProps` in source order and the last argument wins, so a caller's `stroke-width="3"`
 * replaces the 2 rather than being silently dropped. Written first — as these were — it is dropped
 * with no error. The first consumer in this repository to hit exactly that needed a different
 * glyph, the check (see `CheckIcon.vue`). `class` is the one attribute that is merged rather than
 * replaced, by `cn`, so `size-3` beats the `size-4`.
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
        <rect width="18" height="18" x="3" y="3" rx="2" />
        <path d="M3 9h18" />
        <path d="M3 15h18" />
    </svg>
</template>
