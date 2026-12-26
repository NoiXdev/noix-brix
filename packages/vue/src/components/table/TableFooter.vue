<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { TableFooterProps } from './props';

/**
 * The footer of a table, for rows such as totals.
 *
 * @slot default - - The footer's rows.
 */

const props = defineProps<TableFooterProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <tfoot
        data-slot="table-footer"
        :class="cn('bg-muted/50 border-t font-medium [&>tr]:last:border-b-0', props.class)"
    >
        <slot />
    </tfoot>
</template>
