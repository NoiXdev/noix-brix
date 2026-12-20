<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { SelectItemProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { SelectItem, SelectItemIndicator, useForwardProps } from 'reka-ui';
import { cn } from '../../lib/cn';
import { CheckIcon } from '../icon';
import SelectItemText from './SelectItemText.vue';

/**
 * One option. `value` is what `update:modelValue` reports, and `disabled` takes it out of reach
 * and out of the choice.
 */

const props = defineProps<
    SelectItemProps & {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ Omit<ElementPassThrough, 'role' | 'tabindex'>
>();

defineSlots<{
    /** The option's label. */
    default?: () => unknown;
    /** The tick drawn beside the chosen option. Defaults to the package's own glyph. */
    'indicator-icon'?: () => unknown;
}>();

const delegatedProps = reactiveOmit(props, 'class');

const forwardedProps = useForwardProps(delegatedProps);
</script>

<template>
    <SelectItem
        data-slot="select-item"
        v-bind="forwardedProps"
        :class="
            cn(
                'focus:bg-accent focus:text-accent-foreground focus:ring-2 focus:ring-inset focus:ring-ring gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm [&_svg:not([class*=size-])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
                props.class,
            )
        "
    >
        <span class="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
            <SelectItemIndicator>
                <slot name="indicator-icon">
                    <CheckIcon class="pointer-events-none" />
                </slot>
            </SelectItemIndicator>
        </span>

        <SelectItemText>
            <slot />
        </SelectItemText>
    </SelectItem>
</template>
