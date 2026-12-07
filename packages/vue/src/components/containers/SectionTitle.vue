<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';

/**
 * The heading of a section.
 *
 * @slot default - - The title text.
 */

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <div
        data-slot="section-title"
        :class="cn('font-heading text-base leading-snug font-medium', props.class)"
    >
        <slot />
    </div>
</template>
