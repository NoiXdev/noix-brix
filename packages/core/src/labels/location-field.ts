// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { cancel } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const locationField = {
    cancel,
    locationFieldLatitude: 'Latitude',
    locationFieldLongitude: 'Longitude',
    locationFieldLatitudeShort: 'Lat',
    locationFieldLongitudeShort: 'Lng',
    locationFieldUnit: 'degrees',
    locationFieldLatitudeRange: 'Latitude is between -90 and 90.',
    locationFieldLongitudeRange: 'Longitude is between -180 and 180.',
    locationFieldUnreadable: 'Type a number such as {example}.',
    locationFieldBoth: 'Type both latitude and longitude.',
    locationFieldRounded: 'Rounded, decimal places: {precision} (typed {typed}).',
    locationFieldPasted: 'Both coordinates were filled in from the pasted pair.',
    locationFieldLocate: 'Use my location',
    locationFieldLocating: 'Finding your location…',
    locationFieldLocated: 'Located to within {accuracy} m.',
    locationFieldDenied: 'Location access was refused.',
    locationFieldUnavailable: 'Your location could not be found.',
    locationFieldTimeout: 'Finding your location took too long.',
    locationFieldTypeInstead: 'Type the coordinates.',
    locationFieldTypeOrPick: 'Type the coordinates or pick them on the map.',
    locationFieldPickOnMap: 'Pick on map',
    locationFieldApply: 'Use this location',
    locationFieldClear: 'Clear',
    locationFieldCleared: 'Cleared.',
} satisfies Partial<UiLabels>;

/** The labels the location field family reads, with their English defaults. */
export const LOCATION_FIELD_LABELS = Object.freeze(locationField);

/** The location field family's labels. */
export type LocationFieldLabels = typeof LOCATION_FIELD_LABELS;
