import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { TableCell, TableRow } from '../table';

export type TableProgressRowProps = Omit<ComponentProps<'tr'>, 'children'> & {
    /** The number of columns the table draws, which the row spans. */
    colspan: number;
    /** The progress bar's accessible name. */
    label: string;
};

/**
 * A reload of a table that already shows rows: the stale rows stay (the caller dims them) and
 * a 2px bar runs right under the header. Belongs in the table header, after the header row.
 *
 * THE CONTRACT. A whole row, for a `TableHeader` (it draws no border and no hover of its own,
 * so it reads as part of the header). `colspan` is the number of columns the table draws, which
 * the caller counts. `label` is required and is the bar's accessible name (`role="progressbar"`,
 * no value: it is indeterminate); `DataTable` passes the contract's `tableLoading` or its
 * `loadingText`. Dimming the stale rows is the caller's: `DataTable` puts
 * `opacity-60 transition-opacity` on its `TableBody`, and sets the `Table`'s `loading`
 * (`aria-busy`). It emits nothing and takes no children.
 *
 * The sweep is `animate-table-progress`, declared with its keyframes in
 * `@noix-dev/brix-react/styles.css`, which an application imports anyway; without it the bar is
 * drawn and does not move.
 */
export function TableProgressRow({ colspan, label, className, ...rest }: TableProgressRowProps) {
    return (
        <TableRow {...rest} className={cn('border-0 hover:bg-transparent', className)}>
            <TableCell colSpan={colspan} className="!p-0">
                <div
                    data-testid="data-table-progress"
                    role="progressbar"
                    aria-label={label}
                    className="bg-primary/20 relative h-0.5 w-full overflow-hidden"
                >
                    <span className="bg-primary animate-table-progress absolute inset-y-0 left-0 w-1/3 motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-60" />
                </div>
            </TableCell>
        </TableRow>
    );
}
