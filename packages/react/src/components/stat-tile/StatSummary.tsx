import type { ComponentPropsWithRef } from 'react';
import { cn } from '../../lib/cn';

export type StatSummaryProps = ComponentPropsWithRef<'div'>;

/**
 * A strip for tiles of the `summary` size: label and value cells divided by hairlines, with no
 * card of its own, for the head of a record or the foot of a table. The cells wrap onto a new
 * line when the strip is too narrow for them. `children` are `StatTile`s of `size="summary"`.
 *
 * A cell's hairline is drawn 1px before the cell, so the first cell of a wrapped line puts it on the
 * strip's own border, where the strip clips it. The clip is off while something in the strip has
 * keyboard focus, because a linked cell's ring reaches past the strip.
 *
 * The attributes you pass and `className` land on the strip.
 */
export function StatSummary({ className, children, ...rest }: StatSummaryProps) {
    return (
        <div
            {...rest}
            data-slot="stat-summary"
            className={cn(
                'flex flex-wrap overflow-clip rounded-[10px] border border-border has-focus-visible:overflow-visible',
                className,
            )}
        >
            {children}
        </div>
    );
}
