/**
 * A field for a place's coordinates: latitude and longitude as two typed boxes that work with no
 * map, with range checks, a precision, an optional "Use my location", a clear button and a slot
 * for a map the application brings.
 */
export { default as LocationField } from './LocationField.vue';
export type { LocationFieldProps } from './props';
export type { LocationFieldMapSlotProps } from './types';
