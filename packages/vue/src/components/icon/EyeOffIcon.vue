<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * An eye struck through, the glyph of hiding something.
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
            d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"
        />
        <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
        <path
            d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"
        />
        <path d="m2 2 20 20" />
    </svg>
</template>
