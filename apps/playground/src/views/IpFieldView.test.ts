import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import IpFieldView from './IpFieldView.vue';

enableAutoUnmount(afterEach);

it('draws its fields, writes a typed text in one clean form and names a refusal', async () => {
    const page = mount(IpFieldView, { attachTo: document.body });
    await new Promise((resolve) => setTimeout(resolve, 15));
    expect(page.findComponent(FamilyPage).props('family')).toBe('ip-field');
    expect(page.find('[aria-invalid="true"]').exists()).toBe(false);
    const input = page.get<HTMLInputElement>('[data-slot="ip-field-input"]');
    expect(input.element.value).toBe('192.0.2.1');
    const leave = async (text: string) => {
        await input.setValue(text);
        await input.trigger('blur');
        await flushPromises();
    };
    await leave('192,0,2,77');
    expect(input.element.value).toBe('192.0.2.77');
    expect(page.text()).toContain('Value: 192.0.2.77');
    await leave('192.0.2.300');
    expect(page.text()).toContain('300 is too large. Each part goes up to 255.');
});
