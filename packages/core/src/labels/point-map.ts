// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { close, locationMapLoading, locationMapZoomIn, locationMapZoomOut } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const pointMap = {
    pointMapMarker: '{label}, {status}',
    pointMapEmpty: 'No places to show.',
    pointMapFit: 'Show all',
    pointMapFailed: 'The map could not be loaded.',
    pointMapHint: 'Arrow keys move between the markers, Enter opens one.',
    close,
    locationMapZoomIn,
    locationMapZoomOut,
    locationMapLoading,
} satisfies Partial<UiLabels>;

/** The labels the point map family reads, with their English defaults. */
export const POINT_MAP_LABELS = Object.freeze(pointMap);

/** The point map family's labels. */
export type PointMapLabels = typeof POINT_MAP_LABELS;
