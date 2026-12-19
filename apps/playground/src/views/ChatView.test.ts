import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import ChatView from './ChatView.vue';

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

describe('the chat page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(ChatView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('chat');
        for (const title of [
            'The conversation list',
            'In a list and detail frame',
            'A message in every state',
            'Older messages',
            'First load, empty and failed',
        ]) {
            expect(page.text()).toContain(title);
        }
    });

    it('opens the pinned room in the frame, with its messages and the new divider', async () => {
        const page = mount(ChatView, { attachTo: document.body });
        await flushPromises();
        const frame = page.find('[data-testid="chat-frame"]');
        expect(frame.findAll('[data-slot="conversation-list-row"]')).toHaveLength(5);
        expect(frame.findAll('[role="article"]').length).toBeGreaterThan(4);
        expect(frame.find('[data-slot="chat-new"]').exists()).toBe(true);
    });

    it('adds an arrival to the stream', async () => {
        const page = mount(ChatView, { attachTo: document.body });
        await flushPromises();
        const count = () => page.findAll('[data-testid="chat-frame"] [role="article"]').length;
        const before = count();
        await page.find('[data-testid="arrive"]').trigger('click');
        await flushPromises();
        expect(count()).toBe(before + 1);
    });

    it('loads older messages, fails once on the second page and recovers', async () => {
        vi.useFakeTimers();
        const page = mount(ChatView, { attachTo: document.body });
        await flushPromises();
        const frame = () => page.find('[data-testid="older-frame"]');
        const count = () => frame().findAll('[role="article"]').length;
        const button = () => frame().find('[data-slot="chat-older"] button');
        expect(count()).toBe(2);
        await button().trigger('click');
        vi.advanceTimersByTime(600);
        await flushPromises();
        expect(count()).toBe(8);
        await button().trigger('click');
        vi.advanceTimersByTime(600);
        await flushPromises();
        expect(frame().text()).toContain('Older messages could not be loaded');
        await button().trigger('click');
        vi.advanceTimersByTime(600);
        await flushPromises();
        expect(count()).toBe(14);
    });
});
