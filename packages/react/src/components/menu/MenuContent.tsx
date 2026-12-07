import { useContext, type ComponentPropsWithRef } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { portalBoundaryProps } from '../../lib/portalBoundary';
import { menuPanelClass } from './menuClasses';
import {
    PANEL_ALIASES,
    PANEL_STATE,
    RootTriggerId,
    withoutChildState,
    withoutState,
} from './menuContext';

export type MenuContentProps = ComponentPropsWithRef<typeof MenuPrimitive.Content>;

/**
 * The panel of a dropdown menu, with the portal that draws it. Composes inside a `MenuRoot`,
 * after its `MenuTrigger`.
 *
 * The portal has no container, so the panel lands under `document.body`, which is also the only
 * place the playground's contrast walk can see it. It aligns to the end of its trigger and sits
 * four pixels off it; both are defaults a family can pass over (`align`, `sideOffset`), and
 * everything else the library's panel offers lands on it (`side`, `loop`, `collisionPadding`,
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
    forceMount,
    asChild,
    children,
    ...consumer
}: MenuContentProps) {
    const ids = useContext(RootTriggerId);
    const rest = withoutState(consumer, PANEL_STATE);
    const named = ids?.claimed === undefined ? {} : { 'aria-labelledby': ids.claimed };

    return (
        <MenuPrimitive.Portal forceMount={forceMount}>
            <MenuPrimitive.Content
                {...rest}
                {...portalBoundaryProps(rest)}
                {...named}
                forceMount={forceMount}
                asChild={asChild}
                align={align}
                sideOffset={sideOffset}
                data-slot="menu-content"
                style={{ ...PANEL_ALIASES, ...style }}
                className={cn(menuPanelClass, className)}
            >
                {withoutChildState(asChild, children, PANEL_STATE)}
            </MenuPrimitive.Content>
        </MenuPrimitive.Portal>
    );
}
