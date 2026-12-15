<script setup lang="ts">
import type { DropdownMenuRadioItemEmits, DropdownMenuRadioItemProps } from 'reka-ui';
import { useAttrs, type HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { DropdownMenuItemIndicator, DropdownMenuRadioItem, useForwardPropsEmits } from 'reka-ui';
import { cn } from '../../lib/cn';
import EngineChild, { splitForEngine } from '../../lib/EngineChild.vue';
import { CheckIcon } from '../icon';
import { useHoldMenuTrigger } from './menuReturn';
import { menuRowClass, menuTickLayoutClass } from './menuClasses';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * One choice of a set, inside a `MenuRadioGroup`: the label, and a tick at the right of the
 * chosen one. The tick is `indicator-icon`, a named slot that defaults to the package's own
 * glyph, and the default slot's scope is `{ checked }` — so a row can draw its own label
 * differently when it is the chosen one. `MenuCheckboxItem` is the sibling row, for a choice
 * that stands on its own; it hands over the same state under two names, because the library
 * does.
 *
 * The glyph is a slot by ADR 0013.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<
    DropdownMenuRadioItemProps & {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();
const emits = defineEmits<DropdownMenuRadioItemEmits>();

defineSlots<{
    /** The choice's label, with whether this is the chosen one as `{ checked }`. */
    default?: (props: { checked: boolean }) => unknown;
    /** The tick drawn beside the chosen choice. Defaults to the package's own glyph. */
    'indicator-icon'?: () => unknown;
}>();

const delegatedProps = reactiveOmit(props, 'class');
const forwarded = useForwardPropsEmits(delegatedProps, emits);
const attrs = useAttrs();
// The engine part takes its own props and emits and is drawn as-child over `EngineChild`, which
// draws the row and puts a consumer's handler before the engine's on it (`lib/EngineChild.vue`).
// The slot and the classes are the row's own; the consumer's attributes still win over the slot.
const split = () => splitForEngine(DropdownMenuRadioItem, { ...attrs, ...forwarded.value });
// Choosing the row takes it out of the document; see `menuReturn.ts`.
const holdTrigger = useHoldMenuTrigger();
// The names the engine part writes after a consumer's attributes, so that its value wins today
// (measured on the three rows on 2026-12-08); every other name is the consumer's.
const ENGINE_WINS = ['aria-disabled', 'data-disabled', 'data-highlighted'];
</script>

<template>
    <DropdownMenuRadioItem
        v-slot="{ checked }"
        v-bind="split().engine"
        :value="props.value"
        as-child
        @select="holdTrigger"
    >
        <EngineChild
            data-slot="menu-radio-item"
            :class="cn(menuRowClass, menuTickLayoutClass, props.class)"
            :as="props.as"
            :as-child="props.asChild"
            :consumer="split().consumer"
            :own-wins="ENGINE_WINS"
        >
            <span
                class="pointer-events-none absolute right-2 flex size-4 items-center justify-center"
            >
                <DropdownMenuItemIndicator>
                    <slot name="indicator-icon">
                        <CheckIcon />
                    </slot>
                </DropdownMenuItemIndicator>
            </span>
            <slot v-bind="{ checked }" />
        </EngineChild>
    </DropdownMenuRadioItem>
</template>
