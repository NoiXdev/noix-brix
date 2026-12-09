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
});
