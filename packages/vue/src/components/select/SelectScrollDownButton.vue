<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { reactiveOmit } from '@vueuse/core';
import { SelectScrollDownButton, useForwardProps } from 'reka-ui';
import { cn } from '../../lib/cn';
import { ChevronDownIcon } from '../icon';
import type { SelectScrollDownButtonProps } from './props';

/**
 * The arrow at the bottom of a list that has more below. It is drawn only while the list can
 * scroll down, and is hidden from readers.
 */

const props = defineProps<SelectScrollDownButtonProps & /* @vue-ignore */ ElementPassThrough>();

defineSlots<{
    /** The arrow drawn on the scroll-down button. Defaults to the package's own chevron. */
    icon?: () => unknown;
}>();

const delegatedProps = reactiveOmit(props, 'class');

const forwardedProps = useForwardProps(delegatedProps);
</script>

<template>
    <SelectScrollDownButton
        data-slot="select-scroll-down-button"
        v-bind="forwardedProps"
        :class="
            cn(
                'bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*=size-])]:size-4',
                props.class,
            )
        "
    >
        <slot name="icon">
            <ChevronDownIcon />
        </slot>
    </SelectScrollDownButton>
</template>
