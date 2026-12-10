import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SaveBarView from './SaveBarView.vue';

enableAutoUnmount(afterEach);

describe('the save bar page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(SaveBarView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('save-bar');
        expect(page.text()).toContain('A settings card, dirty');
        expect(page.text()).toContain('Could not save: the workshop is offline');
    });

    it('drives the first bar from the buttons above it', async () => {
        const page = mount(SaveBarView, { attachTo: document.body });
        await flushPromises();

        const first = page.get('[data-slot="save-bar"]');
        expect(first.attributes('role')).toBe('region');
        const clean = page.findAll('button').find((button) => button.text() === 'clean')!;
        await clean.trigger('click');
        expect(page.get('[data-slot="save-bar"]').attributes('role')).toBeUndefined();
    });
});
