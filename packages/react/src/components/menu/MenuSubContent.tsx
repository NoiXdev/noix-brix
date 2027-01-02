import type { PortalTarget } from '@noix-dev/brix-core';
import { useContext, type ComponentPropsWithRef } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { portalBoundaryProps } from '../../lib/portalBoundary';
import { drawPortal, usePortalPlace } from '../../lib/portalTarget';
import { menuPanelClass } from './menuClasses';
import {
    PANEL_ALIASES,
    PANEL_STATE,
    SubPanelHost,
    SubTriggerId,
    withoutChildState,
    withoutState,
} from './menuContext';

/** What crosses the sub-panel's boundary: the blur the menu panel's typeahead reset reads. */
const SUB_PANEL_CROSSING = ['onFocus', 'onBlur'] as const;

export type MenuSubContentProps = ComponentPropsWithRef<typeof MenuPrimitive.SubContent> & {
    /**
     * Where the sub-panel is drawn: a selector or an element moves it there. Unset or `null`, it
     * is drawn where the menu's own panel is, beside it and never inside it, whatever target that
     * panel took.
     */
    portalTarget?: PortalTarget;
};

/**
 * The panel of a sub-menu, inside a `MenuSub` and after its `MenuSubTrigger`. It carries the same
 * look, the same height cap, the same layer and the same `min-w-*` floor as `MenuContent`, and a
 * `className` replaces the floor the same way.
 *
 * It takes no `side` and no `align`: a sub-panel goes beside its trigger, towards the reading
 * direction, with its top at the trigger's. `sideOffset` is the library's 0, so the panel sits
 * against its trigger rather than across a gap the pointer has to cross. It keeps eight pixels to
 * every edge of the window, as the menu's own panel does (`collisionPadding`).
 *
 * It is portalled where the root panel is (`document.body`, the portal target, or beside a menu
 * drawn in place), beside the panel that holds its trigger and never inside it, so it is never
 * drawn in place itself. A press inside it is still inside the menu, because the library decides that by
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
    collisionPadding = 8,
    forceMount,
    asChild,
    children,
    portalTarget,
    ...consumer
}: MenuSubContentProps) {
    const ids = useContext(SubTriggerId);
    const rest = withoutState(consumer, PANEL_STATE);
    const named = ids?.claimed === undefined ? {} : { 'aria-labelledby': ids.claimed };
    const host = useContext(SubPanelHost);
    const chosen = usePortalPlace(portalTarget ?? undefined);
    // A target of its own wins; unset or `null`, beside the menu's panel, and the provided target
    // only outside a `MenuContent`.
    const place =
        portalTarget || host === null ? chosen : { kind: 'target' as const, container: host };

    const panel = (
        <MenuPrimitive.SubContent
            {...rest}
            {...portalBoundaryProps(rest, SUB_PANEL_CROSSING)}
            {...named}
            collisionPadding={collisionPadding}
            forceMount={forceMount}
            asChild={asChild}
            data-slot="menu-sub-content"
            style={{ ...PANEL_ALIASES, ...style }}
            className={cn(menuPanelClass, className)}
        >
            {withoutChildState(asChild, children, PANEL_STATE)}
        </MenuPrimitive.SubContent>
    );

    return drawPortal(place, panel, (container) => (
        <MenuPrimitive.Portal forceMount={forceMount} container={container}>
            {panel}
        </MenuPrimitive.Portal>
    ));
}
