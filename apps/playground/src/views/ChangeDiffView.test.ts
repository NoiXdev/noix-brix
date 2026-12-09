import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import ChangeDiffView from './ChangeDiffView.vue';

enableAutoUnmount(afterEach);

describe('the change diff page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(ChangeDiffView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('change-diff');
        const text = page.text();
        for (const title of [
            'Rows',
            'In a table cell',
            'Values as nodes',
            'Nothing changed',
            'Above a form',
        ])
            expect(text).toContain(title);
        // Rows (6), the table cell (1 + 1), the badges (1) and the form (3): the unchanged list
        // draws nothing.
        expect(page.findAll('[data-slot="change-diff"]')).toHaveLength(5);
        expect(page.findAll('[data-slot="change-diff-row"]')).toHaveLength(12);
        expect(page.find('table [data-slot="change-diff-rest"]').text()).toBe('and 2 more');
        expect(page.find('[data-slot="badge"]').exists()).toBe(true);
    });
});
