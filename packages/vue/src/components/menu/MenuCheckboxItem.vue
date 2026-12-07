<script setup lang="ts">
import type { DropdownMenuCheckboxItemEmits, DropdownMenuCheckboxItemProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { DropdownMenuCheckboxItem, DropdownMenuItemIndicator, useForwardPropsEmits } from 'reka-ui';
import { cn } from '../../lib/cn';
import { CheckIcon } from '../icon';
import { useHoldMenuTrigger } from './menuReturn';
import { menuRowClass, menuTickLayoutClass } from './menuClasses';

/**
 * A row that is either ticked or not: the label, and a tick at the right of a ticked one.
 * `v-model` holds the state, which is `true`, `false` or `'indeterminate'`; the third reports
 * `aria-checked="mixed"` and draws the tick, because something under the row is on.
 *
 * Choosing it flips the state and then closes the menu, as any row does. Ticking several rows
 * in one pass is the use that wants the menu to stay, and `@select` with `preventDefault()` on
 * the event is how: the flip still happens, the close does not.
 *
 * The tick is `indicator-icon`, a named slot (ADR 0013) that defaults to the package's own
 * glyph, and the default slot's scope is `{ checked, modelValue }` — one value under the two
 * names the library hands over, typed as the library types it rather than as `unknown`, so a
 * consumer's `v-slot="{ checked }"` narrows to `boolean | 'indeterminate'` and a branch on the
 * third state typechecks. `disabled` fades the row and flips nothing.
 */
defineOptions({ inheritAttrs: false });

/**
 * The state the row hands its slot, read off the library's own prop rather than restated: it
 * is the type the library declares both the prop and the slot with, so the two cannot drift.
 */
type Checked = NonNullable<DropdownMenuCheckboxItemProps['modelValue']>;

const props = defineProps<DropdownMenuCheckboxItemProps & { class?: HTMLAttributes['class'] }>();
const emits = defineEmits<DropdownMenuCheckboxItemEmits>();

defineSlots<{
    /** The row's label, with the state as `{ checked, modelValue }`. */
    default?: (props: { checked: Checked; modelValue: Checked }) => unknown;
    /** The tick drawn on a ticked row. Defaults to the package's own glyph. */
    'indicator-icon'?: () => unknown;
}>();

const delegatedProps = reactiveOmit(props, 'class');
const forwarded = useForwardPropsEmits(delegatedProps, emits);
// Choosing the row takes it out of the document; see `menuReturn.ts`.
const holdTrigger = useHoldMenuTrigger();
</script>

<template>
    <DropdownMenuCheckboxItem
        v-slot="{ checked, modelValue }"
        data-slot="menu-checkbox-item"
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
        <slot v-bind="{ checked, modelValue }" />
    </DropdownMenuCheckboxItem>
</template>
