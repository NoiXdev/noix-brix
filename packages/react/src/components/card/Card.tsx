import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type CardProps = ComponentProps<'div'> & {
    /** `sm` tightens the card's spacing and pulls its title down to a smaller size. */
    size?: 'default' | 'sm';
};

/** A surface that groups related content, made of a header, content and a footer. */
export function Card({ size = 'default', className, children, ...rest }: CardProps) {
    return (
        <div
            {...rest}
            data-slot="card"
            data-size={size}
            className={cn(
                'ring-foreground/10 bg-card text-card-foreground gap-4 overflow-hidden rounded-xl py-4 text-sm ring-1 has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl group/card flex flex-col',
                className,
            )}
        >
            {children}
        </div>
    );
}
