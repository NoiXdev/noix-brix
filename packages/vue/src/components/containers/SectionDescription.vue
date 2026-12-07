<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';

/**
 * A line of muted text under a section's title.
 *
 * @slot default - - The description text.
 */

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <div data-slot="section-description" :class="cn('text-muted-foreground text-sm', props.class)">
        <slot />
    </div>
</template>
