import { holdableLocation, type LocationPoint } from './coordinates';
import { holdMapPoint } from './locationMap';

/**
 * What a map of many points opens on, and goes back to on a fit: nothing to show (the caller's
 * centre at zoom 3), one place (that place at zoom 15), or the box round every place, which the
 * map fits with room for a pin. Points at one place are one place, because a box with no size
 * would zoom as far as the map goes. A point whose coordinates a map cannot hold is left out.
 */
export type PointMapFrame =
    | { kind: 'none' }
    | { kind: 'one'; center: LocationPoint }
    | { kind: 'bounds'; southWest: LocationPoint; northEast: LocationPoint };

/** The zoom a map of many points opens at on one place, the location map's zoom on a point. */
export const POINT_MAP_ONE_ZOOM = 15;

/** The zoom a map of many points opens at with nothing to show, the location map's. */
export const POINT_MAP_EMPTY_ZOOM = 3;

/**
 * The frame round `points`, each held as a map holds it (the latitude inside what the map draws,
 * the longitude wrapped into -180 to 180). The box takes the smallest and the largest of each,
 * so points on both sides of the date line are fitted the long way round.
 */
export function pointMapFrame(points: readonly LocationPoint[]): PointMapFrame {
    const held = points.filter((point) => holdableLocation(point)).map(holdMapPoint);
    if (held.length === 0) return { kind: 'none' };
    let south = held[0]!.lat;
    let north = south;
    let west = held[0]!.lng;
    let east = west;
    for (const point of held) {
        south = Math.min(south, point.lat);
        north = Math.max(north, point.lat);
        west = Math.min(west, point.lng);
        east = Math.max(east, point.lng);
    }
    if (south === north && west === east) return { kind: 'one', center: held[0]! };
    return {
        kind: 'bounds',
        southWest: { lat: south, lng: west },
        northEast: { lat: north, lng: east },
    };
}
