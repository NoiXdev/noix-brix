import type { LocationPoint } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import type { MapEvent } from '../location-map/loadMap';
import PointMap from './PointMap.vue';
import type { PointMapPoint } from './pointMapPoint';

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
const handler = () => ({ enable: vi.fn(), disable: vi.fn() });
class FakeMap extends Evented {
    center: LocationPoint = { lat: 0, lng: 0 };
    zoom = 0;
    dragging = handler();
    touchZoom = handler();
    doubleClickZoom = handler();
    constructor(
        public element: HTMLElement,
        public options: Record<string, unknown>,
    ) {
        super();
    }
    setView = vi.fn((center: LocationPoint, zoom: number) => {
        this.center = { ...center };
        this.zoom = zoom;
        this.fire('viewreset');
    });
    fitBounds = vi.fn((bounds: [[number, number], [number, number]]) => {
        const [[s, w], [n, e]] = bounds;
        this.center = { lat: (s + n) / 2, lng: (w + e) / 2 };
        this.zoom = 12;
        this.fire('viewreset');
    });
    panBy = vi.fn(([x, y]: [number, number]) => {
        this.center = { lat: this.center.lat - y / 200, lng: this.center.lng + x / 200 };
        this.fire('move');
    });
    panTo = vi.fn((center: LocationPoint) => {
        this.center = { ...center };
        this.fire('move');
    });
    panInside = vi.fn();
    getZoom() {
        return this.zoom;
    }
    getMinZoom() {
        return 0;
    }
    getMaxZoom() {
        return 18;
    }
    zoomIn = vi.fn(() => {
        this.zoom += 1;
        this.fire('zoom');
    });
    zoomOut = vi.fn(() => {
        this.zoom -= 1;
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
    remove = vi.fn();
}
class FakeLayer extends Evented {
    constructor(public url: string) {
        super();
    }
    addTo() {
        return this;
    }
    setUrl = vi.fn();
}

const library = vi.hoisted(() => ({ maps: [] as unknown[], layers: [] as unknown[] }));
vi.mock('../location-map/loadMap', () => ({
    loadMap: () =>
        Promise.resolve({
            map: (element: HTMLElement, options: Record<string, unknown>) => {
                const made = new FakeMap(element, options);
                library.maps.push(made);
                return made;
            },
            tileLayer: (url: string) => {
                const made = new FakeLayer(url);
                library.layers.push(made);
                return made;
            },
        }),
}));

const map = () => library.maps.at(-1) as FakeMap;
const layer = () => library.layers.at(-1) as FakeLayer;
const TILES = 'https://tiles.example/{z}/{x}/{y}.png';

const VANS: PointMapPoint[] = [
    { id: 'v1', label: 'Van 1', lat: 50.94, lng: 6.95, tone: 'success', status: 'On a job' },
    { id: 'v2', label: 'Van 2', lat: 50.93, lng: 6.96, tone: 'danger', status: 'Flat tyre' },
    { id: 'v3', label: 'Van 3', lat: 50.92, lng: 6.97, tone: 'info', status: 'On the way' },
    { id: 'd1', label: 'Depot', lat: 50.95, lng: 6.94 },
];

let wrapper: VueWrapper | undefined;
async function draw(props: Record<string, unknown> = {}, slots = {}) {
    wrapper = mount(PointMap, {
        props: {
            tileUrl: TILES,
            attribution: 'Tiles © Example',
            label: 'Vans',
            points: VANS,
            ...props,
        },
        slots,
        attachTo: document.body,
    });
    await flushPromises();
    layer().fire('tileload');
    await flushPromises();
    return wrapper;
}
const box = () => wrapper!.get('[data-slot="point-map"]');
const markers = () => wrapper!.findAll('[data-slot="point-map-marker"]');
const popup = () => wrapper!.find('[data-slot="point-map-popup"]');

beforeEach(() => {
    library.maps.length = 0;
    library.layers.length = 0;
});
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
});

