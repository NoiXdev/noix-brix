import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type CardActionProps = ComponentProps<'div'>;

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
