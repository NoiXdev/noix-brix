import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { SwitchField } from './SwitchField';

installDomShims();
afterEach(cleanup);

const control = (): HTMLElement => screen.getByRole('switch');
const description = (root: HTMLElement): HTMLElement =>
    root.querySelector('[data-slot="switch-field-description"]') as HTMLElement;

/** A labelled field in a form, left to keep its own state. */
function renderInForm(onValueChange = vi.fn()) {
    const view = render(
        <form>
            <SwitchField
                label="Text the customer"
                description="Sent once, when the job is marked done."
                name="notify"
                onValueChange={onValueChange}
            />
        </form>,
    );
    const form = view.container.querySelector('form') as HTMLFormElement;
    return { ...view, form, onValueChange };
}

describe('SwitchField in a form', () => {
    it('changes once for one press on the switch', () => {
        const { onValueChange } = renderInForm();
        fireEvent.click(control());
        expect(onValueChange.mock.calls).toEqual([[true]]);
        expect(control().getAttribute('aria-checked')).toBe('true');
    });

    it('changes once for one press on the label', () => {
        const { onValueChange } = renderInForm();
        fireEvent.click(screen.getByText('Text the customer'));
        expect(onValueChange.mock.calls).toEqual([[true]]);
        expect(control().getAttribute('aria-checked')).toBe('true');
    });

    it('changes once for one press on the description', () => {
        const { container, onValueChange } = renderInForm();
        fireEvent.click(description(container));
        expect(onValueChange.mock.calls).toEqual([[true]]);
        expect(control().getAttribute('aria-checked')).toBe('true');
    });

    it("puts the value in the form's data", () => {
        const { form } = renderInForm();
        expect(new FormData(form).get('notify')).toBeNull();
        fireEvent.click(control());
        expect(new FormData(form).get('notify')).toBe('on');
    });

    it('does not forward a click on an input inside the row', () => {
        const { container, onValueChange } = renderInForm();
        const input = container.querySelector('input');
        expect(input).not.toBeNull();
        input!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(onValueChange).not.toHaveBeenCalled();
    });
});

describe('SwitchField outside a form', () => {
    it('still toggles from the description', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <SwitchField
                label="Text the customer"
                description="Sent once."
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(description(container));
        expect(onValueChange.mock.calls).toEqual([[true]]);
    });

    it('toggles from a press on the row itself', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <SwitchField
                label="Text the customer"
                description="Sent once."
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(container.querySelector('[data-slot="switch-field"]') as HTMLElement);
        expect(onValueChange.mock.calls).toEqual([[true]]);
    });
});
