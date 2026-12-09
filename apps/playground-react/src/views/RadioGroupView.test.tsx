import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RadioGroupView } from './RadioGroupView';

afterEach(cleanup);

describe('the radio group page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<RadioGroupView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of [
            'Vertical with descriptions',
            'Horizontal with a hint',
            'Required and invalid',
            'Choice cards',
            'Nothing chosen',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="radio-group"]')).toHaveLength(4);
        expect(container.querySelectorAll('[data-slot="choice-cards"]')).toHaveLength(2);
    });

    it('takes the error away once someone is chosen to pay', () => {
        const { container } = render(<RadioGroupView />);

        expect(container.textContent).toContain('Choose who pays for this job.');
        const group = container.querySelector('[aria-label="Who pays?"]')!;
        expect(group.getAttribute('aria-invalid')).toBe('true');
        fireEvent.click(group.querySelectorAll('[role="radio"]')[1]!);
        expect(container.textContent).not.toContain('Choose who pays for this job.');
        expect(group.getAttribute('aria-invalid')).toBeNull();
    });
});
