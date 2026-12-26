<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { CellPassThrough } from '../../lib/passThrough';
import type { TableCellProps } from './props';

/**
 * One data cell of a row.
 *
 * @slot default - - The cell's content.
 */

const props = defineProps<TableCellProps & /* @vue-ignore */ CellPassThrough>();
</script>

<template>
    <td
        data-slot="table-cell"
        :class="
            cn(
                'px-2.5 py-1.5 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0',
                props.class,
            )
        "
    >
        <slot />
    </td>
</template>
