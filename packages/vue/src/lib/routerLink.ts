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
