// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const board = {
    boardCount: 'Cards: {count}',
    boardCountLimit: 'Cards: {count}, limit {limit}',
    boardOverLimit: '{over} over the limit of {limit}',
    boardOverLimitMove: '{column} is over its limit of {limit}.',
    boardPickedUp: '{card} picked up, {column}, position {position} of {count}.',
    boardMovedTo: '{column}, position {position} of {count}.',
    boardDropped: '{card} dropped in {column}, position {position} of {count}.',
    boardCancelled: 'Cancelled. {card} is back in {column}.',
    boardRemoved: '{card} was removed.',
    boardRefused: '{card} was not moved: {reason}',
    boardRefusedLine: '{card} cannot go here: {reason}',
    boardCollapse: 'Collapse {column}',
    boardCollapsed: '{column}, {count}, collapsed',
    boardEmpty: 'No cards here yet.',
    boardInstructions:
        'Press Space to pick up. Arrow keys move. Space drops. Escape cancels. Enter opens.',
    boardHandle: 'Move {card}',
} satisfies Partial<UiLabels>;

/** The labels the board family reads, with their English defaults. */
export const BOARD_LABELS = Object.freeze(board);

/** The board family's labels. */
export type BoardLabels = typeof BOARD_LABELS;
