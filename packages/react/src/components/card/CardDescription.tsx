import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type CardDescriptionProps = ComponentProps<'div'>;

/** A line of muted text under a card's title. */
export function CardDescription({ className, children, ...rest }: CardDescriptionProps) {
    return (
        <div
            {...rest}
            data-slot="card-description"
            className={cn('text-muted-foreground text-sm', className)}
        >
            {children}
        </div>
    );
}
