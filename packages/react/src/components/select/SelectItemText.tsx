import type { ComponentPropsWithRef } from 'react';
import { Select as SelectPrimitive } from 'radix-ui';

// The library drops `className` and `style` here: its text is also drawn inside the trigger,
// so they are not props.
export type SelectItemTextProps = Omit<
    ComponentPropsWithRef<typeof SelectPrimitive.ItemText>,
    'className' | 'style'
>;

/** The option's label. The library draws it a second time inside the trigger while it is chosen. */
export function SelectItemText(props: SelectItemTextProps) {
    // `id` is what the option's `aria-labelledby` points at, and the library lets a consumer's
    // replace it, so it never reaches the library.
    const rest: Record<string, unknown> = { ...props };
    delete rest.id;

    return <SelectPrimitive.ItemText {...rest} data-slot="select-item-text" />;
}
