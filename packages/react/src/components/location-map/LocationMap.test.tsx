import { applyTheme, type LocationPoint } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormField } from '../form-field';
import type { MapEvent } from './loadMap';
import { LocationMap, type LocationMapProps } from './LocationMap';

// A stand-in for the map library: a map whose view is a box one degree tall and two wide around
// its centre, drawn 400 by 200 pixels, and a tile layer the suite fires events on.
type Listener = (event: MapEvent) => void;
class Evented {
    listeners = new Map<string, Set<Listener>>();
    on(type: string, listener: Listener) {
        if (!this.listeners.has(type)) this.listeners.set(type, new Set());
        this.listeners.get(type)!.add(listener);
        return this;
    }
    off(type: string, listener?: Listener) {
        if (listener) this.listeners.get(type)?.delete(listener);
        else this.listeners.delete(type);
        return this;
    }
    fire(type: string, event: MapEvent = {}) {
        for (const listener of this.listeners.get(type) ?? []) listener(event);
    }
}
function handler() {
    return {
        enabled: true,
        enable: vi.fn(function (this: { enabled: boolean }) {
            this.enabled = true;
        }),
        disable: vi.fn(function (this: { enabled: boolean }) {
            this.enabled = false;
        }),
    };
}
class FakeMap extends Evented {
    center: LocationPoint = { lat: 0, lng: 0 };
    zoom = 0;
    removed = false;
    dragging = handler();
    touchZoom = handler();
    doubleClickZoom = handler();
    constructor(
        public element: HTMLElement,
        public options: Record<string, unknown>,
    ) {
        super();
    }
    setView(center: LocationPoint, zoom: number) {
        this.center = { ...center };
        this.zoom = zoom;
        this.fire('viewreset');
    }
    panTo = vi.fn((center: LocationPoint) => {
        this.center = { ...center };
        this.fire('move');
    });
    panInside = vi.fn();
    getZoom() {
        return this.zoom;
    }
    getMinZoom() {
        return (this.options.minZoom as number | undefined) ?? 0;
    }
    getMaxZoom() {
        return (this.options.maxZoom as number | undefined) ?? 18;
    }
    zoomIn = vi.fn(() => {
        this.zoom = Math.min(this.zoom + 1, this.getMaxZoom());
        this.fire('zoom');
    });
    zoomOut = vi.fn(() => {
        this.zoom = Math.max(this.zoom - 1, this.getMinZoom());
        this.fire('zoom');
    });
    getBounds() {
        const { lat, lng } = this.center;
        return {
            getNorth: () => lat + 0.5,
            getSouth: () => lat - 0.5,
            getEast: () => lng + 1,
            getWest: () => lng - 1,
            contains: (p: LocationPoint) =>
                Math.abs(p.lat - lat) <= 0.5 && Math.abs(p.lng - lng) <= 1,
        };
    }
    getCenter() {
        return { ...this.center };
    }
    latLngToContainerPoint(p: LocationPoint) {
        return {
            x: 200 + (p.lng - this.center.lng) * 200,
            y: 100 - (p.lat - this.center.lat) * 200,
        };
    }
    containerPointToLatLng([x, y]: [number, number]) {
        return { lat: this.center.lat + (100 - y) / 200, lng: this.center.lng + (x - 200) / 200 };
    }
    invalidateSize = vi.fn();
    remove() {
        this.removed = true;
    }
}
class FakeLayer extends Evented {
    constructor(
        public url: string,
        public options: Record<string, unknown>,
    ) {
        super();
    }
    addTo() {
        return this;
    }
    setUrl = vi.fn((url: string) => {
        this.url = url;
    });
}

const library = vi.hoisted(() => ({
    maps: [] as unknown[],
    layers: [] as unknown[],
    fail: null as unknown,
}));
vi.mock('./loadMap', () => ({
    loadMap: () =>
        library.fail
            ? Promise.reject(library.fail)
            : Promise.resolve({
                  map: (element: HTMLElement, options: Record<string, unknown>) => {
                      const made = new FakeMap(element, options);
                      library.maps.push(made);
                      return made;
                  },
                  tileLayer: (url: string, options: Record<string, unknown>) => {
                      const made = new FakeLayer(url, options);
                      library.layers.push(made);
                      return made;
                  },
              }),
}));

