import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageListView } from './MessageListView';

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
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

describe('the message list page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<MessageListView />);
        const text = container.textContent ?? '';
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

    it('draws the active and the checked rows of the first list', () => {
        const { container } = render(<MessageListView />);
        const rows = container.querySelectorAll(
            '[data-testid="states-frame"] [data-slot="message-list-row"]',
        );
        expect(rows[1]!.hasAttribute('data-active')).toBe(true);
        expect(rows[3]!.getAttribute('aria-selected')).toBe('true');
        expect(rows[4]!.getAttribute('aria-selected')).toBe('true');
    });

    it('loads the next page from the end, fails once on the third and recovers', () => {
        vi.useFakeTimers();
        const { container } = render(<MessageListView />);
        const frame = () => container.querySelector('[data-testid="paged-frame"]')!;
        const rows = () => frame().querySelectorAll('[data-slot="message-list-row"]').length;
        const end = () => frame().querySelector('[data-slot="message-list-end"]')!;
        expect(rows()).toBe(8);
        fireEvent.click(end().querySelector('button')!);
        expect(end().getAttribute('data-state')).toBe('busy');
        act(() => vi.advanceTimersByTime(600));
        expect(rows()).toBe(16);
        fireEvent.click(end().querySelector('button')!);
        act(() => vi.advanceTimersByTime(600));
        expect(end().getAttribute('data-state')).toBe('failed');
        fireEvent.click(end().querySelector('button')!);
        act(() => vi.advanceTimersByTime(600));
        expect(rows()).toBe(24);
    });
});
