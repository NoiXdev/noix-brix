<script setup lang="ts">
import { provide, type HTMLAttributes } from 'vue';
import { IN_BAR_STATUS } from './filterBarContext';

/**
 * The filter bar's own polite status region, mounted with the bar and empty until the page gives
 * a count. A `ResultCount` inside it is its plain text, so there is one live region, not two.
 * Private to the family.
 */
const props = defineProps<{ class?: HTMLAttributes['class'] }>();

provide(IN_BAR_STATUS, true);
</script>

<template>
    <span data-slot="filter-bar-status" role="status" :class="props.class"><slot /></span>
</template>
