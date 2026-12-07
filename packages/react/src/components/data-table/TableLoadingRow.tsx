import type { ComponentProps } from 'react';
import { TableEmpty } from '../table';

export type TableLoadingRowProps = Omit<ComponentProps<'tr'>, 'children'> & {
    /** The number of columns the table draws, which the row spans. */
    colspan: number;
    /** The spinner's wording; the contract's `tableLoading` when not given. */
    label?: string;
};

/**
 * The first load of a table that has no rows yet: the table primitive's own loading state, in
 * place of the empty text, so an empty result never flashes before the data arrives. The
 * primitive draws the spinner and says what the contract says; `label` overrides that wording
 * for one table, and left out it is the contract's (`tableLoading`).
 *
 * THE CONTRACT. A whole row (`TableRow` with one `TableCell`), so it goes straight into a
 * `TableBody`. `colspan` is the number of columns the table draws, which the caller counts;
 * nothing here can know it. It says "wait" and nothing else: the table's `aria-busy` is the
 * `Table`'s own `loading` prop, which the caller sets (`DataTable` sets both). Show it instead of
 * the empty row, never beside it. It emits nothing and takes no children. `className` lands on
 * the cell and the other attributes on the row, where the Vue family's fallthrough attributes
 * land; `data-testid` is the row's own and is written after them.
 */
export function TableLoadingRow({ colspan, label, ...rest }: TableLoadingRowProps) {
    return (
        <TableEmpty
            {...rest}
            data-testid="data-table-loading"
            loading
            colspan={colspan}
            loadingText={label}
        />
    );
}
