import type { PortalTarget } from '@noix-dev/brix-core';
import { createContext, useContext, type Context, type ReactElement, type ReactNode } from 'react';

export type { PortalTarget } from '@noix-dev/brix-core';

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
 */
export function PortalTargetProvider({
    target,
    children,
}: {
    target?: PortalTarget;
    children: ReactNode;
}): ReactElement {
    return <PortalTargetContext value={target}>{children}</PortalTargetContext>;
}

/**
 * The target an ancestor provided, or `undefined`. Private to the package: the parts read it
 * through `lib/portalTarget.ts`.
 */
export function useProvidedPortalTarget(): PortalTarget | undefined {
    return useContext(PortalTargetContext);
}