const map = () => library.maps.at(-1) as FakeMap;
const layer = () => library.layers.at(-1) as FakeLayer;
const TILES = 'https://tiles.example/{z}/{x}/{y}.png';
const WORKSHOP = { lat: 50.937531, lng: 6.960279 };

let onValue = vi.fn<(value: LocationPoint) => void>();
let onError = vi.fn<(error: unknown) => void>();
let rerender: (props: Partial<LocationMapProps>) => void = () => {};

async function flushPromises(): Promise<void> {
    await act(async () => {
        for (let i = 0; i < 6; i++) await Promise.resolve();
    });
}

async function draw(props: Partial<LocationMapProps> & Record<string, unknown> = {}, ready = true) {
    let current = {
        tileUrl: TILES,
        attribution: 'Tiles © Example',
        label: 'Pick-up point',
        onValueChange: onValue,
        onLoadError: onError,
        ...props,
    } as LocationMapProps;
    const view = render(<LocationMap {...current} />);
    rerender = (next) => {
        current = { ...current, ...next };
        view.rerender(<LocationMap {...current} />);
    };
    await flushPromises();
    if (ready && library.maps.length > 0) {
        act(() => layer().fire('tileload'));
        await flushPromises();
    }
    return view;
}
const box = () => document.querySelector('[data-slot="location-map"]') as HTMLElement;
const marker = () =>
    document.querySelector('[data-slot="location-map-marker"]') as HTMLElement | null;
const emitted = () => onValue.mock.calls.map((args) => args[0]);
function key(name: string, init: KeyboardEventInit = {}) {
    fireEvent.keyDown(box(), { key: name, ...init });
}
function pointer(target: Element, type: string, init: Record<string, unknown>) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, { pointerId: 1, button: 0, pointerType: 'mouse', ...init });
    act(() => {
        target.dispatchEvent(event);
    });
    return event;
}

beforeEach(() => {
    library.maps.length = 0;
    library.layers.length = 0;
    library.fail = null;
    onValue = vi.fn();
    onError = vi.fn();
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.documentElement.classList.remove('dark');
});

