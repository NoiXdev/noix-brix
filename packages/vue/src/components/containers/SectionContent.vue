<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The region under a section's header that the application fills.
 *
 * @slot default - - The section's content.
 */

const props = defineProps<
    {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
</script>

<template>
    <div data-slot="section-content" :class="cn('px-4', props.class)">
        <slot />
    </div>
</template>
