import {
    registerRotatedTarget,
    wrapPositioningPlatform,
    type PortalRotation,
    type PortalTarget,
} from '@noix-dev/brix-core';
import {
    inject,
    onBeforeUnmount,
    onMounted,
    provide,
    toValue,
    type InjectionKey,
    type MaybeRefOrGetter,
    type Plugin,
} from 'vue';

export type { PortalRotation, PortalTarget } from '@noix-dev/brix-core';

/** What a portal target says about itself beside where it is. */
export interface PortalTargetOptions {
    /**
     * How far the target is turned against the screen, clockwise: `90` when an ancestor carries
     * `transform: rotate(90deg)`, as a screen mounted in portrait does. A panel anchored inside a
     * turned target (the popover panel and the pickers on it, the select list, the menus, the
     * context menu, the tooltip) is then placed beside its anchor as the target sees it, and the
     * combobox, which draws its list in place, turns with its field; without it the panel is placed
     * as though the target were not turned, far from its anchor. Read only with a selector or an
     * element: in place (`null`) or on `document.body` there is no element that names the turned
     * frame. A ref or a getter is followed. Unset, nothing is mapped and the positioning is the
     * engines' own. See core's `registerRotatedTarget` for what is mapped and what is not.
     */
    rotation?: MaybeRefOrGetter<PortalRotation | undefined>;
}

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

/**
 * The key the provided target's rotation is provided under, beside the target's own and from the
 * same registry for the same reason. A part reads it to choose a positioning the turn can map: the
 * select list opens under its trigger rather than over it (`popper`, not `item-aligned`).
 */
const PORTAL_ROTATION_KEY: InjectionKey<() => PortalRotation | undefined> = Symbol.for(
    'noix.brix.portal-rotation',
);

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
 *
 * `options.rotation` says the target is turned (`PortalTargetOptions`); it is registered while
 * the calling component is mounted.
 */
export function providePortalTarget(
    target: MaybeRefOrGetter<PortalTarget | undefined>,
    options: PortalTargetOptions = {},
): void {
    provide(PORTAL_TARGET_KEY, reader(target));
    const { rotation } = options;
    provide(PORTAL_ROTATION_KEY, () => toValue(rotation));
    if (rotation === undefined) return;
    // The platform is wrapped now, before a panel open from the start takes its copy of it; the
    // target is registered once the component is in a browser, so a server render keeps nothing.
    if (typeof window !== 'undefined') wrapPositioningPlatform();
    let unregister: (() => void) | undefined;
    onMounted(() => {
        unregister = registerRotatedTarget(reader(target), () => toValue(rotation));
    });
    onBeforeUnmount(() => unregister?.());
}

/**
 * A Vue plugin that sets where every overlay of the application is drawn:
 * `app.use(createPortalTarget('#workshop-frame'))`. This is the form for a place with no component
 * setup to call `providePortalTarget` in, such as a framework's plugin file. Nothing here touches
 * `window` or `document`, so it installs on a server-rendered application too; give a selector
 * there, because no element exists while the server renders (Vue's `Teleport` resolves an
 * element only in the browser). Unset, every overlay goes to `document.body`, as before the
 * target existed. See `providePortalTarget` for what reads it and for a ref as the target.
 *
 * `options.rotation` says the target is turned, for a screen mounted in portrait:
 * `app.use(createPortalTarget('#kiosk-frame', { rotation: 90 }))` (`PortalTargetOptions`). It is
 * registered in a browser only, and taken back when the application unmounts.
 */
export function createPortalTarget(
    target: MaybeRefOrGetter<PortalTarget | undefined>,
    options: PortalTargetOptions = {},
): Plugin {
    return {
        install(app) {
            app.provide(PORTAL_TARGET_KEY, reader(target));
            const { rotation } = options;
            app.provide(PORTAL_ROTATION_KEY, () => toValue(rotation));
            // A server render installs the plugin too, and must keep no entry for the request.
            if (rotation === undefined || typeof window === 'undefined') return;
            app.onUnmount(registerRotatedTarget(reader(target), () => toValue(rotation)));
        },
    };
}

/**
 * A getter for the portal target the nearest `providePortalTarget` above names, else the
 * application's (`createPortalTarget`): a selector, an element or `null` (in place), and
 * `undefined` where none names one, so overlays go to `document.body`. For a layer of the
 * application's own that has to go where brix's overlays go, or that hands the target on. Call it
 * in `setup` and the getter while rendering or in a `computed`, so that a target given as a ref is
 * followed. Only the nearest provider is read: one whose target is `undefined` says `undefined`,
 * whatever a provider above it names. A component that provides a target itself reads the one
 * above it.
 */
export function usePortalTarget(): () => PortalTarget | undefined {
    return inject(PORTAL_TARGET_KEY, () => undefined);
}

/**
 * The rotation provided beside the target, read when called, or `undefined`. Private to the
 * package: the parts read it through `lib/portalTarget.ts`.
 */
export function injectPortalRotation(): () => PortalRotation | undefined {
    return inject(PORTAL_ROTATION_KEY, () => undefined);
}
