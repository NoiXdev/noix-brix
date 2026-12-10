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

    it('keeps the count and Reset outside the fold, and opens it onto its pills', async () => {
        // jsdom has no matchMedia, so every bar on the page is in its folded form.
        const page = mount(FilterBarView, { attachTo: document.body });
        await flushPromises();

        const bar = page.get('[data-slot="filter-bar"]');
        const summary = bar.get('[data-slot="filter-bar-summary"]');
        expect(summary.get('[data-slot="result-count"]').text()).toBe('12 of 137 jobs');
        expect(summary.find('[data-slot="filter-bar-reset"]').exists()).toBe(true);

        const fold = bar.get('[data-slot="filter-bar-fold"]');
        expect(fold.attributes('aria-label')).toBe('Filter, 4 active');
        await fold.trigger('click');
        await flushPromises();
        const region = bar.get('[data-slot="filter-bar-region"]');
        expect(
            region.findAll('[data-slot="chip-remove"]').map((b) => b.attributes('aria-label')),
        ).toEqual(['Remove filter Mechanic: Pavel Idris', 'Remove filter Booked: this week']);

        await summary.get('[data-slot="filter-bar-reset"]').trigger('click');
        await flushPromises();
        expect(bar.get('[data-slot="filter-bar-fold"]').attributes('aria-label')).toBeUndefined();
        expect(bar.find('[data-slot="result-count"]').exists()).toBe(false);
        expect(bar.find('[data-slot="filter-bar-reset"]').exists()).toBe(false);
    });
});
