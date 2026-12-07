import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type CardActionProps = ComponentProps<'div'>;

/** A control placed at the end of a card's header, beside the title. */
export function CardAction({ className, children, ...rest }: CardActionProps) {
    return (
        <div
            {...rest}
            data-slot="card-action"
            className={cn(
                'col-start-2 row-span-2 row-start-1 self-start justify-self-end',
                className,
            )}
        >
            {children}
        </div>
    );
}
