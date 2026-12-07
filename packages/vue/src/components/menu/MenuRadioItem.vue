<script setup lang="ts">
import type { DropdownMenuRadioItemEmits, DropdownMenuRadioItemProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { DropdownMenuItemIndicator, DropdownMenuRadioItem, useForwardPropsEmits } from 'reka-ui';
import { cn } from '../../lib/cn';
import { CheckIcon } from '../icon';
import { useHoldMenuTrigger } from './menuReturn';
import { menuRowClass, menuTickLayoutClass } from './menuClasses';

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

const props = defineProps<DropdownMenuRadioItemProps & { class?: HTMLAttributes['class'] }>();
const emits = defineEmits<DropdownMenuRadioItemEmits>();

defineSlots<{
    /** The choice's label, with whether this is the chosen one as `{ checked }`. */
    default?: (props: { checked: boolean }) => unknown;
    /** The tick drawn beside the chosen choice. Defaults to the package's own glyph. */
    'indicator-icon'?: () => unknown;
}>();

const delegatedProps = reactiveOmit(props, 'class');
const forwarded = useForwardPropsEmits(delegatedProps, emits);
// Choosing the row takes it out of the document; see `menuReturn.ts`.
const holdTrigger = useHoldMenuTrigger();
</script>

<template>
    <DropdownMenuRadioItem
        v-slot="{ checked }"
        data-slot="menu-radio-item"
        v-bind="{ ...$attrs, ...forwarded }"
        :class="cn(menuRowClass, menuTickLayoutClass, props.class)"
        @select="holdTrigger"
    >
        <span class="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
            <DropdownMenuItemIndicator>
                <slot name="indicator-icon">
                    <CheckIcon />
                </slot>
            </DropdownMenuItemIndicator>
        </span>
        <slot v-bind="{ checked }" />
    </DropdownMenuRadioItem>
</template>
