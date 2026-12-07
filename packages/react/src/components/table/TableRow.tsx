import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

/** One row of a table. */
export function TableRow({ className, children, ...rest }: ComponentProps<'tr'>) {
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
