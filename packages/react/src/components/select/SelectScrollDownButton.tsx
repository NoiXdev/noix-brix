import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Select as SelectPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { ChevronDownIcon } from '../icon';

export type SelectScrollDownButtonProps = Omit<
    ComponentPropsWithRef<typeof SelectPrimitive.ScrollDownButton>,
    'aria-hidden' | 'children'
> & {
    /** The arrow drawn on the scroll-down button. Defaults to the package's own chevron. */
    icon?: ReactNode;
};

/**
 * The arrow at the bottom of a list that has more below. The library draws it only while the list
 * can scroll down, and hides it from readers.
 */
export function SelectScrollDownButton({
    className,
    icon,
    ...consumer
}: SelectScrollDownButtonProps) {
    const rest: Record<string, unknown> = { ...consumer };
    delete rest['aria-hidden'];

    return (
        <SelectPrimitive.ScrollDownButton
            {...rest}
            data-slot="select-scroll-down-button"
            className={cn(
                'bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*=size-])]:size-4',
                className,
            )}
        >
            {icon ?? <ChevronDownIcon />}
        </SelectPrimitive.ScrollDownButton>
    );
}
