import type { LocationPoint } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, createRef, type ComponentProps } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MapEvent } from '../location-map/loadMap';
import { PointMap } from './PointMap';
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

type Props = ComponentProps<typeof PointMap>;
const map = () => library.maps.at(-1) as FakeMap;
const layer = () => library.layers.at(-1) as FakeLayer;
const TILES = 'https://tiles.example/{z}/{x}/{y}.png';

const VANS: PointMapPoint[] = [
    { id: 'v1', label: 'Van 1', lat: 50.94, lng: 6.95, tone: 'success', status: 'On a job' },
    { id: 'v2', label: 'Van 2', lat: 50.93, lng: 6.96, tone: 'danger', status: 'Flat tyre' },
    { id: 'v3', label: 'Van 3', lat: 50.92, lng: 6.97, tone: 'info', status: 'On the way' },
    { id: 'd1', label: 'Depot', lat: 50.95, lng: 6.94 },
];

let onSelect = vi.fn<(id: string) => void>();
let rerender: (props: Partial<Props>) => void = () => {};

async function flushPromises(): Promise<void> {
    await act(async () => {
        for (let i = 0; i < 6; i++) await Promise.resolve();
    });
}

async function draw(props: Partial<Props> & Record<string, unknown> = {}) {
    let current = {
        tileUrl: TILES,
        attribution: 'Tiles © Example',
        label: 'Vans',
        points: VANS,
        onSelect,
        ...props,
    } as Props;
    const view = render(<PointMap {...current} />);
    rerender = (next) => {
        current = { ...current, ...next };
        view.rerender(<PointMap {...current} />);
    };
    await flushPromises();
    act(() => layer().fire('tileload'));
    await flushPromises();
    return view;
}
const box = () => document.querySelector('[data-slot="point-map"]') as HTMLElement;
const markers = () => [...document.querySelectorAll<HTMLElement>('[data-slot="point-map-marker"]')];
const popup = () => document.querySelector<HTMLElement>('[data-slot="point-map-popup"]');
const press = (element: Element) => act(() => fireEvent.click(element));
const keyOn = (element: Element, init: KeyboardEventInit) =>
    act(() => {
        fireEvent.keyDown(element, init);
    });

beforeEach(() => {
    library.maps.length = 0;
    library.layers.length = 0;
    onSelect = vi.fn();
});
afterEach(() => {
    cleanup();
});

describe('PointMap: building and fitting', () => {
    it('draws the loading state before the library arrives, with no tab stop', () => {
        render(<PointMap tileUrl={TILES} attribution="x" points={VANS} />);
        expect(box().getAttribute('aria-busy')).toBe('true');
        expect(box().hasAttribute('tabindex')).toBe(false);
        expect(box().querySelector('[data-slot="point-map-status"]')!.textContent).toBe(
            'Loading the map…',
        );
    });

    it('draws the loading state on a server', () => {
        const html = renderToString(<PointMap tileUrl={TILES} attribution="x" points={VANS} />);
        expect(html).toContain('Loading the map…');
    });

    it('builds one map that stays under StrictMode', async () => {
        render(
            <StrictMode>
                <PointMap tileUrl={TILES} attribution="x" points={VANS} />
            </StrictMode>,
        );
        await flushPromises();
        expect(
            library.maps.filter((made) => !(made as FakeMap).remove.mock.calls.length),
        ).toHaveLength(1);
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
        rerender({ points: VANS.slice(0, 2) });
        await flushPromises();
        expect(map().fitBounds).toHaveBeenCalledTimes(1);
        expect(markers()).toHaveLength(2);
    });

    it('opens one place at zoom 15, and none at the centre and zoom 3', async () => {
        const one = await draw({ points: [VANS[0]!] });
        expect(map().setView).toHaveBeenCalledWith({ lat: 50.94, lng: 6.95 }, 15, {
            animate: false,
        });
        one.unmount();
        await draw({ points: [], center: { lat: 50.9, lng: 6.9 } });
        expect(map().setView).toHaveBeenCalledWith({ lat: 50.9, lng: 6.9 }, 3, { animate: false });
        expect(document.querySelector('[data-slot="point-map-empty"]')!.textContent).toBe(
            'No places to show.',
        );
    });

    it('fits again on fit() and on Show all', async () => {
        const ref = createRef<{ fit(): void }>();
        await draw({ ref } as Partial<Props>);
        act(() => ref.current!.fit());
        expect(map().fitBounds).toHaveBeenCalledTimes(2);
        const all = document.querySelector('[data-slot="point-map-fit"]')!;
        press(all);
        expect(map().fitBounds).toHaveBeenCalledTimes(3);
        expect(all.getAttribute('aria-label')).toBe('Show all');
    });

    it('names the box and describes it by the markers keys', async () => {
        await draw();
        expect(box().getAttribute('role')).toBe('group');
        expect(box().getAttribute('aria-roledescription')).toBe('map');
        expect(box().getAttribute('aria-label')).toBe('Vans');
        const hint = document.getElementById(box().getAttribute('aria-describedby')!)!;
        expect(hint.textContent).toBe('Arrow keys move between the markers, Enter opens one.');
    });
});

