import { isInAppPath } from '@noix-dev/brix-core';
import type { MouseEvent } from 'react';

/**
 * What a link family hands a primary press to, so an application can route it. The press is
 * cancelled by the caller, which then routes. React-only, and an override: a family that is given
 * it routes a string destination through it rather than through the application's link door
 * (`LinkDoorProvider`), which both packages share.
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
 * The press on an anchor whose destination is data that the application may route: one that
 * `followsInPlace`, on an anchor with no `download` attribute, to an in-app path. A part calls
 * `onNavigate(href, event)` only when this is true and nothing prevented the event's default; the
 * consumer's `onNavigate` cancels the event and routes. Anything else (an absolute address, a new
 * tab, a download, a modified press) is the browser's. The link door (`lib/linkDoor.ts`) asks it
 * for a family's `onNavigate`; the door's own `navigate` takes the same rule from core's
 * `planLink`.
 *
 * Private to the package: it is in no barrel and no `exports` entry.
 */
export function routesInApp(event: MouseEvent<HTMLElement>, href: string): boolean {
    return (
        followsInPlace(event) && !event.currentTarget.hasAttribute('download') && isInAppPath(href)
    );
}
