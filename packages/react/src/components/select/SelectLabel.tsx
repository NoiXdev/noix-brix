import type { ComponentPropsWithRef } from 'react';
import { Select as SelectPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';

export type SelectLabelProps = Omit<ComponentPropsWithRef<typeof SelectPrimitive.Label>, 'id'>;

/** The name of the `SelectGroup` it sits in. Its `id` is the library's: the group is named by it. */
export function SelectLabel({ className, ...consumer }: SelectLabelProps) {
    const rest: Record<string, unknown> = { ...consumer };
    delete rest.id;

    return (
        <SelectPrimitive.Label
            {...rest}
            data-slot="select-label"
            className={cn('text-muted-foreground px-1.5 py-1 text-xs', className)}
        />
    );
}
