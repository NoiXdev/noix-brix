import { useEffect, useRef, useState } from 'react';
import type { ComponentProps, CSSProperties, ReactNode, Ref } from 'react';
import { cn } from '../../lib/cn';
import { useComposedRef } from '../../lib/Slot';
import { hasContent } from '../../lib/slotContent';
import { TabBarInFrame } from '../../lib/tabBarPlace';

export type FrameSidebarProps = Omit<ComponentProps<'div'>, 'children'> & {
    /**
     * The top bar, across the whole frame, or over the content column with `barOver="content"`.
     * Absent, the body takes the whole height.
     */
    bar?: ReactNode;
    /** The navigation column. It owns its width and its own scroll. Absent, no column is drawn. */
    nav?: ReactNode;
    /** The scrolling content region. Absent, no region is drawn. */
    children?: ReactNode;
    /**
     * The footer, under the body and across the whole frame, or under the content column with
     * `barOver="content"`. Absent, no footer is drawn.
     */
    footer?: ReactNode;
    /**
     * A phone's tab bar (`NavTabBar`), drawn in the frame's flow at its foot, below the body and
     * the footer, so it never lies over the content region (the Vue `#tab-bar` slot). Absent, no
     * row is drawn.
     */
    tabBar?: ReactNode;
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
     * Draws the content region with no padding, no scroll and no content box, as a one-column grid
     * that gives its child the whole height: for a pane frame such as `FrameListDetail`. With
     * `scroll="document"` it changes nothing.
     */
    fill?: boolean;
    /**
     * The content region's element. React's own `ref` on the frame is the root's, so the region
     * takes a prop of its own; the Vue family exposes it as `content`.
     */
    contentRef?: Ref<HTMLDivElement | null>;
};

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

