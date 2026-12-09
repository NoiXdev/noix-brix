import type { ComponentPropsWithRef } from 'react';
import { cn } from '../../lib/cn';

export type StatSummaryProps = ComponentPropsWithRef<'div'>;

/**
 * A strip for tiles of the `summary` size: label and value cells divided by hairlines, with no
 * card of its own, for the head of a record or the foot of a table. The cells wrap onto a new
 * line when the strip is too narrow for them. `children` are `StatTile`s of `size="summary"`.
 *
 * The attributes you pass and `className` land on the strip.
 */
export function StatSummary({ className, children, ...rest }: StatSummaryProps) {
    return (
        <div
            {...rest}
            data-slot="stat-summary"
            className={cn('flex flex-wrap rounded-[10px] border border-border', className)}
        >
            {children}
        </div>
    );
}
