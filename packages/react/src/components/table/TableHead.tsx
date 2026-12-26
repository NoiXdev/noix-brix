import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

/** The props `TableHead` takes: those of the `<th>` it draws. */
export type TableHeadProps = ComponentProps<'th'>;

/** One heading cell of the header row. */
export function TableHead({ className, children, ...rest }: TableHeadProps) {
    return (
        <th
            {...rest}
            data-slot="table-head"
            className={cn(
                'text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&:has([role=checkbox])]:pr-0',
                className,
            )}
        >
            {children}
        </th>
    );
}
