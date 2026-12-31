// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    dataTableDragCount,
    moreActions,
    statTileRetry,
    tableLoading,
    tableRowActionsNamed,
    tableSelectRow,
    tableSelectRowNamed,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const tileGrid = {
    moreActions,
    tableLoading,
    tableSelectRow,
    tableSelectRowNamed,
    tableRowActionsNamed,
    dataTableDragCount,
    statTileRetry,
} satisfies Partial<UiLabels>;

/** The labels the tile grid family reads, with their English defaults. */
export const TILE_GRID_LABELS = Object.freeze(tileGrid);

/** The tile grid family's labels. */
export type TileGridLabels = typeof TILE_GRID_LABELS;
