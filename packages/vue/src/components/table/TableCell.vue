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

// `wrap-anywhere`, not `break-words`: the latter keeps the column's least width at its longest word,
// so a long path would still force the sideways scroll. The data table's wrapping cells take the same.
const CELL_WRAP = 'align-top whitespace-normal wrap-anywhere';
</script>

<template>
    <td
        data-slot="table-cell"
        :class="
            cn(
                'px-2.5 py-1.5 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0',
                props.wrap && CELL_WRAP,
                props.class,
            )
        "
    >
        <slot />
    </td>
</template>
