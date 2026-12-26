import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

/** The props `TableFooter` takes: those of the `<tfoot>` it draws. */
export type TableFooterProps = ComponentProps<'tfoot'>;

/** The footer of a table, for rows such as totals. */
export function TableFooter({ className, children, ...rest }: TableFooterProps) {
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
