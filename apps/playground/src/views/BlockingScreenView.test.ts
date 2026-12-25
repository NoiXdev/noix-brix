import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import BlockingScreenView from './BlockingScreenView.vue';

enableAutoUnmount(afterEach);

/** A button of the store's scene, which the notice's scene above it repeats a Try now of. */
const storeButton = (label: string) =>
    new DOMWrapper(
        [
            ...document
                .querySelector('[data-testid="store-status"]')!
                .closest('section')!
                .querySelectorAll('button'),
        ].find((button) => button.textContent?.trim() === label)!,
    );

describe('the blocking screen page', () => {
    afterEach(() => vi.useRealTimers());

    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(BlockingScreenView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('blocking-screen');
        const text = page.text();
        expect(text).toContain('Maintenance, as a page');
        expect(text).toContain('Expected back at 14:00');
        expect(text).toContain('Connection lost, wired to the store');
        expect(text).toContain('Over a form with unsaved input');
    });

    it('draws a notice between the message and the status', async () => {
        mount(BlockingScreenView, { attachTo: document.body });
        await flushPromises();
        const notice = document.querySelector<HTMLElement>('[data-slot="blocking-screen-notice"]')!;
        expect(notice.textContent).toContain('Bookings made before 9:00 are safe.');
        expect(notice.querySelector('a')!.textContent?.trim()).toBe(
            "See the workshop's status page",
        );
        expect(notice.previousElementSibling!.getAttribute('data-slot')).toBe(
            'blocking-screen-message',
        );
        expect(notice.nextElementSibling!.getAttribute('data-slot')).toBe('blocking-screen-status');
    });

    it('keeps Try now, busy, while a probe runs', async () => {
        vi.useFakeTimers();
        mount(BlockingScreenView, { attachTo: document.body });
        await flushPromises();
        await storeButton('Lose the connection').trigger('click');
        const tryNow = storeButton('Try now').element;
        await vi.advanceTimersByTimeAsync(3000);
        expect(storeButton('Try now').element).toBe(tryNow);
        expect(tryNow.getAttribute('aria-busy')).toBe('true');
    });

    it('counts down, retries and recovers through the store', async () => {
        vi.useFakeTimers();
        const page = mount(BlockingScreenView, { attachTo: document.body });
        await flushPromises();
        const lose = page
            .findAll('button')
            .find((button) => button.text() === 'Lose the connection')!;
        await lose.trigger('click');
        expect(page.text()).toContain('Trying again in 3 s');

        // The first probe fails, the second (Try now) fails, the third answers.
        await vi.advanceTimersByTimeAsync(3000 + 800);
        expect(page.text()).toContain('Trying again in 6 s');
        const tryNow = storeButton('Try now');
        await tryNow.trigger('click');
        await vi.advanceTimersByTimeAsync(800);
        await vi.advanceTimersByTimeAsync(12_000 + 800);
        expect(page.get('[data-testid="store-status"]').text()).toBe('Store: online, 3 probes');
        expect(page.text()).toContain('Connected');
    });

    it('shows the overlay over the page and lifts it after a retry', async () => {
        vi.useFakeTimers();
        const page = mount(BlockingScreenView, { attachTo: document.body });
        await flushPromises();
        const show = page.findAll('button').find((button) => button.text() === 'Show the overlay')!;
        await show.trigger('click');
        await flushPromises();
        const overlay = () =>
            document.querySelector('[data-slot="blocking-screen"][data-mode="overlay"]');
        expect(overlay()).not.toBeNull();
        expect(document.activeElement?.textContent?.trim()).toBe('Try now');

        (document.activeElement as HTMLElement).click();
        await vi.advanceTimersByTimeAsync(1200);
        await flushPromises();
        expect(overlay()).toBeNull();
        const announced = [...document.querySelectorAll('[data-slot="blocking-screen-announce"]')];
        expect(announced.map((region) => region.textContent)).toContain('Connected');
    });
});
