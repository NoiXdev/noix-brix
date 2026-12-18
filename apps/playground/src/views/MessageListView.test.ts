import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import MessageListView from './MessageListView.vue';

enableAutoUnmount(afterEach);

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('the message list page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(MessageListView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('message-list');
        const text = page.text();
        for (const title of [
            'Every row state',
            'Two lines, with faces',
            'Narrow',
            'The head and the selection bar',
            'Load more',
            'First load, empty and failed',
            'In a list and detail frame',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the active and the checked rows of the first list', async () => {
        const page = mount(MessageListView, { attachTo: document.body });
        await flushPromises();
        const rows = page.findAll('[data-testid="states-frame"] [data-slot="message-list-row"]');
        expect(rows[1]!.attributes('data-active')).toBe('');
        expect(rows[3]!.attributes('aria-selected')).toBe('true');
        expect(rows[4]!.attributes('aria-selected')).toBe('true');
    });

    it('loads the next page from the end, fails once on the third and recovers', async () => {
        vi.useFakeTimers();
        const page = mount(MessageListView, { attachTo: document.body });
        await flushPromises();
        const frame = () => page.find('[data-testid="paged-frame"]');
        const rows = () => frame().findAll('[data-slot="message-list-row"]').length;
        expect(rows()).toBe(8);
        await frame().find('[data-slot="message-list-end"] button').trigger('click');
        expect(frame().find('[data-slot="message-list-end"]').attributes('data-state')).toBe(
            'busy',
        );
        vi.advanceTimersByTime(600);
        await flushPromises();
        expect(rows()).toBe(16);
        await frame().find('[data-slot="message-list-end"] button').trigger('click');
        vi.advanceTimersByTime(600);
        await flushPromises();
        expect(frame().find('[data-slot="message-list-end"]').attributes('data-state')).toBe(
            'failed',
        );
        await frame().find('[data-slot="message-list-end"] button').trigger('click');
        vi.advanceTimersByTime(600);
        await flushPromises();
        expect(rows()).toBe(24);
    });
});
