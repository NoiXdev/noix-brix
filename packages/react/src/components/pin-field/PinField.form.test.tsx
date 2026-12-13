import { createRef } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PinField } from './PinField';
import type { PinFieldProps } from './PinField';

/*
 * The PIN field in a form: a consumer's `data-*` attributes on the repeat row's inputs, the focus
 * handle and native validation. Every case runs in both variants where both apply; the cases are
 * the Vue suite's, one for one.
 */

afterEach(cleanup);

type Variant = 'boxes' | 'single';
const VARIANTS: Variant[] = ['boxes', 'single'];

function mountPin(props: Partial<PinFieldProps> & Record<string, unknown> = {}) {
    return render(<PinField length={4} {...props} />);
}

const REPEAT = '[data-slot="pin-field-repeat"]';

function repeatInputs(container: HTMLElement): HTMLInputElement[] {
    return [...container.querySelectorAll<HTMLInputElement>(`${REPEAT} input`)];
}

describe('PinField repeat row and the consumer’s data attributes', () => {
    for (const variant of VARIANTS) {
        it(`puts every data attribute on each repeat input, and nothing else (${variant})`, () => {
            let heard = 0;
            const { container } = mountPin({
                confirm: true,
                variant,
                defaultValue: '1234',
                'data-form-type': 'other',
                'data-ignore-fill': '',
                id: 'own-pin',
                name: 'pin',
                'aria-describedby': 'pin-hint',
                className: 'own-class',
                style: { color: 'red' },
                autoComplete: 'one-time-code',
                onFocus: () => (heard += 1),
            });
            const inputs = repeatInputs(container);
            expect(inputs).toHaveLength(variant === 'single' ? 1 : 4);
            for (const input of inputs) {
                expect(input.getAttribute('data-form-type')).toBe('other');
                expect(input.getAttribute('data-ignore-fill')).toBe('');
                expect(input.id).not.toBe('own-pin');
                expect(input.hasAttribute('name')).toBe(false);
                expect(input.hasAttribute('aria-describedby')).toBe(false);
                expect(input.className).not.toContain('own-class');
                expect(input.hasAttribute('style')).toBe(false);
                expect(input.getAttribute('autocomplete')).toBe('off');
                fireEvent.focus(input);
            }
            expect(heard).toBe(0);
            if (variant === 'boxes') {
                for (const input of inputs) expect(input.dataset.slot).toBe('input');
            }
        });

        it(`keeps the component's own data-slot on the repeat row (${variant})`, () => {
            const { container } = mountPin({
                confirm: true,
                variant,
                'data-slot': 'own-slot',
                'data-form-type': 'other',
            });
            expect(container.querySelector(REPEAT)).not.toBeNull();
            if (variant === 'boxes') {
                for (const input of repeatInputs(container)) {
                    expect(input.dataset.slot).toBe('input');
                    expect(input.dataset.formType).toBe('other');
                }
            }
        });

        it(`keeps the test id and the slot off the repeat row, and copies the rest (${variant})`, () => {
            const { container } = mountPin({
                confirm: true,
                variant,
                'data-testid': 'pin',
                'data-slot': 'own-slot',
                'data-cy': 'pin-cy',
                'data-test': 'pin-test',
            });
            expect(container.querySelectorAll('[data-testid="pin"]')).toHaveLength(1);
            expect(container.querySelector('[data-testid="pin"]')?.closest(REPEAT)).toBeNull();
            const inputs = repeatInputs(container);
            expect(inputs).toHaveLength(variant === 'single' ? 1 : 4);
            for (const input of inputs) {
                expect(input.hasAttribute('data-testid')).toBe(false);
                expect(input.getAttribute('data-slot')).not.toBe('own-slot');
                expect(input.getAttribute('data-cy')).toBe('pin-cy');
                expect(input.getAttribute('data-test')).toBe('pin-test');
            }
            if (variant === 'single') expect(inputs[0]!.hasAttribute('data-slot')).toBe(false);
        });
    }
});

/** The first row's controls: the boxes, or the one input. */
function firstRow(container: HTMLElement): HTMLInputElement[] {
    return [...container.querySelectorAll<HTMLInputElement>('input')].filter(
        (input) => input.closest(REPEAT) === null,
    );
}

type Handle = { focus(): void };

/** The field with a focus handle, mounted in a form so `checkValidity()` reads every control. */
function mountInForm(props: Partial<PinFieldProps> & Record<string, unknown> = {}) {
    const focusRef = createRef<Handle>();
    const view = render(
        <form>
            <PinField length={4} focusRef={focusRef} {...props} />
        </form>,
    );
    const form = view.container.querySelector('form')!;
    return { container: view.container, form, focusRef };
}

function focusOf(focusRef: { current: Handle | null }): void {
    act(() => focusRef.current?.focus());
}

