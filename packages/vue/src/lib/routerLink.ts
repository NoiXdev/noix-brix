import {
    anchorAttributes,
    planLink,
    type LinkAnchorOptions,
    type LinkPlanDoor,
    type LinkTarget,
} from '@noix-dev/brix-core';
import type { Component, VNode } from 'vue';
import {
    defineComponent,
    h,
    markRaw,
    mergeProps,
    onBeforeUnmount,
    resolveDynamicComponent,
} from 'vue';
import { injectLinkDoor, type LinkDoor } from '../linkDoor';

/** What a link is drawn with, the attributes that name its destination, and its own listener. */
export interface DrawnLink {
    /** The door's link component (or the registered `RouterLink`), or `'a'` for a plain anchor. */
    is: Component | 'a';
    /** The destination in the component's prop, or the anchor's `href`, `target`, `rel`, `download`. */
    bind: Record<string, unknown>;
    /**
     * The link's own listener: a click that hands a plain press to the door's `navigate`, present
     * only when the door routes this link that way. Bind it AFTER the consumer's listeners (with
     * `consumerFirst` where a consumer's reach the element), so that a consumer can veto it.
     */
    on: { onClick?: (event: Event) => void };
    /** True when `is` is a link component, which cancels the press it follows itself. */
    router: boolean;
}

/**
 * A plain press that follows a link in place: the primary button, no modifier, and no `target`
 * naming another browsing context on the element (a consumer's attribute included).
 */
function plainPress(event: Event): event is MouseEvent {
    if (!(event instanceof MouseEvent)) return false;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return false;
    }
    const element = event.currentTarget;
    const target = element instanceof Element ? element.getAttribute('target') : null;
    if (target !== null && target !== '' && target.toLowerCase() !== '_self') return false;
    return !(element instanceof Element && element.hasAttribute('download'));
}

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

const guarded = new WeakMap<object, Component>();

/**
 * The key a door's `props` result travels under from `useLinkDoor` to `guardCurrent`'s wrapper,
 * which lays it under everything else the part hands the link. Not a listener name (`on…`), so no
 * part treats it as one.
 */
export const ROUTE_PROPS = 'brixRouteProps';

/**
 * The door's link component, drawn so that the part's `aria-current` is the only one on the
 * anchor. A router whose link marks the active route itself writes `aria-current="page"` after
 * the attributes it is handed, by a match of its own (a prefix of the path, often), so the root
 * row, a back link or a crumb would be announced as the current page on every page beneath it.
 * The wrapper hands the component everything it is given and, once the anchor is in the
 * document, puts the part's value back (or takes the attribute away where the part gave none),
 * and keeps doing so with a `MutationObserver` on that one attribute, because the router's link
 * renders again on a route change of its own without the part rendering. Nothing runs while
 * rendering, so a server's markup carries the router's attribute until the page is mounted. Any
 * other attribute the component writes (a `data-status`, an active class) stays its own. One
 * wrapper per component, so the same component is always drawn as the same one. A door's `props`
 * result arrives under `ROUTE_PROPS` and is handed on beneath the part's own attributes.
 */
export function guardCurrent(component: Component): Component {
    let wrapped = guarded.get(component);
    if (wrapped !== undefined) return wrapped;
    wrapped = markRaw(
        defineComponent({
            name: 'DoorLink',
            inheritAttrs: false,
            props: { [ROUTE_PROPS]: { type: Object, default: undefined } },
            setup(props, { attrs, slots }) {
                let element: Element | null = null;
                let observer: MutationObserver | null = null;
                const wanted = () => ariaCurrentOf(attrs['aria-current']);
                const seat = (vnode: VNode) => {
                    const el = vnode.el instanceof Element ? vnode.el : null;
                    if (el !== element) {
                        observer?.disconnect();
                        observer = null;
                        element = el;
                        if (el !== null && typeof MutationObserver !== 'undefined') {
                            observer = new MutationObserver(() => {
                                if (element !== null) holdAriaCurrent(element, wanted());
                            });
                            observer.observe(el, {
                                attributes: true,
                                attributeFilter: ['aria-current'],
                            });
                        }
                    }
                    if (element !== null) holdAriaCurrent(element, wanted());
                };
                onBeforeUnmount(() => {
                    observer?.disconnect();
                    observer = null;
                    element = null;
                });
                // A door's `props` result goes under the part's attributes, key by key: a key both
                // give (a class, a `data-slot`, a listener) is the part's. Its `aria-current` is
                // dropped, so the part's is the only one, in a server's markup too.
                return () => {
                    const routed = props[ROUTE_PROPS] as Record<string, unknown> | undefined;
                    let given: Record<string, unknown> = attrs;
                    if (routed !== undefined) {
                        const rest = { ...routed };
                        delete rest['aria-current'];
                        given = { ...rest, ...attrs };
                    }
                    return h(
                        component,
                        mergeProps(given, { onVnodeMounted: seat, onVnodeUpdated: seat }),
                        slots,
                    );
                };
            },
        }),
    );
    guarded.set(component, wrapped);
    return wrapped;
}

