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

    // Fails if: the job's actions do not follow the active tab. The header owns no tab state:
    // the page reads the tab from its address and draws both the tabs and the actions from it.
    it('draws the actions of the active tab', async () => {
        const actionsOn = async (hash: string) => {
            const page = mount(PageHeaderView, {
                attachTo: document.body,
                global: { mocks: { $route: { hash } } },
            });
            await flushPromises();
            const header = page.get('[data-brix-page-shape] [data-slot="page-header"]');
            const labels = header
                .findAll('[data-slot="page-head"] [data-slot="button"]')
                .map((button) => button.text());
            page.unmount();
            return labels;
        };
        expect(await actionsOn('')).toEqual(['Print', 'Mark ready']);
        expect(await actionsOn('#job-parts')).toEqual(['Print', 'Order a part']);
        expect(await actionsOn('#job-history')).toEqual(['Print']);
    });
});
