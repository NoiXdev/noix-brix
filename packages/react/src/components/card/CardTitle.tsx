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
};

/** The heading of a card. */
export function CardTitle({ size = 'auto', className, children, ...rest }: CardTitleProps) {
    return (
        <div
            {...rest}
            data-slot="card-title"
            data-size={size}
            className={cn(cardTitleVariants({ size }), className)}
        >
            {children}
        </div>
    );
}
