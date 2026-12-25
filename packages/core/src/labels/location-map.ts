// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { locationMapLoading, locationMapZoomIn, locationMapZoomOut } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const locationMap = {
    locationMapHint: 'Arrow keys move the marker, plus and minus zoom.',
    locationMapZoomIn,
    locationMapZoomOut,
    locationMapMarkerAt: 'Marker at {lat}, {lng}',
    locationMapLoading,
    locationMapFailed: 'The map could not be loaded. The coordinates can still be typed.',
    locationMapEmpty:
        'Type the coordinates, press the map, or press Enter on the map to put the marker in the middle.',
} satisfies Partial<UiLabels>;

/** The labels the location map family reads, with their English defaults. */
export const LOCATION_MAP_LABELS = Object.freeze(locationMap);

/** The location map family's labels. */
export type LocationMapLabels = typeof LOCATION_MAP_LABELS;
