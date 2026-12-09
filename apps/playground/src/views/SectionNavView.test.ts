import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SectionNavView from './SectionNavView.vue';

enableAutoUnmount(afterEach);

describe('the section nav page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(SectionNavView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('section-nav');
        const text = page.text();
        expect(text).toContain('A repair job');
        expect(text).toContain('Narrow');
    });

    it('draws three navs and the five sections of the job', async () => {
        const page = mount(SectionNavView, { attachTo: document.body });
        await flushPromises();

        expect(page.findAll('nav[data-slot="section-nav"]')).toHaveLength(3);
        expect(page.find('#job-history').exists()).toBe(true);
    });
});
