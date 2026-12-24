/**
 * A point map's place, and the distances the family keeps. The other package holds the same file.
 */

import { POINT_MAP_ONE_ZOOM } from '@noix-dev/brix-core';
import type { MapFit } from '../location-map/mapDriver';
import type { PointMapTone } from './pointMapTone';

/** One place on a point map. */
export interface PointMapPoint {
    /** The place's id, said by `select` and kept by the marker that holds the tab stop. */
    id: string;
    /** Its latitude, in decimal degrees. */
    lat: number;
    /** Its longitude, in decimal degrees. */
    lng: number;
    /** What the marker and the popup call it. */
    label: string;
    /** A semantic tone, a colour or a tone derived from one; without it, the location map's pin. */
    tone?: PointMapTone;
    /** A short word on its state, said in the marker's name and shown in the popup. */
    status?: string;
}

/**
 * The room a fit keeps round the points, in CSS pixels: a pin's 40px above, 24px at the sides and
 * at the bottom, and no closer than one place's zoom, so two places next door do not open closer
 * than one place does.
 */
export const FIT_ROOM: Pick<MapFit, 'topLeft' | 'bottomRight' | 'maxZoom'> = Object.freeze({
    topLeft: [24, 40] as [number, number],
    bottomRight: [24, 24] as [number, number],
    maxZoom: POINT_MAP_ONE_ZOOM,
});

/** How far an arrow on the map box pans the view, in CSS pixels: the library's own step. */
export const PAN_STEP = 80;

/** The room a popup keeps above its point, past its own height: the 50px it is drawn over and 8px. */
export const POPUP_ROOM = 58;
