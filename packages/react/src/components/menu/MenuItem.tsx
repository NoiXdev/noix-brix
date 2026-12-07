import type { ComponentPropsWithRef } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { menuItemLayoutClass, menuRowClass } from './menuClasses';
import { ROW_STATE, withoutChildState, withoutState } from './menuContext';
import { holdMenuTrigger } from './menuReturn';

export type MenuItemProps = ComponentPropsWithRef<typeof MenuPrimitive.Item>;

/**
 * One action row of a menu: a label and, if the caller draws one, a hint at the right (give it
 * `menuItemHintClass`, so it follows the row's highlighted ink). `onSelect` is called when it is
 * chosen, which also closes the menu unless the handler calls `preventDefault()` on the event.
 * `disabled` fades it and takes it out of the focus path; `textValue` is what typing a letter
 * matches against where the label is not plain text. A dialog the row's action opens returns
 * the focus to the menu's trigger when it closes, since the row has gone with the menu by then;
 * the checkbox and radio rows do the same.
 *
 * The focus return is `menuReturn.ts`.
 *
 * The layout (label and hint at either end, no wrapping) is a default: a `className` that says
 * `justify-start whitespace-normal` replaces it.
 *
 * The row the pointer or a key is on holds focus and is marked `data-highlighted` by the
 * library, which is what its wash and its inset ring read. `role`, `aria-disabled`,
 * `data-disabled`, `data-highlighted` and the roving `tabIndex` are the library's. With `asChild`
 * your own element (a link, say) is the row, and those names are taken off it as well, so a
 * `role="link"` on it does not stop it being a menu item.
 */
export function MenuItem({ className, asChild, children, onSelect, ...consumer }: MenuItemProps) {
    const rest = withoutState(consumer, ROW_STATE);

    return (
        <MenuPrimitive.Item
            {...rest}
            asChild={asChild}
            onSelect={(event) => {
                onSelect?.(event);
                holdMenuTrigger(event);
            }}
            data-slot="menu-item"
            className={cn(menuRowClass, menuItemLayoutClass, className)}
        >
            {withoutChildState(asChild, children, ROW_STATE)}
        </MenuPrimitive.Item>
    );
}
