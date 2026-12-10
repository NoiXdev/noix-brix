<script setup lang="ts">
import type { BreakpointName } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { useBreakpoint } from '../../lib/useBreakpoint';

/**
 * A record page's two columns: a 200px column beside the main one, which sticks under the
 * frame's bar (`top` at `var(--brix-frame-bar-height, 0px) + 8px`, the height the frame writes on
 * its root) while the main column scrolls past it. The column usually holds a `SectionNav`, and
 * takes anything (a block of facts, a summary card). It draws no element of the nav itself and no
 * layer.
 *
 * Below `stackBelow` (`lg` by default) the page is one column, the `nav` slot above the main
 * column and not sticky. Give `SectionNav` the same breakpoint as its `narrowBelow`, so that it
 * turns into its button exactly when it moves above the content. One form is rendered, never both.
 * The nav comes first in the DOM in both forms, so a keyboard reader meets it before the content.
 *
 * The attributes you pass and `class` land on the root.
 *
 * @slot nav - - The narrow column: a section nav, or facts. Without it no column is drawn.
 * @slot default - - The main column.
 */
const props = withDefaults(
    defineProps<{
        /** Below this breakpoint the two columns stack, the nav above the main column. */
        stackBelow?: BreakpointName;
        class?: HTMLAttributes['class'];
    }>(),
    { stackBelow: 'lg' },
);

const wide = useBreakpoint(() => props.stackBelow);

const WIDE = 'grid grid-cols-[200px_minmax(0,1fr)] items-start gap-7';
const NARROW = 'grid gap-4';
const NAV_WIDE = 'sticky top-[calc(var(--brix-frame-bar-height,0px)+8px)] self-start';
const MAIN = 'min-w-0';
</script>

<template>
    <div data-slot="detail-layout" :class="cn(wide ? WIDE : NARROW, props.class)">
        <div v-if="$slots.nav" data-slot="detail-layout-nav" :class="wide ? NAV_WIDE : undefined">
            <slot name="nav" />
        </div>
        <div data-slot="detail-layout-main" :class="MAIN">
            <slot />
        </div>
    </div>
</template>
