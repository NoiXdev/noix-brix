<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { TableRowProps } from './props';

/**
 * One row of a table.
 *
 * @slot default - - The row's cells.
 */

const props = defineProps<TableRowProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <tr
        data-slot="table-row"
        :class="
            cn(
                'hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors',
                props.class,
            )
        "
    >
        <slot />
    </tr>
</template>
