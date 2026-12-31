import {
    registerRotatedTarget,
    wrapPositioningPlatform,
    type PortalRotation,
    type PortalTarget,
} from '@noix-dev/brix-core';
import {
    createContext,
    useContext,
    useLayoutEffect,
    type Context,
    type ReactElement,
    type ReactNode,
} from 'react';

export type { PortalRotation, PortalTarget } from '@noix-dev/brix-core';

/**
 * The context the portal target is provided through. It is created once and kept on
 * `globalThis` under a registry symbol for the reason the label context and the link door's are
 * (ADR 0008, ADR 0020, ADR 0029): if the dependency tree resolves two copies of this package, a
 * module-level `createContext()` would give each copy its own, and every overlay would go back to
 * `document.body` with no error anywhere.
 */
const PORTAL_TARGET_KEY = Symbol.for('noix.brix.portal-target.react');

const store = globalThis as unknown as Record<
    symbol,
    Context<PortalTarget | undefined> | undefined
>;
const PortalTargetContext: Context<PortalTarget | undefined> = (store[PORTAL_TARGET_KEY] ??=
    createContext<PortalTarget | undefined>(undefined));

/**
 * The rotation provided beside the target, on a context of its own kept the same way. A part reads
 * it to choose a positioning the turn can map: the select list opens under its trigger rather than
 * over it (`popper`, not `item-aligned`).
 */
const PORTAL_ROTATION_KEY = Symbol.for('noix.brix.portal-rotation.react');
const rotationStore = globalThis as unknown as Record<
    symbol,
    Context<PortalRotation | undefined> | undefined
>;
const PortalRotationContext: Context<PortalRotation | undefined> = (rotationStore[
    PORTAL_ROTATION_KEY
] ??= createContext<PortalRotation | undefined>(undefined));

/**
 * Sets where every overlay below it is drawn, the counterpart of the Vue package's
 * `createPortalTarget` plugin and `providePortalTarget`: `<PortalTargetProvider
 * target="#workshop-frame">`. `target` is a selector, an element, or `null` for in place (see
 * `PortalTarget`); left out, every overlay goes to `document.body`, as before the target existed.
 * Rendered once at the root of the tree it is the install-once form, and a provider further down
 * names a subtree's own. It touches no `window` or `document`, so it renders on a server too.
 *
 * The dialog, the popover panel and the pickers on it, the menus, the select list, the tooltip,
 * the toast stack, the date field's calendar, the navigation flyout, the row actions' cursor
 * anchor, the blocking screen's overlay and the rich editor's mention list all read it; the shells
 * a consumer places (`Dialog`, `DialogSurface`, `PopoverPanel`, `MenuContent`, `MenuSubContent`,
 * `SelectContent`, `Tooltip`, `ToastHost`) take a `portalTarget` prop of their own that wins over
 * it.
 *
 * **An element held in state is `null` until its ref fires, and `null` means in place**: pass
 * `target={frame ?? undefined}`, which leaves the overlays on `document.body` until the element
 * is there, or name it by a selector.
 *
 * `rotation` says how far the target is turned against the screen, clockwise: `90` when an ancestor
 * carries `transform: rotate(90deg)`, as a screen mounted in portrait does. A panel anchored inside
 * a turned target (the popover panel and the pickers on it, the select list, the menus, the context
 * menu, the tooltip) is then placed beside its anchor as the target sees it, and the combobox,
 * which draws its list in place, turns with its field. It is read only with a selector or an
 * element, and registered once the provider is on the page, so a server render keeps nothing.
 * Unset, nothing is mapped. See core's `registerRotatedTarget` for what is mapped and what is not.
 */
export function PortalTargetProvider({
    target,
    rotation,
    children,
}: {
    target?: PortalTarget;
    rotation?: PortalRotation;
    children: ReactNode;
}): ReactElement {
    // The platform is wrapped while rendering, before a panel open from the start takes its copy
    // of it, and the target is registered in a layout effect, which runs in the same commit as the
    // panel's own and before its positioning reads the registry; a server render runs neither.
    if (rotation !== undefined && typeof window !== 'undefined') wrapPositioningPlatform();
    useLayoutEffect(() => {
        if (rotation === undefined) return;
        return registerRotatedTarget(
            () => target,
            () => rotation,
        );
    }, [target, rotation]);
    return (
        <PortalTargetContext value={target}>
            <PortalRotationContext value={rotation}>{children}</PortalRotationContext>
        </PortalTargetContext>
    );
}

/**
 * The portal target the nearest `PortalTargetProvider` above names: a selector, an element or
 * `null` (in place), and `undefined` where none names one, so overlays go to `document.body`. For
 * a layer of the application's own that has to go where brix's overlays go, or that hands the
 * target on. Only the nearest provider is read: one without a `target` says `undefined`, whatever
 * a provider above it names.
 */
export function usePortalTarget(): PortalTarget | undefined {
    return useContext(PortalTargetContext);
}

/**
 * The rotation provided beside the target, or `undefined`. Private to the package: the parts read
 * it through `lib/portalTarget.ts`.
 */
export function useProvidedPortalRotation(): PortalRotation | undefined {
    return useContext(PortalRotationContext);
}
