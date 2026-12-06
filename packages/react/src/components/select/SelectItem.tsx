import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Select as SelectPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { CheckIcon } from '../icon';
import { SelectItemText } from './SelectItemText';

export type SelectItemProps = Omit<
    ComponentPropsWithRef<typeof SelectPrimitive.Item>,
    'asChild' | 'role' | 'aria-selected' | 'aria-disabled' | 'aria-labelledby' | 'tabIndex'
> & {
    /** The tick drawn beside the chosen option. Defaults to the package's own glyph. */
    indicatorIcon?: ReactNode;
};

/** What the library writes on an option, which a consumer's prop must not replace. */
const ITEM_STATE = [
    'role',
    'aria-selected',
    'aria-disabled',
    'aria-labelledby',
    'data-state',
    'data-highlighted',
    'data-disabled',
    'tabIndex',
];

/**
 * One option. `value` is what `onValueChange` reports (a value of `''` is accepted: it is the
 * cleared value, and choosing it puts the trigger back on its placeholder), `disabled` takes it
 * out of reach and out of the choice, and `textValue` is what typing a letter matches against
 * where the label is not plain text. The highlighted row, a pointer's or a key's, is the one
 * that holds focus: it takes its wash and its inset ring from `focus:`, which the library
 * writes as `data-highlighted` at the same moment.
 */
export function SelectItem({ className, indicatorIcon, children, ...consumer }: SelectItemProps) {
    const rest: Record<string, unknown> = { ...consumer };
    for (const name of ITEM_STATE) delete rest[name];

    return (
        <SelectPrimitive.Item
            {...(rest as unknown as { value: string })}
            data-slot="select-item"
            className={cn(
                'focus:bg-accent focus:text-accent-foreground focus:ring-2 focus:ring-inset focus:ring-ring gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm [&_svg:not([class*=size-])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2 relative flex w-full cursor-default items-center outline-hidden select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
                className,
            )}
        >
            <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
                <SelectPrimitive.ItemIndicator>
                    {indicatorIcon ?? <CheckIcon className="pointer-events-none" />}
                </SelectPrimitive.ItemIndicator>
            </span>

            <SelectItemText>{children}</SelectItemText>
        </SelectPrimitive.Item>
    );
}
