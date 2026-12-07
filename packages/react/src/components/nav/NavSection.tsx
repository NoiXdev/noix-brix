import { use } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import {
    navSectionClass,
    navSectionDotClass,
    navSectionHeadClass,
    navSectionRailSepClass,
    navSectionTitleClass,
} from './navClasses';
import { NAV_COLLAPSED, NAV_DEPTH } from './navRegistry';

export type NavSectionProps = Omit<ComponentProps<'div'>, 'title'> & {
    /** The band's title: a string, or a node that holds more (the Vue `title` prop and `#title` slot). */
    title?: ReactNode;
    /** An accent name, put on a `data-brix-accent` attribute for the theme to read. */
    accent?: string;
};

/**
 * A band of the navigation column: an uppercase header over the rows and groups it holds.
 *
 * `accent` is an open string, never a union, for the reason `Section` gives: a fixed list would
 * bake one theme's vocabulary into a package whose premise is interchangeable themes. The
 * component only puts the trimmed name on a `data-brix-accent` attribute of its root and reads no
 * colour itself; the theme decides what the name means (kingfisher ships accent sets, so only
 * there does the name change a colour; under the other themes every name draws the brand). A
 * blank or whitespace-only name is no accent, so it never renders `data-brix-accent=""`, which
 * `[data-brix-accent]` would match. The dot is drawn only under an accent. The attribute is
 * written after the consumer's props, so it is the `accent` prop's and nothing else's.
 *
 * WHAT ACCENT SETS DO NOT GUARANTEE. The bar beside the current row reads `--accent-base`, and
 * both inks of a row are gated at 4.5:1 at THEME level only: kingfisher's accent sets rebind
 * `--accent-base` and `--primary-on-wash` for the subtree, and the gate walks theme-and-mode
 * selectors only, so inside an accented section nothing measures either. The Vue `NavSection`
 * carries the figures; one of the twelve is under its floor (amber's bar in light mode, 2.91),
 * which is why the current row is also said by its ink and not only by the bar. This component's
 * part is to draw no colour of its own, and the suite scans this file's source to hold it to that.
 *
 * The section resets depth to 0, so its rows read depth 0 even when it sits inside a group. It
 * provides no registry: a row inside it registers with whatever group encloses the section, so a
 * shut group still names the current page it holds. With no group around, a row registers nowhere.
 *
 * In a rail there is no room for a header: the band draws a separator in its place and keeps its
 * title as visually hidden text.
 *
 * The title is one prop here where the Vue section has a `title` prop and a `#title` slot that
 * wins over it: a string or a node. With no title, or a blank one, there is no header element.
 */
export function NavSection({ title, accent, className, children, ...rest }: NavSectionProps) {
    const collapsed = use(NAV_COLLAPSED);
    const name = accent?.trim() || undefined;
    const hasTitle = hasContent(title);

    return (
        <div
            {...rest}
            data-slot="nav-section"
            data-brix-accent={name}
            className={cn(navSectionClass, className)}
        >
            {hasTitle && collapsed ? (
                <>
                    <div
                        data-slot="nav-section-rail-sep"
                        aria-hidden="true"
                        className={navSectionRailSepClass}
                    />
                    <span className="sr-only">{title}</span>
                </>
            ) : hasTitle ? (
                <div data-slot="nav-section-header" className={navSectionHeadClass}>
                    {name ? (
                        <span
                            data-slot="nav-section-dot"
                            aria-hidden="true"
                            className={navSectionDotClass}
                        />
                    ) : null}
                    <span data-slot="nav-section-title" className={navSectionTitleClass}>
                        {title}
                    </span>
                </div>
            ) : null}
            <NAV_DEPTH value={0}>{children}</NAV_DEPTH>
        </div>
    );
}
