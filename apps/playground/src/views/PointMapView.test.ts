import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import { MARKERS, VANS } from '../fixtures/vans';
import PointMapView from './PointMapView.vue';

enableAutoUnmount(afterEach);

describe('the point map page', () => {
    it("renders the approved page's scenes and the family it takes its facts from", async () => {
        const page = mount(PointMapView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('point-map');
        expect(page.text()).toContain('Five vans and a pick-up point');
        expect(page.text()).toContain('The markers');
        expect(page.text()).toContain('One point');
        expect(page.text()).toContain('No points');
        expect(page.text()).toContain('Tiles that cannot be drawn');
        expect(page.findAll('[data-slot="point-map"]')).toHaveLength(5);
    });

    it("declares Van 3's popup as an open state, on the map it names", async () => {
        const page = mount(PointMapView, { attachTo: document.body });
        await flushPromises();
        const states = page.findComponent(FamilyPage).props('openStates') as { name: string }[];
        expect(states.map((state) => state.name)).toEqual(["Van 3's popup open"]);
        expect(page.find('[data-testid="pm-vans"][data-slot="point-map"]').exists()).toBe(true);
    });

    it("draws the page's six places and one marker of each kind", () => {
        expect(VANS.map((van) => van.label)).toEqual([
            'Van 1',
            'Van 2',
            'Van 3',
            'Riverside pick-up point',
            'Depot',
            'Frame supplier',
        ]);
        expect(MARKERS.map((marker) => marker.tone ?? 'none')).toEqual([
            'success',
            'warning',
            'danger',
            'info',
            'neutral',
            { colour: '#7c3aed' },
            'none',
        ]);
    });
});
