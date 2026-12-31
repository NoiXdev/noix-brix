import {
    anchorAttributes,
    planLink,
    type LinkAnchorOptions,
    type LinkTarget,
} from '@noix-dev/brix-core';
import {
    createElement,
    useCallback,
    useRef,
    type ElementType,
    type MouseEvent,
    type Ref,
} from 'react';
import { useProvidedLinkDoor } from '../linkDoor';
import { useComposedRef } from './Slot';
import { followsInPlace, routesInApp, type LinkNavigate } from './linkPress';

/** What a link is drawn with, the props that name its destination, and its press. */
export interface DrawnLink {
    /** The door's link component, or `'a'` for a plain anchor. */
    as: ElementType;
    /** The destination in the component's prop, or the anchor's `href`, `target`, `rel`, `download`. */
    props: Record<string, unknown>;
    /**
     * The link's own press, for the part to call in its click handler AFTER the consumer's: hands
     * a plain press nobody cancelled to the family's `onNavigate` or the door's `navigate`, which
     * cancel it, and says whether it did. A link component routes its own press: `false` there.
     */
    follow: (event: MouseEvent<HTMLElement>) => boolean;
}

/** How the part reads its destination and which `onNavigate` overrides the door. */
export interface LinkDrawOptions extends LinkAnchorOptions {
    /**
     * The family's own `onNavigate`, the override: given, a string destination is the plain anchor
     * it always was and its press is handed here.
     */
    onNavigate?: LinkNavigate;
    /** A destination that is data: only an in-app path (`/…`) is routed, as `routesInApp` reads. */
    pathOnly?: boolean;
    /**
     * Leave the anchor's `target` and `download` to the part, which writes them itself: the drawn
     * props then carry the destination alone.
     */
    addressOnly?: boolean;
}

const none = (): boolean => false;

/** The `aria-current` a part handed its link, as the attribute it stands for (`null`: none). */
function ariaCurrentOf(value: unknown): string | null {
    return value === undefined || value === null ? null : String(value);
}

/** Puts `wanted` back on `element` where its link component wrote another `aria-current`. */
function holdAriaCurrent(element: Element, wanted: string | null): void {
    const have = element.getAttribute('aria-current');
    if (have === wanted) return;
    if (wanted === null) element.removeAttribute('aria-current');
    else element.setAttribute('aria-current', wanted);
}

/**
 * The key a door's `props` result travels under from `useLinkDoor` to `guardCurrent`'s wrapper,
 * which lays it under everything else the part hands the link and never passes the key itself on.
 */
export const ROUTE_PROPS = 'brixRouteProps';

const guarded = new WeakMap<object, ElementType>();
const guardedTags = new Map<string, ElementType>();

/**
 * The door's link component, drawn so that the part's `aria-current` is the only one on the
 * anchor. A router whose link marks the active route itself writes `aria-current="page"` after
 * the props it is handed, by a match of its own (a prefix of the path, often), so the root row,
 * a back link or a crumb would be announced as the current page on every page beneath it. The
 * wrapper hands the component everything it is given, the ref included, and, once the anchor is
 * in the document, puts the part's value back (or takes the attribute away where the part gave
 * none), and keeps doing so with a `MutationObserver` on that one attribute, because the router's
 * link renders again on a route change of its own without the part rendering. It needs the
 * component to pass the ref on to its anchor, as the door asks. A component that merges refs may
 * drop the cleanup this one returns, so the observer before is ended here as well. Any other
 * attribute the component writes (a `data-status`, an active class) stays its own. A door's `props` result arrives under
 * `ROUTE_PROPS` and is handed on beneath the part's own props.
 */
