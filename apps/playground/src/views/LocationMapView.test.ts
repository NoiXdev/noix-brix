import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import { STAND_IN_TILES } from '../fixtures/standInTiles';
import LocationMapView from './LocationMapView.vue';

enableAutoUnmount(afterEach);

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

describe('the location map page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(LocationMapView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('location-map');
        expect(page.text()).toContain("In the field's dialog");
        expect(page.text()).toContain('Tiles that cannot be drawn');
        expect(page.text()).toContain('Delivery point: 50.9413, 6.9583');
        expect(page.findAll('[data-slot="location-map"]').length).toBeGreaterThan(3);
    });

    it('draws the map inside the field, under its boxes', async () => {
        const page = mount(LocationMapView, { attachTo: document.body });
        await flushPromises();
        const inline = page.get('[data-slot="location-field-map"]');
        expect(inline.find('[data-slot="location-map"]').exists()).toBe(true);
    });

    it('opens the field dialog with the map and its line on how to set a point', async () => {
        const page = mount(LocationMapView, { attachTo: document.body });
        await flushPromises();
        await page
            .findAll('button')
            .find((b) => b.text().includes('Pick on map'))!
            .trigger('click');
        await settle();
        const dialog = document.querySelector('[data-slot="location-field-dialog"]')!;
        expect(dialog.querySelector('[data-slot="location-map"]')).not.toBeNull();
        expect(dialog.querySelector('[data-slot="location-map-empty"]')).not.toBeNull();
    });

    it('names tiles drawn on the page, so the page asks no server for a tile', () => {
        expect(STAND_IN_TILES.startsWith('data:image/svg+xml,')).toBe(true);
        expect(STAND_IN_TILES).toContain('{z}%2F{x}%2F{y}');
    });
});
