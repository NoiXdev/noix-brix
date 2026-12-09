import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import PaginationView from './PaginationView.vue';

enableAutoUnmount(afterEach);

const mounted = async () => {
    const page = mount(PaginationView, { attachTo: document.body });
    await flushPromises();
    return page;
};

describe('the pagination page', () => {
    it('renders the numbered page buttons beside the other pagers', async () => {
        const page = await mounted();
        expect(page.findComponent(FamilyPage).props('family')).toBe('pagination');
        expect(page.text()).toContain('With numbered page buttons');
        expect(page.findAll('[data-slot="pagination"]')).toHaveLength(12);
    });

    it('moves both shelf pagers to the page a number asks for', async () => {
        const page = await mounted();
        const block = page.get('[data-testid="pagination-page-buttons"]');
        expect(block.findAll('nav')).toHaveLength(2);
        await block.get('button[aria-label="Page 8"]').trigger('click');
        await flushPromises();
        const current = block.findAll('[aria-current="page"]').map((el) => el.text());
        expect(current).toEqual(['8', '8']);
    });
});
