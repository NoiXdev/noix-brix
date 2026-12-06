import type { ComponentPropsWithRef } from 'react';
import { Select as SelectPrimitive } from 'radix-ui';

// The library drops `className` and `style` on this part (it sets its own `pointer-events: none`
// and reads neither), so they are not props here.
export type SelectValueProps = Omit<
    ComponentPropsWithRef<typeof SelectPrimitive.Value>,
    'className' | 'style'
>;

/**
 * What the trigger shows: the chosen option's label, or `placeholder` while nothing is chosen.
 * `children` replaces the label with your own content.
 */
export function SelectValue(props: SelectValueProps) {
    return <SelectPrimitive.Value {...props} data-slot="select-value" />;
}
