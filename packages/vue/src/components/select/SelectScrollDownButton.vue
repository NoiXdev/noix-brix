<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { SelectScrollDownButtonProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { SelectScrollDownButton, useForwardProps } from 'reka-ui';
import { cn } from '../../lib/cn';
import { ChevronDownIcon } from '../icon';

/**
 * The arrow at the bottom of a list that has more below. It is drawn only while the list can
 * scroll down, and is hidden from readers.
 */

const props = defineProps<
    SelectScrollDownButtonProps & {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();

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
