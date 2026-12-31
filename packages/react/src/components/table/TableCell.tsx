import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

// `wrap-anywhere`, not `break-words`: the latter keeps the column's least width at its longest word,
// so a long path would still force the sideways scroll. The data table's wrapping cells take the same.
const CELL_WRAP = 'align-top whitespace-normal wrap-anywhere';

/** The props `TableCell` takes: its own, and those of the `<td>` it draws. */
export interface TableCellProps extends ComponentProps<'td'> {
    /**
     * Lets the cell's text take several lines, long words broken anywhere, instead of one line
     * that forces a sideways scroll, and sets it at the row's top. The cell sets no width: give
     * its `TableHead` one (`min-w-48`, 12rem), or the one-line columns beside it squeeze it. A
     * one-line cell of the same row stays in the middle unless it takes `wrap` or `align-top` too.
     * A class of the caller's still wins.
     */
    wrap?: boolean;
}

/** One data cell of a row. */
export function TableCell({ wrap = false, className, children, ...rest }: TableCellProps) {
    return (
        <td
            {...rest}
            data-slot="table-cell"
            className={cn(
                'px-2.5 py-1.5 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0',
                wrap && CELL_WRAP,
                className,
            )}
        >
            {children}
        </td>
    );
}