describe('LocationMap: loading and building', () => {
    it('renders the loading state on a server, busy and with no tab stop', () => {
        const html = renderToString(<LocationMap tileUrl={TILES} attribution="x" />);
        expect(html).toContain('aria-busy="true"');
        expect(html).toContain('Loading the map…');
        expect(html).not.toContain('tabindex');
    });

    it('builds the map with the library keyboard, controls, wheel and animations off', async () => {
        await draw({ value: WORKSHOP }, false);
        expect(map().options).toMatchObject({
            keyboard: false,
            zoomControl: false,
            attributionControl: false,
            scrollWheelZoom: false,
            boxZoom: false,
            zoomAnimation: false,
            fadeAnimation: false,
        });
        expect(map().element.getAttribute('aria-hidden')).toBe('true');
        expect(map().center).toEqual(WORKSHOP);
        expect(map().zoom).toBe(15);
        expect(layer().url).toBe(TILES);
    });

    it('builds one map that stays under StrictMode', async () => {
        render(
            <StrictMode>
                <LocationMap tileUrl={TILES} attribution="x" />
            </StrictMode>,
        );
        await flushPromises();
        expect(library.maps.filter((made) => !(made as FakeMap).removed)).toHaveLength(1);
    });

    it('opens an empty map on its center at its zoom, or on the world', async () => {
        const first = await draw({ center: { lat: 51.2, lng: 7 }, zoom: 12 }, false);
        expect(map().center).toEqual({ lat: 51.2, lng: 7 });
        expect(map().zoom).toBe(12);
        first.unmount();
        await draw({}, false);
        expect(map().center).toEqual({ lat: 0, lng: 0 });
        expect(map().zoom).toBe(3);
    });

    it('hands the zoom range to the map and the tiles', async () => {
        await draw({ minZoom: 4, maxZoom: 17 }, false);
        expect(map().options).toMatchObject({ minZoom: 4, maxZoom: 17 });
        expect(layer().options).toEqual({ minZoom: 4, maxZoom: 17 });
    });

    it('is ready once the first tile is drawn: a tab stop, with its parts', async () => {
        await draw({ value: WORKSHOP });
        expect(box().getAttribute('data-state')).toBe('ready');
        expect(box().getAttribute('tabindex')).toBe('0');
        expect(box().hasAttribute('aria-busy')).toBe(false);
        expect(box().getAttribute('role')).toBe('group');
        expect(box().getAttribute('aria-roledescription')).toBe('map');
        expect(box().getAttribute('aria-label')).toBe('Pick-up point');
        const described = box().getAttribute('aria-describedby')!;
        expect(document.getElementById(described)?.textContent).toBe(
            'Arrow keys move the marker, plus and minus zoom.',
        );
        expect(marker()!.style.left).toBe('200px');
        expect(marker()!.style.top).toBe('100px');
        expect(
            [...document.querySelectorAll('[data-slot="location-map-zoom"]')].map((b) =>
                b.getAttribute('aria-label'),
            ),
        ).toEqual(['Zoom in', 'Zoom out']);
    });

    it('says it failed, and why to the caller, when the first tiles all fail', async () => {
        await draw({}, false);
        act(() => {
            layer().fire('tileerror', { error: 'gone' });
            layer().fire('load');
        });
        await flushPromises();
        const status = box().querySelector('[data-slot="location-map-status"]')!;
        expect(status.hasAttribute('role')).toBe(false);
        expect(status.textContent).toBe(
            'The map could not be loaded. The coordinates can still be typed.',
        );
        expect(onError.mock.calls).toEqual([['gone']]);
        expect(box().hasAttribute('tabindex')).toBe(false);
    });

    it('says the failure in the polite region that was there, empty, from the start', async () => {
        await draw({}, false);
        const polite = box().querySelector('[role="status"][aria-live="polite"]')!;
        expect(polite.textContent).toBe('');
        act(() => {
            layer().fire('tileerror', { error: 'gone' });
            layer().fire('load');
        });
        await flushPromises();
        expect(box().querySelectorAll('[role="status"]')).toHaveLength(1);
        expect(polite.textContent).toBe(
            'The map could not be loaded. The coordinates can still be typed.',
        );
    });

    it('tries other tiles once their template changes after a failure', async () => {
        await draw({}, false);
        act(() => {
            layer().fire('tileerror', { error: 'gone' });
            layer().fire('load');
        });
        await flushPromises();
        rerender({ tileUrl: 'https://other.example/{z}/{x}/{y}.png' });
        await flushPromises();
        expect(layer().setUrl).toHaveBeenCalledWith('https://other.example/{z}/{x}/{y}.png');
        expect(box().getAttribute('data-state')).toBe('loading');
        act(() => layer().fire('tileload'));
        await flushPromises();
        expect(box().getAttribute('data-state')).toBe('ready');
        rerender({ tileUrl: 'https://third.example/{z}/{x}/{y}.png' });
        await flushPromises();
        act(() => {
            layer().fire('tileerror', { error: 'again' });
            layer().fire('load');
        });
        await flushPromises();
        expect(box().getAttribute('data-state')).toBe('failed');
        expect(onError.mock.calls).toEqual([['gone'], ['again']]);
    });

    it('leaves a later failed tile blank once one was drawn', async () => {
        await draw();
        act(() => {
            layer().fire('tileerror', { error: 'one' });
            layer().fire('load');
        });
        expect(box().getAttribute('data-state')).toBe('ready');
        expect(onError).not.toHaveBeenCalled();
    });

    it('says it failed when the library cannot be loaded', async () => {
        library.fail = new Error('offline');
        await draw({}, false);
        expect(box().getAttribute('data-state')).toBe('failed');
        expect(onError.mock.calls).toEqual([[library.fail]]);
    });

    it('takes the map out when it is unmounted, and builds nothing after', async () => {
        const view = await draw();
        const built = map();
        view.unmount();
        expect(built.removed).toBe(true);
        library.maps.length = 0;
        const early = render(<LocationMap tileUrl={TILES} attribution="x" />);
        early.unmount();
        await flushPromises();
        expect(library.maps).toEqual([]);
    });

    it("clears the library sheet's grey and, while a press sets the point, its grab hand", async () => {
        await draw();
        const canvas = () => box().firstElementChild!;
        expect([...canvas().classList]).toEqual(
            expect.arrayContaining(['isolate', 'bg-transparent!']),
        );
        expect(box().classList).toContain('[&_.leaflet-grab]:cursor-[inherit]!');
        rerender({ readOnly: true });
        expect(box().classList).not.toContain('[&_.leaflet-grab]:cursor-[inherit]!');
    });

    it('puts attributes and the class on the box, and runs a consumer key handler first', async () => {
        const order: string[] = [];
        await draw({
            value: { lat: 0, lng: 0 },
            className: 'h-80',
            id: 'depot-map',
            'data-test': 'x',
            onKeyDown: () => order.push('consumer'),
            onValueChange: () => order.push('own'),
        });
        expect(box().classList).toContain('h-80');
        expect(box().classList).toContain('isolate');
        expect(box().classList).not.toContain('h-64');
        expect(box().id).toBe('depot-map');
        expect(box().getAttribute('data-test')).toBe('x');
        key('ArrowUp');
        expect(order).toEqual(['consumer', 'own']);
    });

    it("takes a caller's name over its label, and keeps a caller's description first", async () => {
        const view = await draw({
            'aria-label': 'Where to collect',
            'aria-describedby': 'own-note',
        });
        expect(box().getAttribute('aria-label')).toBe('Where to collect');
        const ids = box().getAttribute('aria-describedby')!.split(' ');
        expect(ids[0]).toBe('own-note');
        expect(ids).toHaveLength(2);
        expect(document.getElementById(ids[1]!)?.textContent).toContain('Arrow keys');
        view.unmount();
        await draw({ label: undefined });
        expect(box().hasAttribute('aria-label')).toBe(false);
    });

    it("keeps a field's hint and error beside its own description", async () => {
        render(
            <FormField id="drop" label="Drop-off" hint="Press the map." error="Set a place.">
                {(field) => (
                    <LocationMap
                        tileUrl={TILES}
                        attribution="Tiles © Example"
                        aria-describedby={field.describedBy}
                    />
                )}
            </FormField>,
        );
        await flushPromises();
        act(() => layer().fire('tileload'));
        await flushPromises();
        const ids = box().getAttribute('aria-describedby')!.split(' ');
        expect(ids.slice(0, 2)).toEqual(['drop-hint', 'drop-error']);
        expect(document.getElementById(ids[2]!)?.textContent).toContain('Arrow keys');
    });

    it("keeps its own state attributes over a consumer's", async () => {
        await draw({
            value: WORKSHOP,
            tabIndex: -1,
            'data-slot': 'x',
            'aria-roledescription': 'y',
        } as never);
        expect(box().getAttribute('tabindex')).toBe('0');
        expect(box().getAttribute('aria-roledescription')).toBe('map');
    });
});

