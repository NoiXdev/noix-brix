<script setup lang="ts">
import type { DropdownMenuRootEmits } from 'reka-ui';
import { DropdownMenuRoot, useForwardPropsEmits } from 'reka-ui';
import type { MenuRootProps } from './props';

/**
 * The root of a dropdown menu: it owns the open state and nothing else, and draws nothing.
 * Compose a `MenuTrigger` and a `MenuContent` inside it. `v-model:open` drives it from outside,
 * and the default slot's scope is `{ open }`. `modal` (default `true`) decides whether the
 * page behind the open menu is inert.
 *
 * This is a thin wrapper over the underlying library's root and exists so the package owns its
 * own surface: a consumer imports the whole menu from here and reads this documentation, not
 * the library's. It adds no styling and no behaviour; every prop and event passes through.
 *
 * @slot default { open: boolean } - A `MenuTrigger` and a `MenuContent`, with whether the menu is
 * open.
 */
const props = defineProps<MenuRootProps>();
const emits = defineEmits<DropdownMenuRootEmits>();

const forwarded = useForwardPropsEmits(props, emits);
</script>

<template>
    <DropdownMenuRoot v-slot="{ open }" v-bind="forwarded">
        <slot :open="open" />
    </DropdownMenuRoot>
</template>
