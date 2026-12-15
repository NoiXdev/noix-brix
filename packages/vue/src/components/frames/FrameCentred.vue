<script setup lang="ts">
/**
 * The centred frame: a sticky top bar, one column of content at a maximum width, and a footer
 * under the column. It is the shape of a public page.
 *
 * Who scrolls: the document, not the frame. The root has no height, clips nothing and owns no
 * scroll container, so the content simply grows and the page around the frame scrolls. This is
 * the owner's ruling in `docs/specs/2026-11-30-wave-3-layout-and-navigation.md`, section "The
 * frames": a column with a footer under it wants the footer at the end of the document, not
 * pinned in sight. `FrameSidebar` is the opposite shape (it takes the height it is given and
 * scrolls its content region), and the two differ on purpose. Because the frame has no height of
 * its own, it also needs none of the shrink declarations the sibling frames carry: nothing here
 * is a flex item with something to clip.
 *
 * The bar is `sticky top-0`, so it holds still at the top of the scrolling window while the
 * column passes under it. The wrapper draws no ground of its own: the bar slot's content owns
 * its background, and a slot that paints none lets the column show through it as it scrolls.
 * Arbitrary content in the bar slot is stuck all the same, at whatever height it has; the frame
 * neither measures nor limits it. Anything sticky inside the column (a table head, a jump
 * target) has to offset itself by the bar's height, which the frame does not know.
 *
 * The bar sits on the chrome rung of the stacking scale, `docs/decisions/0018-stacking-order.md`,
 * whose table lists "application chrome: a sticky top bar, a navigation column" as one layer
 * above the panels drawn in place. A sticky element with no layer is painted in DOM order, so
 * any later sibling that has a ground paints over it. The ADR's reason for the rung is the one
 * this frame needs: a listbox that opens near the bar scrolls under it instead of over it.
 *
 * The column is `mx-auto w-full` at one of three named maximum widths, which the `width` prop
 * picks: `narrow` 480px, `default` 560px, `wide` 672px. 560px is the first record's "max-width
 * 560px, centred" (`docs/design/wave-3-layout.html`, `.centred .main`) and stays the default, so
 * a consumer who names no width gets the figure the frame shipped with. The other two are the
 * owner's approval of 2026-12-03 on `docs/design/wave-3-centred-widths.html`, which renders every
 * proposed width side by side and measures the characters a line holds at each.
 *
 * The steps are not interchangeable. The record measures each step's line in characters as the
 * page is rendering, and against the 60-to-75 band a reader is comfortable in, `narrow` and
 * `default` fall inside it and `wide` falls outside on purpose: `wide` is the step for a
 * two-column form, a table or a figure that needs the room, and prose set in it is harder to read
 * than prose in the other two. `page`, 1024px, is a fourth step past them all: the column of a
 * public page, past the reading measure on purpose, and the same word and width as
 * `FrameSidebar`'s `contentWidth="page"`. A consumer who puts prose there has chosen that. The counts
 * themselves are not repeated here — they are a property of the font, since only `kingfisher`
 * names Figtree in `--font-sans` and a theme on the system stack fits more characters into the
 * same pixels, so the record measures them live and `docs/design/README.md` records the readings
 * with the instrument that took them. The pixel figures are what is approved.
 *
 * Every step is an absolute maximum and not a proportion: the record's own frame box is 1192px
 * wide, and no figure was chosen as a share of it. In a frame narrower than the step the column
 * takes the whole width. Whatever the default slot holds is centred and width-limited with it: a
 * table or an image wider than the column does not widen it and is not clipped either, it
 * overflows the column's edge. Content that needs the full width does not belong in this frame's
 * default slot — the step is a cap on the column, not a layout the content can argue with.
 *
 * The column carries the record's content padding, 18px above, 20px at the sides, 24px below
 * (the same figures as `FrameSidebar`'s content region). It is border-box, so the step includes
 * the side padding: at `default` the text measures 520px, not 560px. Side padding is `px`, a
 * logical property, and no inline edge is drawn anywhere, so the frame mirrors in a right-to-left
 * page. The footer's top border is a block edge, which does not flip.
 *
 * The footer is the record's `.foot`: 9px 14px padding, 11px type, a top border, the `--card`
 * ground, and a row with a 14px gap. It spans the frame and is not held to the column's width.
 *
 * The frame emits no landmark elements: every region is a plain `div`. A consumer building a
 * whole page puts the `<header>` and `<main>` inside the slots.
 *
 * Regions render only when their slot has content, so an absent or empty slot leaves no element
 * behind, the column included. Presence is decided per use, so each slot function runs twice per
 * render: once for the presence decision and once for the outlet. A slot that does work pays for
 * it twice. "Content" is judged on the vnodes the slot returns, before any component in them has
 * rendered: a slot whose only node is a component counts as filled even when that component
 * renders nothing. A caller who may have nothing to show puts the `v-if` on the
 * `<template #bar>` or `<template #footer>` itself. The package imports no router; link-bearing
 * content arrives through the slots.
 */
import type { HTMLAttributes } from 'vue';
import { useSlots } from 'vue';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import type { ElementPassThrough } from '../../lib/passThrough';

/** The named steps of the column's maximum width. `default` is the step the frame shipped with. */
type Width = 'narrow' | 'default' | 'wide' | 'page';

/**
 * Each step's maximum width, as a class rather than a style binding: the figure stays visible in
 * the rendered DOM, where it can be read off the element instead of out of a computed style.
 */
const COLUMN_WIDTHS: Record<Width, string> = {
    narrow: 'max-w-[480px]',
    default: 'max-w-[560px]',
    wide: 'max-w-[672px]',
    page: 'max-w-[1024px]',
};

const props = withDefaults(
    defineProps<
        {
            class?: HTMLAttributes['class'];
            // `default` is the design record's 560px; the component docblock says why `wide` exists.

            /**
             * Which step the column's maximum width takes. Absent, `default`, which is 560px.
             * `wide` is deliberately past the comfortable reading measure, and `page` (1024px) is the
             * column of a public page, the same width `FrameSidebar`'s `contentWidth="page"` boxes.
             */
            width?: Width;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        width: 'default',
    },
);

defineSlots<{
    /** The top bar. It sticks to the top of the scrolling window. Absent, no bar is drawn. */
    bar?: () => unknown;
    /** The column of content, centred at a maximum width. Absent, no column is drawn. */
    default?: () => unknown;
    /** The footer, under the column. Absent, no footer is drawn. */
    footer?: () => unknown;
}>();

const slots = useSlots();
</script>

<template>
    <div data-slot="frame-centred" :class="cn(props.class)">
        <div v-if="hasContent(slots.bar)" data-slot="frame-bar" class="sticky top-0 z-30">
            <slot name="bar" />
        </div>
        <div
            v-if="hasContent(slots.default)"
            data-slot="frame-content"
            :class="cn('mx-auto w-full px-5 pt-[18px] pb-6', COLUMN_WIDTHS[props.width])"
        >
            <slot />
        </div>
        <div
            v-if="hasContent(slots.footer)"
            data-slot="frame-footer"
            class="flex gap-3.5 border-t border-border bg-card px-3.5 py-[9px] text-[11px] text-muted-foreground"
        >
            <slot name="footer" />
        </div>
    </div>
</template>
