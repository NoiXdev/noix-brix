/** A map of many places, each a marker in a state or a colour tone with a popup of its own, over the application's own tiles, behind its own door. */

// The map stylesheet's declaration, the location map's, for a consumer whose check holds
// side-effect imports to a module (`../location-map/stylesheet.d.ts` says why). A script
// declaration is reached only by a reference.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- see the comment above
/// <reference path="../location-map/stylesheet.d.ts" />
export { PointMap } from './PointMap';
export type { PointMapProps } from './PointMap';
export type { PointMapPoint } from './pointMapPoint';
export type { PointMapTone } from './pointMapTone';
