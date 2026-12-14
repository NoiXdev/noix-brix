// Type-only on purpose: a family module imports this one, and its module graph must not reach the
// module that holds the whole table of defaults.
import type { UiLabels } from '../labels';

// The words several families read, one constant each, named like the key and typed as it, with the
// English default written once. A family names each word it reads in its own constant
// (`{ dismiss, … }`), so it never carries a word it does not read. Not exported from the barrel.

/** The `dismiss` label's English default. */
export const dismiss: UiLabels['dismiss'] = 'Dismiss notice';

/** The `cancel` label's English default. */
export const cancel: UiLabels['cancel'] = 'Cancel';

/** The `search` label's English default. */
export const search: UiLabels['search'] = 'Search…';

/** The `clearSelection` label's English default. */
export const clearSelection: UiLabels['clearSelection'] = 'Clear selection';

/** The `loadingResults` label's English default. */
export const loadingResults: UiLabels['loadingResults'] = 'Loading…';

/** The `noMatches` label's English default. */
export const noMatches: UiLabels['noMatches'] = 'No matches';

/** The `createOption` label's English default. */
export const createOption: UiLabels['createOption'] = 'Create “{term}”';

/** The `selectPlaceholder` label's English default. */
export const selectPlaceholder: UiLabels['selectPlaceholder'] = 'Select…';

/** The `multiSelectListName` label's English default. */
export const multiSelectListName: UiLabels['multiSelectListName'] = '{label}: {count}';

/** The `reset` label's English default. */
export const reset: UiLabels['reset'] = 'Reset';

/** The `searchIn` label's English default. */
export const searchIn: UiLabels['searchIn'] = 'Search {label}';

/** The `variants` label's English default. */
export const variants: UiLabels['variants'] = 'variants';

/** The `tableLoading` label's English default. */
export const tableLoading: UiLabels['tableLoading'] = 'Loading data…';
