import type { MouseEvent } from 'react';

/**
 * What a link family hands a primary press to, so an application can route it. The press is
 * cancelled by the caller, which then routes. React-only: the Vue families hand their link to the
 * application's registered `RouterLink` instead.
 */
export type LinkNavigate = (to: string, event: MouseEvent<HTMLAnchorElement>) => void;

/**
 * The press a link follows in place: the primary button, no modifier asking for elsewhere, and
 * no `target` naming another browsing context. A link given `target="_blank"` (or any target but
 * `_self`) is left to the browser, as the Vue row's router link leaves it.
 *
 * Private to the package: it is in no barrel and no `exports` entry.
 */
export function followsInPlace(event: MouseEvent<HTMLElement>): boolean {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return false;
    }
    const target = event.currentTarget.getAttribute('target');
    return target === null || target === '' || target.toLowerCase() === '_self';
}

/**
 * True for a path inside the application: one leading `/` and not two, which would name another
 * host. Only such a path is a router's to follow.
 */
export function isInAppPath(href: string): boolean {
    return href.startsWith('/') && !href.startsWith('//');
}

/**
 * The press on an anchor whose destination is data that the application may route: one that
 * `followsInPlace`, on an anchor with no `download` attribute, to an in-app path. A part calls
 * `onNavigate(href, event)` only when this is true and nothing prevented the event's default; the
 * consumer's `onNavigate` cancels the event and routes. Anything else (an absolute address, a new
 * tab, a download, a modified press) is the browser's. This is the one function a later
 * package-wide door replaces.
 *
 * Private to the package: it is in no barrel and no `exports` entry.
 */
export function routesInApp(event: MouseEvent<HTMLElement>, href: string): boolean {
    return (
        followsInPlace(event) && !event.currentTarget.hasAttribute('download') && isInAppPath(href)
    );
}
