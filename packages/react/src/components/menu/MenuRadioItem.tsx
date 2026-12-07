import { useContext, type ComponentPropsWithRef, type ReactNode } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { CheckIcon } from '../icon';
import { menuRowClass, menuTickLayoutClass } from './menuClasses';
import { RadioGroupValue, ROW_STATE, withoutState } from './menuContext';
import { holdMenuTrigger } from './menuReturn';

export type MenuRadioItemProps = Omit<
    ComponentPropsWithRef<typeof MenuPrimitive.RadioItem>,
    'children' | 'asChild'
> & {
    /** The tick drawn beside the chosen choice. Defaults to the package's own glyph. */
    indicatorIcon?: ReactNode;
    /** The choice's label, or a function of `{ checked }`, whether this is the chosen one. */
    children?: ReactNode | ((state: { checked: boolean }) => ReactNode);
};

/** What the engine writes on a radio row. */
const RADIO_STATE = [...ROW_STATE, 'aria-checked', 'data-state'] as const;

/**
 * One choice of a set, inside a `MenuRadioGroup`: the label, and a tick at the right of the
 * chosen one. `value` is what the group reports when it is chosen, which also closes the menu.
 * The tick is `indicatorIcon`, which defaults to the package's own glyph, and `children` may be a
 * function of `{ checked }`, so a row can draw its own label differently when it is the chosen
 * one. `MenuCheckboxItem` is the sibling row, for a choice that stands on its own.
 */
export function MenuRadioItem({
    indicatorIcon,
    className,
    children,
    onSelect,
    ...consumer
}: MenuRadioItemProps) {
    const rest = withoutState(consumer, RADIO_STATE);
    const chosen = useContext(RadioGroupValue);
    const checked = chosen !== undefined && chosen === consumer.value;

    return (
        <MenuPrimitive.RadioItem
            {...(rest as { value: string })}
            onSelect={(event) => {
                onSelect?.(event);
                holdMenuTrigger(event);
            }}
            data-slot="menu-radio-item"
            className={cn(menuRowClass, menuTickLayoutClass, className)}
        >
            <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
                <MenuPrimitive.ItemIndicator>
                    {indicatorIcon ?? <CheckIcon />}
                </MenuPrimitive.ItemIndicator>
            </span>
            {typeof children === 'function' ? children({ checked }) : children}
        </MenuPrimitive.RadioItem>
    );
}
