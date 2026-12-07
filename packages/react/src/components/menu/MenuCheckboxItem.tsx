import type { ComponentPropsWithRef, ReactNode } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { CheckIcon } from '../icon';
import { menuRowClass, menuTickLayoutClass } from './menuClasses';
import { ROW_STATE, withoutState } from './menuContext';
import { holdMenuTrigger } from './menuReturn';

/** A tickable row's state: on, off, or the third state that says something under it is on. */
type Checked = boolean | 'indeterminate';

export type MenuCheckboxItemProps = Omit<
    ComponentPropsWithRef<typeof MenuPrimitive.CheckboxItem>,
    'checked' | 'onCheckedChange' | 'children' | 'asChild' | 'value' | 'defaultValue'
> & {
    /** The state. Give it and the caller owns it; leave it out and the row keeps its own. */
    value?: Checked;
    /** The state the row starts in while it keeps its own. */
    defaultValue?: Checked;
    /** Called with the new state when the row is chosen: always a plain boolean. */
    onValueChange?: (value: boolean) => void;
    /** The tick drawn on a ticked row. Defaults to the package's own glyph. */
    indicatorIcon?: ReactNode;
    /** The row's label, or a function of `{ checked, value }`: one state under two names. */
    children?: ReactNode | ((state: { checked: Checked; value: Checked }) => ReactNode);
};

/** What the engine writes on a tickable row. */
const CHECKBOX_STATE = [...ROW_STATE, 'aria-checked', 'data-state'] as const;

/**
 * A row that is either ticked or not: the label, and a tick at the right of a ticked one.
 * `value` holds the state, which is `true`, `false` or `'indeterminate'`; the third reports
 * `aria-checked="mixed"` and draws the tick, because something under the row is on.
 *
 * Choosing it flips the state (the third state goes to `true`) and then closes the menu, as any
 * row does. Ticking several rows in one pass is the use that wants the menu to stay, and
 * `onSelect` with `preventDefault()` on the event is how: the flip still happens, the close does
 * not.
 *
 * The tick is `indicatorIcon`, which defaults to the package's own glyph, and `children` may be
 * a function of `{ checked, value }`, one state under two names (the Vue row's slot hands it as
 * `checked` and `modelValue`). `disabled` fades the row and flips nothing.
 */
export function MenuCheckboxItem({
    value,
    defaultValue,
    onValueChange,
    indicatorIcon,
    className,
    children,
    onSelect,
    ...consumer
}: MenuCheckboxItemProps) {
    const rest = withoutState(consumer, CHECKBOX_STATE);
    const [model, setModel] = useControllableState<Checked>({
        value,
        defaultValue: defaultValue ?? false,
        onChange: onValueChange as ((next: Checked) => void) | undefined,
    });

    return (
        <MenuPrimitive.CheckboxItem
            {...rest}
            checked={model}
            onCheckedChange={(next) => setModel(next)}
            onSelect={(event) => {
                onSelect?.(event);
                holdMenuTrigger(event);
            }}
            data-slot="menu-checkbox-item"
            className={cn(menuRowClass, menuTickLayoutClass, className)}
        >
            <span className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
                <MenuPrimitive.ItemIndicator>
                    {indicatorIcon ?? <CheckIcon />}
                </MenuPrimitive.ItemIndicator>
            </span>
            {typeof children === 'function' ? children({ checked: model, value: model }) : children}
        </MenuPrimitive.CheckboxItem>
    );
}
