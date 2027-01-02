<script setup lang="ts">
import { DropdownMenuLabel, useForwardProps } from 'reka-ui';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useNamesGroup } from './groupLabel';
import type { MenuLabelProps } from './props';

/**
 * A heading for a group of rows inside a `MenuContent`. It is not a row: the arrow keys skip it
 * and it is never chosen. It carries no styling of its own, so give it a `class` for the type
 * and spacing a heading needs in your menu.
 *
 * This is a thin wrapper over the underlying library's label and exists so the package owns its
 * own surface. It adds no styling and no behaviour; every prop passes through.
 *
 * @slot default - - The heading's text.
 */
const props = defineProps<MenuLabelProps & /* @vue-ignore */ ElementPassThrough>();

const forwarded = useForwardProps(props);
useNamesGroup();
</script>

<template>
    <DropdownMenuLabel v-bind="forwarded">
        <slot />
    </DropdownMenuLabel>
</template>
