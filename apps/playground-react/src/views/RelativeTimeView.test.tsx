import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RelativeTimeView } from './RelativeTimeView';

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

describe('the relative time page', () => {
    it('renders its four sections and the family it takes its facts from', () => {
        const { container } = render(<RelativeTimeView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain('In a table');
        expect(text).toContain('In a sentence');
        expect(text).toContain('Locale and time zone');
        expect(text).toContain('Usage');
    });

    it('reads the same on every visit in the table, with no tab stop in a cell', () => {
        const { container } = render(<RelativeTimeView />);
        const cells = [...container.querySelectorAll('tbody time')];
        expect(cells.map((cell) => cell.textContent)).toEqual([
            '5 min. ago',
            '3 hr. ago',
            'yesterday',
            'Nov 29, 2026',
            'in 2 hr.',
        ]);
        expect(cells.every((cell) => !cell.hasAttribute('tabindex'))).toBe(true);
    });

    it('declares no open state: the family has no prop to hold its tooltip open with', () => {
        const { container } = render(<RelativeTimeView />);
        // With no declared state the instrument has nothing to drive, so no switch is offered.
        expect(container.textContent).not.toContain('declared state');
    });
});
