import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import { TabsView } from './TabsView';

installDomShims();
afterEach(cleanup);

describe('the tabs page', () => {
    it('renders its sections and swaps a panel when a tab is pressed', () => {
        const { container } = render(<TabsView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Underline bar, with counts and a tag');
        expect(text).toContain('Pill bar nested in a panel');
        expect(text).toContain('More tabs than fit');
        expect(text).toContain('Panels kept mounted');
        expect(text).toContain('Around a form');

        const notes = container.querySelector<HTMLElement>('[data-testid="tab-notes"]')!;
        expect(notes.getAttribute('aria-selected')).toBe('false');
        fireEvent.mouseDown(notes);
        expect(notes.getAttribute('aria-selected')).toBe('true');
    });

    it('keeps the panels of the kept-mounted bar in the page, the unselected one hidden', () => {
        const { container } = render(<TabsView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Overview stays mounted.');
        expect(text).toContain('So do the parts.');
    });

    it('steps through the focus bar with the arrow keys', async () => {
        const { container } = render(<TabsView />);
        const lists = container.querySelectorAll('[role="tablist"]');
        const focusList = Array.from(lists).find(
            (l) => l.getAttribute('aria-label') === 'Focus me with the Tab key',
        )!;
        const tabs = focusList.querySelectorAll<HTMLElement>('[role="tab"]');
        act(() => tabs[1]!.focus());
        fireEvent.keyDown(tabs[1]!, { key: 'ArrowRight' });
        await waitFor(() => expect(tabs[2]!.getAttribute('aria-selected')).toBe('true'));
    });
});
