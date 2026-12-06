import { useContext, type ComponentPropsWithRef } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { menuPanelClass } from './menuClasses';
import {
    PANEL_ALIASES,
    PANEL_STATE,
    SubTriggerId,
    withoutChildState,
    withoutState,
} from './menuContext';

export type MenuSubContentProps = ComponentPropsWithRef<typeof MenuPrimitive.SubContent>;

/**
 * The panel of a sub-menu, inside a `MenuSub` and after its `MenuSubTrigger`. It carries the same
 * look, the same height cap, the same layer and the same `min-w-*` floor as `MenuContent`, and a
 * `className` replaces the floor the same way.
 *
 * It takes no `side` and no `align`: a sub-panel goes beside its trigger, towards the reading
 * direction, with its top at the trigger's. `sideOffset` is the library's 0, so the panel sits
 * against its trigger rather than across a gap the pointer has to cross.
 *
 * It is portalled to the body like the root panel, beside the panel that holds its trigger and
 * not inside it. A press inside it is still inside the menu, because the library decides that by
 * the component tree, which a portal does not change; and ArrowLeft closes only the level it is
 * pressed in. `role`, `id`, `aria-labelledby`, `data-state`, `data-side` and `data-align` are
 * the library's, on the props and on an `asChild` child; the panel is named by its sub-trigger.
 */
export function MenuSubContent({
    className,
    style,
    forceMount,
    asChild,
    children,
    ...consumer
}: MenuSubContentProps) {
    const ids = useContext(SubTriggerId);
    const rest = withoutState(consumer, PANEL_STATE);
    const named = ids?.claimed === undefined ? {} : { 'aria-labelledby': ids.claimed };

    return (
        <MenuPrimitive.Portal forceMount={forceMount}>
            <MenuPrimitive.SubContent
                {...rest}
                {...named}
                forceMount={forceMount}
                asChild={asChild}
                data-slot="menu-sub-content"
                style={{ ...PANEL_ALIASES, ...style }}
                className={cn(menuPanelClass, className)}
            >
                {withoutChildState(asChild, children, PANEL_STATE)}
            </MenuPrimitive.SubContent>
        </MenuPrimitive.Portal>
    );
}
