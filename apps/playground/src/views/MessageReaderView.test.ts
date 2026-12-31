import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import MessageReaderView from './MessageReaderView.vue';

enableAutoUnmount(afterEach);

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
});
afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the message reader page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(MessageReaderView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('message-reader');
        const text = page.text();
        for (const title of [
            'The header',
            'Narrow, with no subject',
            'Remote pictures blocked',
            'A mail with its own colours',
            'Plain text',
            'Loading and empty',
            'In a reading pane',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('counts the blocked picture and shows it once Show them is pressed', async () => {
        const page = mount(MessageReaderView, { attachTo: document.body });
        await flushPromises();
        expect(page.get('[data-testid="reader-blocked"]').text()).toBe('Blocked: 1');
        await page.get('[data-remote="show"]').trigger('click');
        await flushPromises();
        expect(page.find('[data-slot="message-body-banner"]').exists()).toBe(false);
    });

    it('logs an action pressed in the header', async () => {
        const page = mount(MessageReaderView, { attachTo: document.body });
        await flushPromises();
        await page.get('[data-action="reply"]').trigger('click');
        expect(page.get('[data-testid="reader-log"]').text()).toBe('Last action: action reply');
        await page.get('[data-action="reply"]').trigger('auxclick', { button: 1 });
        expect(page.get('[data-testid="reader-log"]').text()).toBe(
            'Last action: action reply, in a new tab',
        );
    });
});
