import type { LinkAddressProp, LinkTarget } from '@noix-dev/brix-core';
import { inject, markRaw, provide, type Component, type InjectionKey, type Plugin } from 'vue';

export type { LinkAddressProp, LinkTarget } from '@noix-dev/brix-core';

/**
 * How every part that draws a link reaches the application's router: the application's own link
 * component and the prop it takes the destination in, or, for a router with no link component, a
 * `navigate` function. Set once, at the root, with `createLinkDoor` or `provideLinkDoor`.
 *
 * `component` is drawn for every destination inside the application, a route object included,
 * and handed it in `prop` (`'to'` when left out). It must render one anchor and pass the class,
 * the attributes and the listeners it is given on to it, as Vue Router's `RouterLink` and
 * Inertia's `Link` do: the part's look, its `data-slot`, its `aria-current` and a consumer's own
 * listeners arrive that way. Without `component`, a destination is a plain anchor at `href(to)`
 * (the string itself where `href` is absent or gives nothing), and a plain primary press on it,
 * one the consumer's own handler did not cancel, is cancelled and handed to `navigate(to, event)`.
 *
 * An address outside the application (`https:`, `mailto:`, `tel:`, any scheme, `//host`), a link
 * with a `target` other than `_self` and a download are always plain anchors, door or not. A route
 * object with no component and no address from `href` draws no link: the part draws what it
 * draws without a destination. Whether a link is the current page stays the caller's (`current`),
 * and the part's is the only `aria-current` the anchor keeps: a component that writes its own
 * (a router whose link marks the active route itself) has it put back to the part's value, or
 * taken away where the part gave none, once the anchor is in the document. Any other attribute
 * such a component writes, an active class or a `data-status`, stays its own.
 */
export interface LinkDoor {
    /** The application's link component, drawn for every destination inside the application. */
    component?: Component;
    /** The prop `component` takes the destination in. `'to'` when left out. */
    prop?: LinkAddressProp;
    /**
     * The props `component` takes a destination as, in place of `{ [prop]: target }` (`prop` is
     * then not read). For a router link that takes a route object spread over its props, `props:
     * (t) => (typeof t === 'string' ? { to: t } : t)` hands `{ to: '/jobs', search: { … } }` to
     * it as `to` and `search`. It is called only for a destination drawn with `component`, so
     * never for a plain anchor (an outside address, a `target` other than `_self`, a download, a
     * door with no `component`) or for the registered `RouterLink`. What it returns lies under
     * what the part hands the link, key by key, with nothing concatenated or chained: of a key both
     * give, the part's wins. The part always gives the class, its listeners and its `data-slot`, so
     * a class or a listener `props` returns never reaches the link, and the part's `aria-current`
     * is the only one the anchor keeps (one `props` returns is dropped, also from a server's
     * markup). To give the link a class or a listener of its own, hand the door a component that
     * wraps the router's link and adds it.
     */
    props?: (target: LinkTarget) => Record<string, unknown>;
    /** Routes a plain press on a plain anchor, where there is no `component`. */
    navigate?: (to: LinkTarget, event: MouseEvent) => void;
    /** The address a plain anchor is given for a destination; a route object needs one. */
    href?: (to: LinkTarget) => string | null | undefined;
}

/**
 * The key the door is provided under. It comes from the global symbol registry for the reason the
 * label key does (ADR 0008): the application provides it from one copy of this package and a part
 * reads it in another wherever the dependency tree resolves two, and a module-level `Symbol()`
 * would give each copy its own key, so the parts would fall back to the registered `RouterLink`
 * with no error anywhere.
 *
 * Module-private: callers go through `createLinkDoor`, `provideLinkDoor` and the parts.
 */
const LINK_DOOR_KEY: InjectionKey<LinkDoor> = Symbol.for('noix.brix.link-door');

function held(door: LinkDoor): LinkDoor {
    // A component held in provided state is never made reactive, which Vue would warn about.
    return door.component === undefined
        ? { ...door }
        : { ...door, component: markRaw(door.component) };
}

/**
 * Sets the link door for everything below the calling component, in place of the application's.
 * See `LinkDoor`.
 */
export function provideLinkDoor(door: LinkDoor): void {
    provide(LINK_DOOR_KEY, held(door));
}

/**
 * A Vue plugin that sets the link door for the whole application: `app.use(createLinkDoor({
 * component: Link, prop: 'href' }))`. This is the form for a place with no component setup to call
 * `provideLinkDoor` in, such as a framework's plugin file. Nothing here touches `window` or
 * `document`, so it installs on a server-rendered application too. With no door at all, a part
 * draws the application's globally registered `RouterLink` where there is one, and a plain anchor
 * where there is not; with a door, no part looks `RouterLink` up.
 */
export function createLinkDoor(door: LinkDoor): Plugin {
    return {
        install(app) {
            app.provide(LINK_DOOR_KEY, held(door));
        },
    };
}

/**
 * The door an ancestor provided, or `null`. Private to the package: the parts read it through
 * `lib/routerLink.ts`.
 */
export function injectLinkDoor(): LinkDoor | null {
    return inject(LINK_DOOR_KEY, null);
}
