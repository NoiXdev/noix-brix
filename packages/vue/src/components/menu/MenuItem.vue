<script setup lang="ts">
import type { DropdownMenuItemEmits } from 'reka-ui';
import { useAttrs } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { DropdownMenuItem, useForwardPropsEmits } from 'reka-ui';
import { cn } from '../../lib/cn';
import EngineChild, { splitForEngine } from '../../lib/EngineChild.vue';
import { menuItemDestructiveClass, menuItemLayoutClass, menuRowClass } from './menuClasses';
import { useHoldMenuTrigger } from './menuReturn';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { MenuItemProps } from './props';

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
 * `tone="destructive"` draws a risky action (a delete, a revoke, leaving) in the destructive ink
 * at rest, glyph included where it draws in `currentColor`. Highlighted, the row takes the menu's
 * ordinary highlighted ink, because the destructive ink on the highlight wash is under 4.5 in one
 * theme (`menuClasses.ts` has the figures); a disabled row takes no tone, only the usual fade.
 * The tone changes no name: the row is still named by its label.
 *
 * @slot default - - The row's label and, if wanted, a hint.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<MenuItemProps & /* @vue-ignore */ ElementPassThrough>();
const emits = defineEmits<DropdownMenuItemEmits>();

const delegatedProps = reactiveOmit(props, 'class', 'tone');
const forwarded = useForwardPropsEmits(delegatedProps, emits);
const attrs = useAttrs();
// The engine part takes its own props and emits and is drawn as-child over `EngineChild`, which
// draws the row and puts a consumer's handler before the engine's on it (`lib/EngineChild.vue`).
// The slot and the classes are the row's own; the consumer's attributes still win over the slot.
const split = () => splitForEngine(DropdownMenuItem, { ...attrs, ...forwarded.value });
// Choosing the row takes it out of the document; see `menuReturn.ts`.
const holdTrigger = useHoldMenuTrigger();
// The names the engine part writes after a consumer's attributes, so that its value wins today
// (measured on the three rows on 2026-12-08); every other name is the consumer's.
const ENGINE_WINS = ['aria-disabled', 'data-disabled', 'data-highlighted'];
// The tone is the resting ink of an enabled row only (`menuClasses.ts`).
const toneClass = () =>
    props.tone === 'destructive' && props.disabled !== true ? menuItemDestructiveClass : undefined;
</script>

<template>
    <DropdownMenuItem v-bind="split().engine" as-child @select="holdTrigger">
        <EngineChild
            data-slot="menu-item"
            :class="cn(menuRowClass, menuItemLayoutClass, toneClass(), props.class)"
            :as="props.as"
            :as-child="props.asChild"
            :consumer="split().consumer"
            :own-wins="ENGINE_WINS"
        >
            <slot />
        </EngineChild>
    </DropdownMenuItem>
</template>
