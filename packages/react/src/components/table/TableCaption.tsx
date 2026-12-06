import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export function TableCaption({ className, children, ...rest }: ComponentProps<'caption'>) {
    return (
        <caption
            {...rest}
            data-slot="table-caption"
            className={cn('text-muted-foreground mt-4 text-sm', className)}
        >
            {children}
        </caption>
    );
}
