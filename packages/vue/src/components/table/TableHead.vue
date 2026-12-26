<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { CellPassThrough } from '../../lib/passThrough';
import type { TableHeadProps } from './props';

/**
 * One heading cell of the header row.
 *
 * @slot default - - The heading's text.
 */

const props = defineProps<TableHeadProps & /* @vue-ignore */ CellPassThrough>();
</script>

<template>
    <th
        data-slot="table-head"
        :class="
            cn(
                'text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&:has([role=checkbox])]:pr-0',
                props.class,
            )
        "
    >
        <slot />
    </th>
</template>
