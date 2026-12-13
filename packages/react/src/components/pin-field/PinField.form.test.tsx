import { cleanup, fireEvent, render } from '@testing-library/react';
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
    }
});
