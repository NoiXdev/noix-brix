import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import DetailLayoutView from './DetailLayoutView.vue';

enableAutoUnmount(afterEach);

describe('the detail layout page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(DetailLayoutView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('detail-layout');
        expect(page.text()).toContain('A customer record');
        expect(page.text()).toContain('Stacked');
    });

    it('draws three layouts, each with its column first', async () => {
        const page = mount(DetailLayoutView, { attachTo: document.body });
        await flushPromises();

        const layouts = page.findAll('[data-slot="detail-layout"]');
        expect(layouts).toHaveLength(3);
        for (const layout of layouts) {
            expect(layout.element.firstElementChild?.getAttribute('data-slot')).toBe(
                'detail-layout-nav',
            );
        }
    });
});
