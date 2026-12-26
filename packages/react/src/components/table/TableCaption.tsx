import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

/** The props `TableCaption` takes: those of the `<caption>` it draws. */
export type TableCaptionProps = ComponentProps<'caption'>;

/** A caption under the table that names or explains it. */
export function TableCaption({ className, children, ...rest }: TableCaptionProps) {
    return (
        <caption
            {...rest}
            data-slot="table-caption"
            className={cn('text-muted-foreground mt-4 text-sm', className)}
        >
            {children}
        </caption>
    );
}
