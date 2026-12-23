import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type CardContentProps = ComponentProps<'div'>;

/** The main body of a card. */
export function CardContent({ className, children, ...rest }: CardContentProps) {
    return (
        <div
            {...rest}
            data-slot="card-content"
            className={cn(
                'px-4 group-data-[size=sm]/card:px-3 group-data-flush/card:pb-4 group-data-flush/card:first:pt-4 group-data-[size=sm]/card:group-data-flush/card:pb-3 group-data-[size=sm]/card:group-data-flush/card:first:pt-3',
                className,
            )}
        >
            {children}
        </div>
    );
}
