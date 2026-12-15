<script setup lang="ts">
import type { DropdownMenuSubTriggerProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { reactiveOmit } from '@vueuse/core';
import { DropdownMenuSubTrigger, useForwardProps } from 'reka-ui';
import { cn } from '../../lib/cn';
import { ChevronRightIcon } from '../icon';
import { menuItemLayoutClass, menuRowClass } from './menuClasses';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The row that opens a sub-menu, first inside a `MenuSub`. It looks like a `MenuItem` and the
 * arrow keys treat it as one, but it chooses nothing: Enter, Space and ArrowRight open the
 * sub-panel and move the focus into it, and ArrowLeft inside that panel closes it and comes
 * back here. `disabled` fades it and opens nothing.
 *
 * The glyph pointing at the sub-panel is `indicator-icon`, a named slot (ADR 0013) that
 * defaults to the package's own chevron. The row's layout is `MenuItem`'s — label and glyph at
 * either end, no wrapping — and a `class` replaces it the same way.
 *
 * `graceDuration` is how long the pointer is given to cross from this row to the sub-panel
 * before hovering another row closes it; the library's default is 300ms.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<
    DropdownMenuSubTriggerProps & {
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();

defineSlots<{
    /** The row's label. */
    default?: () => unknown;
    /** The glyph pointing at the sub-panel. Defaults to the package's own chevron. */
    'indicator-icon'?: () => unknown;
}>();

const delegatedProps = reactiveOmit(props, 'class');
const forwarded = useForwardProps(delegatedProps);
</script>

<template>
    <DropdownMenuSubTrigger
        data-slot="menu-sub-trigger"
        v-bind="{ ...$attrs, ...forwarded }"
        :class="cn(menuRowClass, menuItemLayoutClass, props.class)"
    >
        <slot />
        <slot name="indicator-icon">
            <ChevronRightIcon />
        </slot>
    </DropdownMenuSubTrigger>
</template>
