import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { cardTitleVariants, type CardTitleVariants } from './index';

export type CardTitleProps = ComponentProps<'div'> & {
    // `auto` is how the title has always been drawn.

    /**
     * `auto` (the default) lets the card decide. Any explicit value takes the decision away
     * from it — see `cardTitleVariants` for why that cannot be done from the outside with a
     * class.
     */
    size?: CardTitleVariants['size'];
    /**
     * The element the title is drawn as. The default is a `div`, so no existing page changes; a page
     * that wants real headings picks the level its outline needs. The look does not depend on it. A `ref` is still typed as the `div`'s; it receives the
     * heading element when `as` names one.
     */
    as?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
};

/**
 * The heading of a card. Pass `as` to draw it as a heading element (`h1` to `h6`); the default is a `div`.
 */
export function CardTitle({
    size = 'auto',
    as: Tag = 'div',
    className,
    children,
    ...rest
}: CardTitleProps) {
    return (
        <Tag
            {...rest}
            data-slot="card-title"
            data-size={size}
            className={cn(cardTitleVariants({ size }), className)}
        >
            {children}
        </Tag>
    );
}
