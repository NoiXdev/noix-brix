<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import type { SelectScrollUpButtonProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { SelectScrollUpButton, useForwardProps } from 'reka-ui';
import { cn } from '../../lib/cn';
import { ChevronUpIcon } from '../icon';

/**
 * The arrow at the top of a list that has more above. It is drawn only while the list can scroll
 * up, and is hidden from readers.
 */

const props = defineProps<
    SelectScrollUpButtonProps & {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();

defineSlots<{
    /** The arrow drawn on the scroll-up button. Defaults to the package's own chevron. */
    icon?: () => unknown;
}>();

const delegatedProps = reactiveOmit(props, 'class');

const forwardedProps = useForwardProps(delegatedProps);
</script>

<template>
    <SelectScrollUpButton
        data-slot="select-scroll-up-button"
        v-bind="forwardedProps"
        :class="
            cn(
                'bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*=size-])]:size-4',
                props.class,
            )
        "
    >
        <slot name="icon">
            <ChevronUpIcon />
        </slot>
    </SelectScrollUpButton>
</template>
