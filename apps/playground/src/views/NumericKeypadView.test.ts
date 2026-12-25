import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import NumericKeypadView from './NumericKeypadView.vue';

enableAutoUnmount(afterEach);
afterEach(() => {
    vi.useRealTimers();
});

/** The pad a page section draws, by its name. */
const padNamed = (page: VueWrapper, name: string) =>
    page.get(`[data-slot="numeric-keypad"][aria-label="${name}"]`);

async function press(page: VueWrapper, name: string, ...keys: string[]): Promise<void> {
    for (const key of keys) await padNamed(page, name).get(`[data-key="${key}"]`).trigger('click');
}

describe('the numeric keypad page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(NumericKeypadView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('numeric-keypad');
        for (const title of [
            'The pad alone',
            'A wider pad, and a pad on a card',
            'With a text field',
            'With a PIN field that only shows the value',
            'Not masked',
            'Choosing a PIN and repeating it',
        ])
            expect(page.text()).toContain(title);
        // Every pad but the sign-in pad leaves a hardware keyboard to it.
        expect(page.findAll('[data-slot="numeric-keypad"]').length).toBeGreaterThan(5);
    });

    it('signs in at the bench with 2468, and refuses another PIN', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const page = mount(NumericKeypadView, { attachTo: document.body });
        await flushPromises();
        await press(page, 'Mechanic PIN pad', '1', '1', '1', '1', 'submit');
        expect(padNamed(page, 'Mechanic PIN pad').attributes('aria-busy')).toBe('true');
        vi.advanceTimersByTime(800);
        await flushPromises();
        expect(page.get('[role="alert"]').text()).toBe('Wrong PIN. Try again.');
        await press(page, 'Mechanic PIN pad', '2', '4', '6', '8', 'submit');
        vi.advanceTimersByTime(800);
        await flushPromises();
        expect(page.text()).toContain('Signed in.');
        expect(page.find('[role="alert"]').exists()).toBe(false);
    });

    it('refuses a job that is not on the bench through the field', async () => {
        const page = mount(NumericKeypadView, { attachTo: document.body });
        await flushPromises();
        const field = page.get<HTMLInputElement>('input[inputmode="none"]');
        const pad = page
            .findAll('[data-slot="numeric-keypad"]')
            .find((el) => el.attributes('aria-labelledby') !== undefined)!;
        expect(pad.attributes('aria-labelledby')).toBe(
            page.get(`label[for="${field.attributes('id')}"]`).attributes('id'),
        );
        for (const key of ['1', '0', '9', '9', 'submit'])
            await pad.get(`[data-key="${key}"]`).trigger('click');
        expect(field.element.value).toBe('1099');
        expect(page.text()).toContain('No job 1099 on the bench.');
        expect(field.attributes('aria-invalid')).toBe('true');
    });

    it('chooses a PIN, refuses a different repeat, and matches the same one', async () => {
        const page = mount(NumericKeypadView, { attachTo: document.body });
        await flushPromises();
        await press(page, 'New PIN pad', '4', '8', '2', '1', 'submit');
        expect(page.text()).toContain('Repeat the PIN');
        expect(document.activeElement?.textContent?.trim()).toBe('Repeat the PIN');
        await press(page, 'New PIN pad', '1', '1', '1', '1', 'submit');
        expect(page.get('[role="alert"]').text()).toBe(
            'The PINs do not match. Enter the PIN again.',
        );
        await press(page, 'New PIN pad', '4', '8', '2', '1', 'submit');
        expect(page.text()).toContain('The PINs match');
    });
});
