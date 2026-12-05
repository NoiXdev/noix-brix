<script setup lang="ts">
import type { DropdownMenuItemEmits, DropdownMenuItemProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { DropdownMenuItem, useForwardPropsEmits } from 'reka-ui';
import { cn } from '../../lib/cn';
import { menuItemLayoutClass, menuRowClass } from './menuClasses';

/**
 * One action row of a menu: a label and, if the caller draws one, a hint at the right (give
 * it `menuItemHintClass`, so it follows the row's highlighted ink). Emits `select` when
 * chosen, which also closes the menu. `disabled` fades it and takes it out of the focus path.
 *
 * The layout (label and hint at either end, no wrapping) is a default: a `class` that says
 * `justify-start whitespace-normal` replaces it.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<DropdownMenuItemProps & { class?: HTMLAttributes['class'] }>();
const emits = defineEmits<DropdownMenuItemEmits>();

const delegatedProps = reactiveOmit(props, 'class');
const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
    <DropdownMenuItem
        data-slot="menu-item"
        v-bind="{ ...$attrs, ...forwarded }"
        :class="cn(menuRowClass, menuItemLayoutClass, props.class)"
    >
        <slot />
    </DropdownMenuItem>
</template>
