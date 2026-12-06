import type { ComponentPropsWithRef } from 'react';
import { Select as SelectPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';

export type SelectSeparatorProps = Omit<
    ComponentPropsWithRef<typeof SelectPrimitive.Separator>,
    'aria-hidden'
>;

/** A rule between groups. The library hides it from readers, and a consumer cannot show it. */
export function SelectSeparator({ className, ...consumer }: SelectSeparatorProps) {
    const rest: Record<string, unknown> = { ...consumer };
    delete rest['aria-hidden'];

    return (
        <SelectPrimitive.Separator
            {...rest}
            data-slot="select-separator"
            className={cn('bg-border -mx-1 my-1 h-px pointer-events-none', className)}
        />
    );
}
