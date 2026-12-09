import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import AddressFieldView from './AddressFieldView.vue';

enableAutoUnmount(afterEach);

describe('the address field page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(AddressFieldView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('address-field');
        expect(page.text()).toContain('An extra line and a default country');
    });

    it('shows the extra line in the summary and opens on the default country', async () => {
        const page = mount(AddressFieldView, { attachTo: document.body });
        await flushPromises();
        expect(page.text()).toContain('c/o Riverside Cycles');
        expect(page.text()).toContain('Rear entrance, courtyard');
        const edit = page
            .findAll('[data-testid="address-edit"]')
            .find((el) => el.attributes('aria-label')?.endsWith(', Pick-up'))!;
        await edit.trigger('click');
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 15));
        expect(document.querySelector<HTMLInputElement>('[data-part="country"] input')!.value).toBe(
            'Germany',
        );
        expect(document.querySelector('[data-part="addition"] textarea')).not.toBeNull();
    });
});
