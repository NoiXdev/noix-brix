import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import PinFieldView from './PinFieldView.vue';

enableAutoUnmount(afterEach);

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

describe('the PIN field page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(PinFieldView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('pin-field');
        expect(page.text()).toContain('A stored PIN, and a one-time code');
    });

    it('takes the stored PIN in one input and fills a one-time code from the first box', async () => {
        const page = mount(PinFieldView, { attachTo: document.body });
        await flushPromises();
        await settle();
        const lock = page.get<HTMLInputElement>('input[autocomplete="current-password"]');
        expect(lock.attributes('maxlength')).toBe('4');
        expect(page.get(`label[for="${lock.attributes('id')}"]`).text()).toBe('Bench lock PIN');
        await lock.setValue('4821');
        await flushPromises();
        expect(page.text()).toContain('Lock PIN entered: ••••');
        const first = page.get<HTMLInputElement>('input[autocomplete="one-time-code"]');
        await first.setValue('730214');
        await flushPromises();
        expect(first.element.value).toBe('7');
    });

    it('draws a PIN field inside a form field with one label, named by the field', async () => {
        const page = mount(PinFieldView, { attachTo: document.body });
        await flushPromises();
        const label = [...document.querySelectorAll('label')].find((el) =>
            el.textContent?.startsWith('Workshop PIN'),
        )!;
        const first = document.getElementById(label.htmlFor)!;
        expect(first.getAttribute('aria-invalid')).toBe('true');
        expect(first.closest('[role="group"]')!.getAttribute('aria-labelledby')).toBe(label.id);
        expect(page.text().split('Workshop PIN').length - 1).toBe(1);
    });
});
