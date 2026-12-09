/** One place in a pager's row of page buttons: a page, or an ellipsis for the pages left out. */
export type PageButton = { kind: 'page'; page: number } | { kind: 'gap'; key: 'start' | 'end' };

/** How many places the row keeps at most. */
const PLACES = 7;

/**
 * The places of a pager's row of numbered page buttons: seven at most. With seven pages or fewer
 * every page has one. Otherwise the first and the last page always do, the current page and one
 * on each side of it, and an ellipsis stands for the two or more pages left out between them;
 * near either end the five first (or last) pages are shown instead, so the row keeps seven places
 * wherever the reader is and no button moves under the pointer while they page through.
 *
 * A `current` outside `1..last` is read as the nearest end, and a `last` below 1 gives no places.
 * The two ellipses are told apart by their `key` (`'start'` before the current page, `'end'`
 * after it), so a framework can key them.
 */
export function pageButtons(current: number, last: number): readonly PageButton[] {
    if (!(last >= 1)) {
        return [];
    }
    const end = Math.floor(last);
    const at = Math.min(Math.max(1, Math.floor(current) || 1), end);
    const pages = (from: number, to: number): PageButton[] =>
        Array.from({ length: to - from + 1 }, (_, i) => ({ kind: 'page', page: from + i }));
    if (end <= PLACES) {
        return pages(1, end);
    }
    const start: PageButton = { kind: 'gap', key: 'start' };
    const gapEnd: PageButton = { kind: 'gap', key: 'end' };
    if (at <= 4) {
        return [...pages(1, 5), gapEnd, ...pages(end, end)];
    }
    if (at >= end - 3) {
        return [...pages(1, 1), start, ...pages(end - 4, end)];
    }
    return [...pages(1, 1), start, ...pages(at - 1, at + 1), gapEnd, ...pages(end, end)];
}
