<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { TableHeaderProps } from './props';

/**
 * The header of a table, holding its header row.
 *
 * @slot default - - The header row.
 */

const props = defineProps<TableHeaderProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <thead data-slot="table-header" :class="cn('[&_tr]:border-b', props.class)">
        <slot />
    </thead>
</template>
