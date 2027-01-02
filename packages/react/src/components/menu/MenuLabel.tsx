import { isValidElement, type ComponentPropsWithRef } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { ownId, useClaim, useGroupLabelId, withoutChildState, withoutState } from './menuContext';

export type MenuLabelProps = ComponentPropsWithRef<typeof MenuPrimitive.Label>;

/**
 * A heading for a group of rows inside a `MenuContent`. It is not a row: the arrow keys skip it
 * and it is never chosen. It carries no styling of its own, so give it a `className` for the type
 * and spacing a heading needs in your menu (`menuLabelClass` is the family's quiet caps line).
 *
 * Inside a `MenuGroup` or a `MenuRadioGroup` it names the group: it takes the group's id, or
 * keeps an `id` of its own and the group points at that. Outside one it takes no generated id:
 * an `id` of your own is kept, and it names nothing. With `asChild` the child's own `id` is the
 * one it keeps, as the library's merge would have it.
 */
export function MenuLabel({ id, asChild, children, ...consumer }: MenuLabelProps) {
    const group = useGroupLabelId();
    const childId =
        asChild && isValidElement<{ id?: unknown }>(children)
            ? ownId(children.props.id)
            : undefined;
    const own = childId ?? ownId(id);
    const resolved = own ?? group?.generated;
    useClaim(group?.claim, resolved);
    const rest = withoutState(consumer, []);

    return (
        <MenuPrimitive.Label
            {...rest}
            {...(resolved === undefined ? {} : { id: resolved })}
            asChild={asChild}
        >
            {withoutChildState(asChild, children, ['id'])}
        </MenuPrimitive.Label>
    );
}
