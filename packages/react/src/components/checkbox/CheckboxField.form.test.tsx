import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { CheckboxField } from './CheckboxField';
import type { CheckboxFieldProps } from './CheckboxField';

installDomShims();
afterEach(cleanup);

const box = (): HTMLElement => screen.getByRole('checkbox');

/** A labelled field in a form, left to keep its own state. */
function renderInForm(props: Partial<CheckboxFieldProps> = {}) {
    const onValueChange = vi.fn();
    const view = render(
        <form>
            <CheckboxField
                label="Notify the customer"
                description="Sends an email when the job is done."
                name="notify"
                onValueChange={onValueChange}
                {...props}
            />
        </form>,
    );
    const form = view.container.querySelector('form') as HTMLFormElement;
    return { ...view, form, onValueChange };
}

describe('CheckboxField in a form', () => {
    it('changes once for one press on the box, the label and the description', () => {
        const { container, onValueChange } = renderInForm();
        fireEvent.click(box());
        fireEvent.click(screen.getByText('Notify the customer'));
        fireEvent.click(
            container.querySelector('[data-slot="checkbox-field-description"]') as HTMLElement,
        );
        expect(onValueChange.mock.calls).toEqual([[true], [false], [true]]);
        expect(box().getAttribute('aria-checked')).toBe('true');
    });

    it("puts the value in the form's data", () => {
        const { form } = renderInForm();
        expect(new FormData(form).get('notify')).toBeNull();
        fireEvent.click(box());
        expect(new FormData(form).get('notify')).toBe('on');
    });

    it('hands required to the box', () => {
        const { container } = renderInForm({ required: true });
        expect(box().getAttribute('aria-required')).toBe('true');
        expect((container.querySelector('input') as HTMLInputElement).required).toBe(true);
    });

    it('posts nothing when disabled with a reason, and posts with a reason alone', () => {
        const reason = 'The customer has no email address on file.';
        const posted = (props: Partial<CheckboxFieldProps>) => {
            const { form, unmount } = renderInForm({ value: true, ...props });
            const value = new FormData(form).get('notify');
            unmount();
            return value;
        };
        expect(posted({ disabled: true, disabledReason: reason })).toBeNull();
        expect(posted({ disabledReason: reason })).toBe('on');
        expect(posted({ disabled: true })).toBeNull();
        expect(posted({})).toBe('on');
    });

    it('does not forward a click on an input inside the row', () => {
        const { container, onValueChange } = renderInForm();
        const input = container.querySelector('input');
        expect(input).not.toBeNull();
        input!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(onValueChange).not.toHaveBeenCalled();
    });
});
