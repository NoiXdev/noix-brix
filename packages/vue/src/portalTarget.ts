import type { PortalTarget } from '@noix-dev/brix-core';
import {
    inject,
    provide,
    toValue,
    type InjectionKey,
    type MaybeRefOrGetter,
    type Plugin,
} from 'vue';

export type { PortalTarget } from '@noix-dev/brix-core';

/**
 * The key the portal target is provided under. It comes from the global symbol registry for the
 * reason the label key and the link door's do (ADR 0008, ADR 0029): the application provides it
 * from one copy of this package and an overlay reads it in another wherever the dependency tree
 * resolves two, and a module-level `Symbol()` would give each copy its own key, so every overlay
 * would go back to `document.body` with no error anywhere.
 *
 * Module-private: callers go through `createPortalTarget`, `providePortalTarget` and the parts.
 */
const PORTAL_TARGET_KEY: InjectionKey<() => PortalTarget | undefined> =
    Symbol.for('noix.brix.portal-target');

function reader(
    target: MaybeRefOrGetter<PortalTarget | undefined>,
): () => PortalTarget | undefined {
    return () => toValue(target);
}

/**
 * Sets where every overlay below the calling component is drawn, in place of the application's:
 * a selector, an element, or `null` for in place (see `PortalTarget`). The dialog, the popover
 * panel and the pickers on it, the menus, the select list, the tooltip, the toast stack, the date
 * field's calendar, the navigation flyout, the blocking screen's overlay and the rich editor's
 * mention list all read it; the shells a consumer places (`Dialog`, `DialogSurface`,
 * `PopoverPanel`, `MenuContent`, `MenuSubContent`, `SelectContent`, `Tooltip`, `ToastHost`) take
 * a `portal-target` prop of their own that wins over it.
 *
 * `target` may be a ref or a getter, and the overlays follow it. **A template ref holds `null`
 * until its element mounts, and `null` means in place**: hand over `() => frame.value ??
 * undefined` instead, which leaves the overlays on `document.body` until the element is there,
 * or name the element by a selector. `undefined` is the default, `document.body`.
 */
export function providePortalTarget(target: MaybeRefOrGetter<PortalTarget | undefined>): void {
    provide(PORTAL_TARGET_KEY, reader(target));
}

/**
 * A Vue plugin that sets where every overlay of the application is drawn:
 * `app.use(createPortalTarget('#workshop-frame'))`. This is the form for a place with no component
 * setup to call `providePortalTarget` in, such as a framework's plugin file. Nothing here touches
 * `window` or `document`, so it installs on a server-rendered application too; give a selector
 * there, because no element exists while the server renders (Vue's `Teleport` resolves an
 * element only in the browser). Unset, every overlay goes to `document.body`, as before the
 * target existed. See `providePortalTarget` for what reads it and for a ref as the target.
 */
export function createPortalTarget(target: MaybeRefOrGetter<PortalTarget | undefined>): Plugin {
    return {
        install(app) {
            app.provide(PORTAL_TARGET_KEY, reader(target));
        },
    };
}

/**
 * The target an ancestor provided, read when called, or `undefined`. Private to the package: the
 * parts read it through `lib/portalTarget.ts`.
 */
export function injectPortalTarget(): () => PortalTarget | undefined {
    return inject(PORTAL_TARGET_KEY, () => undefined);
}
