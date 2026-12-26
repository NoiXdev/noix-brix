<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * An open eye, the glyph of showing something.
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
        <path
            d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"
        />
        <circle cx="12" cy="12" r="3" />
    </svg>
</template>
