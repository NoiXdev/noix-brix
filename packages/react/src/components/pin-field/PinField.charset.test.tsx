import { useState } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PinField } from './PinField';
import type { PinFieldProps } from './PinField';

/*
 * The PIN field's character sets: `charset="alphanumeric"` takes ASCII letters as well as digits,
 * and `uppercase` raises them as they are typed or pasted. Every case runs in both variants where
 * both apply. The codes are the workshop's: the bench display's pairing code and a locker code.
 * The cases are the Vue suite's, one for one.
 */

afterEach(cleanup);

type Variant = 'boxes' | 'single';
const VARIANTS: Variant[] = ['boxes', 'single'];

interface Heard {
    updates: string[];
    completes: string[];
    mismatches: number;
}

/** A field whose parent takes every value it reports, as a form's state would. */
function mountPin(props: Partial<PinFieldProps> = {}) {
    const heard: Heard = { updates: [], completes: [], mismatches: 0 };
    function Parent(inner: Partial<PinFieldProps>) {
        const [value, setValue] = useState<string>((inner.value as string | undefined) ?? '');
        return (
            <PinField
                length={8}
                {...inner}
                value={value}
                onValueChange={(next) => {
                    heard.updates.push(next);
                    setValue(next);
                }}
                onComplete={(next) => heard.completes.push(next)}
                onMismatch={() => (heard.mismatches += 1)}
            />
        );
    }
    const view = render(<Parent {...props} />);
    return { root: view.container, heard };
}

/** A field whose value is only ever what the test passes, so a change from outside is a rerender. */
function mountHeld(props: Partial<PinFieldProps> = {}) {
    const heard: Heard = { updates: [], completes: [], mismatches: 0 };
    const draw = (next: Partial<PinFieldProps>) => (
        <PinField
            length={8}
            {...next}
            onValueChange={(value) => heard.updates.push(value)}
            onComplete={(value) => heard.completes.push(value)}
        />
    );
    const view = render(draw(props));
    const rerender = (next: Partial<PinFieldProps>) => view.rerender(draw(next));
    return { root: view.container, heard, rerender };
}

const REPEAT = '[data-slot="pin-field-repeat"]';
const first = (root: HTMLElement) =>
    ([...root.querySelectorAll('input')] as HTMLInputElement[]).filter(
        (input) => input.closest(REPEAT) === null,
    );
const second = (root: HTMLElement) =>
    [...root.querySelectorAll(`${REPEAT} input`)] as HTMLInputElement[];
const shown = (inputs: HTMLInputElement[]) => inputs.map((i) => i.value).join('');

/** Types `code` into a row a character at a time, as a person would. */
function typeInto(inputs: () => HTMLInputElement[], variant: Variant, code: string): void {
    for (const character of code) {
        if (variant === 'boxes') {
            const row = inputs();
            const at = Math.min(shown(row).length, row.length - 1);
            fireEvent.input(row[at]!, { target: { value: character } });
        } else {
            const input = inputs()[0]!;
            fireEvent.input(input, { target: { value: input.value + character } });
        }
    }
}

const pasteInto = (input: HTMLInputElement, text: string): boolean =>
    fireEvent.paste(input, { clipboardData: { getData: () => text } });

/** A form around the field, so `checkValidity()` reads every control the field draws. */
function mountInForm(props: Partial<PinFieldProps>) {
    const view = render(
        <form>
            <PinField length={8} {...props} />
        </form>,
    );
    const form = view.container.querySelector('form')!;
    return { root: view.container, form };
}

