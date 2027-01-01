import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import WebAddressFieldView from './WebAddressFieldView.vue';

enableAutoUnmount(afterEach);

it('draws its fields, writes a typed text in one clean form and names a refusal', async () => {
    const page = mount(WebAddressFieldView, { attachTo: document.body });
    await new Promise((resolve) => setTimeout(resolve, 15));
    expect(page.findComponent(FamilyPage).props('family')).toBe('web-address-field');
    expect(page.find('[aria-invalid="true"]').exists()).toBe(false);
    const input = page.get<HTMLInputElement>('[data-slot="web-address-field-input"]');
    expect(input.element.value).toBe('shop.example.com/parts');
    const leave = async (text: string) => {
        await input.setValue(text);
        await input.trigger('blur');
        await flushPromises();
    };
    await leave('Example.ORG/Bells');
    expect(input.element.value).toBe('example.org/Bells');
    expect(page.text()).toContain('Value: https://example.org/Bells');
    await leave('example');
    expect(page.text()).toContain('The ending is missing, such as example.com.');
});
