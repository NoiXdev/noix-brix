<script setup lang="ts">
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The caret that folds a group or opens a row's panel: a chevron pointing right when closed,
 * down when open. `aria-expanded` follows `expanded`; the caller names it (`aria-label`) and
 * wires the click.
 *
 * It is a bare `<button type="button">` and nothing else: no event of its own and no state. A
 * click is the native one, so `@click` falls through to the button, and it bubbles. `DataTable`
 * folds a group by letting the caret's click bubble into a handler on the group's header row,
 * and opens a row's panel by a handler on the caret itself; a hand-built table picks either.
 * `aria-label` (what the caret does: expand or collapse) and `aria-controls` (the panel it
 * opens, when open) are the caller's, as are `data-testid` and any other attribute; they all
 * fall through to the button. It needs no table around it. It draws the recipe's outset focus ring (2px of ring
 * outside a 2px gap), so it needs 4px of room from any clipping edge; the table's default cell
 * padding provides that, and a caller placing it against an `overflow` edge owes the rest.
 *
 * The glyph is the `icon` slot (ADR 0013). The turn belongs to the wrapper around it and not
 * to the chevron, so a glyph of the caller's turns with the state too.
 *
 * `focusable: false` takes it out of the tab sequence, for a place where the element around it
 * carries the state and the keys (a tree row of `DataTable`): `tabindex="-1"` and no
 * `aria-expanded`, which the element around it says instead. It stays a named button in the
 * accessibility tree, so a reader with no arrow keys (touch, a switch, voice control) still has a
 * control to press. The chevron still turns.
 */
withDefaults(
    defineProps<
        {
            /** Whether the group or panel the caret controls is open; the chevron turns down when it is. */
            expanded: boolean;
            /**
             * Whether the caret is a tab stop that says its own state. `false` takes it out of the tab
             * order and leaves the open state to the element around it; it is still a button.
             */
            focusable?: boolean;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { focusable: true },
);

defineSlots<{
    /** The glyph. Defaults to a chevron pointing right, which turns down when open. */
    icon?: () => unknown;
}>();
</script>

<template>
    <button
        type="button"
        :aria-expanded="focusable ? expanded : undefined"
        :tabindex="focusable ? undefined : -1"
        class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
    >
        <span
            data-testid="expand-caret-glyph"
            :class="cn('inline-flex transition-transform', expanded && 'rotate-90')"
        >
            <slot name="icon"
                ><CaretGlyph
                    direction="right"
                    v-bind="{ xmlns: 'http://www.w3.org/2000/svg' }"
                    stroke-width="2"
                    stroke-linejoin="round"
                    focusable="false"
                    class="size-3.5"
            /></slot>
        </span>
    </button>
</template>
