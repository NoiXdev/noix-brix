import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { BadgeView } from './BadgeView';

afterEach(cleanup);

describe('the badge page', () => {
    it('draws its field with the ported form field and input, the badge as its note', () => {
        const { container } = render(<BadgeView />);

        const field = container.querySelector('[data-slot="form-field"]')!;
        expect(field.querySelector('[data-slot="label"]')!.textContent).toBe('Job');
        const input = field.querySelector<HTMLInputElement>('input[data-slot="input"]')!;
        expect(input.value).toBe('W-1054');
        expect(field.querySelector('label')!.htmlFor).toBe(input.id);
        const note = document.getElementById(input.getAttribute('aria-describedby')!)!;
        expect(note.querySelector('[data-slot="badge"]')!.textContent).toBe('In the workshop');
    });
});
