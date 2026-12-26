import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

/** The props `TableRow` takes: those of the `<tr>` it draws. */
export type TableRowProps = ComponentProps<'tr'>;

/** One row of a table. */
export function TableRow({ className, children, ...rest }: TableRowProps) {
    return (
        <tr
            {...rest}
            data-slot="table-row"
            className={cn(
                'hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors',
                className,
            )}
        >
            {children}
        </tr>
    );
}