describe('LocationMap: tiles', () => {
    it('draws the dark tiles while the map is in dark mode, and follows the mode', async () => {
        await draw({ tileUrlDark: 'https://tiles.example/dark/{z}/{x}/{y}.png' }, false);
        expect(layer().url).toBe(TILES);
        act(() => applyTheme('dark', 'test.mode'));
        await flushPromises();
        expect(layer().setUrl).toHaveBeenLastCalledWith(
            'https://tiles.example/dark/{z}/{x}/{y}.png',
        );
        act(() => applyTheme('light', 'test.mode'));
        await flushPromises();
        expect(layer().setUrl).toHaveBeenLastCalledWith(TILES);
    });

    it('draws the same tiles in both modes without a dark template', async () => {
        document.documentElement.classList.add('dark');
        await draw({}, false);
        expect(layer().url).toBe(TILES);
        expect(layer().setUrl).not.toHaveBeenCalled();
    });

    it('starts on the dark tiles inside a dark subtree, and hands them on no second time', async () => {
        const host = document.createElement('div');
        host.className = 'dark';
        document.body.append(host);
        render(<LocationMap tileUrl={TILES} tileUrlDark="dark/{z}" attribution="x" />, {
            container: host,
        });
        await flushPromises();
        expect(layer().url).toBe('dark/{z}');
        expect(layer().setUrl).not.toHaveBeenCalled();
        cleanup();
        host.remove();
    });
});

