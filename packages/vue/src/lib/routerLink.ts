import type { Component } from 'vue';
import { resolveDynamicComponent } from 'vue';

/** What a link is drawn with and the one attribute that names its destination. */
export interface LinkDoor {
    /** The application's registered `RouterLink`, or `'a'` where there is none. */
    is: Component | 'a';
    /** `{ to }` for a `RouterLink`, `{ href: to }` for a plain anchor. */
    bind: Record<string, string>;
}

/**
 * The one door a link family reaches the application's router through. Call it in setup: it
 * resolves the globally registered `RouterLink` once and returns the function a row calls with
 * its destination. This package must not import vue-router itself.
 *
 * An unregistered name resolves to the name STRING, which `<component :is>` would render as an
 * unknown `<routerlink>` element: no href, no keyboard behaviour. Hence the typeof guard.
 * `resolveDynamicComponent` is used over `resolveComponent` because it resolves the same name
 * without the "Failed to resolve component" warning, which would otherwise print once per row
 * in an application with no router.
 *
 * Private to the package: it is in no barrel and no `exports` entry.
 */
export function useLinkDoor(): (to: string) => LinkDoor {
    const routerLink = resolveDynamicComponent('RouterLink');
    return (to): LinkDoor =>
        typeof routerLink === 'string'
            ? { is: 'a', bind: { href: to } }
            : { is: routerLink as Component, bind: { to } };
}

/** What a link needs beside its destination: another browsing context, or a file to save. */
export interface AnchorOptions {
    /** The anchor's `target`. Any value but `_self` keeps the link away from the router. */
    target?: string;
    /** The anchor's `download`: `true` for the attribute with no value, a string for a file name. */
    download?: boolean | string;
}

/**
 * True for a path inside the application: one leading `/` and not two, which would name another
 * host. Only such a path is a router's to follow.
 */
export function isInAppPath(href: string): boolean {
    return href.startsWith('/') && !href.startsWith('//');
}

/**
 * The door for a link whose destination is data, which may be an in-app path, an absolute address,
 * a new-tab link or a download. Call it in setup, as `useLinkDoor`. An in-app path with no `target`
 * but `_self` and no `download` goes to `useLinkDoor()` (the application's `RouterLink` where one is
 * registered); anything else is a plain `a` with `href`, `target` and `download`, and
 * `rel="noopener"` for `target="_blank"`, because a router link handed an absolute address or a
 * download would break it. This is the one function a later package-wide door replaces.
 *
 * Private to the package: it is in no barrel and no `exports` entry.
 */
export function useAnchorDoor(): (href: string, options?: AnchorOptions) => LinkDoor {
    const linkDoor = useLinkDoor();
    return (href, options = {}): LinkDoor => {
        const { target, download } = options;
        const inPlace = target === undefined || target === '' || target.toLowerCase() === '_self';
        const saves = download !== undefined && download !== false;
        if (inPlace && !saves && isInAppPath(href)) {
            return linkDoor(href);
        }
        const bind: Record<string, string> = { href };
        if (!inPlace && target !== undefined) {
            bind.target = target;
            if (target.toLowerCase() === '_blank') {
                bind.rel = 'noopener';
            }
        }
        if (saves) {
            bind.download = download === true ? '' : download;
        }
        return { is: 'a', bind };
    };
}
