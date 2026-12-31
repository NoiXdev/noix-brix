import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import type { ChatMessageItem } from '@noix-dev/brix-core';
import ChatMessage from './ChatMessage.vue';

const MESSAGE: ChatMessageItem = {
    key: 'm7',
    author: { id: 'jonas', name: 'Jonas Brecht' },
    date: '2026-12-18T08:38:00Z',
    html: '<p>Can <span data-type="mention" data-id="nora">@Nora Albers</span> take <a href="https://example.test/w-1043">W-1043</a>?</p>',
    edited: '2026-12-18T08:40:00Z',
    reactions: [
        { emoji: '👍', label: 'Thumbs up', count: 2, mine: true },
        { emoji: '🔧', label: 'Wrench', count: 1 },
    ],
};

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}) {
    wrapper = mount(ChatMessage, {
        props: { message: MESSAGE, locale: 'en-GB', timeZone: 'Europe/Berlin', ...props },
        slots,
        attachTo: document.body,
    });
    return wrapper;
}

const $ = <T extends Element = HTMLElement>(selector: string) =>
    document.querySelector<T>(selector);

describe('ChatMessage', () => {
    it('is an article named by its author and time, described by its states', () => {
        draw();
        const article = $('[role="article"]')!;
        expect(document.getElementById(article.getAttribute('aria-labelledby')!)!.textContent).toBe(
            'Jonas Brecht, 09:38',
        );
        expect(
            document.getElementById(article.getAttribute('aria-describedby')!)!.textContent,
        ).toBe('edited 09:40, Reactions: 3');
    });

    it('marks a mention of the reader for the warning wash', async () => {
        draw({ me: 'nora' });
        await nextTick();
        expect($('[data-type="mention"]')!.hasAttribute('data-me')).toBe(true);
        await wrapper!.setProps({ me: 'pavel' });
        await nextTick();
        expect($('[data-type="mention"]')!.hasAttribute('data-me')).toBe(false);
    });

    it('takes its controls out of the tab order while it is not the roving stop', async () => {
        draw({ tabbable: false });
        await nextTick();
        expect($('[role="article"]')!.getAttribute('tabindex')).toBe('-1');
        expect($('[data-slot="chat-body"] a')!.getAttribute('tabindex')).toBe('-1');
        expect($('[data-testid="chat-reply"]')!.getAttribute('tabindex')).toBe('-1');
        await wrapper!.setProps({ tabbable: true });
        await nextTick();
        await nextTick();
        expect($('[role="article"]')!.getAttribute('tabindex')).toBe('0');
        expect($('[data-slot="chat-body"] a')!.hasAttribute('tabindex')).toBe(false);
    });

    it('names a reaction chip and emits react with its emoji', async () => {
        const host = draw();
        const chips = [
            ...document.querySelectorAll<HTMLElement>(
                '[data-slot="chat-reactions"] [data-slot="chip"]',
            ),
        ];
        expect(chips[0]!.getAttribute('aria-label')).toBe(
            'Thumbs up, 2, including you. Remove your reaction',
        );
        expect(chips[0]!.getAttribute('aria-pressed')).toBe('true');
        chips[1]!.click();
        await nextTick();
        expect(host.emitted('react')).toEqual([['m7', '🔧']]);
    });

    it('draws the add chip and React only with the reaction picker slot', () => {
        draw();
        expect($('[data-slot="chat-reactions"] [aria-label="Add a reaction"]')).toBeNull();
        wrapper!.unmount();
        draw({}, { 'reaction-picker': () => h('div', 'picker') });
        expect($('[data-slot="chat-reactions"] [aria-label="Add a reaction"]')).not.toBeNull();
        expect($(`[aria-label="React"]`)).not.toBeNull();
    });

    it('emits reply, and edit only for an own message', async () => {
        const host = draw();
        expect($('[data-testid="chat-edit"]')).toBeNull();
        $('[data-testid="chat-reply"]')!.click();
        expect(host.emitted('reply')).toEqual([['m7']]);
        wrapper!.unmount();
        const own = draw({ own: true });
        $('[data-testid="chat-edit"]')!.click();
        expect(own.emitted('edit')).toEqual([['m7']]);
    });

    it('keeps the button slot on its toolbar buttons, which the touch size reads', () => {
        draw({ own: true });
        for (const name of ['chat-reply', 'chat-edit', 'chat-more']) {
            expect($(`[data-testid="${name}"]`)!.getAttribute('data-slot')).toBe('button');
        }
    });

    it('draws a quote as a button that emits jump', () => {
        const host = draw({
            message: {
                ...MESSAGE,
                replyTo: { key: 'm3', author: 'Pavel Idris', text: 'Who has it?' },
            },
        });
        const quote = $('[data-slot="chat-quote"]')!;
        expect(quote.getAttribute('aria-label')).toBe('Reply to Pavel Idris');
        quote.click();
        expect(host.emitted('jump')).toEqual([['m3']]);
    });

    it('draws a deleted message without its reactions, quote or toolbar', () => {
        draw({
            message: { ...MESSAGE, deleted: true, replyTo: { key: 'm3', author: 'P', text: 't' } },
        });
        expect($('[data-slot="chat-deleted"]')!.textContent!.trim()).toBe(
            'This message was deleted.',
        );
        expect($('[data-slot="chat-reactions"]')).toBeNull();
        expect($('[data-slot="chat-quote"]')).toBeNull();
        expect($('[data-slot="chat-message-toolbar"]')).toBeNull();
    });

    it('draws an own delivery state as a glyph and a word, and a failure with its two buttons', async () => {
        draw({ own: true, message: { ...MESSAGE, state: 'read' } });
        expect($('[data-slot="chat-state"]')!.textContent!.trim()).toBe('Read');
        wrapper!.unmount();
        const failed = draw({ own: true, message: { ...MESSAGE, state: 'failed' } });
        const buttons = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="chat-failed"] button'),
        ];
        expect(buttons.map((button) => button.textContent!.trim())).toEqual([
            'Try again',
            'Delete',
        ]);
        buttons[0]!.click();
        buttons[1]!.click();
        expect(failed.emitted('resend')).toEqual([['m7']]);
        expect(failed.emitted('discard')).toEqual([['m7']]);
    });

    it('draws no state on a message of someone else, nor with showState false', () => {
        draw({ message: { ...MESSAGE, state: 'read' } });
        expect($('[data-slot="chat-state"]')).toBeNull();
        wrapper!.unmount();
        draw({ own: true, showState: false, message: { ...MESSAGE, state: 'read' } });
        expect($('[data-slot="chat-state"]')).toBeNull();
    });

    it('keeps its toolbar drawn while it holds an open menu, and until focus comes back', async () => {
        draw();
        const toolbar = $('[data-slot="chat-message-toolbar"]')!;
        // Hidden unless hovered or focused, and drawn while a trigger in it is open or returning.
        expect(toolbar.className).toContain('invisible');
        expect(toolbar.className).toContain('has-[[aria-expanded=true]]:visible');
        expect(toolbar.className).toContain('data-held:visible');
        const more = $('[data-testid="chat-more"]')!;
        more.focus();
        more.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
        await vi.waitFor(() => expect($('[data-testid="chat-copy-text"]')).not.toBeNull());
        expect(toolbar.hasAttribute('data-held')).toBe(true);
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await vi.waitFor(() => expect($('[data-testid="chat-copy-text"]')).toBeNull());
        // Focus goes back to More, and the toolbar is let go once it has.
        await vi.waitFor(() => expect(document.activeElement).toBe(more));
        await vi.waitFor(() => expect(toolbar.hasAttribute('data-held')).toBe(false));
    });

    it('draws a later row of a group with its time in the gutter and no name', () => {
        draw({ first: false });
        expect($('[data-slot="chat-message-author"]')).toBeNull();
        expect($('[role="article"] time')!.textContent).toBe('09:38');
    });

    it('draws each attachment as the comment attachment item itself, with no item inside an item', () => {
        draw({
            message: {
                ...MESSAGE,
                attachments: [
                    {
                        name: 'brake-pads.jpg',
                        href: 'https://example.test/brake-pads.jpg',
                        type: 'image/jpeg',
                    },
                    {
                        name: 'invoice-1043.pdf',
                        href: 'https://example.test/invoice-1043.pdf',
                        size: 48_213,
                    },
                ],
            },
        });
        const list = $('[data-slot="chat-attachments"]')!;
        expect(list.tagName).toBe('UL');
        const children = [...list.children];
        expect(children).toHaveLength(2);
        for (const child of children) {
            expect(child.tagName).toBe('LI');
            expect(child.getAttribute('data-slot')).toBe('comment-attachment');
        }
        expect(list.querySelector('li li')).toBeNull();
    });

    it("writes an attachment's size in the message's own locale", () => {
        draw({
            locale: 'de',
            message: {
                ...MESSAGE,
                attachments: [{ name: 'hub.jpg', href: '/files/hub.jpg', size: 1_200_000 }],
            },
        });
        expect($('[data-slot="chat-attachments"]')!.textContent).toContain('1,2 MB');
    });
});
