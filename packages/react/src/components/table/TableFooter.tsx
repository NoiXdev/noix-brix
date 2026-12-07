import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

/** The footer of a table, for rows such as totals. */
export function TableFooter({ className, children, ...rest }: ComponentProps<'tfoot'>) {
    return (
        <tfoot
            {...rest}
            data-slot="table-footer"
            className={cn('bg-muted/50 border-t font-medium [&>tr]:last:border-b-0', className)}
        >
            {children}
        </tfoot>
    );
}