describe('LocationMap: the attribution', () => {
    it('draws text and web links, never another scheme as a link', async () => {
        await draw({
            attribution: [
                { text: 'Tiles ©' },
                { text: 'Example Maps', href: 'https://tiles.example/about' },
                { text: 'trap', href: 'javascript:alert(1)' },
            ],
        });
        const plate = document.querySelector('[data-slot="location-map-attribution"]')!;
        expect(plate.textContent).toBe('Tiles © Example Maps trap');
        const links = plate.querySelectorAll('a');
        expect(links).toHaveLength(1);
        expect(links[0]!.getAttribute('href')).toBe('https://tiles.example/about');
        expect(links[0]!.getAttribute('target')).toBe('_blank');
        expect(links[0]!.getAttribute('rel')).toBe('noopener noreferrer');
    });
});

describe('LocationMap: pointer', () => {
    it('sets the point a press on the map names', async () => {
        await draw({ value: null });
        act(() => map().fire('click', { latlng: { lat: 50.9, lng: 6.9 } }));
        expect(emitted()).toEqual([{ lat: 50.9, lng: 6.9 }]);
    });

    it('wraps a press past the date line, or on a copy of the world, round to its place', async () => {
        await draw({ value: null });
        act(() => map().fire('click', { latlng: { lat: -17.7, lng: 181.5 } }));
        act(() => map().fire('click', { latlng: { lat: 50.9, lng: 366.9 } }));
        act(() => map().fire('click', { latlng: { lat: 0.123456789123, lng: 0.987654321987 } }));
        expect(emitted()).toEqual([
            { lat: -17.7, lng: -178.5 },
            { lat: 50.9, lng: 6.9 },
            { lat: 0.12345679, lng: 0.98765432 },
        ]);
    });

    it('keeps its own point without a value', async () => {
        await draw();
        act(() => map().fire('click', { latlng: { lat: 50.9, lng: 6.9 } }));
        expect(marker()).not.toBeNull();
    });

    it('drags the marker by mouse, keeping the grip, and sets the point once, on release', async () => {
        await draw({ defaultValue: { lat: 0, lng: 0 } });
        pointer(marker()!, 'pointerdown', { clientX: 200, clientY: 90 });
        expect(marker()!.classList).toContain('-translate-y-[calc(100%+8px)]');
        expect(document.querySelector('svg path[d="M6 0v12M0 6h12"]')).not.toBeNull();
        pointer(marker()!, 'pointermove', { clientX: 220, clientY: 70 });
        pointer(marker()!, 'pointermove', { clientX: 240, clientY: 50 });
        expect(emitted()).toEqual([]);
        expect(marker()!.style.left).toBe('240px');
        pointer(marker()!, 'pointerup', { clientX: 240, clientY: 50 });
        expect(emitted()).toEqual([{ lat: 0.2, lng: 0.2 }]);
        expect(marker()!.classList).not.toContain('-translate-y-[calc(100%+8px)]');
    });

    it('sets nothing when the pointer is cancelled', async () => {
        await draw({ value: { lat: 0, lng: 0 } });
        pointer(marker()!, 'pointerdown', { clientX: 200, clientY: 100 });
        pointer(marker()!, 'pointermove', { clientX: 260, clientY: 100 });
        pointer(marker()!, 'pointercancel', {});
        expect(emitted()).toEqual([]);
        expect(marker()!.style.left).toBe('200px');
    });

    it('lifts the marker under a finger only after it rests there', async () => {
        vi.useFakeTimers();
        await draw({ value: { lat: 0, lng: 0 } });
        pointer(marker()!, 'pointerdown', { clientX: 200, clientY: 100, pointerType: 'touch' });
        pointer(marker()!, 'pointermove', { clientX: 203, clientY: 100, pointerType: 'touch' });
        expect(emitted()).toEqual([]);
        act(() => vi.advanceTimersByTime(400));
        pointer(marker()!, 'pointermove', { clientX: 240, clientY: 100, pointerType: 'touch' });
        expect(emitted()).toEqual([]);
        pointer(marker()!, 'pointerup', { pointerType: 'touch' });
        expect(emitted()).toEqual([{ lat: 0, lng: 0.2 }]);
    });

    it('drops a finger that moves before it has rested', async () => {
        vi.useFakeTimers();
        await draw({ value: { lat: 0, lng: 0 } });
        pointer(marker()!, 'pointerdown', { clientX: 200, clientY: 100, pointerType: 'touch' });
        pointer(marker()!, 'pointermove', { clientX: 220, clientY: 100, pointerType: 'touch' });
        act(() => vi.advanceTimersByTime(400));
        pointer(marker()!, 'pointermove', { clientX: 260, clientY: 100, pointerType: 'touch' });
        pointer(marker()!, 'pointerup', {});
        expect(emitted()).toEqual([]);
    });

    it('keeps the map still during a drag and brings the dropped point into view', async () => {
        await draw({ defaultValue: { lat: 0, lng: 0 } });
        map().panInside.mockClear();
        pointer(marker()!, 'pointerdown', { clientX: 200, clientY: 100 });
        pointer(marker()!, 'pointermove', { clientX: 380, clientY: 100 });
        await flushPromises();
        expect(map().panInside).not.toHaveBeenCalled();
        expect(map().panTo).not.toHaveBeenCalled();
        pointer(marker()!, 'pointerup', {});
        await flushPromises();
        expect(map().panInside).toHaveBeenCalledWith(
            { lat: 0, lng: 0.9 },
            { padding: [48, 48], animate: false },
        );
        rerender({ value: { lat: 40, lng: 2 } });
        await flushPromises();
        expect(map().panTo).toHaveBeenLastCalledWith({ lat: 40, lng: 2 }, { animate: false });
    });

    it('draws and looks for a point on the copy of the world in view', async () => {
        await draw({ value: WORKSHOP });
        // A pan of one whole turn east: the library's view is on the next copy of the world.
        act(() => map().panTo({ lat: WORKSHOP.lat, lng: WORKSHOP.lng + 360 }));
        await flushPromises();
        expect(marker()!.style.left).toBe('200px');
        map().panTo.mockClear();
        rerender({ value: { lat: WORKSHOP.lat, lng: 7.5 } });
        await flushPromises();
        expect(map().panTo).not.toHaveBeenCalled();
        expect(map().panInside).toHaveBeenLastCalledWith(
            { lat: WORKSHOP.lat, lng: 367.5 },
            { padding: [48, 48], animate: false },
        );
    });
});

