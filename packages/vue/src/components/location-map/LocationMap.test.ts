import { applyTheme, type LocationPoint } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { FormField } from '../form-field';
import type { MapEvent } from './loadMap';
import LocationMap from './LocationMap.vue';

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

let wrapper: VueWrapper | undefined;
async function draw(props: Record<string, unknown> = {}, ready = true) {
    wrapper = mount(LocationMap, {
        props: { tileUrl: TILES, attribution: 'Tiles © Example', label: 'Pick-up point', ...props },
        attachTo: document.body,
    });
    await flushPromises();
    if (ready && library.maps.length > 0) {
        layer().fire('tileload');
        await flushPromises();
    }
    return wrapper;
}
const box = () => wrapper!.get('[data-slot="location-map"]');
const marker = () => wrapper!.find('[data-slot="location-map-marker"]');
const emitted = () =>
    (wrapper!.emitted('update:modelValue') ?? []).map((args) => args[0] as LocationPoint);
function key(name: string, init: KeyboardEventInit = {}) {
    return box().trigger('keydown', { key: name, ...init });
}
function pointer(target: Element, type: string, init: Record<string, unknown>) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, { pointerId: 1, button: 0, pointerType: 'mouse', ...init });
    target.dispatchEvent(event);
    return event;
}

beforeEach(() => {
    library.maps.length = 0;
    library.layers.length = 0;
    library.fail = null;
});
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    vi.useRealTimers();
    document.documentElement.classList.remove('dark');
});

