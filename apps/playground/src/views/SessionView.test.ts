import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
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
});
