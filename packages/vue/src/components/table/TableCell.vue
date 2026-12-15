<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { CellPassThrough } from '../../lib/passThrough';

/**
 * One data cell of a row.
 *
 * @slot default - - The cell's content.
 */

const props = defineProps<
    {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ CellPassThrough
>();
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
