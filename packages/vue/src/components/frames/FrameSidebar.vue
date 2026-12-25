<script setup lang="ts">
/**
 * The sidebar frame: a top bar over a navigation column beside a scrolling content region.
 *
 * Who scrolls: the content region, and only it. The frame clips at its own edge (`overflow-hidden`
 * on the root), the bar and the navigation region do not shrink, and the navigation column
 * scrolls itself (`navSidebarClass` carries `overflow-y-auto`). The frame therefore adds no
 * scroll to the nav region: a second mechanism there would give a long menu two scrollbars.
 * This is the owner's ruling of 2026-12-03 in
 * `docs/specs/2026-11-30-wave-3-layout-and-navigation.md`, section "The frames", paragraph
 * "Who scrolls": the content region is the only scroll container inside the frame, while the
 * chrome holds still.
 *
 * Height: `h-full`, not `h-dvh`. The frame obeys the frame, not the window: a consumer embeds it
 * in a pane, a preview or a card and hands it the height, and a viewport unit would overflow
 * any of those. The consumer that wants the whole viewport gives the frame the viewport.
 *
 * `min-h-0` on the body is load-bearing. The body is a flex item of a column root, where
 * `min-height: auto` is content-based, and it carries no overflow of its own; without `min-h-0`
 * it cannot shrink below its content and the content region would never scroll.
 *
 * The content region needs no `min-w-0`, because `overflow-y-auto` already suppresses a flex
 * item's automatic minimum size. Measured at 600px of frame width with a 1500px child beside a
 * 100px column: 500px with the declaration, 500px without.
 *
 * The nav region is `grid`, so that its column gets a definite height. The column declares no
 * height, and a block child of the region is not stretched, so it would take its natural height,
 * spill past the region, and its own `overflow-y-auto` would never engage: the last menu rows
 * would be reachable by no scrollbar. As a grid item the column stretches to the region's
 * height and scrolls itself. `grid` and not `flex`, because the slot may hold anything: with
 * `flex` (a row) two root nodes lay out side by side and each is stretched to the region's
 * height, so a logo above a menu would render wrong; a one-column grid stacks them. Measured on
 * `/frame-sidebar`, the two are identical for the single `NavSidebar` column (readings under
 * "the nav region is `grid`" in `docs/design/README.md`). A column the consumer puts under a
 * logo gets the height the logo leaves and scrolls itself. A separate point, about
 * the column and not about the region: the
 * column needs no `min-h-0` of its own. That was measured, and the six readings under
 * "`min-h-0` is deliberately absent from the column" in `docs/design/README.md` are the proof.
 * The column keeps ownership of the scroll; the frame only supplies the height a scroll needs.
 *
 * The nav region declares no width, because the navigation column owns its width (216px open,
 * 56px as a rail). The frame does not re-declare it, so the two cannot disagree.
 *
 * The content region carries the record's padding, 18px above, 20px at the sides, 24px below.
 * Side padding is `px`, a logical property, and no physical edge is drawn, so the frame mirrors.
 *
 * The footer is the record's `.foot` (`docs/design/wave-3-layout.html`, the last child of frame
 * 1's `.app`): the same wrapper and classes as `FrameCentred`'s footer plus `shrink-0`, which keeps the
 * flex-column root from compressing it under a tall body. It is the last child of
 * the root, after the body row, so it spans the whole frame under the navigation column and a
 * long content region scrolls under a footer that stays. Leave the slot out and no row is drawn.
 *
 * The frame emits no landmark elements: every region is a plain `div`. A consumer building a
 * whole page puts the `<header>`, `<nav>` and `<main>` inside the slots.
 *
 * Regions render only when their slot has content, so an absent or empty slot leaves no element
 * behind, the content region included. Presence is decided per use, so each slot function runs
 * twice per render: once for the presence decision and once for the outlet. A slot that does
 * work pays for it twice. "Content" is judged on the vnodes the slot returns, before any component in them has
 * rendered: a slot whose only node is a component counts as filled even when that component
 * renders nothing. A caller who may have nothing to show puts the `v-if` on the
 * `<template #bar>`, `<template #nav>` or `<template #footer>` itself. The package imports no router; link-bearing
 * content arrives through the slots.
 *
 * A route change does not reset the content region by itself: the region is its own scroller, so
 * the next page opens where the last one was scrolled to. Pass `scrollKey` (the route's path) and
 * the region scrolls to the top whenever it changes; the component also exposes `content`, the
 * region's element, and `scrollToTop()`.
 *
 * `scroll="document"` lets the window scroll instead, for a page that wants the browser's own
 * scroll (its restoration, its find-in-page position). The root takes `min-h-svh` in place of
 * `h-full overflow-hidden`, the content region drops its own scroll, the bar sticks to the top on
 * the layer `FrameCentred`'s bar takes (`sticky top-0 z-30`), and the navigation region sticks
 * under it at the height the bar leaves. The frame measures the bar with a `ResizeObserver` and
 * writes its height to `--brix-frame-bar-height` on the root; with no observer the height reads
 * 0px. The footer follows the content in the document flow; beside a navigation column it starts
 * below the fold even under short content, because the column is a viewport tall less the bar.
 * `scrollKey` does nothing in this mode: the window is the router's to scroll. The sticky bar can
 * cover what the browser scrolls into view, a focused control or a fragment's target, and the
 * frame cannot reach the document's scroll padding: set `scroll-padding-top` on the document to
 * the bar's height (the frame writes it to `--brix-frame-bar-height` on its own root, which the
 * document cannot read).
 *
 * `contentWidth` boxes the content inside the region: `page` at 1024px, `boxed` at 1152px, centred,
 * so the scrollbar stays at the region's edge. `full`, the default, draws no extra element, so
 * moving between `full` and a box remounts the content (its state with it); between the two
 * boxes it stays mounted.
 *
 * `contentWidth="preference"` follows the reader's preference instead, core's content-width axis,
 * in CSS: it draws one box that is always there, which takes the 1152px cap while the document
 * root carries `data-brix-content-width="boxed"` (`applyContentWidth`) and the region's width
 * otherwise. So a flip of the preference changes no element and remounts nothing (a half-filled
 * form keeps its text and its focus), it holds before the script runs and on the server, and an
 * attribute written onto the root by hand is followed too. The preference has no `page`: a stored
 * `page` reads as `full` (`asContentWidth`), and only the prop draws the 1024px box.
 *
 * That value adds one element between the region and the slot, so it is asked for, never the
 * default: a frame without it draws what it drew before the axis existed. The box is given the
 * height the region gives: it is a one-column grid at least as tall as the region, so a slot root
 * with `h-full` still fills the region (its row stretches to the box's height), and content taller
 * than the region grows the box and scrolls in the region as before. Two root nodes in the slot
 * stack as two rows of that column and share the height left over, as in the navigation region.
 *
 * `barOver="content"` puts the bar over the content column only
 * (`docs/design/stage-8-range-and-frame.html`, P8 to P11). The navigation region then runs from
 * the top of the frame to its bottom, and a content column beside it
 * (`data-slot="frame-column"`) holds the bar as its first row, the content region and the footer,
 * which sits under the content column only. The root is a row and carries `data-bar="content"`.
 * The bar stays while the content scrolls, in both scroll modes: with `scroll="region"` the
 * content region is the only scroller and sits under the bar; with `scroll="document"` the bar
 * sticks at the top of the content column (`sticky top-0 z-30`) and the navigation region sticks
 * at the top at the viewport's full height, no longer under a bar. The frame measures the bar in
 * both scroll modes in this arrangement and writes its height to `--brix-frame-bar-height` on the
 * root, because a `NavSidebar` with `columnBrand` reads it for its head, so that the two bottom
 * rules meet. `scrollKey`, `content`, `scrollToTop()`, the content widths and the padding behave
 * as with the bar across the frame. Without a `#nav` (a phone, where the application draws the
 * navigation as a drawer) the two arrangements look the same: the bar is full width. The frame
 * decides nothing by breakpoint itself. `barOver="frame"`, the default, draws today's markup.
 *
 * `fill` hands the content region to a pane frame (`FrameListDetail`, stage 10's approved page):
 * the region draws no padding, does not scroll and draws no content box whatever `contentWidth`
 * says (the reader's `boxed` preference included, because a pane frame uses the whole region and
 * its detail caps its own text), and it is a one-column grid whose one row is exactly its height, so
 * a child with `h-full` fills it to the bar and the region's edges and scrolls its own panes.
 * `scrollKey` and `scrollToTop()` then have no scroll to reset: the panes keep their own. With
 * `scroll="document"` it changes nothing, because there is no region to fill; a pane frame sizes
 * itself there. Without it the frame draws what it drew before the prop existed.
 *
 * The `tab-bar` slot draws a phone's tab bar (`NavTabBar`) in the frame's flow, as the last row of
 * the frame (with `barOver="content"`, of the content column), below the body and the footer, so
 * it never lies over the content region and the content needs no room left for it. A bar there is
 * not `fixed`, as it is outside a frame, and it hides itself from `md` up (its `hideFrom`), where
 * the `#nav` column is drawn; the frame decides nothing by breakpoint. With `scroll="document"`
 * the row sticks to the foot of the viewport (`sticky bottom-0 z-30`), as the bar sticks to its
 * top. Without the slot no row is drawn and the frame draws what it drew before it existed.
 *
 * `barOver` is meant to be set once. The two arrangements are two different trees, so changing it
 * at run time remounts the frame's contents, the bar, the navigation and the content: their scroll
 * position, open navigation groups, focus and any other state inside them are lost.
 */
