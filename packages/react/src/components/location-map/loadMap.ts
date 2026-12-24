/**
 * The one module of the family that names the map library, and only through `import()`, so an
 * application that imports the door and draws no map fetches no library chunk.
 *
 * The library ships no types of its own, and the packages ship source, so a consumer's type check
 * reads this file whether or not it has installed types for the library: the `import()` carries a
 * `@ts-ignore`, and what the family uses is typed here, structurally, as `Leaflet`.
 */

/** A point on the map, in decimal degrees. */
export interface MapLatLng {
    lat: number;
    lng: number;
}

/** A point in the map's element, in CSS pixels from its top left corner. */
export interface MapPixel {
    x: number;
    y: number;
}

/** The part of the world the map shows. */
export interface MapBounds {
    getNorth(): number;
    getSouth(): number;
    getEast(): number;
    getWest(): number;
    contains(point: MapLatLng): boolean;
}

/** A behaviour of the map that can be switched on and off. */
export interface MapHandler {
    enable(): unknown;
    disable(): unknown;
}

/** What the library hands a listener; `latlng` is set on a press. */
export interface MapEvent {
    latlng?: MapLatLng;
    error?: unknown;
}

/** Something the library fires events on. */
export interface MapEvented {
    on(type: string, listener: (event: MapEvent) => void): unknown;
    off(type: string, listener?: (event: MapEvent) => void): unknown;
}

/** The map, as far as the family drives it. */
export interface LeafletMap extends MapEvented {
    setView(center: MapLatLng, zoom: number, options?: { animate?: boolean }): unknown;
    panTo(center: MapLatLng, options?: { animate?: boolean }): unknown;
    panInside(
        point: MapLatLng,
        options?: { padding?: [number, number]; animate?: boolean },
    ): unknown;
    fitBounds(
        bounds: [[number, number], [number, number]],
        options?: {
            paddingTopLeft?: [number, number];
            paddingBottomRight?: [number, number];
            maxZoom?: number;
            animate?: boolean;
        },
    ): unknown;
    panBy(offset: [number, number], options?: { animate?: boolean }): unknown;
    getZoom(): number;
    getMinZoom(): number;
    getMaxZoom(): number;
    zoomIn(delta?: number): unknown;
    zoomOut(delta?: number): unknown;
    getBounds(): MapBounds;
    getCenter(): MapLatLng;
    latLngToContainerPoint(point: MapLatLng): MapPixel;
    containerPointToLatLng(point: [number, number]): MapLatLng;
    invalidateSize(options?: { animate?: boolean }): unknown;
    remove(): unknown;
    dragging: MapHandler;
    touchZoom: MapHandler;
    doubleClickZoom: MapHandler;
}

/** The tile layer, as far as the family drives it. */
export interface LeafletTileLayer extends MapEvented {
    addTo(map: LeafletMap): LeafletTileLayer;
    setUrl(url: string): unknown;
}

/** The library's module, as far as the family uses it. */
export interface Leaflet {
    map(element: HTMLElement, options: Record<string, unknown>): LeafletMap;
    tileLayer(url: string, options: Record<string, unknown>): LeafletTileLayer;
}

let pending: Promise<Leaflet> | undefined;

/**
 * The library, loaded once. A bundler may hand the module back as its namespace or with the
 * library under `default`, so both are read. A rejected import is not kept: the next caller tries
 * again, so a map mounted after a failed fetch is not failed for good.
 */
export function loadMap(): Promise<Leaflet> {
    pending ??=
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment -- see the module's own note
        // @ts-ignore: an optional peer with no types of its own, which a consumer's check may not resolve
        (import('leaflet') as Promise<unknown>).then(libraryOf).catch((error: unknown) => {
            pending = undefined;
            throw error;
        });
    return pending;
}

/**
 * The library inside what `import()` gave: the namespace itself when it carries the library's
 * functions, else its `default`, which is where a bundler puts a module written for CommonJS.
 */
function libraryOf(loaded: unknown): Leaflet {
    const named =
        typeof loaded === 'object' && loaded !== null && 'default' in loaded
            ? loaded.default
            : undefined;
    const library = isLibrary(loaded) ? loaded : isLibrary(named) ? named : undefined;
    if (library === undefined) throw new TypeError('The map library did not load as expected.');
    return library;
}

// Asked with `in` first: a module namespace may refuse a read of a name it does not export.
function isLibrary(value: unknown): value is Leaflet {
    return (
        typeof value === 'object' &&
        value !== null &&
        'map' in value &&
        'tileLayer' in value &&
        typeof value.map === 'function' &&
        typeof value.tileLayer === 'function'
    );
}
