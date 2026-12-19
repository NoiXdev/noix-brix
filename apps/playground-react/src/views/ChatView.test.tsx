import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatView } from './ChatView';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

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
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

describe('the chat page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<ChatView />);
        for (const title of [
            'The conversation list',
            'In a list and detail frame',
            'A message in every state',
            'Older messages',
            'First load, empty and failed',
            "The composer's states",
        ]) {
            expect(container.textContent).toContain(title);
        }
    });

    it('opens the pinned room in the frame, with its messages and the new divider', () => {
        const { container } = render(<ChatView />);
        const frame = container.querySelector('[data-testid="chat-frame"]')!;
        expect(frame.querySelectorAll('[data-slot="conversation-list-row"]')).toHaveLength(5);
        expect(frame.querySelectorAll('[role="article"]').length).toBeGreaterThan(4);
        expect(frame.querySelector('[data-slot="chat-new"]')).not.toBeNull();
    });

    it('adds an arrival to the stream', () => {
        const { container } = render(<ChatView />);
        const count = () =>
            container.querySelectorAll('[data-testid="chat-frame"] [role="article"]').length;
        const before = count();
        fireEvent.click(container.querySelector('[data-testid="arrive"]')!);
        expect(count()).toBe(before + 1);
    });

    it('loads older messages, fails once on the second page and recovers', () => {
        vi.useFakeTimers();
        const { container } = render(<ChatView />);
        const frame = () => container.querySelector('[data-testid="older-frame"]')!;
        const count = () => frame().querySelectorAll('[role="article"]').length;
        const button = () => frame().querySelector<HTMLElement>('[data-slot="chat-older"] button')!;
        expect(count()).toBe(2);
        fireEvent.click(button());
        act(() => vi.advanceTimersByTime(600));
        expect(count()).toBe(8);
        fireEvent.click(button());
        act(() => vi.advanceTimersByTime(600));
        expect(frame().textContent).toContain('Older messages could not be loaded');
        fireEvent.click(button());
        act(() => vi.advanceTimersByTime(600));
        expect(count()).toBe(14);
    });

    it('replies from a message, sends from the composer, and the stream takes the message', async () => {
        const { container } = render(<ChatView />);
        await settle();
        const frame = () => container.querySelector('[data-testid="chat-frame"]')!;
        const count = () => frame().querySelectorAll('[role="article"]').length;
        const composer = () => container.querySelector('[data-testid="frame-composer"]')!;
        const before = count();
        fireEvent.click(frame().querySelector('[role="article"] [aria-label="Reply"]')!);
        await settle();
        expect(composer().querySelector('[data-slot="chat-composer-bar"]')!.textContent).toContain(
            'Replying to',
        );
        // The editor keeps its instance on its own element; typing goes through it.
        type Area = HTMLElement & {
            editor: { commands: { insertContent: (text: string) => void } };
        };
        // The editor is built in an effect after the mount, so its area may still be on its way.
        const area = await vi.waitFor(() => {
            const found = composer().querySelector<Area>('[contenteditable]');
            if (found === null) throw new Error('no editor yet');
            return found;
        });
        act(() => area.editor.commands.insertContent('On it'));
        await settle();
        fireEvent.click(composer().querySelector('[data-testid="chat-composer-send"]')!);
        await settle();
        expect(count()).toBe(before + 1);
        expect(composer().querySelector('[data-slot="chat-composer-bar"]')).toBeNull();
        expect(container.querySelector('[data-testid="chat-log"]')!.textContent).toContain('send');
    });

    it('draws the composer over its limit, with a reason, and disabled', async () => {
        const { container } = render(<ChatView />);
        await settle();
        const box = (id: string) =>
            container.querySelector(`[data-testid="${id}"] [data-slot="chat-composer-box"]`)!;
        expect(box('composer-over').getAttribute('aria-invalid')).toBe('true');
        expect(container.querySelector('[data-testid="composer-reason"]')!.textContent).toContain(
            'You left this room',
        );
        expect(box('composer-disabled').className).toContain('opacity-50');
    });
});
