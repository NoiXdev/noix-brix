import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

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
 */
export function SectionTitle({ as: Tag = 'div', className, children, ...rest }: SectionTitleProps) {
    return (
        <Tag
            {...rest}
            data-slot="section-title"
            className={cn('font-heading text-base leading-snug font-medium', className)}
        >
            {children}
        </Tag>
    );
}
