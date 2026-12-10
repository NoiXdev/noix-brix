import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import ComboboxView from './ComboboxView.vue';

enableAutoUnmount(afterEach);

const mounted = async () => {
    const page = mount(ComboboxView, { attachTo: document.body });
    await flushPromises();
    return page;
};

describe('the combobox page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = await mounted();
        expect(page.findComponent(FamilyPage).props('family')).toBe('combobox');
        expect(page.text()).toContain('String ids');
    });

    it('reports the string id of the customer chosen', async () => {
        const page = await mounted();
        const field = page
            .findAll('[role="combobox"]')
            .find((el) => (el.element as HTMLInputElement).value === 'Tomas Weber')!;
        expect(page.text()).toContain('Chosen id: cus_9b21');
        await field.trigger('keydown', { key: 'ArrowDown' });
        await field.trigger('keydown', { key: 'ArrowDown' });
        await field.trigger('keydown', { key: 'Enter' });
        expect(page.text()).toContain('Chosen id: cus_c04d');
    });

    it('appends a created customer to the list and chooses it', async () => {
        const page = await mounted();
        const field = page.get('#combobox-creatable');
        await field.setValue('  Alex Nakamura ');
        const row = page.get('[data-testid="combobox-create"]');
        expect(row.text()).toContain('Create “Alex Nakamura”');
        await row.trigger('click');
        await flushPromises();
        expect((field.element as HTMLInputElement).value).toBe('Alex Nakamura');
        expect(page.find('[data-testid="combobox-create"]').exists()).toBe(false);
    });
});