import type { HTMLAttributes } from 'vue';
import { computed, onBeforeUnmount, ref, useSlots, useTemplateRef, watch } from 'vue';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { TabBarInFrame } from '../../lib/tabBarPlace';
import type { ElementPassThrough } from '../../lib/passThrough';

const props = withDefaults(
    defineProps<
        {
            class?: HTMLAttributes['class'];
            /** `region` scrolls the content region inside the frame; `document` scrolls the window. */
            scroll?: 'region' | 'document';
            /** A value whose change scrolls the content region to the top, such as the route's path. */
            scrollKey?: unknown;
            /**
             * `full` takes the region's width; `page` boxes the content at 1024px, `boxed` at 1152px;
             * `preference` follows the reader's content-width preference (`applyContentWidth`).
             */
            contentWidth?: 'full' | 'page' | 'boxed' | 'preference';
            /**
             * `frame` draws the bar across the whole frame; `content` draws it over the content column
             * only, with the navigation column running from top to bottom beside it.
             */
            barOver?: 'frame' | 'content';
            /**
             * Draws the content region with no padding, no scroll and no content box, as a
             * one-column grid that gives its child the whole height: for a pane frame such as
             * `FrameListDetail`. With `scroll="document"` it changes nothing.
             */
            fill?: boolean;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        class: undefined,
        scroll: 'region',
        scrollKey: undefined,
        contentWidth: 'full',
        barOver: 'frame',
        fill: false,
    },
);