describe('PinField character sets', () => {
    it('draws digits exactly as before when no charset is given', () => {
        const { root } = mountPin();
        for (const box of first(root)) {
            expect(box.getAttribute('inputmode')).toBe('numeric');
            expect(box.hasAttribute('autocapitalize')).toBe(false);
            expect(box.hasAttribute('autocorrect')).toBe(false);
            expect(box.hasAttribute('spellcheck')).toBe(false);
        }
        expect(first(root)[0]!.getAttribute('aria-label')).toBe('Digit 1 of 8');
    });

    for (const variant of VARIANTS) {
        it(`opens a text keyboard and keeps it from capitalising (${variant})`, () => {
            const { root } = mountPin({ variant, charset: 'alphanumeric' });
            for (const input of first(root)) {
                expect(input.getAttribute('inputmode')).toBe('text');
                expect(input.getAttribute('autocapitalize')).toBe('off');
                expect(input.getAttribute('autocorrect')).toBe('off');
                expect(input.getAttribute('spellcheck')).toBe('false');
            }
            cleanup();
            const raised = mountPin({ variant, charset: 'alphanumeric', uppercase: true });
            for (const input of first(raised.root)) {
                expect(input.getAttribute('autocapitalize')).toBe('characters');
            }
        });
    }

    it('names each box a character', () => {
        const { root } = mountPin({ charset: 'alphanumeric' });
        expect(first(root).map((box) => box.getAttribute('aria-label'))).toEqual(
            Array.from({ length: 8 }, (_, i) => `Character ${i + 1} of 8`),
        );
        cleanup();
        const own = mountPin({
            charset: 'alphanumeric',
            labels: { pinFieldCharacter: 'Sign {position}/{total}' },
        });
        expect(first(own.root)[0]!.getAttribute('aria-label')).toBe('Sign 1/8');
    });

    for (const variant of VARIANTS) {
        it(`takes a letter and moves on (${variant})`, () => {
            const { root, heard } = mountPin({ variant, charset: 'alphanumeric' });
            typeInto(() => first(root), variant, 'k');
            expect(heard.updates).toEqual(['k']);
            if (variant === 'boxes') {
                expect(document.activeElement).toBe(first(root)[1]);
            }
        });

        it(`upper-cases a typed letter (${variant})`, () => {
            const { root, heard } = mountPin({ variant, charset: 'alphanumeric', uppercase: true });
            typeInto(() => first(root), variant, 'k');
            expect(heard.updates).toEqual(['K']);
            expect(first(root)[0]!.value).toBe('K');
        });
    }

    it('writes back the kept letter when the model does not change', () => {
        const { root, heard } = mountPin({
            charset: 'alphanumeric',
            uppercase: true,
            value: 'K',
        });
        const box = first(root)[0]!;
        fireEvent.input(box, { target: { value: 'k' } });
        expect(heard.updates).toEqual([]);
        expect(box.value).toBe('K');
    });

    for (const variant of VARIANTS) {
        it(`refuses what is outside the set (${variant})`, () => {
            const { root, heard } = mountPin({ variant, charset: 'alphanumeric' });
            for (const character of ['-', ' ', 'é', '٣']) {
                typeInto(() => first(root), variant, character);
                expect(first(root)[0]!.value).toBe('');
            }
            expect(heard.updates).toEqual([]);
            cleanup();
            const plain = mountPin({ variant });
            typeInto(() => first(plain.root), variant, 'k');
            expect(first(plain.root)[0]!.value).toBe('');
            expect(plain.heard.updates).toEqual([]);
        });

        it(`spreads a paste and completes once (${variant})`, () => {
            const raised = mountPin({ variant, charset: 'alphanumeric', uppercase: true });
            pasteInto(first(raised.root)[0]!, 'k7-rx 2m4q');
            expect(raised.heard.updates).toEqual(['K7RX2M4Q']);
            expect(raised.heard.completes).toEqual(['K7RX2M4Q']);
            cleanup();
            const kept = mountPin({ variant, charset: 'alphanumeric' });
            pasteInto(first(kept.root)[0]!, 'k7-rx 2m4q');
            expect(kept.heard.updates).toEqual(['k7rx2m4q']);
            expect(kept.heard.completes).toEqual(['k7rx2m4q']);
        });

        it(`fires no complete for a code set from outside (${variant})`, () => {
            const { heard, rerender } = mountHeld({ variant, charset: 'alphanumeric', value: '' });
            rerender({ variant, charset: 'alphanumeric', value: 'K7RX2M4Q' });
            expect(heard.completes).toEqual([]);
            expect(heard.updates).toEqual([]);
        });

        it(`draws a stored value as the boxes can show it and leaves it alone (${variant})`, () => {
            const { root, heard } = mountHeld({
                variant,
                charset: 'alphanumeric',
                uppercase: true,
                masked: false,
                value: 'k7-rx',
            });
            const drawn = [...root.querySelectorAll('[data-pin-box]')];
            if (variant === 'boxes') {
                expect(shown(first(root))).toBe('K7RX');
            } else {
                expect(drawn.map((box) => box.textContent).join('')).toBe('K7RX');
                expect(first(root)[0]!.value).toBe('K7RX');
            }
            expect(heard.updates).toEqual([]);
            if (variant === 'boxes') {
                fireEvent.keyDown(first(root)[4]!, { key: 'Backspace' });
            } else {
                const input = first(root)[0]!;
                input.value = '';
                fireEvent.keyDown(input, { key: 'Backspace' });
            }
            expect(heard.updates).toEqual(['K7RX']);
        });
    }

    it('announces characters on the readout', () => {
        const { root } = mountPin({ interactive: false, charset: 'alphanumeric', value: 'K7R' });
        expect(root.querySelector('[data-pin-readout]')!.textContent).toBe(
            'Characters entered: 3 of 8',
        );
        cleanup();
        const digits = mountPin({ interactive: false, value: '123' });
        expect(digits.root.querySelector('[data-pin-readout]')!.textContent).toBe(
            'Digits entered: 3 of 8',
        );
    });

    for (const variant of VARIANTS) {
        it(`builds the native pattern from the set (${variant})`, () => {
            const { root } = mountInForm({ variant, required: true, charset: 'alphanumeric' });
            const inputs = first(root);
            if (variant === 'boxes') {
                for (const box of inputs) expect(box.getAttribute('pattern')).toBe('[A-Za-z0-9]');
            } else {
                expect(inputs[0]!.getAttribute('pattern')).toBe('[A-Za-z0-9]{8}');
                expect(inputs[0]!.getAttribute('minlength')).toBe('8');
            }
            cleanup();
            const raised = mountInForm({
                variant,
                required: true,
                charset: 'alphanumeric',
                uppercase: true,
            });
            const raisedInputs = first(raised.root);
            if (variant === 'boxes') {
                for (const box of raisedInputs)
                    expect(box.getAttribute('pattern')).toBe('[A-Z0-9]');
            } else {
                expect(raisedInputs[0]!.getAttribute('pattern')).toBe('[A-Z0-9]{8}');
                cleanup();
                const own = mountInForm({
                    variant,
                    required: true,
                    charset: 'alphanumeric',
                    pattern: 'K[A-Z0-9]{7}',
                });
                expect(first(own.root)[0]!.getAttribute('pattern')).toBe('K[A-Z0-9]{7}');
            }
            cleanup();
            const whole = mountInForm({
                variant,
                required: true,
                charset: 'alphanumeric',
                uppercase: true,
                defaultValue: 'K7RX2M4Q',
            });
            expect(whole.form.checkValidity()).toBe(true);
        });

        it(`compares the two rows exactly under confirm (${variant})`, () => {
            const exact = mountPin({
                variant,
                length: 4,
                confirm: true,
                charset: 'alphanumeric',
                value: 'b1k3',
            });
            typeInto(() => second(exact.root), variant, 'B1K3');
            expect(exact.heard.mismatches).toBe(1);
            expect(exact.heard.completes).toEqual([]);
            cleanup();

            const raised = mountPin({
                variant,
                length: 4,
                confirm: true,
                charset: 'alphanumeric',
                uppercase: true,
            });
            typeInto(() => first(raised.root), variant, 'b1k3');
            typeInto(() => second(raised.root), variant, 'b1k3');
            expect(raised.heard.mismatches).toBe(0);
            expect(raised.heard.completes).toEqual(['B1K3']);
            for (const input of second(raised.root)) {
                expect(input.getAttribute('inputmode')).toBe('text');
                expect(input.getAttribute('autocapitalize')).toBe('characters');
                expect(input.getAttribute('autocorrect')).toBe('off');
                expect(input.getAttribute('spellcheck')).toBe('false');
            }
        });
    }

    it('leaves a digits first box holding its digit alone when a refused character follows it', () => {
        // The first box has no `maxLength` once `autoComplete` is on, so `5a` can stand in it.
        // React puts a controlled input back to its value after every input event, so this pins
        // the outcome; no test here can tell which of the two put the digit back.
        const { root, heard } = mountPin({ autoComplete: 'one-time-code', value: '5' });
        const box = first(root)[0]!;
        expect(box.hasAttribute('maxlength')).toBe(false);
        fireEvent.input(box, { target: { value: '5a' } });
        expect(box.value).toBe('5');
        expect(heard.updates).toEqual([]);
    });

    it("lets a consumer's autoCapitalize and autoCorrect win on the one input", () => {
        const { container } = render(
            <PinField
                variant="single"
                charset="alphanumeric"
                uppercase
                autoCapitalize="words"
                autoCorrect="on"
            />,
        );
        const input = container.querySelector('input')!;
        expect(input.getAttribute('autocapitalize')).toBe('words');
        expect(input.getAttribute('autocorrect')).toBe('on');
    });
});
