<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { IconPassThrough } from '../../lib/passThrough';

/**
 * An arrow pointing up, the glyph of an ascending order or a move up.
 *
 * Every attribute below is a DEFAULT; `v-bind` is written last so a caller's attribute replaces it,
 * and `class` is merged through `cn`. See `CopyIcon.vue` for why the order matters.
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
        <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
</template>