defineSlots<{
    /**
     * The top bar, across the whole frame, or over the content column with `barOver="content"`.
     * Absent, the body takes the whole height.
     */
    bar?: () => unknown;
    /** The navigation column. It owns its width and its own scroll. Absent, no column is drawn. */
    nav?: () => unknown;
    /** The scrolling content region. Absent, no region is drawn. */
    default?: () => unknown;
    /**
     * The footer, under the body and across the whole frame, or under the content column with
     * `barOver="content"`. Absent, no footer is drawn.
     */
    footer?: () => unknown;
    /**
     * A phone's tab bar (`NavTabBar`), drawn in the frame's flow at its foot, below the body and
     * the footer, so it never lies over the content region. Absent, no row is drawn.
     */
    'tab-bar'?: () => unknown;
}>();

const slots = useSlots();
const content = useTemplateRef<HTMLElement>('content');
const bar = useTemplateRef<HTMLElement>('bar');
const documentScroll = computed(() => props.scroll === 'document');
const overContent = computed(() => props.barOver === 'content');
const fills = computed(() => props.fill && !documentScroll.value);

/** Scrolls the content region to the top. Does nothing in document mode or without a region. */
function scrollToTop(): void {
    if (!documentScroll.value && content.value) content.value.scrollTop = 0;
}
watch(() => props.scrollKey, scrollToTop);

