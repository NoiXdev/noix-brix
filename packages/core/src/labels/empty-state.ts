// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const emptyState = {
    emptyStateEmptyTitle: 'Nothing here yet',
    emptyStateEmptyText: 'Entries appear here as soon as they are added.',
    emptyStateNoResultsTitle: 'Nothing matches',
    emptyStateNoResultsText: 'Nothing matches the current filters.',
    emptyStateResetFilters: 'Reset filters',
    emptyStateErrorTitle: 'This could not be loaded',
    emptyStateErrorText: 'Something went wrong. Nothing that was open has changed.',
    emptyStateRetry: 'Try again',
    emptyStateNoAccessTitle: 'No access',
    emptyStateNoAccessText: 'Ask whoever manages it to share it.',
    emptyStateNotFoundTitle: 'Not found',
    emptyStateNotFoundText: 'It may have been moved or deleted.',
    skeletonLoading: 'Loading…',
} satisfies Partial<UiLabels>;

/** The labels the empty state family reads, with their English defaults. */
export const EMPTY_STATE_LABELS = Object.freeze(emptyState);

/** The empty state family's labels. */
export type EmptyStateLabels = typeof EMPTY_STATE_LABELS;
