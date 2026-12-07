import { useMemo, useState, type ComponentProps, type ReactNode } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { useControllableState } from '../../lib/useControllableState';
import { RootTriggerId } from './menuContext';

export type MenuRootProps = Omit<
    ComponentProps<typeof MenuPrimitive.Root>,
    'children' | 'open' | 'defaultOpen' | 'onOpenChange'
> & {
    /** Whether the menu is open. Give it and the caller owns it; leave it out and the menu keeps its own. */
    open?: boolean;
    /** Whether the menu starts open while it keeps its own state. */
    defaultOpen?: boolean;
    /** Called with what the user asked for, whether or not the menu is controlled. */
    onOpenChange?: (open: boolean) => void;
    /** The trigger and the panel, or a function of `{ open }` that returns them. */
    children?: ReactNode | ((state: { open: boolean }) => ReactNode);
};

/**
 * The root of a dropdown menu: it owns the open state and nothing else, and draws nothing.
 * Compose a `MenuTrigger` and a `MenuContent` inside it. `open`, `defaultOpen` and
 * `onOpenChange` drive it from outside, and `children` may be a function of `{ open }`. `modal`
 * (default `true`) decides whether the page behind the open menu is inert, and `dir` the reading
 * direction the arrow keys follow.
 *
 * This is a thin wrapper over the underlying library's root and exists so the package owns its
 * own surface: a consumer imports the whole menu from here and reads this documentation, not
 * the library's. It adds no styling and no behaviour of its own; it also keeps the trigger's id
 * for the panel's name (`menuContext.ts` says why).
 */
export function MenuRoot({ open, defaultOpen, onOpenChange, children, ...rest }: MenuRootProps) {
    const [isOpen, setOpen] = useControllableState<boolean>({
        value: open,
        defaultValue: defaultOpen ?? false,
        onChange: onOpenChange,
    });
    const [claimed, claim] = useState<string | undefined>(undefined);
    const ids = useMemo(() => ({ claimed, claim }), [claimed]);

    return (
        <MenuPrimitive.Root {...rest} open={isOpen} onOpenChange={setOpen}>
            <RootTriggerId.Provider value={ids}>
                {typeof children === 'function' ? children({ open: isOpen }) : children}
            </RootTriggerId.Provider>
        </MenuPrimitive.Root>
    );
}
