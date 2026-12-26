// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { PageSize } from '@noix-dev/brix-core';

export interface PaginationProps<S extends number = PageSize> {
    /**
     * The page the list holds, counted from 1; a page past the last one is shown as the last.
     */
    currentPage: number;
    /** The number of the last page; `0` before anything has loaded reads as page 1 of 1. */
    lastPage: number;
    /** How many entries the whole list has, across every page. */
    total: number;
    /** How many entries one page holds. */
    perPage: number;
    /** Replaces the position text; receives the shown page and the clamped last page. */
    pageLabel?: (current: number, last: number) => string;
    /** Shows the page-size switch; list views opt in. */
    pageSizeSwitch?: boolean;
    /** True while the list shows all entries (up to the cap): the switch reads "All". */
    showAll?: boolean;
    /**
     * The sizes the switch offers, in order; positive integers only, each once. Defaults to
     * `PAGE_SIZE_OPTIONS`.
     */
    pageSizes?: readonly S[];
    /**
     * Replaces the range text: receives the first and the last entry shown and the total, and
     * `(0, 0, 0)` for an empty list.
     */
    rangeLabel?: (from: number, to: number, total: number) => string;
    /** Replaces the page text with a row of numbered page buttons, folded on a narrow pager. */
    pageButtons?: boolean;
}
