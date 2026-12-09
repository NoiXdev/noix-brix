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
