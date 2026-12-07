import { useMemo, useState, type ReactNode } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { useControllableState } from '../../lib/useControllableState';
import { SubTriggerId } from './menuContext';

export interface MenuSubProps {
    /** Whether the sub-panel is open. Give it and the caller owns it. */
    open?: boolean;
    /** Whether the sub-panel starts open while the sub-menu keeps its own state. */
    defaultOpen?: boolean;
    /** Called with what the user asked for, whether or not the sub-menu is controlled. */
    onOpenChange?: (open: boolean) => void;
    /** The sub-trigger and the sub-panel, or a function of `{ open }` that returns them. */
    children?: ReactNode | ((state: { open: boolean }) => ReactNode);
}

/**
 * A sub-menu inside a `MenuContent`: it owns one sub-panel's open state and nothing else, and
 * draws nothing. Compose a `MenuSubTrigger` and a `MenuSubContent` inside it, in that order, and
 * nest another `MenuSub` inside that content for a further level. `open`, `defaultOpen` and
 * `onOpenChange` drive it from outside, and `children` may be a function of `{ open }`.
 *
 * Its open state is held by the menu around it, not only by itself: when that menu closes, every
 * sub-menu in it closes with it, and a sub-menu held from outside is told so through
 * `onOpenChange(false)`.
 *
 * This is a thin wrapper over the underlying library's sub-root and exists so the package owns
 * its own surface.
 */
export function MenuSub({ open, defaultOpen, onOpenChange, children }: MenuSubProps) {
    const [isOpen, setOpen] = useControllableState<boolean>({
        value: open,
        defaultValue: defaultOpen ?? false,
        onChange: onOpenChange,
    });
    const [claimed, claim] = useState<string | undefined>(undefined);
    const ids = useMemo(() => ({ claimed, claim }), [claimed]);

    return (
        <MenuPrimitive.Sub open={isOpen} onOpenChange={setOpen}>
            <SubTriggerId.Provider value={ids}>
                {typeof children === 'function' ? children({ open: isOpen }) : children}
            </SubTriggerId.Provider>
        </MenuPrimitive.Sub>
    );
}
