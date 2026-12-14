// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { changeTo } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const timeline = {
    changeTo,
    timelineToday: 'Today',
    timelineYesterday: 'Yesterday',
    timelineLoadMore: 'Load older activity',
    timelineMoreLoaded: '{count} more entries',
    timelineEmptyTitle: 'No activity yet',
    timelineEmptyText: 'Changes will be listed here.',
    timelineShowEntries: 'Show {count} entries',
    timelineShowEntriesOne: 'Show 1 entry',
    timelineHideEntries: 'Hide {count} entries',
    timelineHideEntriesOne: 'Hide 1 entry',
} satisfies Partial<UiLabels>;

/** The labels the timeline family reads, with their English defaults. */
export const TIMELINE_LABELS = Object.freeze(timeline);

/** The timeline family's labels. */
export type TimelineLabels = typeof TIMELINE_LABELS;