/** Each box's maximum width, as a class: the figure stays readable off the rendered element. */
const BOX_WIDTHS = { page: 'max-w-[1024px]', boxed: 'max-w-[1152px]' } as const;

/**
 * The box `preference` draws: capped only under the reader's `boxed`, and at least the region's
 * height, so an `h-full` slot root fills the region.
 */
const BOX_FOLLOWS =
    'mx-auto grid min-h-full w-full grid-cols-1 in-data-[brix-content-width=boxed]:max-w-[1152px]';

/**
 * The content region under `fill`: no padding and no scroll of its own, one column and one row
 * that is exactly the region's height (`minmax(0,1fr)`, so a tall child cannot grow it), and no
 * automatic minimum size, so the region never grows past the body in either arrangement.
 */
const FILL = 'grid min-h-0 min-w-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)]';

/**
 * The tab bar's row: in the frame's flow, so the content region ends above it; with
 * `scroll="document"` it sticks to the foot of the viewport on the bar's layer, as the bar sticks
 * to its top, so it does not scroll away with the page.
 */
const TAB_BAR_REGION = 'shrink-0';
const TAB_BAR_REGION_DOCUMENT = 'sticky bottom-0 z-30 shrink-0';
// Drawn through a `v-for`, so a frame without the slot renders no placeholder comment and its
// markup stays what it was before the slot existed. A function: `slots` is not reactive.
const tabBarRows = (): string[] => (hasContent(slots['tab-bar']) ? ['tab-bar'] : []);

/** The footer's look, the same under the frame and under the content column. */
const FOOTER =
    'flex shrink-0 gap-3.5 border-t border-border bg-card px-3.5 py-[9px] text-[11px] text-muted-foreground';

const barHeight = ref<number>();
let observer: ResizeObserver | undefined;
// The bar is measured where something reads its height: the sticky navigation under a bar across
// the frame in document mode, and a column's head beside a bar over the content column.
const measured = computed(() => documentScroll.value || overContent.value);
watch(
    [measured, bar],
    ([measuring, element]) => {
        observer?.disconnect();
        observer = undefined;
        barHeight.value = undefined;
        if (!measuring || !element || typeof ResizeObserver === 'undefined') return;
        observer = new ResizeObserver(([entry]) => {
            if (!entry) return;
            barHeight.value = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
        });
        observer.observe(element);
    },
    { immediate: true, flush: 'post' },
);
onBeforeUnmount(() => observer?.disconnect());

defineExpose({ content, scrollToTop });
</script>

