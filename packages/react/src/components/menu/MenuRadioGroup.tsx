import type { ComponentPropsWithRef } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { useControllableState } from '../../lib/useControllableState';
import { useGroupLabel } from './MenuGroup';
import { GroupLabelId, RadioGroupValue, withoutChildState, withoutState } from './menuContext';

export type MenuRadioGroupProps = Omit<
    ComponentPropsWithRef<typeof MenuPrimitive.RadioGroup>,
    'value' | 'defaultValue' | 'onValueChange'
> & {
    /**
     * The chosen value. Give it and the caller owns it; leave it out and the group keeps its own.
     * Once a defined value has been given the caller keeps owning it, and `undefined` clears it.
     */
    value?: string;
    /** The value the group starts on while it keeps its own. */
    defaultValue?: string;
    /** Called with the value of the row that was chosen. */
    onValueChange?: (value: string) => void;
};

/** What the group writes, which a consumer's prop or `asChild` child must not replace. */
const RADIO_GROUP_STATE = ['role', 'aria-labelledby'] as const;

/**
 * The set a `MenuRadioItem` belongs to: it holds the chosen value (`value`, `defaultValue`,
 * `onValueChange`) and draws nothing but a `role="group"`, named by a `MenuLabel` inside it as a
 * `MenuGroup` is, or by an `aria-label` of yours without one. A radio item outside one has no group to report its choice to.
 *
 * This is a thin wrapper over the underlying library's radio group and exists so the package
 * owns its own surface. It adds no styling; every other prop passes through.
 */
export function MenuRadioGroup({
    value,
    defaultValue,
    onValueChange,
    asChild,
    children,
    ...consumer
}: MenuRadioGroupProps) {
    const rest = withoutState(consumer, RADIO_GROUP_STATE);
    const [model, setModel] = useControllableState<string | undefined>({
        value,
        defaultValue,
        onChange: onValueChange as ((next: string | undefined) => void) | undefined,
        // Once given a value, the caller keeps it: a later `undefined` clears the choice.
        latch: true,
    });
    const label = useGroupLabel();

    return (
        <GroupLabelId.Provider value={label.value}>
            <RadioGroupValue.Provider value={model}>
                <MenuPrimitive.RadioGroup
                    {...rest}
                    asChild={asChild}
                    value={model}
                    onValueChange={setModel}
                    aria-labelledby={label.labelledBy}
                >
                    {withoutChildState(asChild, children, RADIO_GROUP_STATE)}
                </MenuPrimitive.RadioGroup>
            </RadioGroupValue.Provider>
        </GroupLabelId.Provider>
    );
}