describe('PointMap: building and fitting', () => {
    it('draws the loading state before the library arrives, with no tab stop', () => {
        wrapper = mount(PointMap, { props: { tileUrl: TILES, attribution: 'x', points: VANS } });
        expect(box().attributes('aria-busy')).toBe('true');
        expect(box().attributes('tabindex')).toBeUndefined();
        expect(box().get('[data-slot="point-map-status"]').text()).toBe('Loading the map…');
    });

    it('fits the points on its first draw, with room for a pin, and never by itself again', async () => {
        await draw();
        expect(map().setView).not.toHaveBeenCalled();
        expect(map().fitBounds).toHaveBeenCalledTimes(1);
        expect(map().fitBounds.mock.calls[0]).toEqual([
            [
                [50.92, 6.94],
                [50.95, 6.97],
            ],
            {
                paddingTopLeft: [24, 40],
                paddingBottomRight: [24, 24],
                maxZoom: 15,
                animate: false,
            },
        ]);
        await wrapper!.setProps({ points: VANS.slice(0, 2) });
        expect(map().fitBounds).toHaveBeenCalledTimes(1);
        expect(markers()).toHaveLength(2);
    });

    it('opens one place at zoom 15, and none at the centre and zoom 3', async () => {
        await draw({ points: [VANS[0]] });
        expect(map().setView).toHaveBeenCalledWith({ lat: 50.94, lng: 6.95 }, 15, {
            animate: false,
        });
        wrapper!.unmount();
        await draw({ points: [], center: { lat: 50.9, lng: 6.9 } });
        expect(map().setView).toHaveBeenCalledWith({ lat: 50.9, lng: 6.9 }, 3, { animate: false });
        expect(wrapper!.get('[data-slot="point-map-empty"]').text()).toBe('No places to show.');
    });

    it('fits again on fit() and on Show all', async () => {
        await draw();
        (wrapper!.vm as unknown as { fit(): void }).fit();
        expect(map().fitBounds).toHaveBeenCalledTimes(2);
        await wrapper!.get('[data-slot="point-map-fit"]').trigger('click');
        expect(map().fitBounds).toHaveBeenCalledTimes(3);
        expect(wrapper!.get('[data-slot="point-map-fit"]').attributes('aria-label')).toBe(
            'Show all',
        );
    });

    it('names the box and describes it by the markers keys', async () => {
        await draw();
        expect(box().attributes('role')).toBe('group');
        expect(box().attributes('aria-roledescription')).toBe('map');
        expect(box().attributes('aria-label')).toBe('Vans');
        const hint = document.getElementById(box().attributes('aria-describedby')!)!;
        expect(hint.textContent).toBe('Arrow keys move between the markers, Enter opens one.');
    });
});

describe('PointMap: failing', () => {
    it('says when no first tile could be drawn, and reports it', async () => {
        wrapper = mount(PointMap, {
            props: { tileUrl: TILES, attribution: 'x', points: VANS },
            attachTo: document.body,
        });
        await flushPromises();
        layer().fire('tileerror', { error: 'gone' });
        layer().fire('load');
        await flushPromises();
        expect(box().attributes('data-state')).toBe('failed');
        expect(box().get('[data-slot="point-map-status"]').text()).toBe(
            'The map could not be loaded.',
        );
        expect(wrapper.emitted('load-error')).toEqual([['gone']]);
    });
});

