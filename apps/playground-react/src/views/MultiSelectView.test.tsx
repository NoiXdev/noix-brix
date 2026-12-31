import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MultiSelectView } from './MultiSelectView';

afterEach(cleanup);

describe('the multi select page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<MultiSelectView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of [
            'Mechanics on the job',
            'At the limit',
            'A value the options do not hold, and +N more',
            'An order of its own',
            'Server search',
            'Disabled and read only',
            'Required and invalid',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[role="combobox"]')).toHaveLength(8);
        expect(text).toContain('Up to 3. Remove one to choose another.');
        expect(text).toContain('Chain, 10-speed (no longer stocked)');
    });
});
