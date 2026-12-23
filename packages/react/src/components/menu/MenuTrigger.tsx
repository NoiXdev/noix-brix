import {
    createElement,
    isValidElement,
    useContext,
    type ComponentPropsWithRef,
    type ReactElement,
} from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { ownId, PanelDialog, RootTriggerId, useClaim, withKey, withoutState } from './menuContext';

export type MenuTriggerProps = ComponentPropsWithRef<typeof MenuPrimitive.Trigger>;

/** What the engine writes on the trigger, which a consumer's prop or child must not replace. */
const TRIGGER_STATE = [
    'aria-haspopup',
    'aria-expanded',
    'aria-controls',
    'data-state',
    'data-disabled',
    'type',
] as const;

/**
 * The element that opens a menu, inside a `MenuRoot`. Pass `asChild` to make your own button the
 * trigger instead of wrapping it in a second one; it then carries the menu's `aria-haspopup` and
 * `aria-expanded`, and the menu anchors to it.
 *
 * It opens on a primary-button press (the pointer going down, not the click after it) and on
 * Enter, Space and ArrowDown. `disabled` keeps it shut.
 *
 * **The trigger, and not the consumer, owns `aria-haspopup`, `aria-expanded`, `aria-controls`,
 * `data-state`, `data-disabled` and `type`.** With `asChild` the library lets the child's
 * attribute of one of those names win; they are taken off the child (and off the props) before
 * it gets there, as `PopoverPanel` does, so the trigger always says what the menu is doing. It is
 * always `type="button"`, so a trigger inside a form does not submit it on the click that follows
 * the press that opens the menu. An `id` of your own is kept, on the trigger and as the name of
 * the panel.
 *
 * This is a thin wrapper over the underlying library's trigger and exists so the package owns
 * its own surface.
 */
export function MenuTrigger({ asChild, children, ...consumer }: MenuTriggerProps) {
    const ids = useContext(RootTriggerId);
    const rest = withoutState(consumer, TRIGGER_STATE);
    let id = ownId(rest.id);
    let child = children;
    if (asChild && isValidElement(children)) {
        const element = children as ReactElement<Record<string, unknown>>;
        const props = withoutState(element.props, TRIGGER_STATE);
        id = ownId(props.id) ?? id;
        // A new element rather than a clone: a clone cannot take a prop away.
        child = createElement(element.type, withKey(props, element.key));
    }
    useClaim(ids?.claim, id);
    // A panel drawn as a dialog (`menuContext.ts`) is announced as one.
    const popup =
        useContext(PanelDialog) === undefined ? {} : { 'aria-haspopup': 'dialog' as const };

    return (
        <MenuPrimitive.Trigger {...rest} {...popup} asChild={asChild}>
            {child}
        </MenuPrimitive.Trigger>
    );
}