describe('LocationMap: keys', () => {
    it('moves the marker by a twentieth of the view, a quarter with Shift', async () => {
        await draw({ value: { lat: 0, lng: 0 } });
        key('ArrowUp');
        key('ArrowRight', { shiftKey: true });
        expect(emitted()).toEqual([
            { lat: 0.05, lng: 0 },
            { lat: 0, lng: 0.5 },
        ]);
    });

    it('leaves the arrows with a modifier, and every key of a part inside it, alone', async () => {
        await draw({ value: { lat: 0, lng: 0 } });
        key('ArrowUp', { altKey: true });
        key('ArrowUp', { metaKey: true });
        fireEvent.keyDown(document.querySelector('[data-slot="location-map-zoom"]')!, {
            key: 'ArrowUp',
        });
        expect(emitted()).toEqual([]);
    });

    it('puts a marker in the middle on Enter when there is none, and only then', async () => {
        await draw({ value: null, center: { lat: 10, lng: 20 }, zoom: 9 });
        key('ArrowUp');
        expect(emitted()).toEqual([]);
        key('Enter');
        expect(emitted()).toEqual([{ lat: 10, lng: 20 }]);
    });

    it('zooms on plus and minus, and brings the marker back into view on Home', async () => {
        await draw({ value: WORKSHOP });
        key('+');
        key('-');
        key('=');
        expect(map().zoomIn).toHaveBeenCalledTimes(2);
        expect(map().zoomOut).toHaveBeenCalledTimes(1);
        map().panTo.mockClear();
        key('Home');
        expect(map().panTo).toHaveBeenCalledWith(WORKSHOP, { animate: false });
    });

    it('says where the marker is once the keys rest', async () => {
        vi.useFakeTimers();
        await draw();
        key('Enter');
        key('ArrowUp');
        const region = () => box().querySelector('[aria-live="polite"]')!.textContent;
        act(() => vi.advanceTimersByTime(699));
        expect(region()).toBe('');
        act(() => vi.advanceTimersByTime(1));
        expect(region()).toBe('Marker at 0.05, 0');
    });

    it('zooms from the plate, and keeps the focus on a button at the end of the range', async () => {
        await draw({ value: WORKSHOP, maxZoom: 16 });
        const [zoomIn, zoomOut] = document.querySelectorAll<HTMLButtonElement>(
            '[data-slot="location-map-zoom"]',
        );
        act(() => zoomIn!.focus());
        fireEvent.click(zoomIn!);
        expect(map().zoom).toBe(16);
        expect(zoomIn!.hasAttribute('disabled')).toBe(false);
        expect(zoomIn!.getAttribute('aria-disabled')).toBe('true');
        expect(document.activeElement).toBe(zoomIn);
        expect(zoomOut!.hasAttribute('aria-disabled')).toBe(false);
        map().zoomIn.mockClear();
        fireEvent.click(zoomIn!);
        expect(map().zoomIn).not.toHaveBeenCalled();
    });

    it('never moves a typed latitude past the limit against the arrow', async () => {
        await draw({ value: { lat: 89, lng: 7 } });
        key('ArrowUp');
        expect(emitted()).toEqual([]);
        key('ArrowRight');
        expect(emitted()).toEqual([{ lat: 89, lng: 7.1 }]);
    });

    it('crosses the date line with the arrows, without jumping the view back', async () => {
        await draw({ value: { lat: 0, lng: 179.95 } });
        map().panInside.mockClear();
        key('ArrowRight');
        await flushPromises();
        expect(emitted()).toEqual([{ lat: 0, lng: -179.95 }]);
        expect(map().panTo).not.toHaveBeenCalled();
        expect(map().panInside).toHaveBeenCalledWith(
            { lat: 0, lng: 180.05 },
            { padding: [48, 48], animate: false },
        );
    });
});

