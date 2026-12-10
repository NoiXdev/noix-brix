import type { BreakpointName } from '@noix-dev/brix-core';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { useBreakpoint } from '../../lib/useBreakpoint';

export type DetailLayoutProps = ComponentProps<'div'> & {
    /** The narrow column: a section nav, or facts. Without it, or when it holds nothing, no column is drawn. */
    nav?: ReactNode;
    /** Below this breakpoint the two columns stack, the nav above the main column. */
    stackBelow?: BreakpointName;
    /** The main column. */
    children?: ReactNode;
};

const WIDE = 'grid grid-cols-[200px_minmax(0,1fr)] items-start gap-7';
const NARROW = 'grid grid-cols-[minmax(0,1fr)] gap-4';
const NAV_NARROW = 'min-w-0';
const NAV_WIDE = 'sticky top-[calc(var(--brix-frame-bar-height,0px)+8px)] self-start';
const MAIN = 'min-w-0';

/**
 * A record page's two columns: a 200px column beside the main one, which sticks under the
 * frame's bar (`top` at `var(--brix-frame-bar-height, 0px) + 8px`, the height the frame writes on
 * its root) while the main column scrolls past it. The column usually holds a `SectionNav`, and
 * takes anything (a block of facts, a summary card). It draws no element of the nav itself and no
 * layer.
 *
 * Below `stackBelow` (`lg` by default) the page is one column, the `nav` above the main column
 * and not sticky. Give `SectionNav` the same breakpoint as its `narrowBelow`, so that it turns into
 * its button exactly when it moves above the content. One form is rendered, never both. The nav
 * comes first in the DOM in both forms, so a keyboard reader meets it before the content. The
 * stacked form's one column is `minmax(0, 1fr)`, so a long nav entry truncates instead of
 * widening the page.
 *
 * The column sticks only within its scrolling ancestor: inside an ancestor that clips (`Card` is
 * `overflow-hidden`; pass `overflow-visible` on it) it scrolls away with the page. Both columns
 * are plain `div`s, not `aside` or `main`: the page's own `main` landmark holds the whole layout,
 * and the nav it carries is its own landmark.
 *
 * The other props and `className` land on the root.
 */
export function DetailLayout({
    nav,
    stackBelow = 'lg',
    className,
    children,
    ...rest
}: DetailLayoutProps) {
    const wide = useBreakpoint(stackBelow);
    return (
        <div {...rest} data-slot="detail-layout" className={cn(wide ? WIDE : NARROW, className)}>
            {hasContent(nav) ? (
                <div data-slot="detail-layout-nav" className={wide ? NAV_WIDE : NAV_NARROW}>
                    {nav}
                </div>
            ) : null}
            <div data-slot="detail-layout-main" className={MAIN}>
                {children}
            </div>
        </div>
    );
}