/** The footer's look, the same under the frame and under the content column. */
const FOOTER =
    'flex shrink-0 gap-3.5 border-t border-border bg-card px-3.5 py-[9px] text-[11px] text-muted-foreground';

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
 * height and scrolls itself. `grid` and not `flex`, because the prop may hold anything: with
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
 * long content region scrolls under a footer that stays. Leave the prop out and no row is drawn.
 *
 * The frame emits no landmark elements: every region is a plain `div`. A consumer building a
 * whole page puts the `<header>`, `<nav>` and `<main>` inside the props.
 *
 * Regions render only when their prop has content, so an absent or empty prop leaves no element
 * behind, the content region included. "Empty" is what React draws as nothing — `null`,
 * `undefined`, `false`, an empty or whitespace-only string, an empty fragment or array — and
 * `hasContent` in `lib/slotContent.ts` is the decision. "Content" is judged on the elements the
 * prop holds, before any component in them has rendered: a prop whose only node is a component
 * counts as filled even when that component renders nothing. A caller who may have nothing to
 * show decides at the prop itself, `bar={hasBar ? <Bar /> : null}`, `nav={…}` or `footer={…}`
 * the same way. The package imports no router; link-bearing content arrives through the props.
 *
 * A route change does not reset the content region by itself: the region is its own scroller, so
 * the next page opens where the last one was scrolled to. Pass `scrollKey` (the route's path) and
 * the region scrolls to the top whenever it changes; `contentRef` hands over the region's element.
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
 * rules meet. `scrollKey`, `contentRef`, the content widths and the padding behave as with the bar
 * across the frame. Without `nav` (a phone, where the application draws the navigation as a
 * drawer) the two arrangements look the same: the bar is full width. The frame decides nothing by
 * breakpoint itself. `barOver="frame"`, the default, draws today's markup. The prop is not named
 * `bar`, the page's name, because `bar` is the bar's node here; the Vue family takes the same name.
 *
 * `fill` hands the content region to a pane frame (`FrameListDetail`, stage 10's approved page):
 * the region draws no padding, does not scroll and draws no content box whatever `contentWidth`
 * says (the reader's `boxed` preference included, because a pane frame uses the whole region and
 * its detail caps its own text), and it is a one-column grid whose one row is exactly its height, so
 * a child with `h-full` fills it to the bar and the region's edges and scrolls its own panes.
 * `scrollKey` then has no scroll to reset: the panes keep their own. With `scroll="document"` it
 * changes nothing, because there is no region to fill; a pane frame sizes itself there. Without it
 * the frame draws what it drew before the prop existed.
 *
 * `tabBar` draws a phone's tab bar (`NavTabBar`) in the frame's flow, as the last row of the frame
 * (with `barOver="content"`, of the content column), below the body and the footer, so it never
 * lies over the content region and the content needs no room left for it. A bar there is not
 * `fixed`, as it is outside a frame, and it hides itself from `md` up (its `hideFrom`), where the
 * `nav` column is drawn; the frame decides nothing by breakpoint. With `scroll="document"` the row
 * sticks to the foot of the viewport (`sticky bottom-0 z-30`), as the bar sticks to its top.
 * Without it no row is drawn and the frame draws what it drew before it existed.
 *
 * `barOver` is meant to be set once. The two arrangements are two different trees, so changing it
 * at run time remounts the bar and the navigation: open navigation groups, focus and any other
 * state inside them are lost. The content's own components stay mounted (the Vue family remounts
 * them too).
 */
export function FrameSidebar({
    bar,
    nav,
    children,
    footer,
    tabBar,
    scroll = 'region',
    scrollKey,
    contentWidth = 'full',
    barOver = 'frame',
    fill = false,
    contentRef,
    className,
    style,
    ...rest
}: FrameSidebarProps) {
    const documentScroll = scroll === 'document';
    const overContent = barOver === 'content';
    const fills = fill && !documentScroll;
    // The bar is measured where something reads its height: the sticky navigation under a bar
    // across the frame in document mode, and a column's head beside a bar over the content column.
    const measured = documentScroll || overContent;
    const content = useRef<HTMLDivElement | null>(null);
    const [barElement, setBarElement] = useState<HTMLDivElement | null>(null);
    const [barHeight, setBarHeight] = useState<number>();

    // The consumer's handle on the region is composed with the frame's own on the element, so it
    // follows the region as it appears and goes, and a stable callback ref is called once per
    // element rather than again on every render.
    const regionRef = useComposedRef(content as Ref<HTMLElement>, contentRef as Ref<HTMLElement>);

    // Only a change of the key resets the region, not the first render or a render with the
    // same key; in document mode the window is the router's to scroll.
    const lastKey = useRef(scrollKey);
    useEffect(() => {
        if (Object.is(lastKey.current, scrollKey)) return;
        lastKey.current = scrollKey;
        if (!documentScroll && content.current) content.current.scrollTop = 0;
    }, [scrollKey, documentScroll]);

    useEffect(() => {
        if (!measured || !barElement || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(([entry]) => {
            if (!entry) return;
            setBarHeight(entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height);
        });
        observer.observe(barElement);
        return () => observer.disconnect();
    }, [measured, barElement]);

    // The bar's own content, told it is in the frame; each arrangement below draws its row.
    const tabBarInFrame = hasContent(tabBar) ? (
        <TabBarInFrame value={true}>{tabBar}</TabBarInFrame>
    ) : null;

    if (overContent) {
        return (
            <div
                {...rest}
                data-slot="frame-sidebar"
                data-bar="content"
                data-scroll={documentScroll ? 'document' : undefined}
                className={cn(
                    documentScroll ? 'flex min-h-svh' : 'flex h-full overflow-hidden',
                    className,
                )}
                style={
                    barElement && barHeight !== undefined
                        ? ({
                              '--brix-frame-bar-height': `${barHeight}px`,
                              ...style,
                          } as CSSProperties)
                        : style
                }
            >
                {hasContent(nav) ? (
                    <div
                        data-slot="frame-nav"
                        className={
                            documentScroll
                                ? 'sticky top-0 grid h-svh shrink-0 self-start'
                                : 'grid shrink-0'
                        }
                    >
                        {nav}
                    </div>
                ) : null}
                <div data-slot="frame-column" className="flex min-w-0 flex-1 flex-col">
                    {hasContent(bar) ? (
                        <div
                            ref={setBarElement}
                            data-slot="frame-bar"
                            className={documentScroll ? 'sticky top-0 z-30 shrink-0' : 'shrink-0'}
                        >
                            {bar}
                        </div>
                    ) : null}
                    {hasContent(children) ? (
                        <div
                            ref={regionRef}
                            data-slot="frame-content"
                            className={
                                documentScroll
                                    ? 'min-w-0 flex-1 px-5 pt-[18px] pb-6'
                                    : fills
                                      ? FILL
                                      : 'flex-1 overflow-y-auto px-5 pt-[18px] pb-6'
                            }
                        >
                            {contentWidth !== 'full' && !fills ? (
                                <div
                                    data-slot="frame-content-box"
                                    className={
                                        contentWidth === 'preference'
                                            ? BOX_FOLLOWS
                                            : cn('mx-auto w-full', BOX_WIDTHS[contentWidth])
                                    }
                                >
                                    {children}
                                </div>
                            ) : (
                                children
                            )}
                        </div>
                    ) : null}
                    {hasContent(footer) ? (
                        <div data-slot="frame-footer" className={FOOTER}>
                            {footer}
                        </div>
                    ) : null}
                    {tabBarInFrame === null ? null : (
                        <div
                            data-slot="frame-tab-bar"
                            className={documentScroll ? TAB_BAR_REGION_DOCUMENT : TAB_BAR_REGION}
                        >
                            {tabBarInFrame}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div
            {...rest}
            data-slot="frame-sidebar"
            data-scroll={documentScroll ? 'document' : undefined}
            className={cn(
                documentScroll ? 'flex min-h-svh flex-col' : 'flex h-full flex-col overflow-hidden',
                className,
            )}
            style={
                documentScroll && barElement && barHeight !== undefined
                    ? ({ '--brix-frame-bar-height': `${barHeight}px`, ...style } as CSSProperties)
                    : style
            }
        >
            {hasContent(bar) ? (
                <div
                    ref={setBarElement}
                    data-slot="frame-bar"
                    className={documentScroll ? 'sticky top-0 z-30 shrink-0' : 'shrink-0'}
                >
                    {bar}
                </div>
            ) : null}
            <div className="flex min-h-0 flex-1">
                {hasContent(nav) ? (
                    <div
                        data-slot="frame-nav"
                        className={
                            documentScroll
                                ? 'sticky top-[var(--brix-frame-bar-height,0px)] grid h-[calc(100svh-var(--brix-frame-bar-height,0px))] shrink-0 self-start'
                                : 'grid shrink-0'
                        }
                    >
                        {nav}
                    </div>
                ) : null}
                {hasContent(children) ? (
                    <div
                        ref={regionRef}
                        data-slot="frame-content"
                        className={
                            documentScroll
                                ? 'min-w-0 flex-1 px-5 pt-[18px] pb-6'
                                : fills
                                  ? FILL
                                  : 'flex-1 overflow-y-auto px-5 pt-[18px] pb-6'
                        }
                    >
                        {contentWidth !== 'full' && !fills ? (
                            <div
                                data-slot="frame-content-box"
                                className={
                                    contentWidth === 'preference'
                                        ? BOX_FOLLOWS
                                        : cn('mx-auto w-full', BOX_WIDTHS[contentWidth])
                                }
                            >
                                {children}
                            </div>
                        ) : (
                            children
                        )}
                    </div>
                ) : null}
            </div>
            {hasContent(footer) ? (
                <div data-slot="frame-footer" className={FOOTER}>
                    {footer}
                </div>
            ) : null}
            {tabBarInFrame === null ? null : (
                <div
                    data-slot="frame-tab-bar"
                    className={documentScroll ? TAB_BAR_REGION_DOCUMENT : TAB_BAR_REGION}
                >
                    {tabBarInFrame}
                </div>
            )}
        </div>
    );
}
