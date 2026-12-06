import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Select as SelectPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { ChevronUpIcon } from '../icon';

export type SelectScrollUpButtonProps = Omit<
    ComponentPropsWithRef<typeof SelectPrimitive.ScrollUpButton>,
    'aria-hidden' | 'children'
> & {
    /** The arrow drawn on the scroll-up button. Defaults to the package's own chevron. */
    icon?: ReactNode;
};

/**
 * The arrow at the top of a list that has more above. The library draws it only while the list
 * can scroll up, and hides it from readers.
 */
export function SelectScrollUpButton({ className, icon, ...consumer }: SelectScrollUpButtonProps) {
    const rest: Record<string, unknown> = { ...consumer };
    delete rest['aria-hidden'];

    return (
        <SelectPrimitive.ScrollUpButton
            {...rest}
            data-slot="select-scroll-up-button"
            className={cn(
                'bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*=size-])]:size-4',
                className,
            )}
        >
            {icon ?? <ChevronUpIcon />}
        </SelectPrimitive.ScrollUpButton>
    );
}
