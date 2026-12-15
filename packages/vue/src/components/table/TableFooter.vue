<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The footer of a table, for rows such as totals.
 *
 * @slot default - - The footer's rows.
 */

const props = defineProps<
    {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
</script>

<template>
    <tfoot
        data-slot="table-footer"
        :class="cn('bg-muted/50 border-t font-medium [&>tr]:last:border-b-0', props.class)"
    >
        <slot />
    </tfoot>
</template>