describe('PointMap: failing', () => {
    it('says when no first tile could be drawn, and reports it', async () => {
        const onLoadError = vi.fn();
        render(
            <PointMap tileUrl={TILES} attribution="x" points={VANS} onLoadError={onLoadError} />,
        );
        await flushPromises();
        act(() => {
            layer().fire('tileerror', { error: 'gone' });
            layer().fire('load');
        });
        expect(box().getAttribute('data-state')).toBe('failed');
        expect(box().querySelector('[data-slot="point-map-status"]')!.textContent).toBe(
            'The map could not be loaded.',
        );
        expect(onLoadError.mock.calls).toEqual([['gone']]);
    });
});

describe('PointMap: the markers', () => {
    it('draws a marker per point, named by its label and status, its tone with a glyph', async () => {
        await draw();
        expect(markers().map((m) => m.getAttribute('aria-label'))).toEqual([
            'Van 1, On a job',
            'Van 2, Flat tyre',
            'Van 3, On the way',
            'Depot',
        ]);
        expect(markers().map((m) => m.dataset.tone)).toEqual(['success', 'danger', 'info', 'none']);
        expect(markers()[1]!.querySelectorAll('path')[1]!.classList).toContain('fill-destructive');
        expect(markers()[1]!.querySelector('g')).not.toBeNull();
        expect(markers()[3]!.querySelectorAll('path')[1]!.classList).toContain('fill-primary');
        expect(markers()[0]!.getAttribute('aria-haspopup')).toBe('dialog');
    });

    it('draws a colour tone as the derived mark with a plain dot', async () => {
        await draw({ points: [{ ...VANS[0]!, tone: { colour: '#7c3aed' } }, VANS[1]!] });
        const marker = markers()[0]!;
        expect(marker.dataset.tone).toBe('colour');
        expect(marker.getAttribute('style')).toContain('--brix-tone-mark');
        expect(marker.querySelector('g')).toBeNull();
        expect(marker.querySelector('circle')!.classList).toContain('fill-background');
    });

    it('is one tab stop in the order of points, clamping, with Home and End', async () => {
        await draw();
        const tabs = () => markers().map((m) => m.getAttribute('tabindex'));
        expect(tabs()).toEqual(['0', '-1', '-1', '-1']);
        act(() => markers()[0]!.focus());
        keyOn(markers()[0]!, { key: 'ArrowUp' });
        expect(document.activeElement).toBe(markers()[0]);
        keyOn(markers()[0]!, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(markers()[1]);
        expect(tabs()).toEqual(['-1', '0', '-1', '-1']);
        keyOn(markers()[1]!, { key: 'End' });
        expect(document.activeElement).toBe(markers()[3]);
        keyOn(markers()[3]!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(markers()[3]);
        keyOn(markers()[3]!, { key: 'Home' });
        expect(document.activeElement).toBe(markers()[0]);
        keyOn(markers()[0]!, { key: 'ArrowDown', altKey: true });
        expect(document.activeElement).toBe(markers()[0]);
    });

    it('pans a marker into view as it takes the focus', async () => {
        await draw();
        map().panTo.mockClear();
        map().panInside.mockClear();
        act(() => markers()[2]!.focus());
        expect(map().panTo.mock.calls.length + map().panInside.mock.calls.length).toBe(1);
    });
});

describe('PointMap: the popup', () => {
    it('opens on a press, says select, and holds the label, the status and the slot', async () => {
        await draw({ popup: (point: PointMapPoint) => <a href="#">Jobs of {point.label}</a> });
        press(markers()[2]!);
        expect(onSelect.mock.calls).toEqual([['v3']]);
        const panel = popup()!;
        expect(panel.getAttribute('role')).toBe('dialog');
        const title = document.getElementById(panel.getAttribute('aria-labelledby')!)!;
        expect(title.textContent).toBe('Van 3');
        expect(panel.textContent).toContain('On the way');
        expect(panel.querySelector('a')!.textContent).toBe('Jobs of Van 3');
        expect(markers()[2]!.getAttribute('aria-expanded')).toBe('true');
        expect(markers()[2]!.getAttribute('aria-controls')).toBe(panel.id);
    });

    it('opens one popup at a time', async () => {
        await draw();
        press(markers()[0]!);
        press(markers()[1]!);
        expect(document.querySelectorAll('[data-slot="point-map-popup"]')).toHaveLength(1);
        expect(markers().map((m) => m.getAttribute('aria-expanded'))).toEqual([
            'false',
            'true',
            'false',
            'false',
        ]);
    });

    it('closes on Escape in the popup or on its marker, the focus on the marker', async () => {
        await draw();
        press(markers()[1]!);
        keyOn(popup()!, { key: 'Escape' });
        expect(popup()).toBeNull();
        expect(document.activeElement).toBe(markers()[1]);
        press(markers()[1]!);
        keyOn(markers()[1]!, { key: 'Escape' });
        expect(popup()).toBeNull();
    });

    it('closes on its close button and on a press on the map', async () => {
        await draw();
        press(markers()[0]!);
        press(document.querySelector('[data-slot="point-map-close"]')!);
        expect(popup()).toBeNull();
        expect(document.activeElement).toBe(markers()[0]);
        press(markers()[0]!);
        act(() => map().fire('click', { latlng: { lat: 50.9, lng: 6.9 } }));
        expect(popup()).toBeNull();
    });

    it('opens once for a held Enter', async () => {
        await draw();
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            repeat: true,
            cancelable: true,
            bubbles: true,
        });
        act(() => {
            markers()[0]!.dispatchEvent(event);
        });
        expect(event.defaultPrevented).toBe(true);
    });

    it('closes when its point leaves the list', async () => {
        await draw();
        press(markers()[2]!);
        rerender({ points: VANS.slice(0, 2) });
        await flushPromises();
        expect(popup()).toBeNull();
    });
});