describe('PointMap: the markers', () => {
    it('draws a marker per point, named by its label and status, its tone with a glyph', async () => {
        await draw();
        expect(markers().map((m) => m.attributes('aria-label'))).toEqual([
            'Van 1, On a job',
            'Van 2, Flat tyre',
            'Van 3, On the way',
            'Depot',
        ]);
        expect(markers().map((m) => m.attributes('data-tone'))).toEqual([
            'success',
            'danger',
            'info',
            'none',
        ]);
        const body = markers()[1]!.findAll('path')[1]!;
        expect(body.classes()).toContain('fill-destructive');
        expect(markers()[1]!.find('g').exists()).toBe(true);
        expect(markers()[3]!.findAll('path')[1]!.classes()).toContain('fill-primary');
        expect(markers()[0]!.attributes('aria-haspopup')).toBe('dialog');
    });

    it('draws a colour tone as the derived mark with a plain dot', async () => {
        await draw({ points: [{ ...VANS[0]!, tone: { colour: '#7c3aed' } }, VANS[1]] });
        const marker = markers()[0]!;
        expect(marker.attributes('data-tone')).toBe('colour');
        expect(marker.attributes('style')).toContain('--brix-tone-mark');
        expect(marker.find('g').exists()).toBe(false);
        expect(marker.get('circle').classes()).toContain('fill-background');
    });

    it('is one tab stop in the order of points, clamping, with Home and End', async () => {
        await draw();
        const tabs = () => markers().map((m) => m.attributes('tabindex'));
        expect(tabs()).toEqual(['0', '-1', '-1', '-1']);
        (markers()[0]!.element as HTMLElement).focus();
        await markers()[0]!.trigger('keydown', { key: 'ArrowUp' });
        expect(document.activeElement).toBe(markers()[0]!.element);
        await markers()[0]!.trigger('keydown', { key: 'ArrowRight' });
        expect(document.activeElement).toBe(markers()[1]!.element);
        expect(tabs()).toEqual(['-1', '0', '-1', '-1']);
        await markers()[1]!.trigger('keydown', { key: 'End' });
        expect(document.activeElement).toBe(markers()[3]!.element);
        await markers()[3]!.trigger('keydown', { key: 'ArrowDown' });
        expect(document.activeElement).toBe(markers()[3]!.element);
        await markers()[3]!.trigger('keydown', { key: 'Home' });
        expect(document.activeElement).toBe(markers()[0]!.element);
        const held = await markers()[0]!.trigger('keydown', { key: 'ArrowDown', altKey: true });
        void held;
        expect(document.activeElement).toBe(markers()[0]!.element);
    });

    it('pans a marker into view as it takes the focus', async () => {
        await draw();
        map().panTo.mockClear();
        map().panInside.mockClear();
        (markers()[2]!.element as HTMLElement).focus();
        await flushPromises();
        expect(map().panTo.mock.calls.length + map().panInside.mock.calls.length).toBe(1);
    });
});

describe('PointMap: the popup', () => {
    it('opens on a press, says select, and holds the label, the status and the slot', async () => {
        await draw(
            {},
            {
                popup: ({ point }: { point: PointMapPoint }) =>
                    h('a', { href: '#' }, `Jobs of ${point.label}`),
            },
        );
        await markers()[2]!.trigger('click');
        expect(wrapper!.emitted('select')).toEqual([['v3']]);
        const panel = popup();
        expect(panel.attributes('role')).toBe('dialog');
        const title = document.getElementById(panel.attributes('aria-labelledby')!)!;
        expect(title.textContent).toBe('Van 3');
        expect(panel.text()).toContain('On the way');
        expect(panel.get('a').text()).toBe('Jobs of Van 3');
        expect(markers()[2]!.attributes('aria-expanded')).toBe('true');
        expect(markers()[2]!.attributes('aria-controls')).toBe(panel.attributes('id'));
    });

    it('opens one popup at a time', async () => {
        await draw();
        await markers()[0]!.trigger('click');
        await markers()[1]!.trigger('click');
        expect(wrapper!.findAll('[data-slot="point-map-popup"]')).toHaveLength(1);
        expect(markers().map((m) => m.attributes('aria-expanded'))).toEqual([
            'false',
            'true',
            'false',
            'false',
        ]);
    });

    it('closes on Escape in the popup or on its marker, the focus on the marker', async () => {
        await draw();
        await markers()[1]!.trigger('click');
        await popup().trigger('keydown', { key: 'Escape' });
        expect(popup().exists()).toBe(false);
        expect(document.activeElement).toBe(markers()[1]!.element);
        await markers()[1]!.trigger('click');
        await markers()[1]!.trigger('keydown', { key: 'Escape' });
        expect(popup().exists()).toBe(false);
    });

    it('closes on its close button and on a press on the map', async () => {
        await draw();
        await markers()[0]!.trigger('click');
        await wrapper!.get('[data-slot="point-map-close"]').trigger('click');
        expect(popup().exists()).toBe(false);
        expect(document.activeElement).toBe(markers()[0]!.element);
        await markers()[0]!.trigger('click');
        map().fire('click', { latlng: { lat: 50.9, lng: 6.9 } });
        await flushPromises();
        expect(popup().exists()).toBe(false);
    });

    it('opens once for a held Enter', async () => {
        await draw();
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            repeat: true,
            cancelable: true,
        });
        markers()[0]!.element.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
    });

    it('closes when its point leaves the list', async () => {
        await draw();
        await markers()[2]!.trigger('click');
        await wrapper!.setProps({ points: VANS.slice(0, 2) });
        expect(popup().exists()).toBe(false);
    });
});

