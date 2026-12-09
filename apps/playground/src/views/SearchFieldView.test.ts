import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SearchFieldView from './SearchFieldView.vue';

enableAutoUnmount(afterEach);

describe('the search field page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(SearchFieldView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('search-field');
        const text = page.text();
        expect(text).toContain('Empty and with a value');
        expect(text).toContain('Disabled and invalid');
        expect(text).toContain('Inside a form field');
    });

    it('draws a clear button only where there is text, and labels the form field', async () => {
        const page = mount(SearchFieldView, { attachTo: document.body });
        await flushPromises();

        expect(page.findAll('[data-slot="search-field"]')).toHaveLength(5);
        // "chain 11", the invalid one and "Voss" carry text; the disabled one draws no button.
        expect(page.findAll('[data-slot="search-field-clear"]')).toHaveLength(3);
        const label = page.findAll('label').find((l) => l.text() === 'Find a customer')!;
        const input = document.getElementById(label.attributes('for')!) as HTMLInputElement;
        expect(input.value).toBe('Voss');
    });
});
