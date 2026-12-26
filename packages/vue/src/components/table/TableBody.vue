<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { TableBodyProps } from './props';

/**
 * The body of a table, holding its rows.
 *
 * @slot default - - The rows.
 */

const props = defineProps<TableBodyProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <tbody data-slot="table-body" :class="cn('[&_tr:last-child]:border-0', props.class)">
        <slot />
    </tbody>
</template>
