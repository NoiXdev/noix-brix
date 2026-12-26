<script setup lang="ts">
import type { DropdownMenuSubEmits } from 'reka-ui';
import { DropdownMenuSub, useForwardPropsEmits } from 'reka-ui';
import type { MenuSubProps } from './props';

/**
 * A sub-menu inside a `MenuContent`: it owns one sub-panel's open state and nothing else, and
 * draws nothing. Compose a `MenuSubTrigger` and a `MenuSubContent` inside it, in that order,
 * and nest another `MenuSub` inside that content for a further level. `v-model:open` drives it
 * from outside, and the default slot's scope is `{ open }`.
 *
 * Its open state is held by the menu around it, not only by itself: when that menu closes,
 * every sub-menu in it closes with it. A sub-menu held from outside therefore has to be told,
 * which is why the `update:open` event is forwarded and not only the props.
 *
 * This is a thin wrapper over the underlying library's sub-root and exists so the package owns
 * its own surface: a consumer imports the whole menu from here and reads this documentation,
 * not the library's. It adds no styling and no behaviour; every prop and event passes through.
 *
 * @slot default { open: boolean } - A `MenuSubTrigger` and a `MenuSubContent`, with whether the
 * sub-panel is open.
 */
const props = defineProps<MenuSubProps>();
const emits = defineEmits<DropdownMenuSubEmits>();

const forwarded = useForwardPropsEmits(props, emits);
</script>

<template>
    <DropdownMenuSub v-slot="{ open }" v-bind="forwarded">
        <slot :open="open" />
    </DropdownMenuSub>
</template>
