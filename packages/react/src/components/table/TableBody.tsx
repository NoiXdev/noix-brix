import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

/** The body of a table, holding its rows. */
export function TableBody({ className, children, ...rest }: ComponentProps<'tbody'>) {
    return (
        <tbody
            {...rest}
            data-slot="table-body"
            className={cn('[&_tr:last-child]:border-0', className)}
        >
            {children}
        </tbody>
    );
}
