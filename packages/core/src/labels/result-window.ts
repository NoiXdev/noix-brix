// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { resultWindowCount } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const resultWindow = {
    resultWindowName: 'Search and jump to',
    resultWindowField: 'Search',
    resultWindowPlaceholder: 'Type to search',
    resultWindowEmpty: 'No results',
    resultWindowFailed: 'The results could not be loaded',
    resultWindowCount,
    resultWindowScope: 'Showing: {scope}',
    resultWindowHintMove: 'Move',
    resultWindowHintOpen: 'Open',
    resultWindowHintClose: 'Close',
    resultWindowMinQuery: 'Minimum characters to search: {count}.',
    resultWindowSearching: 'Searching…',
    resultWindowRetry: 'Try again',
} satisfies Partial<UiLabels>;

/** The labels the result window family reads, with their English defaults. */
export const RESULT_WINDOW_LABELS = Object.freeze(resultWindow);

/** The result window family's labels. */
export type ResultWindowLabels = typeof RESULT_WINDOW_LABELS;
