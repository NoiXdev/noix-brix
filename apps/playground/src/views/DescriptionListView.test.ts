import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import DescriptionListView from './DescriptionListView.vue';

enableAutoUnmount(afterEach);

describe('the description list page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(DescriptionListView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('description-list');
        const text = page.text();
        for (const title of [
            'Stacked',
            'Two columns',
            'Narrow container',
            'On one line',
            'Values as nodes',
            'Above a form',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="record-fields"]')).toHaveLength(2);
        expect(page.findAll('[data-slot="description-rows"]').length).toBeGreaterThan(2);
        expect(page.find('[data-brix-page-shape] [data-slot="record-fields"]').exists()).toBe(true);
        expect(text).toContain('Ready');
    });
});
