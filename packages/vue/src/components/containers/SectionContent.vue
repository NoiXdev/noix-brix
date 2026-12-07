<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';

/**
 * The region under a section's header that the application fills.
 *
 * @slot default - - The section's content.
 */

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <div data-slot="section-content" :class="cn('px-4', props.class)">
        <slot />
    </div>
</template>
