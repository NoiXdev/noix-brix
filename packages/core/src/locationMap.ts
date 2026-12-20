import { formatCoordinate, roundCoordinate, type LocationPoint } from './coordinates';

/**
 * The farthest latitude a Web Mercator map draws, north and south: the latitude at which the
 * projection's square world ends. A map's marker cannot stand beyond it.
 */
export const MAP_LATITUDE_LIMIT = 85.0511287798;

/** The edges of the part of the world a map shows, in decimal degrees. */
export interface MapView {
    north: number;
    south: number;
    east: number;
    west: number;
}

/** Which way an arrow key moves a map's marker: north, south, west or east. */
export type MapStep = 'up' | 'down' | 'left' | 'right';

/**
 * A point's latitude held inside what a map can draw, within `MAP_LATITUDE_LIMIT`; its longitude
 * is left as it is. `holdMapPoint` also wraps the longitude.
 */
export function clampMapPoint(point: LocationPoint): LocationPoint {
    return {
        lat: Math.min(MAP_LATITUDE_LIMIT, Math.max(-MAP_LATITUDE_LIMIT, point.lat)),
        lng: point.lng,
    };
}

/**
 * A longitude wrapped round the world into -180 to 180: a map repeats the world sideways, so a
 * point east of the date line, or on a copy of the world beside the first, is the same place a
 * turn further on (181 is -179). 180 itself, and every odd half turn, comes back as -180.
 */
export function wrapLongitude(lng: number): number {
    if (!Number.isFinite(lng) || (lng >= -180 && lng < 180)) return lng;
    return ((((lng + 180) % 360) + 360) % 360) - 180;
}

/**
 * A point as a map sets it: latitude held within `MAP_LATITUDE_LIMIT`, longitude wrapped into
 * -180 to 180, and both rounded to eight places, the finest a field writes, so no binary tail
 * reaches the value however the point was set.
 */
export function holdMapPoint(point: LocationPoint): LocationPoint {
    const { lat } = clampMapPoint(point);
    return { lat: roundCoordinate(lat, 8), lng: roundCoordinate(wrapLongitude(point.lng), 8) };
}

/**
 * A marker's point moved by one arrow key: a twentieth of the view's height or width, or a
 * quarter of it when `large` (Shift), and then held as `holdMapPoint` holds it, so a step east
 * across the date line comes back on its far side. Up is north and right is east in every
 * reading direction, because a map is not mirrored. A step never moves the point against its
 * direction: a point beyond `MAP_LATITUDE_LIMIT` that is stepped further out, or sideways, keeps
 * its latitude.
 */
export function stepMapPoint(
    point: LocationPoint,
    view: MapView,
    direction: MapStep,
    large: boolean,
): LocationPoint {
    const share = large ? 4 : 20;
    const tall = (view.north - view.south) / share;
    const wide = (view.east - view.west) / share;
    const next = { ...point };
    if (direction === 'up') next.lat = point.lat + tall;
    if (direction === 'down') next.lat = point.lat - tall;
    if (direction === 'right') next.lng = point.lng + wide;
    if (direction === 'left') next.lng = point.lng - wide;
    const held = holdMapPoint(next);
    if (direction === 'up' && held.lat < point.lat) held.lat = point.lat;
    if (direction === 'down' && held.lat > point.lat) held.lat = point.lat;
    if (direction === 'left' || direction === 'right') held.lat = point.lat;
    return held;
}

/** One piece of a map's attribution: text, and a web address when it is a link. */
export interface AttributionPart {
    text: string;
    href?: string;
}

/**
 * A map's attribution as the parts it is drawn from. A string is one part of plain text. A part
 * keeps its `href` only when it is an `http:` or `https:` address, so no other scheme (a script
 * address above all) is ever drawn as a link; a part with no text is dropped. No markup is read
 * from either form.
 */
export function attributionParts(
    attribution: string | readonly AttributionPart[],
): AttributionPart[] {
    if (typeof attribution === 'string') return attribution === '' ? [] : [{ text: attribution }];
    const parts: AttributionPart[] = [];
    for (const part of attribution) {
        if (part.text === '') continue;
        const href = webAddress(part.href);
        parts.push(href === undefined ? { text: part.text } : { text: part.text, href });
    }
    return parts;
}

function webAddress(href: string | undefined): string | undefined {
    if (href === undefined) return undefined;
    const trimmed = href.trim();
    try {
        const url = new URL(trimmed);
        return url.protocol === 'http:' || url.protocol === 'https:' ? trimmed : undefined;
    } catch {
        return undefined;
    }
}

/** A marker's point as a map says it, both coordinates at six places in their shortest form. */
export function formatMapPoint(point: LocationPoint): { lat: string; lng: string } {
    return { lat: formatCoordinate(point.lat, 6), lng: formatCoordinate(point.lng, 6) };
}
