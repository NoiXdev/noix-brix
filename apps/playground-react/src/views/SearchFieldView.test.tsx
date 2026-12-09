import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SearchFieldView } from './SearchFieldView';

afterEach(cleanup);

describe('the search field page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<SearchFieldView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain('Empty and with a value');
        expect(text).toContain('Disabled and invalid');
        expect(text).toContain('Inside a form field');
    });

    it('draws a clear button only where there is text, and labels the form field', () => {
        const { container } = render(<SearchFieldView />);

        expect(container.querySelectorAll('[data-slot="search-field"]')).toHaveLength(5);
        expect(container.querySelectorAll('[data-slot="search-field-clear"]')).toHaveLength(3);
        const label = Array.from(container.querySelectorAll('label')).find(
            (l) => l.textContent === 'Find a customer',
        )!;
        const input = document.getElementById(label.htmlFor) as HTMLInputElement;
        expect(input.value).toBe('Voss');
    });
});
