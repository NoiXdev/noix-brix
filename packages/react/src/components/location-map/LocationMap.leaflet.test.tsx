import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadMap } from './loadMap';
import { LocationMap, type LocationMapProps } from './LocationMap';

// The map library itself, in the test document: what the family builds with it and what it
// leaves out. jsdom gives every element a size of nought, so the map's element is given one
// before the library reads it, which is what makes the library ask for tiles at all. No tile is
// fetched: the test document loads no image, and a tile's `load` is fired by hand.

afterEach(cleanup);

async function drawReal(onValueChange = vi.fn(), props: Partial<LocationMapProps> = {}) {
    const view = render(
        <LocationMap
            tileUrl="https://tiles.example/{z}/{x}/{y}.png"
            attribution="x"
            defaultValue={{ lat: 50.937531, lng: 6.960279 }}
            onValueChange={onValueChange}
            {...props}
        />,
    );
    const canvas = view.container.querySelector('[data-slot="location-map"] > div') as HTMLElement;
    Object.defineProperty(canvas, 'clientWidth', { value: 400, configurable: true });
    Object.defineProperty(canvas, 'clientHeight', { value: 256, configurable: true });
    await act(async () => {
        await loadMap();
        for (let i = 0; i < 6; i++) await Promise.resolve();
    });
    return { view, canvas };
}

describe('LocationMap, with the map library', () => {
    it('builds the library map in the hidden element, with tiles from the given template', async () => {
        const { canvas } = await drawReal();
        expect(canvas.classList.contains('leaflet-container')).toBe(true);
        const tiles = canvas.querySelectorAll('img.leaflet-tile');
        expect(tiles.length).toBeGreaterThan(0);
        expect(tiles[0]!.getAttribute('src')).toMatch(
            /^https:\/\/tiles\.example\/15\/\d+\/\d+\.png$/,
        );
    });

    it('puts nothing focusable inside the library element, and no control or marker of its own', async () => {
        const { canvas } = await drawReal();
        expect(canvas.hasAttribute('tabindex')).toBe(false);
        expect(
            canvas.querySelectorAll('a[href], button, input, select, textarea, [tabindex]'),
        ).toHaveLength(0);
        expect(canvas.querySelector('.leaflet-control-container .leaflet-control')).toBeNull();
        expect(canvas.querySelector('.leaflet-marker-icon')).toBeNull();
    });

    it('becomes ready on the first tile, and its arrows move the marker, never the view', async () => {
        const onValueChange = vi.fn();
        const { view, canvas } = await drawReal(onValueChange);
        act(() => {
            canvas.querySelector('img.leaflet-tile')!.dispatchEvent(new Event('load'));
        });
        const box = view.container.querySelector('[data-slot="location-map"]') as HTMLElement;
        expect(box.getAttribute('data-state')).toBe('ready');
        const pane = canvas.querySelector('.leaflet-map-pane') as HTMLElement;
        const before = pane.style.transform;
        canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        expect(pane.style.transform).toBe(before);
        fireEvent.keyDown(box, { key: 'ArrowUp' });
        expect(onValueChange.mock.calls[0]![0].lat).toBeGreaterThan(50.937531);
    });

    it('sets a press past the date line on its own side, and draws it where it was pressed', async () => {
        const onValueChange = vi.fn();
        const { view, canvas } = await drawReal(onValueChange, {
            defaultValue: null,
            center: { lat: 0, lng: 179 },
            zoom: 3,
        });
        act(() => {
            canvas.querySelector('img.leaflet-tile')!.dispatchEvent(new Event('load'));
        });
        // The library hands this press over as 214.1 degrees east, a turn past the first world.
        act(() => {
            canvas.dispatchEvent(
                new MouseEvent('click', { clientX: 390, clientY: 128, bubbles: true }),
            );
        });
        const set = onValueChange.mock.calls[0]![0] as { lng: number };
        expect(set.lng).toBeLessThan(-140);
        expect(set.lng).toBeGreaterThan(-150);
        // Brought into view on the copy of the world it was pressed on, not a turn away.
        const pin = view.container.querySelector(
            '[data-slot="location-map-marker"]',
        ) as HTMLElement;
        expect(parseFloat(pin.style.left)).toBeGreaterThan(300);
        expect(parseFloat(pin.style.left)).toBeLessThan(400);
    });

    it('keeps the marker in view as the arrows carry it across the date line', async () => {
        const onValueChange = vi.fn();
        const { view, canvas } = await drawReal(onValueChange, {
            defaultValue: { lat: 10, lng: 170 },
            zoom: 3,
        });
        act(() => {
            canvas.querySelector('img.leaflet-tile')!.dispatchEvent(new Event('load'));
        });
        const box = view.container.querySelector('[data-slot="location-map"]') as HTMLElement;
        const pin = () =>
            parseFloat(
                (view.container.querySelector('[data-slot="location-map-marker"]') as HTMLElement)
                    .style.left,
            );
        // The arrows step east across the date line, a twentieth of the view each, and the view
        // follows on the next copy of the world rather than jumping back a turn.
        let before = pin();
        for (let step = 0; step < 8; step += 1) {
            fireEvent.keyDown(box, { key: 'ArrowRight' });
            expect(pin()).toBeGreaterThan(0);
            expect(pin()).toBeLessThan(400);
            // East on screen at every step: a view that jumped back a turn would draw the marker
            // in the middle again, west of where it was.
            expect(pin()).toBeGreaterThanOrEqual(before);
            before = pin();
        }
        expect((onValueChange.mock.calls.at(-1)![0] as { lng: number }).lng).toBeLessThan(0);
    });

    it("keeps the library's own classes on its element through a re-render", async () => {
        const { view, canvas } = await drawReal();
        const again = (props: Partial<LocationMapProps>) =>
            view.rerender(
                <LocationMap
                    tileUrl="https://tiles.example/{z}/{x}/{y}.png"
                    attribution="x"
                    defaultValue={{ lat: 50.937531, lng: 6.960279 }}
                    {...props}
                />,
            );
        act(() => again({ readOnly: true }));
        act(() => again({ disabled: true }));
        expect(canvas.classList.contains('leaflet-container')).toBe(true);
        expect(canvas.classList.contains('bg-transparent!')).toBe(true);
    });

    it('keeps every layer the library stacks inside isolated boxes', async () => {
        const { view, canvas } = await drawReal();
        expect(canvas.classList.contains('isolate')).toBe(true);
        expect(view.container.querySelector('[data-slot="location-map"]')!.classList).toContain(
            'isolate',
        );
    });

    it('takes the library map out on unmount', async () => {
        const { view, canvas } = await drawReal();
        view.unmount();
        expect(canvas.querySelector('.leaflet-map-pane')).toBeNull();
    });
});