describe('PointMap: the box', () => {
    it('pans by 80px on its arrows, zooms on plus and minus, and leaves a modified arrow alone', async () => {
        await draw();
        keyOn(box(), { key: 'ArrowRight' });
        expect(map().panBy).toHaveBeenLastCalledWith([80, 0], { animate: false });
        keyOn(box(), { key: 'ArrowUp' });
        expect(map().panBy).toHaveBeenLastCalledWith([0, -80], { animate: false });
        keyOn(box(), { key: '+' });
        expect(map().zoomIn).toHaveBeenCalledTimes(1);
        map().panBy.mockClear();
        keyOn(box(), { key: 'ArrowLeft', ctrlKey: true });
        expect(map().panBy).not.toHaveBeenCalled();
    });

    it("runs a consumer's keydown before its own", async () => {
        const order: string[] = [];
        await draw({
            onKeyDown: () => order.push(map().panBy.mock.calls.length === 0 ? 'first' : 'after'),
        });
        keyOn(box(), { key: 'ArrowDown' });
        expect(order).toEqual(['first']);
        expect(map().panBy).toHaveBeenCalledTimes(1);
    });

    it('puts back a scroll of its box, so a focused marker never shifts the map', async () => {
        await draw();
        const element = box();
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
        act(() => {
            element.dispatchEvent(new Event('scroll'));
        });
        expect([element.scrollLeft, element.scrollTop]).toEqual([0, 0]);
    });

    it('moves the focus between markers without scrolling', async () => {
        await draw();
        const focus = vi.spyOn(HTMLElement.prototype, 'focus');
        keyOn(markers()[0]!, { key: 'ArrowDown' });
        expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
        focus.mockRestore();
    });

    it('takes the zoom buttons and the attribution from the location map', async () => {
        await draw();
        const zoom = [...document.querySelectorAll('[data-slot="point-map-zoom"]')];
        expect(zoom.map((b) => b.getAttribute('aria-label'))).toEqual(['Zoom in', 'Zoom out']);
        expect(document.querySelector('[data-slot="point-map-attribution"]')!.textContent).toBe(
            'Tiles © Example',
        );
    });
});
