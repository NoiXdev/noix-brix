import {
    anchorAttributes,
    planLink,
    type LinkAnchorOptions,
    type LinkTarget,
} from '@noix-dev/brix-core';
import type { ElementType, MouseEvent } from 'react';
import { useProvidedLinkDoor } from '../linkDoor';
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

/**
 * The door a link family draws its links through: the application's `LinkDoorProvider`, else a
 * plain anchor. Call it in render; it returns the function a part calls with each destination,
 * which returns `null` where no link can be drawn (no destination, or a route object with no way
 * to an address), and the part then draws what it draws without one. The rules are core's
 * `planLink`; a family's `onNavigate` overrides the door for a string destination.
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
            return { as: door!.component!, props: { [door!.prop ?? 'to']: to }, follow: none };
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
