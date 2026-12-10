import type { ComponentPropsWithRef, ReactNode } from 'react';
import type { LinkNavigate } from '../../lib/linkPress';
import { hasContent, nodeOr } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button';
import { MenuContent, MenuRoot, MenuTrigger } from '../menu';
import { DropdownItems } from './DropdownItems';
import type { DropdownItem } from './dropdownItem';

export type DropdownProps = Omit<ComponentPropsWithRef<'button'>, 'children' | 'type'> & {
    /**
     * What the panel holds, in order: actions, links, separators, headings, radio lists, tickable
     * rows and sub-menus.
     */
    items: DropdownItem[];
    /** Accessible name of a trigger with no text of its own. */
    label?: string;
    /** Where the panel sits against the trigger. Forwarded to the panel. */
    side?: 'top' | 'right' | 'bottom' | 'left';
    /** How the panel lines up with the trigger along that side. Forwarded to the panel. */
    align?: 'start' | 'center' | 'end';
    /** Whether the panel is open. Give it and the caller owns it; leave it out and the dropdown keeps its own. */
    open?: boolean;
    /** Whether the panel starts open while the dropdown keeps its own state. */
    defaultOpen?: boolean;
    /** Called with what the user asked for, whether or not the dropdown is controlled. */
    onOpenChange?: (open: boolean) => void;
    /** Classes for the panel. `className` itself lands on the trigger. */
    panelClass?: string;
    /**
     * Called for a plain primary press on a `link` row with an in-app path (one leading `/`), no
     * `download` and no `target` but `_self`; cancel the event and route. A press it cancels
     * closes the panel, or asks a controlled parent to. Not given, every link row is a plain
     * anchor unless the application gives a link door (`LinkDoorProvider`), which this
     * overrides. React-only.
     */
    onNavigate?: LinkNavigate;
    /** The trigger's content, or a function of `{ open }` that returns it. A plain `Button` when absent. */
    trigger?: ReactNode | ((state: { open: boolean }) => ReactNode);
};

/**
 * A dropdown menu written as data: a trigger, a panel, and `items` that say what is in it
 * (actions with an optional hint and danger ink, separators, headings that wrap their rows,
 * radio lists, tickable rows and nested sub-menus). The common menu is an array and nothing
 * else, and the callbacks live inside the items, in the shape `RowActions` already uses.
 *
 * IT COMPOSES `../menu` AND NOTHING PRIVATE. Every part it draws, and the two look strings for
 * the hint and the heading, are the ones the menu family publishes, so the page a consumer
 * would build by hand from those parts is this component without the loop. That is the point of
 * the family: it is the proof that the published parts are enough. The only other import is the
 * `Button` of the default trigger.
 *
 * WHAT AN ITEMS ARRAY CANNOT EXPRESS is a row whose content is not a string: a swatch beside
 * the label, an avatar, a hint that is a keyboard-shortcut component. Labels and hints are
 * text. A menu with such a row composes the `menu/` parts directly (`MenuRoot`, `MenuItem`, ...)
 * and puts what it likes inside the row; the two are not mixed.
 *
 * The trigger is a plain outline `Button` named by `label` unless `trigger` supplies its
 * content (a node, or a function of `{ open }`), in which case `label` becomes the button's
 * accessible name (an icon-only trigger has no text of its own). A `trigger` that holds nothing
 * (`null`, `false`, an empty string) is no `trigger`. The panel takes `side` and `align`
 * (defaults are `MenuContent`'s: below, aligned to the end) and `panelClass`, which reaches the
 * panel and replaces its `min-w-*` floor. Sub-panels take no alignment: `MenuSubContent` offers
 * none.
 *
 * Attributes (`id`, `aria-*`, `data-*`) and `className` land on the trigger, and a consumer's
 * `aria-label` beats the one the `trigger` case sets. The one exception is `type`, which is
 * always `button`: a trigger that submitted a form would be a defect. The trigger's own state
 * attributes (`aria-haspopup`, `aria-expanded`, `aria-controls`, `data-state`) come from the menu
 * engine, and `MenuTrigger` drops a consumer's value for them. The panel is reached by
 * `panelClass`, never by `className`.
 *
 * OPEN STATE. Controlled when `open` is given: the panel follows it and `onOpenChange` says
 * what the user asked for. With no `open`, the component holds its own (`defaultOpen` sets where
 * it starts), and still calls `onOpenChange`.
 *
 * THE TRIGGER OPENS ON THE POINTER GOING DOWN, not on the click that follows it, and on Enter,
 * Space and ArrowDown: that is how the menu engine this package is built on opens a menu, and
 * the Vue family's trigger opens on the click. A bare click opens nothing.
 *
 * TICKABLE ROWS KEEP THE PANEL OPEN. A `check` row flips and leaves the panel where it is, so
 * several can be ticked in a row; the item's `closeOnSelect` brings back the close-on-choice a
 * menu row otherwise has. A `radio` row closes the panel, as picking one option should.
 *
 * LINK ROWS. A `link` item is a menu row over a real anchor (see `DropdownItem`), so a modified
 * or middle press, "open in new tab" and "copy link" are the browser's. A plain press on an in-app
 * path goes to `onNavigate`.
 *
 * DISABLED AND EMPTY. A disabled item emits nothing, by the pointer or by a key. An empty
 * `items` list draws a live trigger that opens a panel with no row in it; nothing is hidden,
 * disabled or thrown. A `heading` with no rows draws its label over nothing, as written.
 */
export function Dropdown({
    items,
    label,
    side,
    align,
    open,
    defaultOpen,
    onOpenChange,
    panelClass,
    trigger,
    onNavigate,
    'aria-label': ariaLabel,
    ...rest
}: DropdownProps) {
    const supplied = typeof trigger === 'function' || hasContent(trigger);
    // Held here so a routed link row can close the panel: the engine skips its own select on a
    // click `onNavigate` cancelled. A controlled dropdown is asked to close instead.
    const [shown, setShown] = useControllableState<boolean>({
        value: open,
        defaultValue: defaultOpen ?? false,
        onChange: onOpenChange,
    });

    return (
        <MenuRoot open={shown} onOpenChange={setShown}>
            {({ open: isOpen }) => (
                <>
                    <MenuTrigger asChild>
                        <Button
                            variant="outline"
                            aria-label={ariaLabel ?? (supplied ? label : undefined)}
                            {...rest}
                            type="button"
                        >
                            {nodeOr(
                                typeof trigger === 'function' ? trigger({ open: isOpen }) : trigger,
                                label,
                            )}
                        </Button>
                    </MenuTrigger>
                    <MenuContent side={side} align={align} className={panelClass}>
                        <DropdownItems
                            items={items}
                            onNavigate={onNavigate}
                            close={() => setShown(false)}
                        />
                    </MenuContent>
                </>
            )}
        </MenuRoot>
    );
}
