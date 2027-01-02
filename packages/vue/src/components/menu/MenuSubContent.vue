<script setup lang="ts">
import type { DropdownMenuSubContentEmits } from 'reka-ui';
import { computed, inject } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { DropdownMenuPortal, DropdownMenuSubContent, useForwardPropsEmits } from 'reka-ui';
import { cn } from '../../lib/cn';
import { usePortalBinding } from '../../lib/portalTarget';
import { menuPanelClass } from './menuClasses';
import { SUB_PANEL_HOST } from './subPanelHost';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { MenuSubContentProps } from './props';

/**
 * The panel of a sub-menu, inside a `MenuSub` and after its `MenuSubTrigger`. It carries the
 * same look, the same height cap and the same `min-w-*` floor as `MenuContent`, and a `class`
 * replaces the floor the same way.
 *
 * It takes no `side` and no `align`, because the library does not offer them here: a sub-panel
 * goes beside its trigger, towards the reading direction, with its top at the trigger's.
 * `sideOffset` is the library's 0, so the panel sits against its trigger rather than across a
 * gap the pointer has to cross; `MenuContent`'s four pixels are for a panel standing off a
 * button, which is a different thing. It keeps eight pixels to every edge of the window, as the
 * menu's own panel does (`collision-padding`).
 *
 * THE PORTAL IS LOAD-BEARING AT THE THIRD LEVEL, which is not why `MenuContent` carries one.
 * Without it a sub-panel renders inside the panel that holds its trigger, and the library closes
 * a sub-panel on ArrowLeft without stopping that key event: it goes on bubbling, the enclosing
 * panel's handler reads it as its own ArrowLeft, and one press closes two levels. The portal
 * lands each panel where the menu's own panel is instead (`document.body`, the portal target, or
 * beside a menu drawn in place), so a level only ever closes itself. That is also why a sub-panel
 * is never drawn in place: a `portal-target` of `null`, like none, puts it beside the menu's
 * panel, and only a selector or an element moves it elsewhere. Measured in
 * the cascade case of `Menu.test.ts`, which is why that case is three levels and not two.
 * Returning the focus to whatever opened the menu survives the move: the panel's focus scope is
 * nested by the component tree, which a portal does not change.
 *
 * @slot default - - The rows the sub-panel holds.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<MenuSubContentProps & /* @vue-ignore */ ElementPassThrough>(),
    { collisionPadding: 8 },
);
const emits = defineEmits<DropdownMenuSubContentEmits>();

const delegatedProps = reactiveOmit(props, 'class', 'portalTarget');
const forwarded = useForwardPropsEmits(delegatedProps, emits);
const chosen = usePortalBinding(() => props.portalTarget ?? undefined);
const host = inject(SUB_PANEL_HOST, () => null);
// A target of its own wins; unset or `null`, the sub-panel goes where the menu's panel is, beside
// it, and falls back to the portal target only outside a `MenuContent`.
const portal = computed(() => {
    const element = props.portalTarget ? null : host();
    return element ? { to: element, disabled: false, defer: false } : chosen.value;
});
</script>

<template>
    <DropdownMenuPortal v-bind="portal">
        <DropdownMenuSubContent
            data-slot="menu-sub-content"
            v-bind="{ ...$attrs, ...forwarded }"
            :class="cn(menuPanelClass, props.class)"
        >
            <slot />
        </DropdownMenuSubContent>
    </DropdownMenuPortal>
</template>
