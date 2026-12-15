<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The body of a table, holding its rows.
 *
 * @slot default - - The rows.
 */

const props = defineProps<
    {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
</script>

<template>
    <tbody data-slot="table-body" :class="cn('[&_tr:last-child]:border-0', props.class)">
        <slot />
    </tbody>
</template>