<template>
    <div
        v-if="overContent"
        data-slot="frame-sidebar"
        data-bar="content"
        :data-scroll="documentScroll ? 'document' : undefined"
        :class="cn(documentScroll ? 'flex min-h-svh' : 'flex h-full overflow-hidden', props.class)"
        :style="
            barHeight !== undefined ? { '--brix-frame-bar-height': `${barHeight}px` } : undefined
        "
    >
        <div
            v-if="hasContent(slots.nav)"
            data-slot="frame-nav"
            :class="
                documentScroll ? 'sticky top-0 grid h-svh shrink-0 self-start' : 'grid shrink-0'
            "
        >
            <slot name="nav" />
        </div>
        <div data-slot="frame-column" class="flex min-w-0 flex-1 flex-col">
            <div
                v-if="hasContent(slots.bar)"
                ref="bar"
                data-slot="frame-bar"
                :class="documentScroll ? 'sticky top-0 z-30 shrink-0' : 'shrink-0'"
            >
                <slot name="bar" />
            </div>
            <div
                v-if="hasContent(slots.default)"
                ref="content"
                data-slot="frame-content"
                :class="
                    documentScroll
                        ? 'min-w-0 flex-1 px-5 pt-[18px] pb-6'
                        : fills
                          ? FILL
                          : 'flex-1 overflow-y-auto px-5 pt-[18px] pb-6'
                "
            >
                <div
                    v-if="props.contentWidth !== 'full' && !fills"
                    data-slot="frame-content-box"
                    :class="
                        props.contentWidth === 'preference'
                            ? BOX_FOLLOWS
                            : cn('mx-auto w-full', BOX_WIDTHS[props.contentWidth])
                    "
                >
                    <slot />
                </div>
                <slot v-else />
            </div>
            <div v-if="hasContent(slots.footer)" data-slot="frame-footer" :class="FOOTER">
                <slot name="footer" />
            </div>
            <div
                v-for="row in tabBarRows()"
                :key="row"
                data-slot="frame-tab-bar"
                :class="documentScroll ? TAB_BAR_REGION_DOCUMENT : TAB_BAR_REGION"
            >
                <TabBarInFrame><slot name="tab-bar" /></TabBarInFrame>
            </div>
        </div>
    </div>
    <div
        v-else
        data-slot="frame-sidebar"
        :data-scroll="documentScroll ? 'document' : undefined"
        :class="
            cn(
                documentScroll ? 'flex min-h-svh flex-col' : 'flex h-full flex-col overflow-hidden',
                props.class,
            )
        "
        :style="
            documentScroll && barHeight !== undefined
                ? { '--brix-frame-bar-height': `${barHeight}px` }
                : undefined
        "
    >
        <div
            v-if="hasContent(slots.bar)"
            ref="bar"
            data-slot="frame-bar"
            :class="documentScroll ? 'sticky top-0 z-30 shrink-0' : 'shrink-0'"
        >
            <slot name="bar" />
        </div>
        <div class="flex min-h-0 flex-1">
            <div
                v-if="hasContent(slots.nav)"
                data-slot="frame-nav"
                :class="
                    documentScroll
                        ? 'sticky top-[var(--brix-frame-bar-height,0px)] grid h-[calc(100svh-var(--brix-frame-bar-height,0px))] shrink-0 self-start'
                        : 'grid shrink-0'
                "
            >
                <slot name="nav" />
            </div>
            <div
                v-if="hasContent(slots.default)"
                ref="content"
                data-slot="frame-content"
                :class="
                    documentScroll
                        ? 'min-w-0 flex-1 px-5 pt-[18px] pb-6'
                        : fills
                          ? FILL
                          : 'flex-1 overflow-y-auto px-5 pt-[18px] pb-6'
                "
            >
                <div
                    v-if="props.contentWidth !== 'full' && !fills"
                    data-slot="frame-content-box"
                    :class="
                        props.contentWidth === 'preference'
                            ? BOX_FOLLOWS
                            : cn('mx-auto w-full', BOX_WIDTHS[props.contentWidth])
                    "
                >
                    <slot />
                </div>
                <slot v-else />
            </div>
        </div>
        <div v-if="hasContent(slots.footer)" data-slot="frame-footer" :class="FOOTER">
            <slot name="footer" />
        </div>
        <div
            v-for="row in tabBarRows()"
            :key="row"
            data-slot="frame-tab-bar"
            :class="documentScroll ? TAB_BAR_REGION_DOCUMENT : TAB_BAR_REGION"
        >
            <TabBarInFrame><slot name="tab-bar" /></TabBarInFrame>
        </div>
    </div>
</template>
