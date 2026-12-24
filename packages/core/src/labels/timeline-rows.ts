// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    sortableListHintCancel,
    sortableListHintDrop,
    sortableListHintMove,
    sortableListKeySpace,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const timelineRows = {
    timelineRowsBlock: '{title}, {row}, {start} to {end}',
    timelineRowsWindow: '{start}–{end}',
    timelineRowsInstructions:
        'Press Space to pick up. Left and Right move, Up and Down change the row, Shift with Left or Right changes the end. Space drops. Escape cancels. Enter opens.',
    timelineRowsPickedUp: '{title} picked up, {row}, {start} to {end}.',
    timelineRowsMoved: '{row}, {start} to {end}.',
    timelineRowsDropped: '{title} dropped in {row}, {start} to {end}.',
    timelineRowsCancelled: 'Cancelled. {title} is back in {row}, {start} to {end}.',
    timelineRowsRemoved: '{title} was removed.',
    timelineRowsRefused: '{title} was not moved: {reason}',
    timelineRowsHintRow: 'row',
    timelineRowsHintEnd: 'end',
    timelineRowsZone: 'Times in {zone}',
    timelineRowsBlockDays: '{title}, {row}, {startDay} {start} to {endDay} {end}',
    timelineRowsWindowDays: '{startDay} {start} – {endDay} {end}',
    timelineRowsDayTime: '{day} {time}',
    sortableListHintMove,
    sortableListHintDrop,
    sortableListHintCancel,
    sortableListKeySpace,
} satisfies Partial<UiLabels>;

/** The labels the timeline rows family reads, with their English defaults. */
export const TIMELINE_ROWS_LABELS = Object.freeze(timelineRows);

/** The timeline rows family's labels. */
export type TimelineRowsLabels = typeof TIMELINE_ROWS_LABELS;
