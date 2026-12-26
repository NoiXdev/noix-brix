import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

/** The props `TableHeader` takes: those of the `<thead>` it draws. */
export type TableHeaderProps = ComponentProps<'thead'>;

/** The header of a table, holding its header row. */
export function TableHeader({ className, children, ...rest }: TableHeaderProps) {
    return (
        <thead {...rest} data-slot="table-header" className={cn('[&_tr]:border-b', className)}>
            {children}
        </thead>
    );
}
