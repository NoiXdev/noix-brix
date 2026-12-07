<script setup lang="ts">
import type { DropdownMenuContentEmits, DropdownMenuContentProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { DropdownMenuContent, DropdownMenuPortal, useForwardPropsEmits } from 'reka-ui';
import { cn } from '../../lib/cn';
import { menuPanelClass } from './menuClasses';

/**
 * The panel of a dropdown menu, with the portal that draws it. Composes inside a `MenuRoot`,
 * after its `MenuTrigger`.
 *
 * The portal has no `to`, so the panel lands as a child of `document.body`, which is also the
 * only place the playground's contrast walk can see it (a portal aimed at a container inside
 * the application shell is invisible to it). It aligns to the end of its trigger and sits four
 * pixels off it; both are defaults a family can pass over. `class` reaches the panel, and
 * a `min-w-*` replaces the default floor.
 *
 * It is one of the menu family's parts (`MenuRoot`, `MenuTrigger`, `MenuGroup`, `MenuLabel`,
 * `MenuRadioGroup`, the rows, and `MenuSub` with its own trigger and panel are the others),
 * exported from the package barrel.
 *
 * @slot default - - The rows, groups, separators and sub-menus the panel holds.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<DropdownMenuContentProps & { class?: HTMLAttributes['class'] }>(),
    { align: 'end', sideOffset: 4 },
);
const emits = defineEmits<DropdownMenuContentEmits>();

const delegatedProps = reactiveOmit(props, 'class');
const forwarded = useForwardPropsEmits(delegatedProps, emits);
</script>

<template>
    <DropdownMenuPortal>
        <DropdownMenuContent
            data-slot="menu-content"
            v-bind="{ ...$attrs, ...forwarded }"
            :class="cn(menuPanelClass, props.class)"
        >
            <slot />
        </DropdownMenuContent>
    </DropdownMenuPortal>
</template>
