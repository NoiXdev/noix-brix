import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TreeNavView } from './TreeNavView';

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
    document.body.innerHTML = '';
});

describe('the tree navigation page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<TreeNavView />);
        const text = container.textContent ?? '';
        for (const title of [
            'In a column',
            'In the rail',
            'Disabled, capped and taking a drop',
            'Two mailboxes, beside the message being written',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
        expect(container.querySelectorAll('[data-slot="tree-nav"]')).toHaveLength(5);
    });

    it('opens the current row’s folders, and draws the rail’s glyph rows only', () => {
        const { container } = render(<TreeNavView />);
        const column = container.querySelector('[data-testid="tree-nav-column"]')!;
        expect(column.querySelector('[aria-current="page"]')!.textContent).toContain(
            'Tyres and inner tubes',
        );
        const rail = container.querySelector('[data-testid="tree-nav-rail"]')!;
        expect(rail.querySelectorAll('[data-slot="tree-nav-row"]')).toHaveLength(4);
    });

    it('caps a count at 99 and reports a selected row', () => {
        const { container } = render(<TreeNavView />);
        const states = container.querySelector('[data-testid="tree-nav-states"]')!;
        expect(states.textContent).toContain('99+');
        const trash = [
            ...container
                .querySelector('[data-testid="tree-nav-column"]')!
                .querySelectorAll<HTMLElement>('[data-slot="tree-nav-row"]'),
        ].find((row) => row.textContent?.includes('Trash'))!;
        act(() => trash.click());
        expect(container.textContent).toContain('Last row selected: trash');
    });
});
