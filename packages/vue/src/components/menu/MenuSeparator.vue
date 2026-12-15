<script setup lang="ts">
import type { DropdownMenuSeparatorProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { DropdownMenuSeparator } from 'reka-ui';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A hairline between two groups of rows. It is not a row: reka gives it `role="separator"`
 * and the arrow keys step over it.
 *
 * `--border` is decoration here (1.2 to 1.5 against the panel, never a boundary a reader
 * depends on): the groups are named by their rows' own text. It runs to the panel's edge
 * (`-mx-1` cancels the panel's `p-1`) the way `SelectSeparator` does.
 */
const props = defineProps<
    DropdownMenuSeparatorProps & {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();

const delegatedProps = reactiveOmit(props, 'class');
</script>

<template>
    <DropdownMenuSeparator
        data-slot="menu-separator"
        v-bind="delegatedProps"
        :class="cn('bg-border -mx-1 my-1 h-px', props.class)"
    />
</template>
