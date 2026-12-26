import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

/** The props `TableBody` takes: those of the `<tbody>` it draws. */
export type TableBodyProps = ComponentProps<'tbody'>;

/** The body of a table, holding its rows. */
export function TableBody({ className, children, ...rest }: TableBodyProps) {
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
