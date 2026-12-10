import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import PageHeaderView from './PageHeaderView.vue';

enableAutoUnmount(afterEach);

describe('the page header page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(PageHeaderView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('page-header');
        expect(page.text()).toContain('A job record');
        expect(page.text()).toContain('A heading alone');
    });

    it('draws the job inside a page-shape marker, its badges outside the heading', async () => {
        const page = mount(PageHeaderView, { attachTo: document.body });
        await flushPromises();

        const header = page.get('[data-brix-page-shape] [data-slot="page-header"]');
        expect(header.get('h2, h1').text()).toBe('#1042 Brake service');
        expect(header.text()).toContain('Waiting for parts');
        expect(header.find('[data-slot="page-header-tabs"]').exists()).toBe(true);
    });
});
