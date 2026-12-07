import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

/** The header of a table, holding its header row. */
export function TableHeader({ className, children, ...rest }: ComponentProps<'thead'>) {
    return (
        <thead {...rest} data-slot="table-header" className={cn('[&_tr]:border-b', className)}>
            {children}
        </thead>
    );
}
