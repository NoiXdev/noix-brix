import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

/** The props `TableCell` takes: those of the `<td>` it draws. */
export type TableCellProps = ComponentProps<'td'>;

/** One data cell of a row. */
export function TableCell({ className, children, ...rest }: TableCellProps) {
    return (
        <td
            {...rest}
            data-slot="table-cell"
            className={cn(
                'px-2.5 py-1.5 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0',
                className,
            )}
        >
            {children}
        </td>
    );
}
