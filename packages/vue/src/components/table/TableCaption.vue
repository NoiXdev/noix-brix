<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';

/**
 * A caption under the table that names or explains it.
 *
 * @slot default - - The caption's text.
 */

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <caption
        data-slot="table-caption"
        :class="cn('text-muted-foreground mt-4 text-sm', props.class)"
    >
        <slot />
    </caption>
</template>