describe('PointMap: the box', () => {
    it('pans by 80px on its arrows, zooms on plus and minus, and leaves a modified arrow alone', async () => {
        await draw();
        await box().trigger('keydown', { key: 'ArrowRight' });
        expect(map().panBy).toHaveBeenLastCalledWith([80, 0], { animate: false });
        await box().trigger('keydown', { key: 'ArrowUp' });
        expect(map().panBy).toHaveBeenLastCalledWith([0, -80], { animate: false });
        await box().trigger('keydown', { key: '+' });
        expect(map().zoomIn).toHaveBeenCalledTimes(1);
        map().panBy.mockClear();
        await box().trigger('keydown', { key: 'ArrowLeft', ctrlKey: true });
        expect(map().panBy).not.toHaveBeenCalled();
    });

    it("runs a consumer's keydown before its own", async () => {
        const order: string[] = [];
        await draw({
            onKeydown: () => order.push(map().panBy.mock.calls.length === 0 ? 'first' : 'after'),
        });
        await box().trigger('keydown', { key: 'ArrowDown' });
        expect(order).toEqual(['first']);
        expect(map().panBy).toHaveBeenCalledTimes(1);
    });

    it('puts back a scroll of its box, so a focused marker never shifts the map', async () => {
        await draw();
        const element = box().element as HTMLElement;
        // jsdom lays nothing out, so its scroll offsets are made writable here.
        const offsets = { scrollLeft: 0, scrollTop: 0 };
        for (const key of ['scrollLeft', 'scrollTop'] as const) {
            Object.defineProperty(element, key, {
                configurable: true,
                get: () => offsets[key],
                set: (value: number) => (offsets[key] = value),
            });
        }
        element.scrollLeft = 40;
        element.scrollTop = 30;
        element.dispatchEvent(new Event('scroll'));
        expect([element.scrollLeft, element.scrollTop]).toEqual([0, 0]);
    });

    it('moves the focus between markers without scrolling', async () => {
        await draw();
        const focus = vi.spyOn(HTMLElement.prototype, 'focus');
        await markers()[0]!.trigger('keydown', { key: 'ArrowDown' });
        expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
        focus.mockRestore();
    });

    it('takes the zoom buttons and the attribution from the location map', async () => {
        await draw();
        const zoom = wrapper!.findAll('[data-slot="point-map-zoom"]');
        expect(zoom.map((b) => b.attributes('aria-label'))).toEqual(['Zoom in', 'Zoom out']);
        expect(wrapper!.get('[data-slot="point-map-attribution"]').text()).toBe('Tiles © Example');
    });
});
