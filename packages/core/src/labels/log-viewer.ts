// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { copied, copyFailed } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const logViewer = {
    copied,
    copyFailed,
    logViewerSearch: 'Search the log',
    logViewerMatches: '{current} of {total}',
    logViewerNoMatches: 'No matches',
    logViewerPrevious: 'Previous match',
    logViewerNext: 'Next match',
    logViewerFollow: 'Follow',
    logViewerCopy: 'Copy the whole log',
    logViewerDownload: 'Download the log',
    logViewerJump: 'Jump to latest',
    logViewerNewLines: '{count} new',
} satisfies Partial<UiLabels>;

/** The labels the log viewer family reads, with their English defaults. */
export const LOG_VIEWER_LABELS = Object.freeze(logViewer);

/** The log viewer family's labels. */
export type LogViewerLabels = typeof LOG_VIEWER_LABELS;
