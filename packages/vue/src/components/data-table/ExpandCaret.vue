<script setup lang="ts">
import { cn } from '../../lib/cn';
import { ChevronRightIcon } from '../icon';

/**
 * The caret that folds a group or opens a row's panel: a chevron pointing right when closed,
 * down when open. `aria-expanded` follows `expanded`; the caller names it (`aria-label`) and
 * wires the click.
 *
 * The glyph is the `icon` slot (ADR 0013). The turn belongs to the wrapper around it and not
 * to the chevron, so a glyph of the caller's turns with the state too.
 */
defineProps<{ expanded: boolean }>();

defineSlots<{
    /** The glyph. Defaults to a chevron pointing right, which turns down when open. */
    icon?: () => unknown;
}>();
</script>

<template>
    <button
        type="button"
        :aria-expanded="expanded"
        class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
    >
        <span
            data-testid="expand-caret-glyph"
            :class="cn('inline-flex transition-transform', expanded && 'rotate-90')"
        >
            <slot name="icon"><ChevronRightIcon class="size-3.5" /></slot>
        </span>
    </button>
</template>
