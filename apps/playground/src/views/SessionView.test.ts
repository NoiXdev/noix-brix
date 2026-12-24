import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SessionView from './SessionView.vue';

enableAutoUnmount(afterEach);

const at = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

async function press(page: ReturnType<typeof mount>, label: string): Promise<void> {
    const button = page.findAll('button').find((b) => b.text().trim() === label);
    if (!button) throw new Error(`no button reading "${label}"`);
    await button.trigger('click');
    await flushPromises();
}

describe('the session page', () => {
    it("takes the application's wording for an end, and warns a chip from its own time", async () => {
        // Reddened by: dropping `:ended-text` from the dialogs or `:warn-from-ms` from the chip.
        const page = mount(SessionView, { attachTo: document.body });
        await flushPromises();

        expect(at('chip-warn-from')?.getAttribute('data-tone')).toBe('warning');
        await press(page, 'Ended: other wording');
        expect(at('session-ended-reason')?.textContent).toContain('handed to the next shift');
        await press(page, 'Ended: expired');
        expect(at('session-ended-reason')?.textContent).toContain('Your session has expired.');
    });

    it('keeps the warning open with an alert when the sign-out fails', async () => {
        // Reddened by: dropping `:error` from the dialogs or the failing sign-out from the page.
        const page = mount(SessionView, { attachTo: document.body });
        await flushPromises();
        await press(page, 'Warning, sign-out fails');
        expect(at('session-error')).toBeNull();
        at('session-logout')!.click();
        await new Promise((resolve) => setTimeout(resolve, 450));
        await flushPromises();
        expect(at('session-warning')).not.toBeNull();
        expect(at('session-ended')).toBeNull();
        expect(at('session-error')?.getAttribute('role')).toBe('alert');
        expect(at('session-error')?.textContent).toContain('Signing out failed');
        await press(page, 'Show the warning');
        expect(at('session-error')).toBeNull();
    });

    it('signs Pavel in again inside the ended dialog and holds the success state', async () => {
        // Reddened by: dropping the body, `sign-in-form` or `signed-in-again` from the block.
        vi.useFakeTimers();
        const page = mount(SessionView, { attachTo: document.body });
        await flushPromises();
        await page.get('[data-testid="again-end"]').trigger('click');
        await flushPromises();
        const input = document.querySelector<HTMLInputElement>('[data-testid="again-password"]')!;
        input.value = 'spokes';
        input.dispatchEvent(new Event('input'));
        const primary = document.querySelector<HTMLButtonElement>(
            '[data-testid="session-ended"] [data-testid="session-sign-in"]',
        )!;
        expect(primary.getAttribute('form')).toBe('sign-in-again');
        document
            .querySelector<HTMLFormElement>('#sign-in-again')!
            .dispatchEvent(new Event('submit', { cancelable: true }));
        await flushPromises();
        // Signing in: the dialog's own busy state, not a paragraph of the page's.
        expect(primary.getAttribute('aria-busy')).toBe('true');
        expect(at('session-ended-logout')?.getAttribute('aria-disabled')).toBe('true');
        expect(document.body.textContent).not.toContain('Signing in…');
        await vi.advanceTimersByTimeAsync(800);
        await flushPromises();
        // The success state is worded by the page, not by the catalogue.
        expect(document.body.textContent).toContain('Back at the bench');
        expect(document.body.textContent).toContain(
            'Your bench notes are kept. If a save failed, save again.',
        );
        expect(document.body.textContent).not.toContain('You are signed in again');
        vi.useRealTimers();
    });
});
