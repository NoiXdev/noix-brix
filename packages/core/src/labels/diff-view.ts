// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const diffView = {
    diffViewRemoved: 'removed',
    diffViewAdded: 'added',
    diffViewShowUnchanged: 'Show unchanged lines: {count}',
    diffViewLinesShown: 'Lines shown: {count}',
    diffViewShowing: 'Lines shown: {shown} of {total}.',
    diffViewShowAll: 'Show all',
    diffViewTooLarge: 'This diff is too large to show',
    diffViewTooLargeText: 'Changed lines: {total}, more than {max}. The full texts are unchanged.',
    diffViewNoChanges: 'No changes',
    diffViewLayout: 'Layout',
    diffViewUnified: 'Unified',
    diffViewSplit: 'Split',
    diffViewCounts: '{removed} removed, {added} added',
    diffViewShowMore: 'Show {count} more',
    diffViewSimplified: 'The comparison was simplified',
    diffViewSimplifiedText:
        'Past the common start and end, the changed lines are shown as one removed block and one added block.',
    diffViewOld: 'old',
    diffViewNew: 'new',
    diffViewBoth: 'old and new',
} satisfies Partial<UiLabels>;

/** The labels the diff view family reads, with their English defaults. */
export const DIFF_VIEW_LABELS = Object.freeze(diffView);

/** The diff view family's labels. */
export type DiffViewLabels = typeof DIFF_VIEW_LABELS;
