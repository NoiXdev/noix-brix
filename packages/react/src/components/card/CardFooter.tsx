import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type CardFooterProps = ComponentProps<'div'>;

/** A tinted strip along the bottom of a card, for actions or totals. */
export function CardFooter({ className, children, ...rest }: CardFooterProps) {
    return (
        <div
            {...rest}
            data-slot="card-footer"
            className={cn(
                'bg-muted/50 rounded-b-xl border-t p-4 group-data-[size=sm]/card:p-3 flex items-center',
                className,
            )}
        >
            {children}
        </div>
    );
}
