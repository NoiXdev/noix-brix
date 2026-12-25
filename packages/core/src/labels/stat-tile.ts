// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { statTileRetry } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const statTile = {
    statTileNoValue: 'No data',
    statTileLoading: 'Loading {label}',
    statTileError: 'This figure could not be loaded',
    statTileRetry,
    statTileUp: 'Up',
    statTileDown: 'Down',
    statTileFlat: 'No change',
} satisfies Partial<UiLabels>;

/** The labels the stat tile family reads, with their English defaults. */
export const STAT_TILE_LABELS = Object.freeze(statTile);

/** The stat tile family's labels. */
export type StatTileLabels = typeof STAT_TILE_LABELS;
