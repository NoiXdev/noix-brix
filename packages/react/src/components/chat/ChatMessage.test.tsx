import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChatMessageItem } from '@noix-dev/brix-core';
import { ChatMessage, type ChatMessageProps } from './ChatMessage';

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

afterEach(() => {
    cleanup();
});

function draw(props: Partial<ChatMessageProps> = {}) {
    const view = render(
        <ChatMessage message={MESSAGE} locale="en-GB" timeZone="Europe/Berlin" {...props} />,
    );
    return {
        rerender: (next: Partial<ChatMessageProps>) =>
            view.rerender(
                <ChatMessage
                    message={MESSAGE}
                    locale="en-GB"
                    timeZone="Europe/Berlin"
                    {...props}
                    {...next}
                />,
            ),
    };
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

    it('marks a mention of the reader for the warning wash', () => {
        const view = draw({ me: 'nora' });
        expect($('[data-type="mention"]')!.hasAttribute('data-me')).toBe(true);
        view.rerender({ me: 'pavel' });
        expect($('[data-type="mention"]')!.hasAttribute('data-me')).toBe(false);
    });

    it('takes its controls out of the tab order while it is not the roving stop', () => {
        const view = draw({ tabbable: false });
        expect($('[role="article"]')!.getAttribute('tabindex')).toBe('-1');
        expect($('[data-slot="chat-body"] a')!.getAttribute('tabindex')).toBe('-1');
        expect($('[data-testid="chat-reply"]')!.getAttribute('tabindex')).toBe('-1');
        view.rerender({ tabbable: true });
        expect($('[role="article"]')!.getAttribute('tabindex')).toBe('0');
        expect($('[data-slot="chat-body"] a')!.hasAttribute('tabindex')).toBe(false);
    });

    it('names a reaction chip and calls onReact with its emoji', () => {
        const onReact = vi.fn();
        draw({ onReact });
        const chips = [
            ...document.querySelectorAll<HTMLElement>(
                '[data-slot="chat-reactions"] [data-slot="chip"]',
            ),
        ];
        expect(chips[0]!.getAttribute('aria-label')).toBe(
            'Thumbs up, 2, including you. Remove your reaction',
        );
        expect(chips[0]!.getAttribute('aria-pressed')).toBe('true');
        act(() => chips[1]!.click());
        expect(onReact.mock.calls).toEqual([['m7', '🔧']]);
    });

    it('draws the add chip and React only with the reaction picker', () => {
        draw();
        expect($('[data-slot="chat-reactions"] [aria-label="Add a reaction"]')).toBeNull();
        cleanup();
        draw({ reactionPicker: () => <div>picker</div> });
        expect($('[data-slot="chat-reactions"] [aria-label="Add a reaction"]')).not.toBeNull();
        expect($('[aria-label="React"]')).not.toBeNull();
    });

    it('calls onReply, and onEdit only for an own message', () => {
        const onReply = vi.fn();
        const onEdit = vi.fn();
        draw({ onReply });
        expect($('[data-testid="chat-edit"]')).toBeNull();
        act(() => $('[data-testid="chat-reply"]')!.click());
        expect(onReply.mock.calls).toEqual([['m7']]);
        cleanup();
        draw({ own: true, onEdit });
        act(() => $('[data-testid="chat-edit"]')!.click());
        expect(onEdit.mock.calls).toEqual([['m7']]);
    });

    it('keeps the button slot on its toolbar buttons, which the touch size reads', () => {
        draw({ own: true });
        for (const name of ['chat-reply', 'chat-edit', 'chat-more']) {
            expect($(`[data-testid="${name}"]`)!.getAttribute('data-slot')).toBe('button');
        }
    });

    it('opens its More menu with Shift+F10 on the message, after a consumer handler', () => {
        const order: string[] = [];
        draw({ onKeyDown: () => order.push('consumer') });
        act(() => {
            fireEvent.keyDown($('[role="article"]')!, { key: 'F10', shiftKey: true });
        });
        expect(order).toEqual(['consumer']);
        expect($('[data-testid="chat-copy-text"]')).not.toBeNull();
    });

    it('keeps its toolbar drawn while it holds an open menu, and until focus comes back', async () => {
        draw();
        const toolbar = $('[data-slot="chat-message-toolbar"]')!;
        // Hidden unless hovered or focused, and drawn while a trigger in it is open or returning.
        expect(toolbar.className).toContain('invisible');
        expect(toolbar.className).toContain('has-[[aria-expanded=true]]:visible');
        expect(toolbar.className).toContain('data-held:visible');
        const more = $('[data-testid="chat-more"]')!;
        act(() => more.focus());
        act(() => {
            fireEvent.keyDown(more, { key: 'Enter' });
        });
        await vi.waitFor(() => expect($('[data-testid="chat-copy-text"]')).not.toBeNull());
        expect(toolbar.hasAttribute('data-held')).toBe(true);
        act(() => {
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        });
        await vi.waitFor(() => expect($('[data-testid="chat-copy-text"]')).toBeNull());
        // Focus goes back to More, and the toolbar is let go once it has.
        await vi.waitFor(() => expect(document.activeElement).toBe(more));
        await vi.waitFor(() => expect(toolbar.hasAttribute('data-held')).toBe(false), {
            timeout: 2000,
        });
    });

    it('draws a quote as a button that calls onJump', () => {
        const onJump = vi.fn();
        draw({
            onJump,
            message: {
                ...MESSAGE,
                replyTo: { key: 'm3', author: 'Pavel Idris', text: 'Who has it?' },
            },
        });
        const quote = $('[data-slot="chat-quote"]')!;
        expect(quote.getAttribute('aria-label')).toBe('Reply to Pavel Idris');
        act(() => quote.click());
        expect(onJump.mock.calls).toEqual([['m3']]);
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

    it('draws an own delivery state as a glyph and a word, and a failure with its two buttons', () => {
        draw({ own: true, message: { ...MESSAGE, state: 'read' } });
        expect($('[data-slot="chat-state"]')!.textContent!.trim()).toBe('Read');
        cleanup();
        const onResend = vi.fn();
        const onDiscard = vi.fn();
        draw({ own: true, onResend, onDiscard, message: { ...MESSAGE, state: 'failed' } });
        const buttons = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="chat-failed"] button'),
        ];
        expect(buttons.map((button) => button.textContent!.trim())).toEqual([
            'Try again',
            'Delete',
        ]);
        act(() => buttons[0]!.click());
        act(() => buttons[1]!.click());
        expect(onResend.mock.calls).toEqual([['m7']]);
        expect(onDiscard.mock.calls).toEqual([['m7']]);
    });

    it('draws no state on a message of someone else, nor with showState false', () => {
        draw({ message: { ...MESSAGE, state: 'read' } });
        expect($('[data-slot="chat-state"]')).toBeNull();
        cleanup();
        draw({ own: true, showState: false, message: { ...MESSAGE, state: 'read' } });
        expect($('[data-slot="chat-state"]')).toBeNull();
    });

    it('draws a later row of a group with its time in the gutter and no name', () => {
        draw({ first: false });
        expect($('[data-slot="chat-message-author"]')).toBeNull();
        expect($('[role="article"] time')!.textContent).toBe('09:38');
    });

    it('lands a consumer class on the article', () => {
        draw({ className: 'mt-4' });
        expect($('[role="article"]')!.className).toContain('mt-4');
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
