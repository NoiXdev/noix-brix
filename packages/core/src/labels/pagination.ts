// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const pagination = {
    pagerRange: '{from}–{to} of {total}',
    pagerEmpty: '0 entries',
    pagerPerPage: '{size} per page',
    pagerPerPageName: 'Entries per page',
    pagerShowAll: 'Show all (max. 500)',
    pagerShowAllActive: 'All (max. 500)',
    pagerShowAllTitle: 'Show all entries?',
    pagerShowAllText: 'Up to 500 entries are loaded at once. This can take a little longer.',
    pagerShowAllConfirm: 'Load all',
    pagerShowAllCancel: 'Cancel',
    pagerShowAllHint: 'At most 500 entries are shown at once – continue with ›.',
    pagerPage: 'Page {current} / {last}',
    pagerPrevious: 'Previous page',
    pagerNext: 'Next page',
    pagerPages: 'Pages',
    pagerPageButton: 'Page {page}',
} satisfies Partial<UiLabels>;

/** The labels the pagination family reads, with their English defaults. */
export const PAGINATION_LABELS = Object.freeze(pagination);

/** The pagination family's labels. */
export type PaginationLabels = typeof PAGINATION_LABELS;
