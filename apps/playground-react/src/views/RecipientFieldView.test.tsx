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
            'To, Cc and Bcc',
            'States',
            'In a form: required, and a refusal as the error',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="recipient-field"]')).toHaveLength(16);
        expect(text).toContain('Recipients: 3 of 3');
        expect(text).toContain('jonas.brecht@example is not a valid address.');
        expect(text).toContain('Add at least one recipient.');
    });

    it('joins To, Cc and Bcc in one group, with the team expandable', () => {
        const { container } = render(<RecipientFieldView />);
        const group = container.querySelector('[data-slot="recipient-field-group"]')!;
        expect(group.querySelectorAll('[data-slot="recipient-field"]')).toHaveLength(3);
        expect(group.querySelectorAll('[data-slot="recipient-field-expand"]')).toHaveLength(1);
        const remove = group.querySelector('[data-slot="recipient-field-remove"]')!;
        expect(remove.getAttribute('aria-describedby')).toBeTruthy();
    });
});
