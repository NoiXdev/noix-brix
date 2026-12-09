import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ChangeDiffView } from './ChangeDiffView';

afterEach(cleanup);

describe('the change diff page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<ChangeDiffView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of [
            'Rows',
            'In a table cell',
            'Values as nodes',
            'Nothing changed',
            'Above a form',
        ])
            expect(text).toContain(title);
        // Rows (6), the table cell (1 + 1), the badges (1) and the form (3): the unchanged list
        // draws nothing.
        expect(container.querySelectorAll('[data-slot="change-diff"]')).toHaveLength(5);
        expect(container.querySelectorAll('[data-slot="change-diff-row"]')).toHaveLength(12);
        expect(container.querySelector('table [data-slot="change-diff-rest"]')!.textContent).toBe(
            'and 2 more',
        );
        expect(container.querySelector('[data-slot="badge"]')).not.toBeNull();
    });
});
