import { holdMapPoint, type LocationPoint, type MapView } from '@noix-dev/brix-core';
import type { Leaflet, LeafletMap, LeafletTileLayer, MapEvent, MapPixel } from './loadMap';

/**
 * The family's hold on the map library, the same file in both component packages: it builds the
 * library's map and its one tile layer, and nothing else of the library's. Every part a person
 * sees or reaches besides the tiles (the box, the marker, the zoom buttons, the attribution, the
 * states) is drawn by the component, so nothing focusable is ever inside the library's element.
 */

/** How long a finger rests on the marker before it lifts, in milliseconds. */
export const MARKER_HOLD_MS = 400;

/** How far a finger may move, in CSS pixels, while it rests on the marker and still lift it. */
export const MARKER_HOLD_SLOP = 8;

/** How far the wheel turns, in pixels of `deltaY`, for one step of zoom. */
export const WHEEL_STEP = 100;

/** How long the keys rest, in milliseconds, before the marker's place is said. */
export const SAY_AFTER_MS = 700;

/**
 * The options the map is built with. Everything the family draws itself is off: the library's
 * keyboard (so its arrows pan nothing and its element takes no tab stop), its zoom and attribution
 * controls, its wheel zoom (the component decides when the wheel zooms) and its box zoom. Its
 * animations are off too, so a zoom or a pan swaps the view at once and none of its stylesheet's
 * transitions runs.
 */
export const MAP_OPTIONS = Object.freeze({
    keyboard: false,
    zoomControl: false,
    attributionControl: false,
    scrollWheelZoom: false,
    boxZoom: false,
    zoomAnimation: false,
    fadeAnimation: false,
    markerZoomAnimation: false,
    inertia: false,
});

/** Where a map opens and how far it zooms. */
export interface MapStart {
    center: LocationPoint;
    zoom: number;
    minZoom?: number;
    maxZoom?: number;
    tileUrl: string;
    /** Whether a person may pan and zoom it by pointer: false while the map is disabled. */
    movable: boolean;
    /** A box to open on in place of `center` and `zoom`, which the map fits (a point map's). */
    fit?: MapFit;
}

/**
 * A box the map fits into its element: the view that shows it whole, with room kept at the edges
 * in CSS pixels and zoomed no closer than `maxZoom`.
 */
export interface MapFit {
    southWest: LocationPoint;
    northEast: LocationPoint;
    /** The room kept at the start and the top, in CSS pixels. */
    topLeft: [number, number];
    /** The room kept at the end and the bottom, in CSS pixels. */
    bottomRight: [number, number];
    maxZoom: number;
}

/** What the map tells the component. */
export interface MapListeners {
    /** The view moved, zoomed or was resized: the marker's place on screen changed. */
    view(): void;
    /** A press on the map that was not a drag, at this point. */
    press(point: LocationPoint): void;
    /** The first tile was drawn. */
    ready(): void;
    /** The first tiles all failed, from the start or since the template last changed. */
    failed(error: unknown): void;
}

/** The map, as the component drives it. */
export interface MapDriver {
    /** Where a point is in the map's element, in CSS pixels, on the copy of the world in view. */
    project(point: LocationPoint): MapPixel;
    /** The point at a place in the map's element, held as `holdMapPoint` holds it. */
    unproject(x: number, y: number): LocationPoint;
    /** The part of the world on screen. */
    view(): MapView;
    /** The point in the middle of the view, held as `holdMapPoint` holds it. */
    middle(): LocationPoint;
    /** Pans as little as it takes to bring the point into view. */
    reveal(point: LocationPoint): void;
    /** Pans the view so the point is in its middle. */
    centre(point: LocationPoint): void;
    /** Pans the view by this many CSS pixels, right and down. */
    panBy(x: number, y: number): void;
    /** Shows the point in the middle at this zoom. */
    show(point: LocationPoint, zoom: number): void;
    /** Shows the box whole, as `MapFit` says. */
    fit(box: MapFit): void;
    zoomIn(): void;
    zoomOut(): void;
    canZoomIn(): boolean;
    canZoomOut(): boolean;
    /**
     * Draws the tiles from another template. A template that differs is a first round again: the
     * map is ready once one of its tiles is drawn, and failed if they all fail.
     */
    setTiles(url: string): void;
    /** Lets a pointer pan and zoom the map, or not. */
    setMovable(movable: boolean): void;
    /** Reads the element's size again after it changed. */
    resize(): void;
    /** Takes the map out of the element and lets its listeners go. */
    destroy(): void;
}

