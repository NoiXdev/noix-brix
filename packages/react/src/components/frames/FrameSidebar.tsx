import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';

export type FrameSidebarProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** The top bar, across the whole frame. Absent, the body takes the whole height. */
    bar?: ReactNode;
    /** The navigation column. It owns its width and its own scroll. Absent, no column is drawn. */
    nav?: ReactNode;
    /** The scrolling content region. Absent, no region is drawn. */
    children?: ReactNode;
    /** The footer, under the body and across the whole frame. Absent, no footer is drawn. */
    footer?: ReactNode;
};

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
 */
export function FrameSidebar({
    bar,
    nav,
    children,
    footer,
    className,
    ...rest
}: FrameSidebarProps) {
    return (
        <div
            {...rest}
            data-slot="frame-sidebar"
            className={cn('flex h-full flex-col overflow-hidden', className)}
        >
            {hasContent(bar) ? (
                <div data-slot="frame-bar" className="shrink-0">
                    {bar}
                </div>
            ) : null}
            <div className="flex min-h-0 flex-1">
                {hasContent(nav) ? (
                    <div data-slot="frame-nav" className="grid shrink-0">
                        {nav}
                    </div>
                ) : null}
                {hasContent(children) ? (
                    <div
                        data-slot="frame-content"
                        className="flex-1 overflow-y-auto px-5 pt-[18px] pb-6"
                    >
                        {children}
                    </div>
                ) : null}
            </div>
            {hasContent(footer) ? (
                <div
                    data-slot="frame-footer"
                    className="flex shrink-0 gap-3.5 border-t border-border bg-card px-3.5 py-[9px] text-[11px] text-muted-foreground"
                >
                    {footer}
                </div>
            ) : null}
        </div>
    );
}