describe('LocationMap: the wheel', () => {
    function wheel(init: WheelEventInit) {
        const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
        act(() => {
            box().dispatchEvent(event);
        });
        return event;
    }

    it('lets the wheel scroll the page inline, unless Ctrl or Meta is held', async () => {
        await draw({ value: WORKSHOP });
        expect(wheel({ deltaY: -120 }).defaultPrevented).toBe(false);
        expect(map().zoomIn).not.toHaveBeenCalled();
        expect(wheel({ deltaY: -120, ctrlKey: true }).defaultPrevented).toBe(true);
        expect(map().zoomIn).toHaveBeenCalledTimes(1);
    });

    it('zooms on the wheel in a dialog, a step per hundred pixels', async () => {
        await draw({ value: WORKSHOP, layout: 'dialog' });
        wheel({ deltaY: 60 });
        expect(map().zoomOut).not.toHaveBeenCalled();
        wheel({ deltaY: 60 });
        expect(map().zoomOut).toHaveBeenCalledTimes(1);
    });
});

describe('LocationMap: the empty line', () => {
    it('says how to set a point in a dialog while there is none', async () => {
        await draw({ value: null, layout: 'dialog' });
        const empty = document.querySelector('[data-slot="location-map-empty"]')!;
        expect(empty.textContent).toBe(
            'Type the coordinates, press the map, or press Enter on the map to put the marker in the middle.',
        );
        expect(box().getAttribute('aria-describedby')!.split(' ')[0]).toBe(empty.id);
        rerender({ value: WORKSHOP });
        expect(document.querySelector('[data-slot="location-map-empty"]')).toBeNull();
        expect(box().getAttribute('aria-describedby')!.split(' ')).toHaveLength(1);
    });

    it('says nothing inline, or when nothing can be set', async () => {
        await draw({ value: null });
        expect(document.querySelector('[data-slot="location-map-empty"]')).toBeNull();
        rerender({ layout: 'dialog', readOnly: true });
        expect(document.querySelector('[data-slot="location-map-empty"]')).toBeNull();
    });
});

