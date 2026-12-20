import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { loadMap } from './loadMap';
import LocationMap from './LocationMap.vue';

// The map library itself, in the test document: what the family builds with it and what it
// leaves out. jsdom gives every element a size of nought, so the map's element is given one
// before the library reads it, which is what makes the library ask for tiles at all. No tile is
// fetched: the test document loads no image, and a tile's `load` is fired by hand.

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
});

async function drawReal(props: Record<string, unknown> = {}) {
    wrapper = mount(LocationMap, {
        props: {
            tileUrl: 'https://tiles.example/{z}/{x}/{y}.png',
            attribution: 'x',
            modelValue: { lat: 50.937531, lng: 6.960279 },
            ...props,
        },
        attachTo: document.body,
    });
    const canvas = wrapper.get('[data-slot="location-map"] > div').element as HTMLElement;
    Object.defineProperty(canvas, 'clientWidth', { value: 400, configurable: true });
    Object.defineProperty(canvas, 'clientHeight', { value: 256, configurable: true });
    await loadMap();
    await flushPromises();
    return canvas;
}

describe('LocationMap, with the map library', () => {
    it('builds the library map in the hidden element, with tiles from the given template', async () => {
        const canvas = await drawReal();
        expect(canvas.classList.contains('leaflet-container')).toBe(true);
        const tiles = canvas.querySelectorAll('img.leaflet-tile');
        expect(tiles.length).toBeGreaterThan(0);
        expect(tiles[0]!.getAttribute('src')).toMatch(
            /^https:\/\/tiles\.example\/15\/\d+\/\d+\.png$/,
        );
    });

    it('puts nothing focusable inside the library element, and no control or marker of its own', async () => {
        const canvas = await drawReal();
        expect(canvas.hasAttribute('tabindex')).toBe(false);
        expect(
            canvas.querySelectorAll('a[href], button, input, select, textarea, [tabindex]'),
        ).toHaveLength(0);
        expect(canvas.querySelector('.leaflet-control-container .leaflet-control')).toBeNull();
        expect(canvas.querySelector('.leaflet-marker-icon')).toBeNull();
    });

    it('becomes ready on the first tile, and its arrows move the marker, never the view', async () => {
        const canvas = await drawReal();
        canvas.querySelector('img.leaflet-tile')!.dispatchEvent(new Event('load'));
        await flushPromises();
        const box = wrapper!.get('[data-slot="location-map"]');
        expect(box.attributes('data-state')).toBe('ready');
        const pane = canvas.querySelector('.leaflet-map-pane') as HTMLElement;
        const before = pane.style.transform;
        // A key sent to the library's own element, where its keyboard would listen.
        canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
        expect(pane.style.transform).toBe(before);
        await box.trigger('keydown', { key: 'ArrowUp' });
        const moved = wrapper!.emitted('update:modelValue')![0]![0] as { lat: number };
        expect(moved.lat).toBeGreaterThan(50.937531);
    });

    it('sets a press past the date line on its own side, and draws it where it was pressed', async () => {
        const canvas = await drawReal({ modelValue: null, center: { lat: 0, lng: 179 }, zoom: 3 });
        canvas.querySelector('img.leaflet-tile')!.dispatchEvent(new Event('load'));
        await flushPromises();
        // The library hands this press over as 214.1 degrees east, a turn past the first world.
        canvas.dispatchEvent(
            new MouseEvent('click', { clientX: 390, clientY: 128, bubbles: true }),
        );
        await flushPromises();
        const set = wrapper!.emitted('update:modelValue')![0]![0] as { lat: number; lng: number };
        expect(set.lng).toBeLessThan(-140);
        expect(set.lng).toBeGreaterThan(-150);
        await wrapper!.setProps({ modelValue: set });
        await flushPromises();
        // Brought into view on the copy of the world it was pressed on, not a turn away.
        const left = parseFloat(
            (wrapper!.get('[data-slot="location-map-marker"]').element as HTMLElement).style.left,
        );
        expect(left).toBeGreaterThan(300);
        expect(left).toBeLessThan(400);
    });

    it('keeps the marker in view as the arrows carry it across the date line', async () => {
        const canvas = await drawReal({ modelValue: { lat: 10, lng: 170 }, zoom: 3 });
        canvas.querySelector('img.leaflet-tile')!.dispatchEvent(new Event('load'));
        await flushPromises();
        const box = wrapper!.get('[data-slot="location-map"]');
        const pin = () =>
            parseFloat(
                (wrapper!.get('[data-slot="location-map-marker"]').element as HTMLElement).style
                    .left,
            );
        // The arrows step east across the date line, a twentieth of the view each, and the view
        // follows on the next copy of the world rather than jumping back a turn.
        let before = pin();
        let last = { lat: 10, lng: 170 };
        for (let step = 0; step < 8; step += 1) {
            await box.trigger('keydown', { key: 'ArrowRight' });
            last = wrapper!.emitted('update:modelValue')!.at(-1)![0] as typeof last;
            await wrapper!.setProps({ modelValue: last });
            await flushPromises();
            expect(pin()).toBeGreaterThan(0);
            expect(pin()).toBeLessThan(400);
            // East on screen at every step: a view that jumped back a turn would draw the marker
            // in the middle again, west of where it was.
            expect(pin()).toBeGreaterThanOrEqual(before);
            before = pin();
        }
        expect(last.lng).toBeLessThan(0);
    });

    it("keeps the library's own classes on its element through a re-render", async () => {
        const canvas = await drawReal();
        await wrapper!.setProps({ readonly: true });
        await wrapper!.setProps({ readonly: false, disabled: true });
        expect(canvas.classList.contains('leaflet-container')).toBe(true);
        expect(canvas.classList.contains('bg-transparent!')).toBe(true);
    });

    it('keeps every layer the library stacks inside isolated boxes', async () => {
        const canvas = await drawReal();
        expect(canvas.classList.contains('isolate')).toBe(true);
        expect(wrapper!.get('[data-slot="location-map"]').classes()).toContain('isolate');
    });

    it('takes the library map out on unmount', async () => {
        const canvas = await drawReal();
        wrapper!.unmount();
        wrapper = undefined;
        expect(canvas.querySelector('.leaflet-map-pane')).toBeNull();
    });
});
