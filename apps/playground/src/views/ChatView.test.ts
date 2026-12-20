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

/**
 * jsdom lays nothing out, so a `Range` has no rectangles. The composer's editor asks one for them
 * a frame after a reply focuses it, when it scrolls the caret into view. The shim is put on for
 * each test and taken off after it, as in the React page's suite and the composer's own suite.
 */
beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
    const range = Range.prototype as Partial<Range>;
    if (typeof range.getClientRects === 'function') return;
    range.getClientRects = () => [] as unknown as DOMRectList;
    range.getBoundingClientRect = () => new DOMRect();
    return () => {
        delete range.getClientRects;
        delete range.getBoundingClientRect;
    };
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
            "The composer's states",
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

    it('replies from a message, sends from the composer, and the stream takes the message', async () => {
        const page = mount(ChatView, { attachTo: document.body });
        await flushPromises();
        // The frame's composer builds its editor once the mention list's code has loaded. Wait for
        // it, so that the reply always focuses a built editor rather than only on a warm run.
        const editable = () => page.find('[data-testid="frame-composer"] [contenteditable]');
        for (let tries = 0; tries < 100 && !editable().exists(); tries += 1) {
            await new Promise((resolve) => setTimeout(resolve, 10));
        }
        expect(editable().exists()).toBe(true);
        const frame = () => page.find('[data-testid="chat-frame"]');
        const count = () => frame().findAll('[role="article"]').length;
        const before = count();
        await frame().find('[role="article"] [aria-label="Reply"]').trigger('click');
        await flushPromises();
        const composer = () => page.find('[data-testid="frame-composer"]');
        expect(composer().find('[data-slot="chat-composer-bar"]').text()).toContain('Replying to');
        const inFrame = page
            .findAllComponents({ name: 'ChatComposer' })
            .find((c) => c.attributes('data-testid') === 'frame-composer')!;
        inFrame.vm.$emit('update:modelValue', '<p>On it</p>');
        await flushPromises();
        // The reply's focus scrolls the caret into view a frame later; let that frame pass while
        // the caret is in the text.
        await new Promise((resolve) => requestAnimationFrame(resolve));
        await composer().find('[data-testid="chat-composer-send"]').trigger('click');
        await flushPromises();
        expect(count()).toBe(before + 1);
        expect(composer().find('[data-slot="chat-composer-bar"]').exists()).toBe(false);
        expect(page.find('[data-testid="chat-log"]').text()).toContain('send');
    });

    it('draws the composer over its limit, with a reason, and disabled', async () => {
        const page = mount(ChatView, { attachTo: document.body });
        await flushPromises();
        const box = (id: string) =>
            page.find(`[data-testid="${id}"] [data-slot="chat-composer-box"]`);
        expect(box('composer-over').attributes('aria-invalid')).toBe('true');
        expect(page.find('[data-testid="composer-reason"]').text()).toContain('You left this room');
        expect(box('composer-disabled').classes()).toContain('opacity-50');
    });
});
