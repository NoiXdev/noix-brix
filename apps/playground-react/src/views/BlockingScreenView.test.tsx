import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockingScreenView } from './BlockingScreenView';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const button = (container: HTMLElement, label: string) =>
    Array.from(container.querySelectorAll('button')).find(
        (element) => element.textContent?.trim() === label,
    )!;
/** A button of the store's scene, which the notice's scene above it repeats a Try now of. */
const storeButton = (container: HTMLElement, label: string) =>
    button(container.querySelector('[data-testid="store-status"]')!.closest('section')!, label);

describe('the blocking screen page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<BlockingScreenView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Maintenance, as a page');
        expect(text).toContain('Expected back at 14:00');
        expect(text).toContain('Connection lost, wired to the store');
        expect(text).toContain('Over a form with unsaved input');
    });

    it('draws a notice between the message and the status', () => {
        render(<BlockingScreenView />);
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
        const { container } = render(<BlockingScreenView />);
        act(() => fireEvent.click(button(container, 'Lose the connection')));
        const tryNow = storeButton(container, 'Try now');
        await act(() => vi.advanceTimersByTimeAsync(3000));
        expect(storeButton(container, 'Try now')).toBe(tryNow);
        expect(tryNow.getAttribute('aria-busy')).toBe('true');
    });

    it('counts down, retries and recovers through the store, in StrictMode', async () => {
        vi.useFakeTimers();
        // The store is held in state: StrictMode's second effect must find it still working.
        const { container } = render(
            <StrictMode>
                <BlockingScreenView />
            </StrictMode>,
        );
        act(() => fireEvent.click(button(container, 'Lose the connection')));
        expect(container.textContent).toContain('Trying again in 3 s');

        await act(() => vi.advanceTimersByTimeAsync(3000 + 800));
        expect(container.textContent).toContain('Trying again in 6 s');
        act(() => fireEvent.click(storeButton(container, 'Try now')));
        await act(() => vi.advanceTimersByTimeAsync(800));
        await act(() => vi.advanceTimersByTimeAsync(12_000 + 800));
        expect(container.querySelector('[data-testid="store-status"]')!.textContent).toBe(
            'Store: online, 3 probes',
        );
    });

    it('says Reconnecting once per probe, and Connected once', async () => {
        vi.useFakeTimers();
        const { container } = render(<BlockingScreenView />);
        const regions = Array.from(
            container.querySelectorAll<HTMLElement>('[data-slot="blocking-screen-announce"]'),
        );
        const spoken: string[] = [];
        const heard = new Map(regions.map((region) => [region, '']));
        const observer = new MutationObserver(() => {
            for (const region of regions) {
                const text = region.textContent ?? '';
                if (text !== heard.get(region)) {
                    heard.set(region, text);
                    if (text) spoken.push(text);
                }
            }
        });
        for (const region of regions) {
            observer.observe(region, { childList: true, characterData: true, subtree: true });
        }
        act(() => fireEvent.click(button(container, 'Lose the connection')));
        // The fake server answers from its third probe: 3 s, then 6 s, then 12 s apart.
        // One act per step: React renders what an act scheduled when it ends.
        for (const step of [3000, 100, 700, 6000, 100, 700, 12_000, 100, 700]) {
            await act(() => vi.advanceTimersByTimeAsync(step));
        }
        observer.disconnect();
        expect(spoken).toEqual(['Reconnecting…', 'Reconnecting…', 'Reconnecting…', 'Connected']);
    });

    it('shows the overlay over the page and lifts it after a retry', async () => {
        vi.useFakeTimers();
        const { container } = render(<BlockingScreenView />);
        act(() => fireEvent.click(button(container, 'Show the overlay')));
        const overlay = () =>
            document.querySelector('[data-slot="blocking-screen"][data-mode="overlay"]');
        expect(overlay()).not.toBeNull();
        expect(document.activeElement?.textContent?.trim()).toBe('Try now');

        act(() => (document.activeElement as HTMLElement).click());
        await act(() => vi.advanceTimersByTimeAsync(1200));
        expect(overlay()).toBeNull();
        const announced = Array.from(
            document.querySelectorAll('[data-slot="blocking-screen-announce"]'),
        ).map((region) => region.textContent);
        expect(announced).toContain('Connected');
    });
});
