<script setup lang="ts">
import type { DropdownMenuItemEmits, DropdownMenuItemProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { DropdownMenuItem, useForwardPropsEmits } from 'reka-ui';
import { cn } from '../../lib/cn';
import { menuItemLayoutClass, menuRowClass } from './menuClasses';
import { useHoldMenuTrigger } from './menuReturn';

/**
 * One action row of a menu: a label and, if the caller draws one, a hint at the right (give
 * it `menuItemHintClass`, so it follows the row's highlighted ink). Emits `select` when
 * chosen, which also closes the menu. `disabled` fades it and takes it out of the focus path.
 * A dialog the row's action opens returns the focus to the menu's trigger when it closes, since
 * the row has gone with the menu by then; the checkbox and radio rows do the same.
 *
 * The focus return is `menuReturn.ts`.
 *
 * The layout (label and hint at either end, no wrapping) is a default: a `class` that says
 * `justify-start whitespace-normal` replaces it.
 *
 * @slot default - - The row's label and, if wanted, a hint.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<DropdownMenuItemProps & { class?: HTMLAttributes['class'] }>();
const emits = defineEmits<DropdownMenuItemEmits>();

const delegatedProps = reactiveOmit(props, 'class');
const forwarded = useForwardPropsEmits(delegatedProps, emits);
// Choosing the row takes it out of the document; see `menuReturn.ts`.
const holdTrigger = useHoldMenuTrigger();
</script>

<template>
    <DropdownMenuItem
        data-slot="menu-item"
        v-bind="{ ...$attrs, ...forwarded }"
        :class="cn(menuRowClass, menuItemLayoutClass, props.class)"
        @select="holdTrigger"
    >
        <slot />
    </DropdownMenuItem>
</template>
