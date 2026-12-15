<script setup lang="ts">
import type { DropdownMenuTriggerProps } from 'reka-ui';
import { DropdownMenuTrigger, useForwardProps } from 'reka-ui';
import type { ButtonPassThrough } from '../../lib/passThrough';

/**
 * The element that opens a menu, inside a `MenuRoot`. Pass `as-child` to make your own button
 * the trigger instead of wrapping it in a second one; it then carries the menu's `aria-haspopup`
 * and `aria-expanded`, and the menu anchors to it.
 *
 * This is a thin wrapper over the underlying library's trigger and exists so the package owns
 * its own surface. It adds no styling and no behaviour; every prop passes through.
 *
 * @slot default - - The trigger's content, or with `as-child` the button that becomes the trigger.
 */
const props = defineProps<
    DropdownMenuTriggerProps & /* @vue-ignore */ Omit<ButtonPassThrough, 'disabled'>
>();

const forwarded = useForwardProps(props);
</script>

<template>
    <DropdownMenuTrigger v-bind="forwarded">
        <slot />
    </DropdownMenuTrigger>
</template>
