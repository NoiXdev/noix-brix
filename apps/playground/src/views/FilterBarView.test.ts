import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import FilterBarView from './FilterBarView.vue';

enableAutoUnmount(afterEach);

describe('the filter bar page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(FilterBarView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('filter-bar');
        const text = page.text();
        expect(text).toContain("The bar in a table's toolbar");
        expect(text).toContain('Nothing filtered');
        expect(text).toContain('Folded, as on a phone');
        expect(page.findAll('[role="search"]').map((bar) => bar.attributes('aria-label'))).toEqual([
            'Filter jobs',
            'Filter parts',
            'Filter jobs, folded',
        ]);
    });

    it('opens the folded toolbar onto its pills and its count', async () => {
        // jsdom has no matchMedia, so every bar on the page is in its folded form.
        const page = mount(FilterBarView, { attachTo: document.body });
        await flushPromises();

        const fold = page.get('[data-slot="filter-bar-fold"]');
        expect(fold.attributes('aria-label')).toBe('Filter, 4 active');
        await fold.trigger('click');
        await flushPromises();
        const region = page.get('[data-slot="filter-bar-region"]');
        expect(
            region.findAll('[data-slot="chip-remove"]').map((b) => b.attributes('aria-label')),
        ).toEqual(['Remove filter Mechanic: Pavel Idris', 'Remove filter Booked: this week']);
        expect(region.get('[data-slot="result-count"]').text()).toBe('12 of 137 jobs');

        await region.get('[data-slot="active-filters-reset"]').trigger('click');
        await flushPromises();
        expect(page.get('[data-slot="filter-bar-fold"]').attributes('aria-label')).toBeUndefined();
        expect(
            page.find('[data-slot="filter-bar-region"] [data-slot="result-count"]').exists(),
        ).toBe(false);
    });
});
