import { useContext, type ComponentPropsWithRef } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { portalBoundaryProps } from '../../lib/portalBoundary';
import { menuPanelClass } from './menuClasses';
import {
    PANEL_ALIASES,
    PANEL_STATE,
    SubTriggerId,
    withoutChildState,
    withoutState,
} from './menuContext';

/** What crosses the sub-panel's boundary: the blur the menu panel's typeahead reset reads. */
const SUB_PANEL_CROSSING = ['onFocus', 'onBlur'] as const;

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
 *
 * Its events stop at the sub-panel (`lib/portalBoundary.ts`, ADR 0024), **except focus and
 * blur**. The library clears the menu's typeahead when a node outside the menu panel loses focus,
 * which it hears from a sub-row's blur reaching the menu panel along the component tree; so
 * `onFocus` and `onBlur` from a sub-panel still reach the menu panel, a handler given to it, and
 * an element inside it that wraps the `MenuSub`, and stop at the menu panel. Every other event
 * stops here.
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
                {...portalBoundaryProps(rest, SUB_PANEL_CROSSING)}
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
