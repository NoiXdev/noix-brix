<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';

/**
 * The header of a table, holding its header row.
 *
 * @slot default - - The header row.
 */

const props = defineProps<{
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <thead data-slot="table-header" :class="cn('[&_tr]:border-b', props.class)">
        <slot />
    </thead>
</template>
