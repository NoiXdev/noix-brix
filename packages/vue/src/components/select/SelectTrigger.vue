<script setup lang="ts">
import type { ButtonPassThrough } from '../../lib/passThrough';
import type { SelectTriggerProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { SelectIcon, SelectTrigger, useForwardProps } from 'reka-ui';
import { cn } from '../../lib/cn';
import { ChevronDownIcon } from '../icon';

/**
 * The field that opens the list: a button with the `combobox` role, holding a `SelectValue` and an
 * arrow.
 */

const props = withDefaults(
    defineProps<
        SelectTriggerProps & {
            class?: HTMLAttributes['class'];
            /**
             * The height: `default` is the compact field of a dense screen, `sm` is for a toolbar.
             */
            size?: 'sm' | 'default';
        } & /* @vue-ignore */ Omit<ButtonPassThrough, 'disabled' | 'role' | 'dir'>
    >(),
    { size: 'default' },
);

defineSlots<{
    /** The value, usually a `SelectValue`. */
    default?: () => unknown;
    /** The arrow at the trigger's end. Defaults to the package's own chevron. */
    icon?: () => unknown;
}>();

const delegatedProps = reactiveOmit(props, 'class', 'size');
const forwardedProps = useForwardProps(delegatedProps);
</script>

<template>
    <SelectTrigger
        data-slot="select-trigger"
        :data-size="size"
        v-bind="forwardedProps"
        :class="
            cn(
                // The resting edge is `--muted-foreground`, not `--input`: `--input` is 1.26-1.82:1
                // against the page, which leaves the control with no visible boundary. The ring
                // sits 2px off the edge on a gap of `--background`, because `--ring` is the same
                // colour as `--primary` in most themes and a ring without a gap vanishes.
                'border-muted-foreground data-placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive gap-1.5 rounded-lg border bg-transparent py-2 pr-2 pl-2.5 text-sm transition-colors select-none focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 data-[size=default]:h-8 data-[size=sm]:h-7 data-[size=sm]:rounded-[min(var(--radius-md),10px)] *:data-[slot=select-value]:gap-1.5 [&_svg:not([class*=size-])]:size-4 flex w-fit items-center justify-between whitespace-nowrap outline-none disabled:cursor-not-allowed disabled:opacity-50 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center [&_svg]:pointer-events-none [&_svg]:shrink-0',
                props.class,
            )
        "
    >
        <slot />
        <SelectIcon as-child>
            <span class="text-muted-foreground pointer-events-none inline-flex">
                <slot name="icon">
                    <ChevronDownIcon />
                </slot>
            </span>
        </SelectIcon>
    </SelectTrigger>
</template>