describe('LocationMap: read-only', () => {
    it('shows the marker, is no tab stop and is described by its place', async () => {
        await draw({ value: WORKSHOP, readOnly: true });
        expect(box().hasAttribute('tabindex')).toBe(false);
        expect(box().classList).not.toContain('cursor-crosshair');
        const described = box().getAttribute('aria-describedby')!;
        expect(document.getElementById(described)?.textContent).toBe(
            'Marker at 50.937531, 6.960279',
        );
        expect(marker()!.classList).toContain('pointer-events-none');
    });

    it('sets nothing by a press, a drag or a key, and still zooms', async () => {
        await draw({ value: WORKSHOP, readOnly: true });
        act(() => map().fire('click', { latlng: { lat: 1, lng: 1 } }));
        pointer(marker()!, 'pointerdown', { clientX: 200, clientY: 100 });
        pointer(marker()!, 'pointermove', { clientX: 260, clientY: 100 });
        key('ArrowUp');
        key('Enter');
        expect(emitted()).toEqual([]);
        expect(map().dragging.disable).not.toHaveBeenCalled();
        fireEvent.click(document.querySelector('[data-slot="location-map-zoom"]')!);
        expect(map().zoomIn).toHaveBeenCalled();
    });

    it('has no description without a point', async () => {
        await draw({ value: null, readOnly: true });
        expect(box().hasAttribute('aria-describedby')).toBe(false);
    });
});

describe('LocationMap: disabled', () => {
    it('fades, takes no focus, stops panning and zooming and sets nothing', async () => {
        await draw({ value: WORKSHOP, disabled: true });
        expect(box().classList).toContain('opacity-50');
        expect(box().getAttribute('aria-disabled')).toBe('true');
        expect(box().hasAttribute('tabindex')).toBe(false);
        expect(map().dragging.disable).toHaveBeenCalled();
        expect(map().touchZoom.disable).toHaveBeenCalled();
        expect(map().doubleClickZoom.disable).toHaveBeenCalled();
        for (const button of document.querySelectorAll('[data-slot="location-map-zoom"]')) {
            expect(button.hasAttribute('disabled')).toBe(true);
            expect(button.hasAttribute('aria-disabled')).toBe(false);
            // The box's fade is the one fade: the buttons take none of their own.
            expect([...button.classList].some((name) => name.includes('opacity'))).toBe(false);
        }
        act(() => map().fire('click', { latlng: { lat: 1, lng: 1 } }));
        expect(emitted()).toEqual([]);
    });

    it('is drawn read-only, not faded, when read-only is set beside it', async () => {
        await draw({ value: WORKSHOP, disabled: true, readOnly: true });
        expect(box().classList).not.toContain('opacity-50');
        expect(box().hasAttribute('aria-disabled')).toBe(false);
        expect(map().dragging.disable).not.toHaveBeenCalled();
        expect(box().hasAttribute('tabindex')).toBe(false);
    });

    it('lets the map move again once enabled', async () => {
        await draw({ value: WORKSHOP, disabled: true });
        rerender({ disabled: false });
        expect(map().dragging.enable).toHaveBeenCalled();
        expect(box().getAttribute('tabindex')).toBe('0');
    });
});

describe('LocationMap: in a field', () => {
    it('reads its point from a parent and hands back what it sets', async () => {
        let seen: LocationPoint | null = null;
        function Host() {
            const [point, setPoint] = useState<LocationPoint | null>(WORKSHOP);
            seen = point;
            return (
                <LocationMap
                    tileUrl={TILES}
                    attribution="x"
                    value={point}
                    onValueChange={setPoint}
                />
            );
        }
        render(<Host />);
        await flushPromises();
        act(() => layer().fire('tileload'));
        act(() => map().fire('click', { latlng: { lat: 50.95, lng: 6.97 } }));
        expect(seen).toEqual({ lat: 50.95, lng: 6.97 });
    });
});
