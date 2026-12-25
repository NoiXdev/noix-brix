import { currentLink, type LinkMatch, type LinkTarget } from './linkDoor';

/**
 * The `value` of the item of a link bar that is the current page at `path`, for the bar's
 * `modelValue` (`value` in React), or `undefined` for none. It is `currentLink` over the items'
 * destinations: the same segment-aware rule (`/customers/12` holds `/customers/12/jobs/3`, never
 * `/customers/120`; the query, the fragment and a trailing slash left out; the longest destination
 * wins, the earlier of two equal ones; the root and a route object match exactly only), with
 * `match` defaulting to `'prefix'` because a bar marks the section a page is in. An item with no
 * `to` is never current, and a disabled item is not skipped: leave it out of `items` to skip it.
 * Vue's `modelValue` is a required string, so a caller passes `?? ''` where none is current.
 */
export function currentLinkItem(
    items: ReadonlyArray<{ readonly value: string; readonly to?: LinkTarget | null }>,
    path: string,
    options: { match?: LinkMatch } = {},
): string | undefined {
    const targets: LinkTarget[] = [];
    for (const item of items) if (item.to !== undefined && item.to !== null) targets.push(item.to);
    const found = currentLink(targets, path, options.match ?? 'prefix');
    if (found === undefined) return undefined;
    return items.find((item) => item.to === found)?.value;
}
