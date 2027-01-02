<script setup lang="ts">
import { DropdownMenuGroup, useForwardProps } from 'reka-ui';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useGroupName } from './groupLabel';
import type { MenuGroupProps } from './props';

/**
 * A group of rows inside a `MenuContent`. Put a `MenuLabel` first inside it and the group is
 * named by that heading (`role="group"`, `aria-labelledby`); a `MenuLabel` outside a group has
 * no id and labels nothing, so the two are used together. Without a label inside it writes no
 * `aria-labelledby`, so an `aria-label` of yours names it.
 *
 * This is a thin wrapper over the underlying library's group and exists so the package owns its
 * own surface. It adds no styling and no behaviour; every prop passes through.
 *
 * @slot default - - A `MenuLabel` first, then the rows it names.
 */
const props = defineProps<MenuGroupProps & /* @vue-ignore */ ElementPassThrough>();

const forwarded = useForwardProps(props);
const name = useGroupName();
</script>

<template>
    <DropdownMenuGroup v-bind="{ ...forwarded, ...name }">
        <slot />
    </DropdownMenuGroup>
</template>