describe('PinField focus handle', () => {
    it('puts the caret in the first empty box', () => {
        const { container, focusRef } = mountInForm({ defaultValue: '12' });
        focusOf(focusRef);
        expect(document.activeElement).toBe(firstRow(container)[2]);
    });

    it('puts the caret in the first box of an empty field', () => {
        const { container, focusRef } = mountInForm({ defaultValue: '' });
        focusOf(focusRef);
        expect(document.activeElement).toBe(firstRow(container)[0]);
    });

    it('puts the caret in the last box when every box is filled', () => {
        const { container, focusRef } = mountInForm({ defaultValue: '1234' });
        focusOf(focusRef);
        expect(document.activeElement).toBe(firstRow(container)[3]);
    });

    it('puts the caret in the one input under variant="single"', () => {
        const { container, focusRef } = mountInForm({ defaultValue: '12', variant: 'single' });
        focusOf(focusRef);
        expect(document.activeElement).toBe(firstRow(container)[0]);
    });

    it('keeps ref on the element it pointed at', () => {
        const ref = createRef<HTMLDivElement>();
        const focusRef = createRef<Handle>();
        const { container } = render(<PinField length={4} ref={ref} focusRef={focusRef} />);
        expect(ref.current).toBe(container.querySelector('[role="group"]'));
        expect(typeof focusRef.current?.focus).toBe('function');
    });

    it('calls a callback focusRef once across re-renders, and the handle follows the digits', () => {
        const calls: (Handle | null)[] = [];
        const focusRef = (handle: Handle | null): void => {
            calls.push(handle);
        };
        const view = render(<PinField length={4} value="1" focusRef={focusRef} />);
        view.rerender(<PinField length={4} value="12" focusRef={focusRef} />);
        view.rerender(<PinField length={4} value="123" focusRef={focusRef} />);
        expect(calls).toHaveLength(1);
        expect(calls[0]).not.toBeNull();
        act(() => calls[0]!.focus());
        expect(document.activeElement).toBe(firstRow(view.container)[3]);
    });

    for (const variant of VARIANTS) {
        it(`does nothing and does not throw while disabled (${variant})`, () => {
            const outside = document.createElement('button');
            document.body.append(outside);
            outside.focus();
            const { focusRef } = mountInForm({ variant, disabled: true });
            expect(() => focusOf(focusRef)).not.toThrow();
            expect(document.activeElement).toBe(outside);
            outside.remove();
        });

        it(`does nothing and does not throw while read-only (${variant})`, () => {
            const outside = document.createElement('button');
            document.body.append(outside);
            outside.focus();
            const { focusRef } = mountInForm({ variant, interactive: false, defaultValue: '12' });
            expect(() => focusOf(focusRef)).not.toThrow();
            expect(document.activeElement).toBe(outside);
            outside.remove();
        });
    }
});

describe('PinField native validation', () => {
    it('makes every box required, so a partly filled code fails the form', () => {
        const { container, form } = mountInForm({ required: true, defaultValue: '12' });
        const boxes = firstRow(container);
        expect(boxes).toHaveLength(4);
        for (const box of boxes) expect(box.required).toBe(true);
        expect(boxes[2]!.validity.valueMissing).toBe(true);
        expect(form.checkValidity()).toBe(false);
    });

    it('lets a whole code in boxes pass the form', () => {
        const { form } = mountInForm({ required: true, defaultValue: '1234' });
        expect(form.checkValidity()).toBe(true);
    });

    it('gives every box a pattern for one digit with required', () => {
        const { container } = mountInForm({ required: true });
        for (const box of firstRow(container)) expect(box.getAttribute('pattern')).toBe('\\d');
    });

    it('leaves the group without aria-required, as it was', () => {
        const { container } = mountInForm({ required: true });
        const group = container.querySelector('[role="group"]');
        expect(group?.hasAttribute('aria-required')).toBe(false);
        expect(group?.hasAttribute('required')).toBe(false);
    });

    it('makes the one input required under variant="single"', () => {
        const { container, form } = mountInForm({ required: true, variant: 'single' });
        const [input] = firstRow(container);
        expect(input!.required).toBe(true);
        expect(input!.validity.valueMissing).toBe(true);
        expect(form.checkValidity()).toBe(false);
    });

    it('builds the pattern and the lengths from length under variant="single"', () => {
        const { container, form } = mountInForm({
            required: true,
            variant: 'single',
            length: 6,
            defaultValue: '123',
        });
        const [input] = firstRow(container);
        expect(input!.getAttribute('pattern')).toBe('\\d{6}');
        expect(input!.getAttribute('minlength')).toBe('6');
        expect(input!.getAttribute('maxlength')).toBe('6');
        expect(input!.validity.patternMismatch).toBe(true);
        expect(form.checkValidity()).toBe(false);
    });

    it('lets a whole code pass under variant="single"', () => {
        const { form } = mountInForm({ required: true, variant: 'single', defaultValue: '1234' });
        expect(form.checkValidity()).toBe(true);
    });

    it('keeps a consumer\'s own pattern under variant="single"', () => {
        const { container, form } = mountInForm({
            required: true,
            variant: 'single',
            defaultValue: '0000',
            pattern: '(?!0000)\\d{4}',
        });
        const [input] = firstRow(container);
        expect(input!.getAttribute('pattern')).toBe('(?!0000)\\d{4}');
        expect(form.checkValidity()).toBe(false);
    });

    for (const variant of VARIANTS) {
        it(`does not make the repeat row required (${variant})`, () => {
            const { container } = mountInForm({
                required: true,
                variant,
                confirm: true,
                defaultValue: '1234',
            });
            for (const input of repeatInputs(container)) {
                expect(input.required).toBe(false);
                expect(input.hasAttribute('pattern')).toBe(false);
                expect(input.hasAttribute('minlength')).toBe(false);
            }
        });

        it(`adds nothing without required (${variant})`, () => {
            const { container, form } = mountInForm({ variant, defaultValue: '12' });
            for (const input of firstRow(container)) {
                expect(input.hasAttribute('required')).toBe(false);
                expect(input.hasAttribute('pattern')).toBe(false);
                expect(input.hasAttribute('minlength')).toBe(false);
            }
            expect(form.checkValidity()).toBe(true);
        });
    }
});
