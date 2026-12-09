import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import MoneyFieldView from './MoneyFieldView.vue';

enableAutoUnmount(afterEach);

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

describe('the money field page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(MoneyFieldView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('money-field');
        expect(page.text()).toContain('Refused');
        expect(page.text()).toContain('Price: 123450 minor units');
    });

    it('draws each locale, writes a typed amount and refuses a negative', async () => {
        const page = mount(MoneyFieldView, { attachTo: document.body });
        await flushPromises();
        await settle();
        const [price, pound, credit] = page.findAll<HTMLInputElement>('input');
        expect(price!.element.value).toBe('1.234,50');
        expect(pound!.element.value).toBe('49.99');
        expect(credit!.element.value).toBe('−12,00');
        await price!.trigger('focus');
        await price!.setValue('99.5');
        await price!.trigger('blur');
        await flushPromises();
        expect(price!.element.value).toBe('99,50');
        expect(page.text()).toContain('Price: 9950 minor units');
        await price!.trigger('focus');
        await price!.setValue('-3');
        await price!.trigger('blur');
        await flushPromises();
        expect(page.text()).toContain('The amount cannot be negative.');
    });
});
