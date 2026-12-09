import { use, useLayoutEffect, useState, type ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { SectionRegionContext } from './sectionRegion';

export type SectionTitleProps = ComponentProps<'div'> & {
    /**
     * The element the title is drawn as. The default is a `div`, so no existing page changes; a page
     * that wants real headings picks the level its outline needs. The look does not depend on it. A `ref` is still typed as the `div`'s; it receives the
     * heading element when `as` names one.
     */
    as?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
};

/**
 * The heading of a section. Pass `as` to draw it as a heading element (`h1` to `h6`); the default is a `div`.
 *
 * The first title in a section names it when the section is a `region`: it renders its own `id`,
 * or a generated one when you give none, and the section points `aria-labelledby` at it. A second
 * title in the same section names nothing until the first is removed, and then names it. A real
 * heading level suits a title that names a region.
 */
export function SectionTitle({ as: Tag = 'div', className, children, ...rest }: SectionTitleProps) {
    const region = use(SectionRegionContext);
    const ownId = typeof rest.id === 'string' && rest.id !== '' ? rest.id : undefined;
    const [token] = useState(() => ({}));
    const holds = region?.holder === token;
    const claim = region?.claim;
    const regionId = region?.id;
    // Whether the name is this title's or free: a title that found it taken claims it once the
    // holder lets go, so a section whose first title is removed is named by the next one.
    const open = holds || region?.holder === null;
    // The first title to mount in a section claims its name, before paint, with the id it renders.
    useLayoutEffect(() => {
        if (!claim || !regionId) return;
        const release = claim(token, ownId ?? regionId);
        return () => release?.();
    }, [claim, regionId, ownId, token, open]);
    return (
        <Tag
            {...rest}
            id={ownId ?? (holds && region?.active ? region.id : undefined)}
            data-slot="section-title"
            className={cn('font-heading text-base leading-snug font-medium', className)}
        >
            {children}
        </Tag>
    );
}
