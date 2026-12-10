/**
 * Whether a link row's `href` leaves the page's own site: an `http` or `https` address whose
 * origin is not the page's, read against the page's address at render time. A relative address,
 * another scheme (`mailto:`), a malformed address or a render with no `location` (a server)
 * reads as not leaving. Private to the family.
 */
export function leavesSite(href: string | undefined): boolean {
    if (href === undefined || typeof location === 'undefined') return false;
    try {
        const url = new URL(href, location.href);
        return (
            (url.protocol === 'http:' || url.protocol === 'https:') &&
            url.origin !== location.origin
        );
    } catch {
        return false;
    }
}

/** Whether a link row's `target` opens a new tab. */
export function opensNewTab(target: string | undefined): boolean {
    return target !== undefined && target.toLowerCase() === '_blank';
}
