import { useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PinField } from './PinField';
import type { PinFieldProps } from './PinField';

/*
 * An input method's composition. A text keyboard on a phone composes Latin text, and an East
 * Asian input method composes on any keyboard: while it composes, the field takes nothing, moves
 * no focus and leaves the composing text standing in the input (a controlled input would
 * otherwise be put back to its value on every composing `input`); the composed text is taken
 * once, as the composition ends. Both event orders are covered: `compositionend` after the last
 * composing `input` (Chrome), and a plain `input` after `compositionend` that repeats it
 * (Safari). The cases are the Vue suite's, one for one.
 */

afterEach(cleanup);

type Order = 'chrome' | 'safari';
const ORDERS: Order[] = ['chrome', 'safari'];
const CASES = ORDERS.flatMap((order) => [true, false].map((uppercase) => ({ order, uppercase })));

interface Heard {
    updates: string[];
    completes: string[];
    mismatches: number;
}

/** A field whose parent takes every value it reports, as a form's state would. */
function mountPin(props: Partial<PinFieldProps>) {
    const heard: Heard = { updates: [], completes: [], mismatches: 0 };
    function Parent(inner: Partial<PinFieldProps>) {
        const [value, setValue] = useState<string>((inner.value as string | undefined) ?? '');
        return (
            <PinField
                length={4}
                charset="alphanumeric"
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

const REPEAT = '[data-slot="pin-field-repeat"]';
const first = (root: HTMLElement) =>
    ([...root.querySelectorAll('input')] as HTMLInputElement[]).filter(
        (input) => input.closest(REPEAT) === null,
    );
const second = (root: HTMLElement) =>
    [...root.querySelectorAll(`${REPEAT} input`)] as HTMLInputElement[];
const shown = (inputs: HTMLInputElement[]) => inputs.map((i) => i.value).join('');

/** Starts a composition in `input` and leaves `value` standing in it, as a keyboard does. */
function composeStart(input: HTMLInputElement, value: string): void {
    act(() => input.focus());
    fireEvent.compositionStart(input, { data: '' });
    fireEvent.input(input, { target: { value }, isComposing: true, data: value });
}

/** Ends the composition in `input`, in the order a browser fires it. */
function composeEnd(input: HTMLInputElement, data: string, order: Order): void {
    fireEvent.compositionEnd(input, { data });
    if (order === 'safari') {
        fireEvent.input(input, { target: { value: input.value }, isComposing: false, data });
    }
}

/** Types `code` into a row a character at a time, with no composition. */
function typeInto(inputs: () => HTMLInputElement[], single: boolean, code: string): void {
    for (const character of code) {
        const row = inputs();
        const input = single ? row[0]! : row[Math.min(shown(row).length, row.length - 1)]!;
        fireEvent.input(input, { target: { value: single ? input.value + character : character } });
    }
}

describe('PinField composition', () => {
    describe.each(CASES)(
        'in the boxes, $order order, uppercase $uppercase',
        ({ order, uppercase }) => {
            it('takes nothing while composing and the composed character once at the end', () => {
                const { root, heard } = mountPin({ uppercase });
                const box = first(root)[0]!;
                composeStart(box, 'k');
                expect(heard.updates).toEqual([]);
                expect(box.value).toBe('k');
                expect(document.activeElement).toBe(box);

                composeEnd(box, 'k', order);
                const kept = uppercase ? 'K' : 'k';
                expect(heard.updates).toEqual([kept]);
                expect(first(root)[0]!.value).toBe(kept);
                expect(document.activeElement).toBe(first(root)[1]);
            });

            it('fills the last box by composition and completes once', () => {
                const { root, heard } = mountPin({ uppercase });
                typeInto(() => first(root), false, 'B1K');
                const last = first(root)[3]!;
                composeStart(last, 'x');
                expect(heard.completes).toEqual([]);
                composeEnd(last, 'x', order);
                const code = uppercase ? 'B1KX' : 'B1Kx';
                expect(heard.updates.at(-1)).toBe(code);
                expect(heard.updates.filter((value) => value === code)).toHaveLength(1);
                expect(heard.completes).toEqual([code]);
            });

            it('refuses a composed character outside the charset and keeps the box as it was', () => {
                const { root, heard } = mountPin({ uppercase });
                const box = first(root)[0]!;
                composeStart(box, 'é');
                composeEnd(box, 'é', order);
                expect(heard.updates).toEqual([]);
                expect(first(root)[0]!.value).toBe('');
                expect(document.activeElement).toBe(first(root)[0]);
            });

            it('reports the composed character once to a parent that does not take it', () => {
                const heard: string[] = [];
                const { container } = render(
                    <PinField
                        length={4}
                        charset="alphanumeric"
                        uppercase={uppercase}
                        value=""
                        onValueChange={(next) => heard.push(next)}
                    />,
                );
                const box = first(container)[0]!;
                composeStart(box, 'k');
                composeEnd(box, 'k', order);
                expect(heard).toEqual([uppercase ? 'K' : 'k']);
            });

            it('moves no focus on an arrow key pressed while composing', () => {
                const { root } = mountPin({ uppercase, value: 'B1' });
                const box = first(root)[0]!;
                composeStart(box, 'k');
                fireEvent.keyDown(box, { key: 'ArrowRight', isComposing: true });
                expect(document.activeElement).toBe(box);
            });
        },
    );

    describe.each(CASES)(
        'in the one input, $order order, uppercase $uppercase',
        ({ order, uppercase }) => {
            it('takes nothing while composing and the composed text once at the end', () => {
                const { root, heard } = mountPin({ uppercase, variant: 'single' });
                const input = first(root)[0]!;
                typeInto(() => first(root), true, 'B1');
                heard.updates.length = 0;

                composeStart(input, 'B1k');
                expect(heard.updates).toEqual([]);
                expect(input.value).toBe('B1k');

                composeEnd(input, 'k', order);
                const kept = uppercase ? 'B1K' : 'B1k';
                expect(heard.updates).toEqual([kept]);
                expect(input.value).toBe(kept);
            });

            it('completes once when the composition fills the field', () => {
                const { root, heard } = mountPin({ uppercase, variant: 'single' });
                const input = first(root)[0]!;
                typeInto(() => first(root), true, 'B1K');
                composeStart(input, 'B1Kx');
                expect(heard.completes).toEqual([]);
                composeEnd(input, 'x', order);
                const code = uppercase ? 'B1KX' : 'B1Kx';
                expect(heard.completes).toEqual([code]);
                expect(heard.updates.filter((value) => value === code)).toHaveLength(1);
            });
        },
    );

    describe.each(CASES)(
        'in the confirmation row, $order order, uppercase $uppercase',
        ({ order, uppercase }) => {
            const code = uppercase ? 'B1KX' : 'B1Kx';

            it.each([false, true])(
                'confirms a code whose last character is composed (single %s)',
                (single) => {
                    const { root, heard } = mountPin({
                        uppercase,
                        confirm: true,
                        value: code,
                        variant: single ? 'single' : 'boxes',
                    });
                    typeInto(() => second(root), single, 'B1K');
                    const target = single ? second(root)[0]! : second(root)[3]!;
                    composeStart(target, single ? 'B1Kx' : 'x');
                    expect(heard.completes).toEqual([]);
                    expect(heard.mismatches).toBe(0);
                    expect(target.value).toBe(single ? 'B1Kx' : 'x');

                    composeEnd(target, 'x', order);
                    expect(heard.mismatches).toBe(0);
                    expect(heard.completes).toEqual([code]);
                    expect(single ? second(root)[0]!.value : shown(second(root))).toBe(code);
                },
            );
        },
    );

    describe('a composition that never reports its end', () => {
        it('is dropped when the box blurs, and the boxes take typing and Backspace again', () => {
            const { root, heard } = mountPin({});
            const box = first(root)[0]!;
            composeStart(box, 'k');
            act(() => box.blur());
            expect(first(root)[0]!.value).toBe('');
            expect(heard.updates).toEqual([]);

            typeInto(() => first(root), false, 'B');
            expect(heard.updates).toEqual(['B']);
            const next = first(root)[1]!;
            expect(document.activeElement).toBe(next);
            fireEvent.keyDown(next, { key: 'Backspace' });
            expect(document.activeElement).toBe(first(root)[0]);
        });

        it('is dropped when the one input blurs, and it takes typing and Backspace again', () => {
            const { root, heard } = mountPin({ variant: 'single' });
            const input = first(root)[0]!;
            composeStart(input, 'k');
            act(() => input.blur());
            expect(input.value).toBe('');
            expect(heard.updates).toEqual([]);

            typeInto(() => first(root), true, 'B');
            expect(heard.updates).toEqual(['B']);
            fireEvent.input(input, { target: { value: '' } });
            expect(heard.updates).toEqual(['B', '']);
        });

        it.each([false, true])(
            "shows a parent's value again once dropped by a blur (single %s)",
            (single) => {
                const draw = (value: string) => (
                    <PinField
                        length={4}
                        charset="alphanumeric"
                        variant={single ? 'single' : 'boxes'}
                        value={value}
                    />
                );
                const view = render(draw(''));
                const input = first(view.container)[0]!;
                composeStart(input, 'k');
                act(() => input.blur());
                view.rerender(draw('B1'));
                expect(first(view.container)[0]!.value).toBe(single ? 'B1' : 'B');
            },
        );

        it('is dropped when the field is disabled, and typing acts once it is enabled', () => {
            const heard: string[] = [];
            const draw = (disabled: boolean) => (
                <PinField
                    length={4}
                    charset="alphanumeric"
                    disabled={disabled}
                    value=""
                    onValueChange={(next) => heard.push(next)}
                />
            );
            const view = render(draw(false));
            composeStart(first(view.container)[0]!, 'k');
            view.rerender(draw(true));
            view.rerender(draw(false));
            expect(first(view.container)[0]!.value).toBe('');
            typeInto(() => first(view.container), false, 'B');
            expect(heard).toEqual(['B']);
        });
    });

    it.each([false, true])('ignores a paste while composing (single %s)', (single) => {
        const { root, heard } = mountPin({ variant: single ? 'single' : 'boxes' });
        const input = first(root)[0]!;
        composeStart(input, 'k');
        fireEvent.paste(input, { clipboardData: { getData: () => 'B1KX' } });
        expect(heard.updates).toEqual([]);
    });
});
