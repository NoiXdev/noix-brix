import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DiffViewView } from './DiffViewView';

afterEach(cleanup);

describe('the diff view page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<DiffViewView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of ['Unified', 'Split', 'A prepared diff', 'Limits', 'No changes'])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="diff-view"]')).toHaveLength(6);
        expect(container.querySelector('[data-slot="diff-view-fold"]')!.textContent).toBe(
            'Show unchanged lines: 13',
        );
        expect(container.querySelector('[data-slot="diff-view-limit"]')!.textContent).toContain(
            'Lines shown: 400 of',
        );
    });
});
