import type { PortalTarget } from '@noix-dev/brix-core';
import { useCallback, useContext, useState, type ComponentPropsWithRef, type Ref } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { boundaryFor, drawPortal, usePortalPlace } from '../../lib/portalTarget';
import { menuPanelClass } from './menuClasses';
import {
    PANEL_ALIASES,
    PANEL_STATE,
    RootTriggerId,
    PanelDialog,
    SubPanelHost,
    withoutChildState,
    withoutState,
} from './menuContext';

export type MenuContentProps = Omit<
    ComponentPropsWithRef<typeof MenuPrimitive.Content>,
    'role' | 'tabIndex' | 'dir' | 'id' | 'aria-labelledby' | 'aria-orientation'
> & {
    /**
     * Where the panel is drawn: a selector, an element, or `null` for in place, where it is
     * declared. Unset, the provided target (`PortalTargetProvider`), else `document.body`. A selector
     * is looked up once the tree is on the page; one that matches nothing draws nothing, with a
     * development warning. Inside a target the stacking layers rank the overlays against one another,
     * and against the rest of the page only if the target is not inside a lower stacking context; in
     * place, an ancestor with `overflow: hidden` clips it.
     */
    portalTarget?: PortalTarget;
};

/**
 * The panel of a dropdown menu, with the portal that draws it. Composes inside a `MenuRoot`,
 * after its `MenuTrigger`.
 *
 * With no portal target (`portalTarget`, or one provided) the panel lands under
 * `document.body`, which is also the only place the playground's contrast walk can see it; in
 * place (`null`) it is drawn where it is declared, and its events are not stopped there (no
 * portal, no boundary). It aligns to the end of its trigger and sits
 * four pixels off it, and keeps eight pixels to every edge of the window; all three are defaults a
 * family can pass over (`align`, `sideOffset`, `collisionPadding`), and
 * everything else the library's panel offers lands on it (`side`, `loop`,
 * `onEscapeKeyDown`, `onCloseAutoFocus` and the rest). `className` reaches the panel, and a
 * `min-w-*` replaces the default floor.
 *
 * `role`, `id`, `aria-labelledby`, `data-state`, `data-side` and `data-align` are the
 * library's: a consumer value for one of them is dropped, on the props and on an `asChild` child. The panel is named by its trigger.
 *
 * Its events stop at the panel (`lib/portalBoundary.ts`, ADR 0024): React hands an event along
 * the component tree, and a press or a key inside the portalled panel, or inside a sub-panel
 * under it, reaches no React handler above the menu, as the Vue family's teleported panel
 * reaches no listener above it. A handler given to the panel still runs, first, and the native
 * event goes on to `document`.
 *
 * It is one of the menu family's parts (`MenuRoot`, `MenuTrigger`, `MenuGroup`, `MenuLabel`,
 * `MenuRadioGroup`, the rows, and `MenuSub` with its own trigger and panel are the others),
 * exported from the package barrel.
 */
export function MenuContent({
    className,
    style,
    align = 'end',
    sideOffset = 4,
    collisionPadding = 8,
    forceMount,
    asChild,
    children,
    portalTarget,
    ref,
    ...consumer
}: MenuContentProps) {
    const ids = useContext(RootTriggerId);
    const rest = withoutState(consumer, PANEL_STATE);
    const named = ids?.claimed === undefined ? {} : { 'aria-labelledby': ids.claimed };
    const place = usePortalPlace(portalTarget);
    // A panel that holds a control that is not a row is a dialog named by the family that draws
    // it (`menuContext.ts`), with its rows in a menu of their own; the engine's keyboard stays here.
    // Its name is that one alone: the trigger's id, which names a menu panel, is taken off it.
    const dialogName = useContext(PanelDialog);
    const dialog =
        dialogName === undefined
            ? {}
            : {
                  role: 'dialog',
                  'aria-label': dialogName,
                  'aria-labelledby': undefined,
                  'aria-orientation': undefined,
              };

    // The sub-panels inside are drawn where this panel is, beside it (`SubPanelHost`): the element
    // that holds the engine's positioning wrapper around this panel.
    const [host, setHost] = useState<HTMLElement | null>(null);
    const panelRef = useCallback(
        (element: HTMLDivElement | null) => {
            const wrapper = element?.closest('[data-radix-popper-content-wrapper]') ?? element;
            setHost(wrapper?.parentElement ?? null);
            assignRef(ref, element);
        },
        [ref],
    );

    const panel = (
        <MenuPrimitive.Content
            {...rest}
            {...boundaryFor(place, rest)}
            ref={panelRef}
            {...named}
            {...dialog}
            forceMount={forceMount}
            asChild={asChild}
            align={align}
            sideOffset={sideOffset}
            collisionPadding={collisionPadding}
            data-slot="menu-content"
            style={{ ...PANEL_ALIASES, ...style }}
            className={cn(menuPanelClass, className)}
        >
            {withoutChildState(asChild, children, PANEL_STATE)}
        </MenuPrimitive.Content>
    );

    // The host goes around the portal, not inside it: the engine's portal and an `asChild` panel
    // each hand their one child a ref, which a context provider cannot take.
    return (
        <SubPanelHost value={host}>
            {drawPortal(place, panel, (container) => (
                <MenuPrimitive.Portal forceMount={forceMount} container={container}>
                    {panel}
                </MenuPrimitive.Portal>
            ))}
        </SubPanelHost>
    );
}

/** Hands `element` to a consumer's ref, whichever kind it is. */
function assignRef<T>(ref: Ref<T> | undefined, element: T | null): void {
    if (typeof ref === 'function') ref(element as T);
    else if (ref) (ref as { current: T | null }).current = element;
}
