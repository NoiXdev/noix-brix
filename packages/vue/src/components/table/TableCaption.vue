<script setup lang="ts">
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { TableCaptionProps } from './props';

/**
 * A caption under the table that names or explains it.
 *
 * @slot default - - The caption's text.
 */

const props = defineProps<TableCaptionProps & /* @vue-ignore */ ElementPassThrough>();
</script>

<template>
    <caption
        data-slot="table-caption"
        :class="cn('text-muted-foreground mt-4 text-sm', props.class)"
    >
        <slot />
    </caption>
</template>
