import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import DiffViewView from './DiffViewView.vue';

enableAutoUnmount(afterEach);

describe('the diff view page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(DiffViewView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('diff-view');
        const text = page.text();
        for (const title of ['Unified', 'Split', 'A prepared diff', 'Limits', 'No changes'])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="diff-view"]')).toHaveLength(6);
        expect(page.find('[data-slot="diff-view-fold"]').text()).toBe('Show unchanged lines: 13');
        expect(page.find('[data-slot="diff-view-limit"]').text()).toContain('Lines shown: 400 of');
        expect(text).toContain('No changes');
    });
});
