import { useEffect, useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { FormField } from '../form-field';
import { PinField } from './PinField';
import type { PinFieldProps } from './PinField';

/*
 * `confirm`: a second row that asks for the code again (approved 2026-12-10). Every case that
 * types runs in both variants, the boxes and the one input under drawn boxes. The cases are the
 * Vue suite's, one for one.
 */

afterEach(cleanup);

type Variant = 'boxes' | 'single';
const VARIANTS: Variant[] = ['boxes', 'single'];

interface Heard {
    updates: string[];
    completes: string[];
    mismatches: number;
    order: string[];
}

function mountPin(props: Partial<PinFieldProps> & Record<string, unknown> = {}) {
    const heard: Heard = { updates: [], completes: [], mismatches: 0, order: [] };
    const controls: { set: (value: string) => void } = { set: () => undefined };
    function Parent(inner: Partial<PinFieldProps>) {
        const [value, setValue] = useState<string>((inner.value as string | undefined) ?? '');
        useEffect(() => {
            controls.set = setValue;
        }, []);
        return (
            <PinField
                length={4}
                confirm
                {...inner}
                value={value}
                onValueChange={(next) => {
                    heard.updates.push(next);
                    heard.order.push('model');
                    setValue(next);
                }}
                onComplete={(next) => heard.completes.push(next)}
                onMismatch={() => (heard.mismatches += 1)}
            />
        );
    }
    const view = render(<Parent {...props} />);
    const rerender = (next: Partial<PinFieldProps>) => view.rerender(<Parent {...next} />);
    return { root: view.container, heard, controls, rerender };
}

const REPEAT = '[data-slot="pin-field-repeat"]';
const first = (root: HTMLElement) =>
    ([...root.querySelectorAll('input')] as HTMLInputElement[]).filter(
        (input) => input.closest(REPEAT) === null,
    );
const second = (root: HTMLElement) =>
    [...root.querySelectorAll(`${REPEAT} input`)] as HTMLInputElement[];
const shown = (inputs: HTMLInputElement[]) => inputs.map((i) => i.value).join('');
const drawnRepeat = (root: HTMLElement) =>
    [...root.querySelectorAll(`${REPEAT} [data-pin-box]`)].map((b) => b.textContent);

function typeInto(inputs: () => HTMLInputElement[], variant: Variant, code: string): void {
    for (const digit of code) {
        if (variant === 'boxes') {
            const row = inputs();
            const at = Math.min(shown(row).length, row.length - 1);
            fireEvent.input(row[at]!, { target: { value: digit } });
        } else {
            const input = inputs()[0]!;
            fireEvent.input(input, { target: { value: input.value + digit } });
        }
    }
}

const pasteInto = (input: HTMLInputElement, text: string): boolean =>
    fireEvent.paste(input, { clipboardData: { getData: () => text } });

const matchLine = (root: HTMLElement) =>
    root.querySelector<HTMLElement>('[data-slot="pin-field-match"]')!;
const mismatchLine = (root: HTMLElement) =>
    root.querySelector<HTMLElement>('[data-slot="pin-field-mismatch"]');

describe('PinField with confirm', () => {
    describe('2. the second row', () => {
        it.each(VARIANTS)(
            'draws a second row of the same boxes under the first (%s)',
            (variant) => {
                const { root } = mountPin({ variant, label: 'New locker PIN' });
                const repeat = root.querySelector(REPEAT)!;
                const repeatBoxes = [...repeat.querySelectorAll('[data-slot="input"]')];
                expect(repeatBoxes).toHaveLength(4);
                const rowOneBoxes = [...root.querySelectorAll('[data-slot="input"]')].filter(
                    (box) => box.closest(REPEAT) === null,
                );
                expect(rowOneBoxes).toHaveLength(4);
                const look = (el: Element) =>
                    [...el.classList].filter((c) => !c.startsWith('aria-'));
                expect(look(repeatBoxes[1]!)).toEqual(
                    expect.arrayContaining(look(rowOneBoxes[1]!)),
                );
                expect(second(root).every((i) => i.type === 'password')).toBe(true);
                const labels = [...root.querySelectorAll('label')];
                expect(labels.map((l) => l.textContent)).toEqual([
                    'New locker PIN',
                    'Repeat the PIN',
                ]);
                expect(repeat.compareDocumentPosition(labels[0]!)).toBe(
                    Node.DOCUMENT_POSITION_PRECEDING,
                );
            },
        );

        it('names each row as its own group, by its own label', () => {
            const { root } = mountPin({ label: 'New locker PIN' });
            const groups = [...root.querySelectorAll('[role="group"]')];
            expect(groups).toHaveLength(2);
            const [one, two] = [...root.querySelectorAll('label')];
            expect(groups[0]!.getAttribute('aria-labelledby')).toBe(one!.id);
            expect(groups[1]!.getAttribute('aria-labelledby')).toBe(two!.id);
            expect(groups[1]!.hasAttribute('aria-label')).toBe(false);
            expect(second(root).map((i) => i.getAttribute('aria-label'))).toEqual([
                'Digit 1 of 4',
                'Digit 2 of 4',
                'Digit 3 of 4',
                'Digit 4 of 4',
            ]);
        });

        it('names the second one input by its own label in single mode', () => {
            const { root } = mountPin({ variant: 'single', label: 'New locker PIN' });
            const input = second(root)[0]!;
            const label = root.querySelectorAll('label')[1]!;
            expect(label.htmlFor).toBe(input.id);
            expect(input.id).not.toBe(first(root)[0]!.id);
            expect(input.hasAttribute('aria-label')).toBe(false);
            expect(root.querySelector('[role="group"]')).toBeNull();
        });

        it.each(VARIANTS)('follows `masked` and `length` (%s)', (variant) => {
            const { root } = mountPin({ variant, masked: false, length: 6 });
            expect(root.querySelectorAll(`${REPEAT} [data-slot="input"]`)).toHaveLength(6);
            expect(second(root).every((i) => i.type === 'text')).toBe(true);
        });
    });

    describe('3. until the first row is whole', () => {
        it.each(VARIANTS)('draws the second row disabled and takes no input (%s)', (variant) => {
            const { root, heard } = mountPin({ variant, value: '12' });
            for (const input of second(root)) {
                expect(input.disabled).toBe(true);
            }
            if (variant === 'single') {
                for (const box of root.querySelectorAll(`${REPEAT} [data-pin-box]`)) {
                    expect(box.classList).toContain('opacity-50');
                }
            } else {
                expect(second(root)[0]!.classList).toContain('disabled:opacity-50');
            }
            pasteInto(second(root)[0]!, '1234');
            expect(shown(second(root))).toBe('');
            expect(heard.completes).toEqual([]);
            expect(heard.mismatches).toBe(0);
        });

        it.each(VARIANTS)(
            'moves the focus to the second row once the first is typed whole (%s)',
            (variant) => {
                const { root, heard } = mountPin({ variant });
                typeInto(() => first(root), variant, '4821');
                expect(heard.updates.at(-1)).toBe('4821');
                expect(second(root).every((i) => !i.disabled)).toBe(true);
                expect(document.activeElement).toBe(second(root)[0]);
            },
        );

        it.each(VARIANTS)(
            'moves the focus to the second row after a paste fills the first (%s)',
            (variant) => {
                const { root } = mountPin({ variant });
                pasteInto(first(root)[0]!, '48 21');
                expect(document.activeElement).toBe(second(root)[0]);
            },
        );
    });

    describe('4. a match', () => {
        it.each(VARIANTS)(
            'fires complete only when both rows hold the same code (%s)',
            (variant) => {
                const { root, heard } = mountPin({ variant });
                typeInto(() => first(root), variant, '4821');
                expect(heard.completes).toEqual([]);
                typeInto(() => second(root), variant, '482');
                expect(heard.completes).toEqual([]);
                expect(matchLine(root).textContent).toBe('');
                typeInto(() => second(root), variant, '1');
                expect(heard.completes).toEqual(['4821']);
                expect(heard.mismatches).toBe(0);
            },
        );

        it.each(VARIANTS)('says the codes match in a polite line with a tick (%s)', (variant) => {
            const { root } = mountPin({ variant });
            typeInto(() => first(root), variant, '4821');
            const line = matchLine(root);
            expect(line.getAttribute('aria-live')).toBe('polite');
            expect(line.textContent).toBe('');
            pasteInto(second(root)[0]!, '4821');
            expect(matchLine(root)).toBe(line);
            expect(line.textContent).toBe('The PINs match');
            expect(line.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
            expect(line.classList).toContain('text-success-on-wash');
            expect(mismatchLine(root)).toBeNull();
        });

        it('does not fire complete again for a digit retyped as it was', () => {
            const { root, heard } = mountPin();
            typeInto(() => first(root), 'boxes', '4821');
            typeInto(() => second(root), 'boxes', '4821');
            fireEvent.input(second(root)[3]!, { target: { value: '1' } });
            expect(heard.completes).toEqual(['4821']);
        });
    });

    describe('5. a mismatch', () => {
        it.each(VARIANTS)(
            'clears the second row, marks it invalid and returns the focus (%s)',
            (variant) => {
                const { root, heard } = mountPin({ variant });
                typeInto(() => first(root), variant, '4821');
                typeInto(() => second(root), variant, '4812');
                expect(heard.mismatches).toBe(1);
                expect(heard.completes).toEqual([]);
                expect(shown(second(root))).toBe('');
                expect(drawnRepeat(root).join('')).toBe('');
                expect(document.activeElement).toBe(second(root)[0]);
                for (const input of second(root)) {
                    expect(input.getAttribute('aria-invalid')).toBe('true');
                }
                const edged = root.querySelector(`${REPEAT} [data-slot="input"]`)!;
                expect(edged.getAttribute('aria-invalid')).toBe('true');
                expect([...edged.classList]).toEqual(
                    expect.arrayContaining([
                        'aria-invalid:border-destructive',
                        'aria-invalid:ring-3',
                        'aria-invalid:ring-destructive/20',
                    ]),
                );
                const message = mismatchLine(root)!;
                expect(message.textContent).toBe('The PINs do not match. Enter the PIN again.');
                expect(message.getAttribute('role')).toBe('alert');
                expect(message.classList).toContain('text-destructive');
                expect(matchLine(root).textContent).toBe('');
                expect(heard.updates.at(-1)).toBe('4821');
            },
        );

        it.each(VARIANTS)('takes a pasted wrong code as a mismatch too (%s)', (variant) => {
            const { root, heard } = mountPin({ variant, value: '4821' });
            pasteInto(second(root)[0]!, '1111');
            expect(heard.mismatches).toBe(1);
            expect(shown(second(root))).toBe('');
        });

        it.each(VARIANTS)(
            'clears the invalid state and the message on the first keystroke (%s)',
            (variant) => {
                const { root } = mountPin({ variant, value: '4821' });
                pasteInto(second(root)[0]!, '1111');
                typeInto(() => second(root), variant, '4');
                expect(mismatchLine(root)).toBeNull();
                expect(second(root)[0]!.hasAttribute('aria-invalid')).toBe(false);
                expect(shown(second(root))).toBe('4');
            },
        );

        it.each(VARIANTS)(
            'clears them on a Backspace into the empty row as well (%s)',
            (variant) => {
                const { root } = mountPin({ variant, value: '4821' });
                pasteInto(second(root)[0]!, '1111');
                fireEvent.keyDown(second(root)[0]!, { key: 'Backspace' });
                expect(mismatchLine(root)).toBeNull();
            },
        );

        it.each(VARIANTS)('never makes two announcements of one mismatch (%s)', (variant) => {
            const { root, heard, rerender } = mountPin({ variant, value: '4821' });
            pasteInto(second(root)[0]!, '1111');
            const alerts = () =>
                document.querySelectorAll('[role="alert"], [aria-live="assertive"]');
            expect(alerts()).toHaveLength(1);
            const alert = alerts()[0]!;
            expect(matchLine(root).textContent).toBe('');
            expect(second(root)[0]!.hasAttribute('aria-describedby')).toBe(false);
            rerender({ variant, value: '4821', label: 'New locker PIN' });
            expect(alerts()).toHaveLength(1);
            expect(alerts()[0]).toBe(alert);
            expect(heard.mismatches).toBe(1);
        });

        it('announces a second mismatch after a keystroke cleared the first', () => {
            const { root, heard } = mountPin({ value: '4821' });
            pasteInto(second(root)[0]!, '1111');
            const firstAlert = mismatchLine(root);
            typeInto(() => second(root), 'boxes', '2222');
            expect(heard.mismatches).toBe(2);
            expect(mismatchLine(root)).not.toBe(firstAlert);
        });
    });

    describe('Backspace and the arrows in the second row', () => {
        it('walks back across the boxes and takes their digits out', () => {
            const { root } = mountPin({ value: '4821' });
            typeInto(() => second(root), 'boxes', '48');
            expect(document.activeElement).toBe(second(root)[2]);
            const allowed = fireEvent.keyDown(second(root)[2]!, { key: 'Backspace' });
            expect(allowed).toBe(false);
            expect(document.activeElement).toBe(second(root)[1]);
            fireEvent.input(second(root)[1]!, { target: { value: '' } });
            expect(shown(second(root))).toBe('4');
            expect(document.activeElement).toBe(second(root)[1]);
            fireEvent.keyDown(second(root)[1]!, { key: 'ArrowLeft' });
            expect(document.activeElement).toBe(second(root)[0]);
        });

        it('takes the last digit out of the second one input', () => {
            const { root } = mountPin({ variant: 'single', value: '4821' });
            typeInto(() => second(root), 'single', '482');
            fireEvent.input(second(root)[0]!, { target: { value: '48' } });
            expect(drawnRepeat(root)).toEqual(['•', '•', '', '']);
        });

        it.each(VARIANTS)('refuses a letter in the second row (%s)', (variant) => {
            const { root } = mountPin({ variant, value: '4821' });
            fireEvent.input(second(root)[0]!, { target: { value: 'a' } });
            expect(second(root)[0]!.value).toBe('');
        });
    });

    describe('6. the model', () => {
        it.each(VARIANTS)('stays the first row: the second reports no change (%s)', (variant) => {
            const { root, heard } = mountPin({ variant });
            typeInto(() => first(root), variant, '4821');
            const before = [...heard.updates];
            typeInto(() => second(root), variant, '4821');
            expect(heard.updates).toEqual(before);
        });

        it.each(VARIANTS)('clears the second row when the first is edited (%s)', (variant) => {
            const { root } = mountPin({ variant, value: '4821' });
            typeInto(() => second(root), variant, '48');
            if (variant === 'boxes') {
                fireEvent.input(first(root)[3]!, { target: { value: '7' } });
            } else {
                fireEvent.input(first(root)[0]!, { target: { value: '482' } });
            }
            expect(shown(second(root))).toBe('');
            expect(drawnRepeat(root).join('')).toBe('');
        });

        it('takes the match line away when the first row is edited after a match', () => {
            const { root } = mountPin({ value: '4821' });
            pasteInto(second(root)[0]!, '4821');
            expect(matchLine(root).textContent).toBe('The PINs match');
            fireEvent.input(first(root)[3]!, { target: { value: '' } });
            expect(matchLine(root).textContent).toBe('');
            expect(second(root)[0]!.disabled).toBe(true);
        });

        it('takes the mismatch message away when the first row is edited', () => {
            const { root } = mountPin({ value: '4821' });
            pasteInto(second(root)[0]!, '1111');
            fireEvent.input(first(root)[3]!, { target: { value: '7' } });
            expect(mismatchLine(root)).toBeNull();
            expect(second(root)[0]!.hasAttribute('aria-invalid')).toBe(false);
        });

        it.each(VARIANTS)(
            'clears the second row for a value set from outside, and completes nothing (%s)',
            (variant) => {
                const { root, heard, controls } = mountPin({ variant, value: '4821' });
                typeInto(() => second(root), variant, '48');
                act(() => controls.set('7777'));
                expect(shown(second(root))).toBe('');
                expect(heard.completes).toEqual([]);
                act(() => controls.set('4821'));
                expect(heard.completes).toEqual([]);
                expect(matchLine(root).textContent).toBe('');
            },
        );
    });

    describe('7. with the other props', () => {
        it('draws the readout alone when it is not interactive', () => {
            const { root } = mountPin({ interactive: false, value: '48' });
            expect(root.querySelector(REPEAT)).toBeNull();
            expect(root.querySelector('[data-pin-readout]')).not.toBeNull();
            expect(root.querySelectorAll('[role="group"]')).toHaveLength(1);
        });

        it.each(VARIANTS)('disables both rows (%s)', (variant) => {
            const { root } = mountPin({ variant, value: '4821', disabled: true });
            for (const input of [...first(root), ...second(root)]) {
                expect(input.disabled).toBe(true);
            }
        });

        it('disables both rows inside a disabled form field, and names the second by its label', () => {
            const { container } = render(
                <FormField label="New locker PIN" disabled>
                    {() => <PinField value="4821" length={4} confirm />}
                </FormField>,
            );
            const inputs = [...container.querySelectorAll('input')];
            expect(inputs).toHaveLength(8);
            expect(inputs.every((i) => i.disabled)).toBe(true);
            const groups = [...container.querySelectorAll('[role="group"]')];
            const repeatLabel = container.querySelector(`${REPEAT} label`)!;
            expect(groups[1]!.getAttribute('aria-labelledby')).toBe(repeatLabel.id);
            expect(repeatLabel.textContent).toBe('Repeat the PIN');
        });

        it.each(VARIANTS)(
            'keeps every input of the second row at autocomplete off (%s)',
            (variant) => {
                const { root } = mountPin({ variant, autoComplete: 'new-password' });
                expect(first(root)[0]!.getAttribute('autocomplete')).toBe('new-password');
                for (const input of second(root)) {
                    expect(input.getAttribute('autocomplete')).toBe('off');
                }
                expect(second(root)[0]!.getAttribute('maxlength')).toBe(
                    variant === 'boxes' ? '1' : '4',
                );
            },
        );

        it.each(VARIANTS)('focuses the first row on mount, as before (%s)', (variant) => {
            const { root } = mountPin({ variant, autofocus: true });
            expect(document.activeElement).toBe(first(root)[0]);
        });
    });

    describe('8. what it says', () => {
        it('takes the three phrases from `labels`, member by member', () => {
            const { root } = mountPin({
                value: '4821',
                labels: {
                    pinFieldRepeat: 'Type it once more',
                    pinFieldMatch: 'Both the same',
                    pinFieldMismatch: undefined,
                },
            });
            expect(root.querySelector(`${REPEAT} label`)!.textContent).toBe('Type it once more');
            pasteInto(second(root)[0]!, '1111');
            expect(mismatchLine(root)!.textContent).toBe(
                'The PINs do not match. Enter the PIN again.',
            );
            pasteInto(second(root)[0]!, '4821');
            expect(matchLine(root).textContent).toBe('Both the same');
        });

        it('takes them from a provider above it', () => {
            const { container } = render(
                <UiLabelsProvider
                    labels={{
                        pinFieldRepeat: 'PIN wiederholen',
                        pinFieldMatch: 'Die PINs stimmen überein',
                    }}
                >
                    <PinField defaultValue="4821" length={4} confirm />
                </UiLabelsProvider>,
            );
            expect(container.querySelector(`${REPEAT} label`)!.textContent).toBe('PIN wiederholen');
            pasteInto(container.querySelector<HTMLInputElement>(`${REPEAT} input`)!, '4821');
            expect(matchLine(container).textContent).toBe('Die PINs stimmen überein');
        });
    });

    describe('the order of the handlers', () => {
        it("runs a consumer's input handler on the one input before its own, and not on the second row", () => {
            const consumer: string[] = [];
            const holder: { heard?: Heard } = {};
            const view = mountPin({
                variant: 'single',
                onInput: () => {
                    consumer.push('input');
                    holder.heard?.order.push('consumer');
                },
            });
            holder.heard = view.heard;
            fireEvent.input(first(view.root)[0]!, { target: { value: '4' } });
            expect(view.heard.order).toEqual(['consumer', 'model']);
            typeInto(() => first(view.root), 'single', '821');
            const heardBefore = consumer.length;
            typeInto(() => second(view.root), 'single', '48');
            expect(consumer).toHaveLength(heardBefore);
        });

        it("keeps a consumer's handler on the first group, which the second row is outside", () => {
            const consumer: string[] = [];
            const { root } = mountPin({ value: '4821', onInput: () => consumer.push('input') });
            typeInto(() => second(root), 'boxes', '48');
            expect(consumer).toEqual([]);
            fireEvent.input(first(root)[3]!, { target: { value: '7' } });
            expect(consumer).toEqual(['input']);
        });
    });
});
