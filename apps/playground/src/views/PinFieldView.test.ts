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
        // With autocomplete on the input carries no maxlength; the field's filter cuts the code.
        expect(lock.attributes('maxlength')).toBeUndefined();
        expect(page.get(`label[for="${lock.attributes('id')}"]`).text()).toBe('Bench lock PIN');
        await lock.setValue('48217');
        await flushPromises();
        expect(lock.element.value).toBe('4821');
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

    it('asks for a new locker PIN twice, and counts a mismatch', async () => {
        const page = mount(PinFieldView, { attachTo: document.body });
        await flushPromises();
        await settle();
        const field = [...document.querySelectorAll('label')]
            .find((el) => el.textContent === 'New bike locker PIN')!
            .closest<HTMLElement>('[data-slot="form-field"]')!;
        const paste = async (input: HTMLInputElement, text: string) => {
            const event = new Event('paste', { bubbles: true, cancelable: true });
            Object.assign(event, { clipboardData: { getData: () => text } });
            input.dispatchEvent(event);
            await flushPromises();
        };
        const [first, second] = [...field.querySelectorAll('[role="group"]')];
        await paste(first!.querySelector('input')!, '4821');
        const repeat = second!.querySelector('input')!;
        await paste(repeat, '1111');
        expect(page.text()).toContain('Codes that did not match: 1.');
        expect(field.textContent).toContain('The PINs do not match. Enter the PIN again.');
        await paste(repeat, '4821');
        expect(page.text()).toContain('Locker PIN: set.');
        expect(field.textContent).toContain('The PINs match');
    });

    it('takes an upper-cased pairing code from a paste', async () => {
        const page = mount(PinFieldView, { attachTo: document.body });
        await flushPromises();
        await settle();
        const label = [...document.querySelectorAll('label')].find(
            (el) => el.textContent === 'Bench display pairing code',
        )!;
        const field = label.closest<HTMLElement>('[data-slot="form-field"]')!;
        const event = new Event('paste', { bubbles: true, cancelable: true });
        Object.assign(event, { clipboardData: { getData: () => 'k7rx-2m4q' } });
        field.querySelector('input')!.dispatchEvent(event);
        await flushPromises();
        expect(page.text()).toContain('Pairing code entered: K7RX2M4Q');
    });
});
