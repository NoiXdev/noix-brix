<script setup lang="ts">
import type { SelectScrollDownButtonProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { SelectScrollDownButton, useForwardProps } from 'reka-ui';
import { cn } from '../../lib/cn';
import { ChevronDownIcon } from '../icon';

const props = defineProps<SelectScrollDownButtonProps & { class?: HTMLAttributes['class'] }>();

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
