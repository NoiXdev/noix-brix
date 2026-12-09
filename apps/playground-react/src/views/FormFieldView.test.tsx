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
        for (const title of [
            'Required and hint',
            'Invalid',
            'Named without a visible label',
            'Disabled',
            'Around a radio group',
        ])
            expect(text).toContain(title);

        const fields = container.querySelectorAll('[data-slot="form-field"]');
        expect(fields.length).toBe(12);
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
        expect(alerts().length).toBe(3);
        const email = container.querySelector<HTMLInputElement>('input[type="email"]')!;
        expect(email.getAttribute('aria-invalid')).toBe('true');
        fireEvent.change(email, { target: { value: 'ines@example.org' } });
        expect(alerts().length).toBe(2);
        expect(email.hasAttribute('aria-invalid')).toBe(false);
    });

    it('binds the new field props whole through attrs', () => {
        const { container } = render(<FormFieldView />);

        const required = container.querySelectorAll('[data-slot="form-field-required"]');
        expect(required.length).toBe(3);
        const invalid = [...container.querySelectorAll<HTMLInputElement>('input')].find(
            (input) => input.getAttribute('aria-required') === 'true' && input.ariaInvalid,
        )!;
        expect(invalid.hasAttribute('required')).toBe(false);
        expect(
            document.getElementById(invalid.getAttribute('aria-describedby')!)!.textContent,
        ).toBe('Enter a frame size.');
        fireEvent.change(invalid, { target: { value: '54' } });
        expect(
            document.getElementById(invalid.getAttribute('aria-describedby')!)!.textContent,
        ).toContain('As printed on the frame');

        expect(container.querySelector('label.sr-only')!.textContent).toBe(
            'Search the parts shelf',
        );
        expect(
            container.querySelector<HTMLInputElement>('input[aria-label="Search the jobs"]'),
        ).not.toBeNull();
        expect(container.querySelector<HTMLInputElement>('input[disabled]')!.value).toBe('W-1054');

        const group = container.querySelector('[role="radiogroup"]')!;
        expect(document.getElementById(group.getAttribute('aria-labelledby')!)!.textContent).toBe(
            'Handover*',
        );
        expect(group.getAttribute('aria-required')).toBe('true');
        // Named by the field's label alone: the page gives no group label.
        expect(group.getAttribute('aria-label')).toBeNull();
    });
});
