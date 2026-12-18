import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RecipientFieldView } from './RecipientFieldView';

afterEach(cleanup);

describe('the recipient field page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<RecipientFieldView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of [
            'At rest, on the page',
            'On a card, and many recipients',
            'Chip kinds',
            'Suggestions',
            'Pasting a list',
            'States',
            'In a form: required, and a refusal as the error',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="recipient-field"]')).toHaveLength(13);
        expect(text).toContain('Recipients: 3 of 3');
        expect(text).toContain('jonas.brecht@example is not a valid address.');
        expect(text).toContain('Add at least one recipient.');
    });
});
