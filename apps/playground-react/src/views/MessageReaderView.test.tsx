import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageReaderView } from './MessageReaderView';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

describe('the message reader page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<MessageReaderView />);
        const text = container.textContent ?? '';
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

    it('counts the blocked picture and shows it once Show them is pressed', () => {
        const { container, getByTestId } = render(<MessageReaderView />);
        expect(getByTestId('reader-blocked').textContent).toBe('Blocked: 1');
        fireEvent.click(container.querySelector('[data-remote="show"]')!);
        expect(container.querySelector('[data-slot="message-body-banner"]')).toBeNull();
    });

    it('logs an action pressed in the header', () => {
        const { container, getByTestId } = render(<MessageReaderView />);
        fireEvent.click(container.querySelector('[data-action="reply"]')!);
        expect(getByTestId('reader-log').textContent).toBe('Last action: action reply');
        const middle = new MouseEvent('auxclick', { bubbles: true, button: 1 });
        fireEvent(container.querySelector('[data-action="reply"]')!, middle);
        expect(getByTestId('reader-log').textContent).toBe(
            'Last action: action reply, in a new tab',
        );
    });
});
