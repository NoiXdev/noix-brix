/**
 * A link's destination: a string (a path inside the application, or any address), or a route
 * object that only the application's own link component, or its `href` resolver, understands.
 */
export type LinkTarget = string | { readonly [key: string]: unknown };

/** The prop a link component takes its destination in: `to` (most routers) or `href`. */
export type LinkAddressProp = 'to' | 'href';

/** What a link needs beside its destination: another browsing context, or a file to save. */
export interface LinkAnchorOptions {
    /** The anchor's `target`. Any value but `_self` keeps the link away from a router. */
    target?: string;
    /** The anchor's `download`: `true` for the attribute with no value, a string for a file name. */
    download?: boolean | string;
}

/** What `planLink` needs to know of a link door: what it carries, and its address resolver. */
export interface LinkPlanDoor {
    /** The door carries a link component. */
    component: boolean;
    /** The door carries a `navigate` function. */
    navigate: boolean;
    /** The door's resolver from a destination to the address a plain anchor is given. */
    href?: (to: LinkTarget) => string | null | undefined;
}

/**
 * How a link is drawn: `component`, the door's link component handed the destination; `navigate`,
 * a plain anchor at `href` whose plain press is handed to the door's `navigate`; `anchor`, a plain
 * anchor at `href` that the browser follows.
 */
export type LinkPlan =
    { kind: 'component' } | { kind: 'navigate'; href: string } | { kind: 'anchor'; href: string };

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

function trimmed(value: string): string {
    // What a browser drops before it reads an address: leading controls and spaces, and a tab or a
    // line break anywhere.
    // eslint-disable-next-line no-control-regex
    return value.replace(/[\t\n\r]/g, '').replace(/^[\u0000- ]+/, '');
}

/**
 * True for an address outside the application, which a router must not be handed: one with a
 * scheme (`https:`, `mailto:`, `tel:`, `blob:`, any other) or a protocol-relative one (`//host`,
 * and `\\host` and `/\host`, which a browser reads as `//host`). A path, a query or a fragment is
 * the application's own.
 */
export function isExternalHref(href: string): boolean {
    const value = trimmed(href);
    return SCHEME.test(value) || /^[/\\][/\\]/.test(value);
}

/**
 * True for a path inside the application: one leading `/` and not two, which would name another
 * host. A destination that is data, such as a record's address in a menu row, is a router's to
 * follow only when it is such a path.
 */
export function isInAppPath(href: string): boolean {
    return href.startsWith('/') && !href.startsWith('//');
}

/** True when a link follows in place: no `target` but `_self`, and no `download`. */
export function staysInPlace(options: LinkAnchorOptions): boolean {
    const { target, download } = options;
    const inPlace = target === undefined || target === '' || target.toLowerCase() === '_self';
    return inPlace && (download === undefined || download === false);
}

/**
 * The attributes of a plain anchor the browser follows: `href`, a `target` other than `_self`
 * with `rel="noopener"` for `_blank`, and `download` (empty for `true`).
 */
export function anchorAttributes(href: string, options: LinkAnchorOptions): Record<string, string> {
    const { target, download } = options;
    const bind: Record<string, string> = { href };
    if (target !== undefined && target !== '' && target.toLowerCase() !== '_self') {
        bind.target = target;
        if (target.toLowerCase() === '_blank') bind.rel = 'noopener';
    }
    if (download !== undefined && download !== false) {
        bind.download = download === true ? '' : download;
    }
    return bind;
}

/**
 * How a part draws a link to `to` through `door` (`null`: no door), or `null` for no link, in
 * which case the part draws what it draws without a destination.
 *
 * A string that leaves the application (`isExternalHref`), or a link with a `target` other than
 * `_self` or a `download`, is always a plain anchor, door or not; with `pathOnly` (a destination
 * that is data) so is any string that is not `isInAppPath`. Any other string goes to the door's
 * component, else to `navigate` at the address `href` gives it (the string itself where `href` is
 * absent or gives nothing), else to a plain anchor at that address; with no door it is a plain
 * anchor at itself. An object goes to the door's component, else to `navigate` or a plain anchor
 * at the address `href` gives it; with no door, or no address, it draws no link. An object that
 * leaves in place is a plain anchor at that address, else the component's, else no link.
 */
export function planLink(
    to: LinkTarget | null | undefined,
    door: LinkPlanDoor | null,
    options: LinkAnchorOptions & { pathOnly?: boolean } = {},
): LinkPlan | null {
    if (to === null || to === undefined || to === '') return null;
    const inPlace = staysInPlace(options);
    if (typeof to === 'string') {
        const routable =
            door !== null &&
            inPlace &&
            !isExternalHref(to) &&
            (options.pathOnly !== true || isInAppPath(to));
        if (!routable) return { kind: 'anchor', href: to };
        if (door.component) return { kind: 'component' };
        const href = door.href?.(to) || to;
        return door.navigate ? { kind: 'navigate', href } : { kind: 'anchor', href };
    }
    if (typeof to !== 'object' || door === null) return null;
    const href = door.href?.(to) || null;
    if (!inPlace) {
        if (href !== null) return { kind: 'anchor', href };
        return door.component ? { kind: 'component' } : null;
    }
    if (door.component) return { kind: 'component' };
    if (href === null) return null;
    return door.navigate ? { kind: 'navigate', href } : { kind: 'anchor', href };
}

function stable(value: unknown): string {
    if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
    if (value !== null && typeof value === 'object') {
        const record = value as Record<string, unknown>;
        return `{${Object.keys(record)
            .sort()
            .map((key) => `${JSON.stringify(key)}:${stable(record[key])}`)
            .join(',')}}`;
    }
    return JSON.stringify(value) ?? String(value);
}

/**
 * A string that stands for a destination, for a key or a comparison: a string as it is, an object
 * by its content with its keys in order, and `''` for none.
 */
export function linkKey(to: LinkTarget | null | undefined): string {
    if (to === null || to === undefined) return '';
    return typeof to === 'string' ? to : stable(to);
}
