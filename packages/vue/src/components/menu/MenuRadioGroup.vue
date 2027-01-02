<script setup lang="ts">
import type { DropdownMenuRadioGroupEmits } from 'reka-ui';
import { DropdownMenuRadioGroup, useForwardPropsEmits } from 'reka-ui';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useGroupName } from './groupLabel';
import type { MenuRadioGroupProps } from './props';

/**
 * The set a `MenuRadioItem` belongs to: it holds the chosen value (`v-model`) and nothing else,
 * and draws nothing. A `MenuLabel` inside it names it, or an `aria-label` of yours without one. A
 * radio item outside one has no group to report its choice to.
 *
 * This is a thin wrapper over the underlying library's radio group and exists so the package
 * owns its own surface. It adds no styling and no behaviour; every prop and event passes through.
 *
 * @slot default - - The `MenuRadioItem` rows of the set.
 */
const props = defineProps<MenuRadioGroupProps & /* @vue-ignore */ ElementPassThrough>();
const emits = defineEmits<DropdownMenuRadioGroupEmits>();

const forwarded = useForwardPropsEmits(props, emits);
const name = useGroupName();
</script>

<template>
    <DropdownMenuRadioGroup v-bind="{ ...forwarded, ...name }">
        <slot />
    </DropdownMenuRadioGroup>
</template>