/** The door the parts draw through: the provided one, else the registered `RouterLink`, else none. */
function resolveDoor(): { door: LinkDoor; plan: LinkPlanDoor } | null {
    const provided = injectLinkDoor();
    if (provided !== null) {
        return {
            door: provided,
            plan: {
                component: provided.component !== undefined,
                navigate: provided.navigate !== undefined,
                href: provided.href,
            },
        };
    }
    // No door: the application's globally registered `RouterLink`, as before the door existed.
    // An unregistered name resolves to the name STRING, which `<component :is>` would render as an
    // unknown `<routerlink>` element: no href, no keyboard behaviour. Hence the typeof guard.
    // `resolveDynamicComponent` is used over `resolveComponent` because it resolves the same name
    // without the "Failed to resolve component" warning. It is never called when a door is given.
    const routerLink = resolveDynamicComponent('RouterLink');
    if (typeof routerLink === 'string') return null;
    return {
        door: { component: routerLink as Component, prop: 'to' },
        plan: { component: true, navigate: false },
    };
}

/**
 * The door a link family draws its links through. Call it in setup: it reads the application's
 * link door (`provideLinkDoor`, `createLinkDoor`) once, and with none resolves the globally
 * registered `RouterLink` once, and returns the function a part calls with each destination. It
 * returns `null` where no link can be drawn (no destination, or a route object with no way to an
 * address), and the part then draws what it draws without one. The rules are core's `planLink`.
 * A link component is drawn through `guardCurrent`, so the part's `aria-current` is the anchor's.
 * This package must not import vue-router itself.
 *
 * Private to the package: it is in no barrel and no `exports` entry.
 */
export function useLinkDoor(): (
    to: LinkTarget | null | undefined,
    options?: LinkAnchorOptions & { pathOnly?: boolean },
) => DrawnLink | null {
    const resolved = resolveDoor();
    return (to, options = {}) => {
        const plan = planLink(to, resolved?.plan ?? null, options);
        if (plan === null) return null;
        if (plan.kind === 'component') {
            const door = resolved!.door;
            return {
                is: guardCurrent(door.component!),
                bind:
                    door.props === undefined
                        ? { [door.prop ?? 'to']: to }
                        : { [ROUTE_PROPS]: door.props(to!) },
                on: {},
                router: true,
            };
        }
        const bind = anchorAttributes(plan.href, options);
        if (plan.kind === 'anchor') return { is: 'a', bind, on: {}, router: false };
        const navigate = resolved!.door.navigate!;
        return {
            is: 'a',
            bind,
            on: {
                onClick: (event: Event) => {
                    if (!plainPress(event) || event.defaultPrevented) return;
                    event.preventDefault();
                    navigate(to!, event);
                },
            },
            router: false,
        };
    };
}

/**
 * A plain anchor to `href`, drawn without the door and never routed: for an address that is data
 * and has already passed core's `safeHref`.
 *
 * Private to the package: it is in no barrel and no `exports` entry.
 */
export function plainAnchor(href: string): DrawnLink {
    return { is: 'a', bind: { href }, on: {}, router: false };
}

/** What a link needs beside its destination: another browsing context, or a file to save. */
export type AnchorOptions = LinkAnchorOptions;

/**
 * The door for a link whose destination is data, which may be an in-app path, an absolute address,
 * a new-tab link or a download. Call it in setup, as `useLinkDoor`. Only an in-app path (one leading
 * `/`) with no `target` but `_self` and no `download` goes to the door; anything else is a plain
 * `a` with `href`, `target` and `download`, and `rel="noopener"` for `target="_blank"`.
 *
 * Private to the package: it is in no barrel and no `exports` entry.
 */
export function useAnchorDoor(): (href: string, options?: AnchorOptions) => DrawnLink {
    const linkDoor = useLinkDoor();
    return (href, options = {}) =>
        linkDoor(href, { ...options, pathOnly: true }) ?? {
            is: 'a',
            bind: { href },
            on: {},
            router: false,
        };
}

/**
 * The `target` and `download` a consumer put on a part's link through its attributes, read as
 * the door reads them: an empty `download` (the attribute with no value) is `true`.
 */
export function anchorOptionsOf(attrs: Record<string, unknown>): AnchorOptions {
    const target = typeof attrs.target === 'string' ? attrs.target : undefined;
    const raw = attrs.download;
    const download =
        raw === undefined || raw === null || raw === false
            ? undefined
            : raw === '' || raw === true
              ? true
              : String(raw);
    return { target, download };
}