function guardCurrent(component: ElementType): ElementType {
    const cached =
        typeof component === 'string' ? guardedTags.get(component) : guarded.get(component);
    if (cached !== undefined) return cached;
    function DoorLink({
        ref: forwarded,
        'aria-current': ariaCurrent,
        [ROUTE_PROPS]: routed,
        ...given
    }: Record<string, unknown> & { ref?: Ref<HTMLElement> }) {
        // A door's `props` result goes under the part's props, key by key: a key both give (a
        // `className`, a `data-slot`, a handler) is the part's.
        const props =
            routed === undefined ? given : { ...(routed as Record<string, unknown>), ...given };
        const wanted = ariaCurrentOf(ariaCurrent);
        const observerRef = useRef<MutationObserver | null>(null);
        const hold = useCallback(
            (node: HTMLElement | null) => {
                // Two observers with different values would write over each other without end.
                observerRef.current?.disconnect();
                observerRef.current = null;
                if (node === null) return;
                holdAriaCurrent(node, wanted);
                if (typeof MutationObserver === 'undefined') return;
                const observer = new MutationObserver(() => holdAriaCurrent(node, wanted));
                observer.observe(node, { attributes: true, attributeFilter: ['aria-current'] });
                observerRef.current = observer;
                return () => observer.disconnect();
            },
            [wanted],
        );
        const seat = useComposedRef(forwarded, hold);
        return createElement(component, { ...props, 'aria-current': ariaCurrent, ref: seat });
    }
    if (typeof component === 'string') guardedTags.set(component, DoorLink);
    else guarded.set(component, DoorLink);
    return DoorLink;
}

/**
 * The door a link family draws its links through: the application's `LinkDoorProvider`, else a
 * plain anchor. Call it in render; it returns the function a part calls with each destination,
 * which returns `null` where no link can be drawn (no destination, or a route object with no way
 * to an address), and the part then draws what it draws without one. The rules are core's
 * `planLink`; a family's `onNavigate` overrides the door for a string destination. A link
 * component is drawn through `guardCurrent`, so the part's `aria-current` is the anchor's.
 *
 * Private to the package: it is in no barrel and no `exports` entry.
 */
export function useLinkDoor(): (
    to: LinkTarget | null | undefined,
    options?: LinkDrawOptions,
) => DrawnLink | null {
    const door = useProvidedLinkDoor();
    return (to, options = {}) => {
        const { onNavigate, pathOnly, addressOnly, ...anchor } = options;
        const address = (href: string): Record<string, unknown> =>
            addressOnly === true ? { href } : anchorAttributes(href, anchor);
        // The override, and the behaviour with no door: a string is a plain anchor, and a plain
        // press goes to `onNavigate`, read exactly as before the door existed.
        if (typeof to === 'string' && (onNavigate !== undefined || door === null)) {
            if (to === '') return null;
            return {
                as: 'a',
                props: address(to),
                follow:
                    onNavigate === undefined
                        ? none
                        : (event) => {
                              if (event.defaultPrevented) return false;
                              const routes =
                                  pathOnly === true
                                      ? routesInApp(event, to)
                                      : followsInPlace(event);
                              if (!routes) return false;
                              onNavigate(to, event as MouseEvent<HTMLAnchorElement>);
                              return true;
                          },
            };
        }
        const plan = planLink(
            to,
            door === null
                ? null
                : {
                      component: door.component !== undefined,
                      navigate: door.navigate !== undefined,
                      href: door.href,
                  },
            { ...anchor, pathOnly },
        );
        if (plan === null) return null;
        if (plan.kind === 'component') {
            return {
                as: guardCurrent(door!.component!),
                props:
                    door!.props === undefined
                        ? { [door!.prop ?? 'to']: to }
                        : { [ROUTE_PROPS]: door!.props(to!) },
                follow: none,
            };
        }
        if (plan.kind === 'anchor') return { as: 'a', props: address(plan.href), follow: none };
        const navigate = door!.navigate!;
        return {
            as: 'a',
            props: address(plan.href),
            follow: (event) => {
                if (event.defaultPrevented || !followsInPlace(event)) return false;
                if (event.currentTarget.hasAttribute('download')) return false;
                event.preventDefault();
                navigate(to!, event as MouseEvent<HTMLAnchorElement>);
                return true;
            },
        };
    };
}

/**
 * The `target` and `download` a consumer put on a part's link through its props, read as the door
 * reads them: an empty `download` (the attribute with no value) is `true`.
 */
export function anchorOptionsOf(props: {
    target?: unknown;
    download?: unknown;
}): LinkAnchorOptions {
    const target = typeof props.target === 'string' ? props.target : undefined;
    const raw = props.download;
    const download =
        raw === undefined || raw === null || raw === false
            ? undefined
            : raw === '' || raw === true
              ? true
              : String(raw);
    return { target, download };
}
