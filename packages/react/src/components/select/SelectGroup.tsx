import type { ComponentPropsWithRef } from 'react';
import { Select as SelectPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';

export type SelectGroupProps = Omit<
    ComponentPropsWithRef<typeof SelectPrimitive.Group>,
    'role' | 'aria-labelledby'
>;

/** What the library writes on the group, which a consumer's prop must not replace. */
const GROUP_STATE = ['role', 'aria-labelledby'];

/** A run of options under one `SelectLabel`, which names it. */
export function SelectGroup({ className, ...consumer }: SelectGroupProps) {
    const rest: Record<string, unknown> = { ...consumer };
    for (const name of GROUP_STATE) delete rest[name];

    return (
        <SelectPrimitive.Group
            {...rest}
            data-slot="select-group"
            className={cn('scroll-my-1 p-1', className)}
        />
    );
}
