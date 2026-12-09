import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SwitchView from './SwitchView.vue';

enableAutoUnmount(afterEach);

const byLabel = (name: string): HTMLElement => {
    const label = [...document.querySelectorAll('label')].find((l) => l.textContent === name)!;
    return document.getElementById(label.htmlFor)!;
};

describe('the switch page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(SwitchView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('switch');
        expect(page.text()).toContain('With a label and a description');
        expect(page.text()).toContain('Without a visible label');
        expect(page.text()).toContain('Settings row');
    });

    it('draws the switch rows and toggles one from its description', async () => {
        mount(SwitchView, { attachTo: document.body });
        await flushPromises();
        const notify = byLabel('Text the customer');
        expect(notify.getAttribute('role')).toBe('switch');
        expect(notify.getAttribute('aria-checked')).toBe('true');
        const line = [...document.querySelectorAll('p')].find(
            (p) => p.textContent?.trim() === 'Sent once, when the job is marked done.',
        )!;
        line.click();
        await flushPromises();
        expect(notify.getAttribute('aria-checked')).toBe('false');
        expect((byLabel('Offer a loan bike') as HTMLButtonElement).disabled).toBe(true);
        expect(
            document.querySelector('[aria-label="Take online bookings"]')?.getAttribute('role'),
        ).toBe('switch');
    });

    it('draws the settings rows, one disabled with a reason', async () => {
        mount(SwitchView, { attachTo: document.body });
        await flushPromises();
        const text = byLabel('Text the customer when the job is done');
        expect(text.closest('[data-slot="switch-field"]')!.getAttribute('data-side')).toBe('end');
        const safety = byLabel('Add the safety check to every job') as HTMLButtonElement;
        expect(safety.getAttribute('aria-disabled')).toBe('true');
        expect(safety.disabled).toBe(false);
        safety.click();
        await flushPromises();
        expect(safety.getAttribute('aria-checked')).toBe('true');
        const reason = document.getElementById(safety.getAttribute('aria-describedby')!)!;
        expect(reason.textContent?.trim()).toContain('Always on for warranty jobs.');
        const bookings = document.querySelector('[aria-label="Take online bookings"]')!;
        expect(bookings.closest('[data-slot="switch-field"]')!.querySelector('label')).toBeNull();
    });
});