describe('LocationMap: loading and building', () => {
    it('draws the loading state, busy and with no tab stop, before the library arrives', () => {
        wrapper = mount(LocationMap, { props: { tileUrl: TILES, attribution: 'x' } });
        expect(box().attributes('aria-busy')).toBe('true');
        expect(box().attributes('tabindex')).toBeUndefined();
        expect(box().attributes('data-state')).toBe('loading');
        expect(box().get('[data-slot="location-map-status"]').text()).toBe('Loading the map…');
    });

    it('builds the map with the library keyboard, controls, wheel and animations off', async () => {
        await draw({ modelValue: WORKSHOP }, false);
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

    it('opens an empty map on its center at its zoom, or on the world', async () => {
        await draw({ center: { lat: 51.2, lng: 7 }, zoom: 12 }, false);
        expect(map().center).toEqual({ lat: 51.2, lng: 7 });
        expect(map().zoom).toBe(12);
        wrapper!.unmount();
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
        await draw({ modelValue: WORKSHOP });
        expect(box().attributes('data-state')).toBe('ready');
        expect(box().attributes('tabindex')).toBe('0');
        expect(box().attributes('aria-busy')).toBeUndefined();
        expect(box().attributes('role')).toBe('group');
        expect(box().attributes('aria-roledescription')).toBe('map');
        expect(box().attributes('aria-label')).toBe('Pick-up point');
        const described = box().attributes('aria-describedby')!;
        expect(document.getElementById(described)?.textContent).toBe(
            'Arrow keys move the marker, plus and minus zoom.',
        );
        expect(marker().attributes('style')).toContain('left: 200px');
        expect(marker().attributes('style')).toContain('top: 100px');
        expect(
            wrapper!
                .findAll('[data-slot="location-map-zoom"]')
                .map((b) => b.attributes('aria-label')),
        ).toEqual(['Zoom in', 'Zoom out']);
    });

    it('says it failed, and why to the caller, when the first tiles all fail', async () => {
        await draw({}, false);
        layer().fire('tileerror', { error: 'gone' });
        layer().fire('load');
        await flushPromises();
        const status = box().get('[data-slot="location-map-status"]');
        expect(status.attributes('role')).toBeUndefined();
        expect(status.text()).toBe(
            'The map could not be loaded. The coordinates can still be typed.',
        );
        expect(wrapper!.emitted('load-error')).toEqual([['gone']]);
        expect(box().attributes('tabindex')).toBeUndefined();
    });

    it('says the failure in the polite region that was there, empty, from the start', async () => {
        await draw({}, false);
        const polite = box().get('[role="status"][aria-live="polite"]');
        expect(polite.text()).toBe('');
        layer().fire('tileerror', { error: 'gone' });
        layer().fire('load');
        await flushPromises();
        expect(box().findAll('[role="status"]')).toHaveLength(1);
        expect(polite.text()).toBe(
            'The map could not be loaded. The coordinates can still be typed.',
        );
    });

    it('tries other tiles once their template changes after a failure', async () => {
        await draw({}, false);
        layer().fire('tileerror', { error: 'gone' });
        layer().fire('load');
        await flushPromises();
        await wrapper!.setProps({ tileUrl: 'https://other.example/{z}/{x}/{y}.png' });
        expect(layer().setUrl).toHaveBeenCalledWith('https://other.example/{z}/{x}/{y}.png');
        expect(box().attributes('data-state')).toBe('loading');
        layer().fire('tileload');
        await flushPromises();
        expect(box().attributes('data-state')).toBe('ready');
        await wrapper!.setProps({ tileUrl: 'https://third.example/{z}/{x}/{y}.png' });
        layer().fire('tileerror', { error: 'again' });
        layer().fire('load');
        await flushPromises();
        expect(box().attributes('data-state')).toBe('failed');
        expect(wrapper!.emitted('load-error')).toEqual([['gone'], ['again']]);
    });

    it('leaves a later failed tile blank once one was drawn', async () => {
        await draw();
        layer().fire('tileerror', { error: 'one' });
        layer().fire('load');
        await flushPromises();
        expect(box().attributes('data-state')).toBe('ready');
        expect(wrapper!.emitted('load-error')).toBeUndefined();
    });

    it('says it failed when the library cannot be loaded', async () => {
        library.fail = new Error('offline');
        await draw({}, false);
        expect(box().attributes('data-state')).toBe('failed');
        expect(wrapper!.emitted('load-error')).toEqual([[library.fail]]);
    });

    it('takes the map out when it is unmounted, and builds nothing after', async () => {
        await draw();
        const built = map();
        wrapper!.unmount();
        wrapper = undefined;
        expect(built.removed).toBe(true);
        library.maps.length = 0;
        const early = mount(LocationMap, { props: { tileUrl: TILES, attribution: 'x' } });
        early.unmount();
        await flushPromises();
        expect(library.maps).toEqual([]);
    });

    it("clears the library sheet's grey and, while a press sets the point, its grab hand", async () => {
        await draw();
        const canvas = () => wrapper!.get('[data-slot="location-map"] > div');
        expect(canvas().classes()).toEqual(expect.arrayContaining(['isolate', 'bg-transparent!']));
        expect(box().classes()).toContain('[&_.leaflet-grab]:cursor-[inherit]!');
        await wrapper!.setProps({ readonly: true });
        expect(box().classes()).not.toContain('[&_.leaflet-grab]:cursor-[inherit]!');
    });

    it('puts attributes and the class on the box', async () => {
        await draw({ class: 'h-80', id: 'depot-map', 'data-test': 'x' });
        expect(box().classes()).toEqual(expect.arrayContaining(['h-80', 'isolate', 'relative']));
        expect(box().classes()).not.toContain('h-64');
        expect(box().attributes('id')).toBe('depot-map');
        expect(box().attributes('data-test')).toBe('x');
    });

    it("takes a caller's name over its label, and keeps a caller's description first", async () => {
        await draw({ 'aria-label': 'Where to collect', 'aria-describedby': 'own-note' });
        expect(box().attributes('aria-label')).toBe('Where to collect');
        const ids = box().attributes('aria-describedby')!.split(' ');
        expect(ids[0]).toBe('own-note');
        expect(ids).toHaveLength(2);
        expect(document.getElementById(ids[1]!)?.textContent).toContain('Arrow keys');
        wrapper!.unmount();
        await draw({ label: undefined });
        expect(box().attributes('aria-label')).toBeUndefined();
    });

    it("keeps a field's hint and error beside its own description", async () => {
        wrapper = mount(
            defineComponent(
                () => () =>
                    h(
                        FormField,
                        {
                            id: 'drop',
                            label: 'Drop-off',
                            hint: 'Press the map.',
                            error: 'Set a place.',
                        },
                        {
                            default: (field: { describedBy?: string }) =>
                                h(LocationMap, {
                                    tileUrl: TILES,
                                    attribution: 'Tiles © Example',
                                    'aria-describedby': field.describedBy,
                                }),
                        },
                    ),
            ),
            { attachTo: document.body },
        );
        await flushPromises();
        layer().fire('tileload');
        await flushPromises();
        const ids = box().attributes('aria-describedby')!.split(' ');
        expect(ids.slice(0, 2)).toEqual(['drop-hint', 'drop-error']);
        expect(document.getElementById(ids[2]!)?.textContent).toContain('Arrow keys');
    });
});

describe('LocationMap: tiles', () => {
    it('draws the dark tiles while the map is in dark mode, and follows the mode', async () => {
        await draw({ tileUrlDark: 'https://tiles.example/dark/{z}/{x}/{y}.png' }, false);
        expect(layer().url).toBe(TILES);
        applyTheme('dark', 'test.mode');
        await flushPromises();
        expect(layer().setUrl).toHaveBeenLastCalledWith(
            'https://tiles.example/dark/{z}/{x}/{y}.png',
        );
        applyTheme('light', 'test.mode');
        await flushPromises();
        expect(layer().setUrl).toHaveBeenLastCalledWith(TILES);
    });

    it('draws the same tiles in both modes without a dark template', async () => {
        document.documentElement.classList.add('dark');
        await draw({}, false);
        expect(layer().url).toBe(TILES);
    });

    it('starts on the dark tiles inside a dark subtree', async () => {
        const host = document.createElement('div');
        host.className = 'dark';
        document.body.append(host);
        wrapper = mount(LocationMap, {
            props: { tileUrl: TILES, tileUrlDark: 'dark/{z}', attribution: 'x' },
            attachTo: host,
        });
        await flushPromises();
        expect(layer().url).toBe('dark/{z}');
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
        const plate = wrapper!.get('[data-slot="location-map-attribution"]');
        expect(plate.text()).toBe('Tiles © Example Maps trap');
        const links = plate.findAll('a');
        expect(links).toHaveLength(1);
        expect(links[0]!.attributes()).toMatchObject({
            href: 'https://tiles.example/about',
            target: '_blank',
            rel: 'noopener noreferrer',
        });
    });
});

describe('LocationMap: pointer', () => {
    it('sets the point a press on the map names', async () => {
        await draw({ modelValue: null });
        map().fire('click', { latlng: { lat: 50.9, lng: 6.9 } });
        expect(emitted()).toEqual([{ lat: 50.9, lng: 6.9 }]);
    });

    it('wraps a press past the date line, or on a copy of the world, round to its place', async () => {
        await draw({ modelValue: null });
        map().fire('click', { latlng: { lat: -17.7, lng: 181.5 } });
        map().fire('click', { latlng: { lat: 50.9, lng: 366.9 } });
        map().fire('click', { latlng: { lat: 0.123456789123, lng: 0.987654321987 } });
        expect(emitted()).toEqual([
            { lat: -17.7, lng: -178.5 },
            { lat: 50.9, lng: 6.9 },
            { lat: 0.12345679, lng: 0.98765432 },
        ]);
    });

    it('keeps its own point without a model', async () => {
        await draw();
        map().fire('click', { latlng: { lat: 50.9, lng: 6.9 } });
        await flushPromises();
        expect(marker().exists()).toBe(true);
    });

    it('drags the marker by mouse, keeping the grip, and sets the point once, on release', async () => {
        await draw({ modelValue: { lat: 0, lng: 0 } });
        const pin = marker().element;
        pointer(pin, 'pointerdown', { clientX: 200, clientY: 90 });
        await flushPromises();
        expect(marker().classes()).toContain('-translate-y-[calc(100%+8px)]');
        expect(wrapper!.find('svg path[d="M6 0v12M0 6h12"]').exists()).toBe(true);
        pointer(pin, 'pointermove', { clientX: 220, clientY: 70 });
        pointer(pin, 'pointermove', { clientX: 240, clientY: 50 });
        await flushPromises();
        expect(emitted()).toEqual([]);
        expect(marker().attributes('style')).toContain('left: 240px');
        pointer(pin, 'pointerup', { clientX: 240, clientY: 50 });
        await flushPromises();
        expect(emitted()).toEqual([{ lat: 0.2, lng: 0.2 }]);
        expect(marker().classes()).not.toContain('-translate-y-[calc(100%+8px)]');
    });

    it('sets nothing when the pointer is cancelled', async () => {
        await draw({ modelValue: { lat: 0, lng: 0 } });
        const pin = marker().element;
        pointer(pin, 'pointerdown', { clientX: 200, clientY: 100 });
        pointer(pin, 'pointermove', { clientX: 260, clientY: 100 });
        pointer(pin, 'pointercancel', {});
        await flushPromises();
        expect(emitted()).toEqual([]);
        expect(marker().attributes('style')).toContain('left: 200px');
    });

    it('lifts the marker under a finger only after it rests there', async () => {
        vi.useFakeTimers();
        await draw({ modelValue: { lat: 0, lng: 0 } });
        const pin = marker().element;
        pointer(pin, 'pointerdown', { clientX: 200, clientY: 100, pointerType: 'touch' });
        pointer(pin, 'pointermove', { clientX: 203, clientY: 100, pointerType: 'touch' });
        expect(emitted()).toEqual([]);
        vi.advanceTimersByTime(400);
        pointer(pin, 'pointermove', { clientX: 240, clientY: 100, pointerType: 'touch' });
        expect(emitted()).toEqual([]);
        pointer(pin, 'pointerup', { pointerType: 'touch' });
        expect(emitted()).toEqual([{ lat: 0, lng: 0.2 }]);
    });

    it('drops a finger that moves before it has rested', async () => {
        vi.useFakeTimers();
        await draw({ modelValue: { lat: 0, lng: 0 } });
        const pin = marker().element;
        pointer(pin, 'pointerdown', { clientX: 200, clientY: 100, pointerType: 'touch' });
        pointer(pin, 'pointermove', { clientX: 220, clientY: 100, pointerType: 'touch' });
        vi.advanceTimersByTime(400);
        pointer(pin, 'pointermove', { clientX: 260, clientY: 100, pointerType: 'touch' });
        pointer(pin, 'pointerup', {});
        expect(emitted()).toEqual([]);
    });

    it('keeps the map still during a drag and brings the dropped point into view', async () => {
        await draw();
        await wrapper!.setProps({ modelValue: { lat: 0, lng: 0 } });
        map().panInside.mockClear();
        const pin = marker().element;
        pointer(pin, 'pointerdown', { clientX: 200, clientY: 100 });
        pointer(pin, 'pointermove', { clientX: 380, clientY: 100 });
        await flushPromises();
        expect(map().panInside).not.toHaveBeenCalled();
        expect(map().panTo).not.toHaveBeenCalled();
        pointer(pin, 'pointerup', {});
        await wrapper!.setProps({ modelValue: emitted().at(-1) });
        expect(map().panInside).toHaveBeenCalledWith(
            { lat: 0, lng: 0.9 },
            { padding: [48, 48], animate: false },
        );
        await wrapper!.setProps({ modelValue: { lat: 40, lng: 2 } });
        expect(map().panTo).toHaveBeenLastCalledWith({ lat: 40, lng: 2 }, { animate: false });
    });

    it('draws and looks for a point on the copy of the world in view', async () => {
        await draw({ modelValue: WORKSHOP });
        // A pan of one whole turn east: the library's view is on the next copy of the world.
        map().panTo({ lat: WORKSHOP.lat, lng: WORKSHOP.lng + 360 });
        await flushPromises();
        expect(marker().attributes('style')).toContain('left: 200px');
        map().panTo.mockClear();
        await wrapper!.setProps({ modelValue: { lat: WORKSHOP.lat, lng: 7.5 } });
        expect(map().panTo).not.toHaveBeenCalled();
        expect(map().panInside).toHaveBeenLastCalledWith(
            { lat: WORKSHOP.lat, lng: 367.5 },
            { padding: [48, 48], animate: false },
        );
    });
});

describe('LocationMap: keys', () => {
    it('moves the marker by a twentieth of the view, a quarter with Shift', async () => {
        await draw({ modelValue: { lat: 0, lng: 0 } });
        await key('ArrowUp');
        await key('ArrowRight', { shiftKey: true });
        expect(emitted()).toEqual([
            { lat: 0.05, lng: 0 },
            { lat: 0, lng: 0.5 },
        ]);
    });

    it('leaves the arrows with a modifier, and every key of a part inside it, alone', async () => {
        await draw({ modelValue: { lat: 0, lng: 0 } });
        await key('ArrowUp', { altKey: true });
        await key('ArrowUp', { metaKey: true });
        await wrapper!
            .get('[data-slot="location-map-zoom"]')
            .trigger('keydown', { key: 'ArrowUp' });
        expect(emitted()).toEqual([]);
    });

    it('puts a marker in the middle on Enter when there is none, and only then', async () => {
        await draw({ modelValue: null, center: { lat: 10, lng: 20 }, zoom: 9 });
        await key('ArrowUp');
        expect(emitted()).toEqual([]);
        await key('Enter');
        expect(emitted()).toEqual([{ lat: 10, lng: 20 }]);
    });

    it('zooms on plus and minus, and brings the marker back into view on Home', async () => {
        await draw({ modelValue: WORKSHOP });
        await key('+');
        await key('-');
        await key('=');
        expect(map().zoomIn).toHaveBeenCalledTimes(2);
        expect(map().zoomOut).toHaveBeenCalledTimes(1);
        map().panTo.mockClear();
        await key('Home');
        expect(map().panTo).toHaveBeenCalledWith(WORKSHOP, { animate: false });
    });

    it('says where the marker is once the keys rest', async () => {
        vi.useFakeTimers();
        await draw();
        await key('Enter');
        await key('ArrowUp');
        const region = () => box().findAll('[aria-live="polite"]')[0]!.text();
        vi.advanceTimersByTime(699);
        expect(region()).toBe('');
        vi.advanceTimersByTime(1);
        await flushPromises();
        expect(region()).toBe('Marker at 0.05, 0');
    });

    it('zooms from the plate, and keeps the focus on a button at the end of the range', async () => {
        await draw({ modelValue: WORKSHOP, maxZoom: 16 });
        const [zoomIn, zoomOut] = wrapper!.findAll('[data-slot="location-map-zoom"]');
        (zoomIn!.element as HTMLButtonElement).focus();
        await zoomIn!.trigger('click');
        expect(map().zoom).toBe(16);
        expect(zoomIn!.attributes('disabled')).toBeUndefined();
        expect(zoomIn!.attributes('aria-disabled')).toBe('true');
        expect(document.activeElement).toBe(zoomIn!.element);
        expect(zoomOut!.attributes('aria-disabled')).toBeUndefined();
        map().zoomIn.mockClear();
        await zoomIn!.trigger('click');
        expect(map().zoomIn).not.toHaveBeenCalled();
    });

    it('never moves a typed latitude past the limit against the arrow', async () => {
        await draw({ modelValue: { lat: 89, lng: 7 } });
        await key('ArrowUp');
        expect(emitted()).toEqual([]);
        await key('ArrowRight');
        expect(emitted()).toEqual([{ lat: 89, lng: 7.1 }]);
    });

    it('crosses the date line with the arrows, without jumping the view back', async () => {
        await draw({ modelValue: { lat: 0, lng: 179.95 } });
        map().panInside.mockClear();
        await key('ArrowRight');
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
        box().element.dispatchEvent(event);
        return event;
    }

    it('lets the wheel scroll the page inline, unless Ctrl or Meta is held', async () => {
        await draw({ modelValue: WORKSHOP });
        expect(wheel({ deltaY: -120 }).defaultPrevented).toBe(false);
        expect(map().zoomIn).not.toHaveBeenCalled();
        expect(wheel({ deltaY: -120, ctrlKey: true }).defaultPrevented).toBe(true);
        expect(map().zoomIn).toHaveBeenCalledTimes(1);
    });

    it('zooms on the wheel in a dialog, a step per hundred pixels', async () => {
        await draw({ modelValue: WORKSHOP, layout: 'dialog' });
        wheel({ deltaY: 60 });
        expect(map().zoomOut).not.toHaveBeenCalled();
        wheel({ deltaY: 60 });
        expect(map().zoomOut).toHaveBeenCalledTimes(1);
    });
});

describe('LocationMap: the empty line', () => {
    it('says how to set a point in a dialog while there is none', async () => {
        await draw({ modelValue: null, layout: 'dialog' });
        const empty = wrapper!.get('[data-slot="location-map-empty"]');
        expect(empty.text()).toBe(
            'Type the coordinates, press the map, or press Enter on the map to put the marker in the middle.',
        );
        expect(box().attributes('aria-describedby')!.split(' ')[0]).toBe(empty.attributes('id'));
        await wrapper!.setProps({ modelValue: WORKSHOP });
        expect(wrapper!.find('[data-slot="location-map-empty"]').exists()).toBe(false);
        expect(box().attributes('aria-describedby')!.split(' ')).toHaveLength(1);
    });

    it('says nothing inline, or when nothing can be set', async () => {
        await draw({ modelValue: null });
        expect(wrapper!.find('[data-slot="location-map-empty"]').exists()).toBe(false);
        await wrapper!.setProps({ layout: 'dialog', readonly: true });
        expect(wrapper!.find('[data-slot="location-map-empty"]').exists()).toBe(false);
    });
});

describe('LocationMap: read-only', () => {
    it('shows the marker, is no tab stop and is described by its place', async () => {
        await draw({ modelValue: WORKSHOP, readonly: true });
        expect(box().attributes('tabindex')).toBeUndefined();
        expect(box().classes()).not.toContain('cursor-crosshair');
        const described = box().attributes('aria-describedby')!;
        expect(document.getElementById(described)?.textContent).toBe(
            'Marker at 50.937531, 6.960279',
        );
        expect(marker().classes()).toContain('pointer-events-none');
    });

    it('sets nothing by a press, a drag or a key, and still zooms', async () => {
        await draw({ modelValue: WORKSHOP, readonly: true });
        map().fire('click', { latlng: { lat: 1, lng: 1 } });
        pointer(marker().element, 'pointerdown', { clientX: 200, clientY: 100 });
        pointer(marker().element, 'pointermove', { clientX: 260, clientY: 100 });
        await key('ArrowUp');
        await key('Enter');
        expect(emitted()).toEqual([]);
        expect(map().dragging.disable).not.toHaveBeenCalled();
        await wrapper!.get('[data-slot="location-map-zoom"]').trigger('click');
        expect(map().zoomIn).toHaveBeenCalled();
    });

    it('has no description without a point', async () => {
        await draw({ modelValue: null, readonly: true });
        expect(box().attributes('aria-describedby')).toBeUndefined();
    });
});

describe('LocationMap: disabled', () => {
    it('fades, takes no focus, stops panning and zooming and sets nothing', async () => {
        await draw({ modelValue: WORKSHOP, disabled: true });
        expect(box().classes()).toEqual(expect.arrayContaining(['opacity-50']));
        expect(box().attributes('aria-disabled')).toBe('true');
        expect(box().attributes('tabindex')).toBeUndefined();
        expect(map().dragging.disable).toHaveBeenCalled();
        expect(map().touchZoom.disable).toHaveBeenCalled();
        expect(map().doubleClickZoom.disable).toHaveBeenCalled();
        for (const button of wrapper!.findAll('[data-slot="location-map-zoom"]')) {
            expect(button.attributes('disabled')).toBeDefined();
            expect(button.attributes('aria-disabled')).toBeUndefined();
            // The box's fade is the one fade: the buttons take none of their own.
            expect(button.classes().some((name) => name.includes('opacity'))).toBe(false);
        }
        map().fire('click', { latlng: { lat: 1, lng: 1 } });
        expect(emitted()).toEqual([]);
    });

    it('is drawn read-only, not faded, when read-only is set beside it', async () => {
        await draw({ modelValue: WORKSHOP, disabled: true, readonly: true });
        expect(box().classes()).not.toContain('opacity-50');
        expect(box().attributes('aria-disabled')).toBeUndefined();
        expect(map().dragging.disable).not.toHaveBeenCalled();
        expect(box().attributes('tabindex')).toBeUndefined();
    });

    it('lets the map move again once enabled', async () => {
        await draw({ modelValue: WORKSHOP, disabled: true });
        await wrapper!.setProps({ disabled: false });
        expect(map().dragging.enable).toHaveBeenCalled();
        expect(box().attributes('tabindex')).toBe('0');
    });
});

describe('LocationMap: in a field', () => {
    it('reads its point from a parent and hands back what it sets', async () => {
        const point = ref<LocationPoint | null>(WORKSHOP);
        const Host = defineComponent({
            setup: () => () =>
                h(LocationMap, {
                    tileUrl: TILES,
                    attribution: 'x',
                    modelValue: point.value,
                    'onUpdate:modelValue': (next: LocationPoint) => {
                        point.value = next;
                    },
                }),
        });
        wrapper = mount(Host, { attachTo: document.body }) as unknown as VueWrapper;
        await flushPromises();
        layer().fire('tileload');
        map().fire('click', { latlng: { lat: 50.95, lng: 6.97 } });
        expect(point.value).toEqual({ lat: 50.95, lng: 6.97 });
    });
});
