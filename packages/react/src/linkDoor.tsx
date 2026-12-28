import type { LinkAddressProp, LinkTarget } from '@noix-dev/brix-core';
import {
    createContext,
    useContext,
    type Context,
    type ElementType,
    type MouseEvent,
    type ReactElement,
    type ReactNode,
} from 'react';

export type { LinkAddressProp, LinkTarget } from '@noix-dev/brix-core';

/**
 * How every part that draws a link reaches the application's router: the application's own link
 * component and the prop it takes the destination in, or, for a router with no link component, a
 * `navigate` function. Set once, at the root, with `LinkDoorProvider`.
 *
 * `component` is drawn for every destination inside the application, a route object included,
 * and handed it in `prop` (`'to'` when left out). It must render one anchor and pass `className`,
 * the other props, the ref and the event handlers it is given on to it, as React Router's `Link`
 * and Next's `Link` do: the part's look, its `data-slot`, its `aria-current` and a consumer's own
 * handlers arrive that way. Without `component`, a destination is a plain anchor at `href(to)`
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
 *
 * A family's own `onNavigate` is the override: given one, the family draws a string destination
 * as the plain anchor it always drew and hands its press to that `onNavigate`, whatever the door
 * says. It is typed for a string and never sees a route object, which goes to the door.
 */
export interface LinkDoor {
    /** The application's link component, drawn for every destination inside the application. */
    component?: ElementType;
    /** The prop `component` takes the destination in. `'to'` when left out. */
    prop?: LinkAddressProp;
    /**
     * The props `component` takes a destination as, in place of `{ [prop]: target }` (`prop` is
     * then not read). For a router link that takes a route object spread over its props, `props:
     * (t) => (typeof t === 'string' ? { to: t } : t)` hands `{ to: '/jobs', search: { … } }` to
     * it as `to` and `search`. It is called only for a destination drawn with `component`, so
     * never for a plain anchor (an outside address, a `target` other than `_self`, a download, a
     * door with no `component`, a string a family's `onNavigate` takes). What it returns lies
     * under what the part hands the link, key by key, with nothing concatenated or chained: of a
     * key both give, the part's wins. The part always gives `className`, its handlers and its
     * `data-slot`, so a `className` or a handler `props` returns never reaches the link, and the
     * part's `aria-current` is the only one the anchor keeps (one `props` returns is dropped). To
     * give the link a class or a handler of its own, hand the door a component that wraps the
     * router's link and adds it.
     */
    props?: (target: LinkTarget) => Record<string, unknown>;
    /** Routes a plain press on a plain anchor, where there is no `component`. */
    navigate?: (to: LinkTarget, event: MouseEvent<HTMLAnchorElement>) => void;
    /** The address a plain anchor is given for a destination; a route object needs one. */
    href?: (to: LinkTarget) => string | null | undefined;
}

/**
 * The context the door is provided through. It is created once and kept on `globalThis` under a
 * registry symbol for the reason the label context is (ADR 0008, ADR 0020): if the dependency tree
 * resolves two copies of this package, a module-level `createContext()` would give each copy its
 * own, and the parts would draw plain anchors with no error anywhere.
 */
const LINK_DOOR_KEY = Symbol.for('noix.brix.link-door.react');

const store = globalThis as unknown as Record<symbol, Context<LinkDoor | null> | undefined>;
const LinkDoorContext: Context<LinkDoor | null> = (store[LINK_DOOR_KEY] ??=
    createContext<LinkDoor | null>(null));

/**
 * Sets the link door for everything below it, the counterpart of the Vue package's
 * `createLinkDoor` plugin and `provideLinkDoor`: `<LinkDoorProvider door={{ component: Link, prop:
 * 'to' }}>`. Rendered once at the root of the tree, it is the install-once form; it touches no
 * `window` or `document`, so it renders on a server too. With no door, every part draws a plain
 * anchor and hands its press to the family's `onNavigate`, as before the door existed. Keep the
 * `door` object stable (a constant, or memoised): a new object renders every link again.
 */
export function LinkDoorProvider({
    door,
    children,
}: {
    door: LinkDoor;
    children: ReactNode;
}): ReactElement {
    return <LinkDoorContext value={door}>{children}</LinkDoorContext>;
}

/**
 * The door an ancestor provided, or `null`. Private to the package: the parts read it through
 * `lib/linkDoor.ts`.
 */
export function useProvidedLinkDoor(): LinkDoor | null {
    return useContext(LinkDoorContext);
}
