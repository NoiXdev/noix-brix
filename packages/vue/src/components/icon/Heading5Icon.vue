<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * A letter H with a 5, the glyph of a fifth-level heading.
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
        <path d="M4 12h8" />
        <path d="M4 18V6" />
        <path d="M12 18V6" />
        <path d="M17 13v-3h4" />
        <path d="M17 17.7c.4.2.8.3 1.3.3 1.5 0 2.7-1.1 2.7-2.5S19.8 13 18.3 13H17" />
    </svg>
</template>
