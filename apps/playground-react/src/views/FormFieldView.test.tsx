import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FormFieldView } from './FormFieldView';

afterEach(cleanup);

describe('the form field page', () => {
    it('renders its sections and points every label at a control', () => {
        const { container } = render(<FormFieldView />);

        const text = container.textContent ?? '';
        expect(text).toContain('The two label styles');
        expect(text).toContain('A hint and an error');
        expect(text).toContain('Fields among their neighbours');

        const fields = container.querySelectorAll('[data-slot="form-field"]');
        expect(fields.length).toBe(6);
        for (const label of container.querySelectorAll<HTMLLabelElement>('label')) {
            expect(document.getElementById(label.htmlFor)).not.toBeNull();
        }
    });

    it('announces the hint and the error, and drops the error once the address is valid', () => {
        const { container } = render(<FormFieldView />);

        const tag = container.querySelector<HTMLInputElement>('input[placeholder="W-1054"]')!;
        expect(
            document.getElementById(tag.getAttribute('aria-describedby')!)!.textContent,
        ).toContain('handlebar');

        const alerts = () => container.querySelectorAll('[role="alert"]');
        expect(alerts().length).toBe(2);
        const email = container.querySelector<HTMLInputElement>('input[type="email"]')!;
        expect(email.getAttribute('aria-invalid')).toBe('true');
        fireEvent.change(email, { target: { value: 'ines@example.org' } });
        expect(alerts().length).toBe(1);
        expect(email.hasAttribute('aria-invalid')).toBe(false);
    });
});
