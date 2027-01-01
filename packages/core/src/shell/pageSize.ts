/** The page sizes a user can pick; the setting and the quick switch offer exactly these. */
export const PAGE_SIZE_OPTIONS = [10, 15, 20, 25, 30, 40, 50] as const;

export type PageSize = (typeof PAGE_SIZE_OPTIONS)[number];

/** The size `asPageSize` returns for anything that is not an allowed size. */
export const DEFAULT_PAGE_SIZE: PageSize = 25;

/** What "show all" asks the API for: the server's hard cap, not a page size anyone stores. */
export const SHOW_ALL_LIMIT = 500;

/** A size from the switch, or the one-off "show all". */
export type PerPageChoice = PageSize | 'all';

/**
 * Reads whatever came back (a number, the API's string, nothing) as an allowed size;
 * anything else — including 500, which is "all" and never a stored size — is the default.
 */
export function asPageSize(value: unknown): PageSize {
    const n = typeof value === 'string' ? Number(value) : value;

    return PAGE_SIZE_OPTIONS.find((option) => option === n) ?? DEFAULT_PAGE_SIZE;
}
