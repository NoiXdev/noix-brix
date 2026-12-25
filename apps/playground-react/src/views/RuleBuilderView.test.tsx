import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RuleBuilderView } from './RuleBuilderView';

afterEach(cleanup);

const settle = () =>
    act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 40));
    });

describe('the rule builder page', () => {
    it('renders its scenes and the family it takes its facts from', async () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<RuleBuilderView />);
        await settle();
        const text = container.textContent ?? '';
        for (const title of [
            'On the page',
            'In a card',
            'Right to left',
            'Narrow, at the touch size',
            'What the fields do not know',
            'Two levels of nesting',
            "A value of the caller's",
            'Read only',
            'Rules in a form',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="rule-builder"]')).toHaveLength(9);
        expect(container.querySelector('[data-testid="rule-builder-words"]')?.textContent).toBe(
            'Customer wants a text is Yes and The bill is paid is Yes and (Job › Total is more than ' +
                'EUR 120.00 or Customer › Tags has any of club, regular or Job › Ready since is before)',
        );
        expect(container.querySelector('[data-testid="rule-builder-own-value"]')).not.toBeNull();
        expect(container.querySelector('[aria-label="Older rules"]')?.textContent).toContain(
            'frame.size',
        );
    });

    it('shows what is missing when the form is saved', async () => {
        const { container } = render(<RuleBuilderView />);
        await settle();
        const form = container.querySelector('form')!;
        expect(form.querySelector('[data-slot="rule-builder-message"]')).toBeNull();
        fireEvent.submit(form);
        await settle();
        expect(form.querySelector('[data-slot="rule-builder-message"]')?.textContent).toBe(
            'Choose a value',
        );
        expect(container.querySelector('[data-testid="rule-builder-saved"]')?.textContent).toBe(
            '1 to fix',
        );
    });
});
