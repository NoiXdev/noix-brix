<script setup lang="ts">
import type { SelectValueProps } from 'reka-ui';
import { SelectValue } from 'reka-ui';

/**
 * What the trigger shows: the chosen option's label, or `placeholder` while nothing is chosen.
 *
 * @slot default - - Replaces the chosen option's label with your own content.
 */

const props = defineProps<SelectValueProps>();
</script>

<template>
    <SelectValue data-slot="select-value" v-bind="props">
        <slot />
    </SelectValue>
</template>