/** Builds the map in `element` and starts drawing tiles. */
export function createMapDriver(
    library: Leaflet,
    element: HTMLElement,
    start: MapStart,
    listeners: MapListeners,
): MapDriver {
    const options: Record<string, unknown> = { ...MAP_OPTIONS };
    if (start.minZoom !== undefined) options.minZoom = start.minZoom;
    if (start.maxZoom !== undefined) options.maxZoom = start.maxZoom;
    const map: LeafletMap = library.map(element, options);
    function fit(box: MapFit): void {
        map.fitBounds(
            [
                [box.southWest.lat, box.southWest.lng],
                [box.northEast.lat, box.northEast.lng],
            ],
            {
                paddingTopLeft: box.topLeft,
                paddingBottomRight: box.bottomRight,
                maxZoom: box.maxZoom,
                animate: false,
            },
        );
    }
    if (start.fit) fit(start.fit);
    else map.setView(holdMapPoint(start.center), start.zoom, { animate: false });

    const tileOptions: Record<string, unknown> = {};
    if (start.minZoom !== undefined) tileOptions.minZoom = start.minZoom;
    if (start.maxZoom !== undefined) tileOptions.maxZoom = start.maxZoom;
    const tiles: LeafletTileLayer = library.tileLayer(start.tileUrl, tileOptions).addTo(map);

    // The first tile drawn makes the map ready. A first round of tiles that all failed makes it
    // failed; a tile that fails later is left blank, as the library retries nothing and a single
    // missing square is not worth a message. Another template starts a first round again.
    let url = start.tileUrl;
    let settled = false;
    let drawn = 0;
    let errors = 0;
    let lastError: unknown;
    const onTileLoad = () => {
        drawn += 1;
        if (settled) return;
        settled = true;
        listeners.ready();
    };
    const onTileError = (event: MapEvent) => {
        errors += 1;
        lastError = event.error ?? event;
    };
    const onLoad = () => {
        if (settled || drawn > 0 || errors === 0) return;
        settled = true;
        listeners.failed(lastError);
    };
    tiles.on('tileload', onTileLoad);
    tiles.on('tileerror', onTileError);
    tiles.on('load', onLoad);

    const onView = () => listeners.view();
    const onPress = (event: MapEvent) => {
        if (event.latlng) listeners.press(holdMapPoint(event.latlng));
    };
    map.on('move', onView);
    map.on('zoom', onView);
    map.on('viewreset', onView);
    map.on('resize', onView);
    map.on('click', onPress);

    const handlers = [map.dragging, map.touchZoom, map.doubleClickZoom];
    function setMovable(movable: boolean): void {
        for (const handler of handlers) {
            if (movable) handler.enable();
            else handler.disable();
        }
    }
    if (!start.movable) setMovable(false);

    // The library repeats the world sideways and never wraps a longitude, so a point is drawn, and
    // looked for, on the copy of the world nearest the middle of the view: after a pan of a whole
    // turn the marker stays in view and nothing jumps back.
    function nearCopy(point: LocationPoint): LocationPoint {
        const { lat } = holdMapPoint(point);
        const middle = map.getCenter().lng;
        return { lat, lng: point.lng + 360 * Math.round((middle - point.lng) / 360) };
    }

    let gone = false;
    return {
        project: (point) => map.latLngToContainerPoint(nearCopy(point)),
        unproject: (x, y) => {
            const point = map.containerPointToLatLng([x, y]);
            return holdMapPoint({ lat: point.lat, lng: point.lng });
        },
        view: () => {
            const bounds = map.getBounds();
            return {
                north: bounds.getNorth(),
                south: bounds.getSouth(),
                east: bounds.getEast(),
                west: bounds.getWest(),
            };
        },
        middle: () => {
            const point = map.getCenter();
            return holdMapPoint({ lat: point.lat, lng: point.lng });
        },
        reveal: (point) => {
            const near = nearCopy(point);
            if (!map.getBounds().contains(near)) map.panTo(near, { animate: false });
            else map.panInside(near, { padding: [48, 48], animate: false });
        },
        centre: (point) => {
            map.panTo(nearCopy(point), { animate: false });
        },
        panBy: (x, y) => {
            map.panBy([x, y], { animate: false });
        },
        show: (point, zoom) => {
            map.setView(holdMapPoint(point), zoom, { animate: false });
        },
        fit,
        zoomIn: () => {
            map.zoomIn(1);
        },
        zoomOut: () => {
            map.zoomOut(1);
        },
        canZoomIn: () => map.getZoom() < map.getMaxZoom(),
        canZoomOut: () => map.getZoom() > map.getMinZoom(),
        setTiles: (next) => {
            if (next === url) return;
            url = next;
            settled = false;
            drawn = 0;
            errors = 0;
            tiles.setUrl(next);
        },
        setMovable,
        resize: () => {
            if (!gone) map.invalidateSize({ animate: false });
        },
        destroy: () => {
            if (gone) return;
            gone = true;
            map.remove();
        },
    };
}
