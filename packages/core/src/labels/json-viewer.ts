// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const jsonViewer = {
    jsonViewerRoot: 'the document',
    jsonViewerCollapse: 'Collapse {path}',
    jsonViewerExpand: 'Expand {path}',
    jsonViewerItems: 'items: {count}',
    jsonViewerItem: '1 item',
    jsonViewerKeys: 'keys: {count}',
    jsonViewerKey: '1 key',
    jsonViewerMasked: 'hidden',
    jsonViewerCopyValue: 'Copy value of {path}',
    jsonViewerCopyPath: 'Copy path {path}',
    jsonViewerCopyDocument: 'Copy the document',
    jsonViewerCircular: 'circular reference',
    jsonViewerTooDeep: 'nested too deep to show',
    jsonViewerExpandAll: 'Expand all',
    jsonViewerCollapseAll: 'Collapse all',
    jsonViewerMode: 'Search or filter',
    jsonViewerModeSearch: 'Search',
    jsonViewerModeFilter: 'Filter',
    jsonViewerSearch: 'Search the document',
    jsonViewerMatches: '{current} of {total}',
    jsonViewerNoMatches: 'No matches',
    jsonViewerPrevious: 'Previous match',
    jsonViewerNext: 'Next match',
    jsonViewerFilter: 'Filter expression',
    jsonViewerResults: 'Results: {count}',
    jsonViewerResult: '1 result',
    jsonViewerNoResults: 'No results',
    jsonViewerTooManyResults: 'The results shown are limited to {count}.',
    jsonViewerFilterUnexpected: 'Unexpected text at position {position}.',
    jsonViewerFilterEnd: 'The expression is not finished.',
    jsonViewerFilterUnsupported: 'Not supported in this filter, at position {position}.',
    jsonViewerFilterString: 'A string is not closed, from position {position}.',
    jsonViewerFilterDepth: 'Too many nested parentheses, at position {position}.',
} satisfies Partial<UiLabels>;

/** The labels the JSON viewer family reads, with their English defaults. */
export const JSON_VIEWER_LABELS = Object.freeze(jsonViewer);

/** The JSON viewer family's labels. */
export type JsonViewerLabels = typeof JSON_VIEWER_LABELS;
