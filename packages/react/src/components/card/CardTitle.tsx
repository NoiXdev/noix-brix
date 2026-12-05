import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { cardTitleVariants, type CardTitleVariants } from './index';

export type CardTitleProps = ComponentProps<'div'> & {
    /**
     * `auto` (the default) lets the card decide, as it always has. Any explicit value
     * takes the decision away from it — see `cardTitleVariants` for why that cannot
     * be done from the outside with a class.
     */
    size?: CardTitleVariants['size'];
};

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
