import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import PinField from './PinField.vue';

/*
 * An input method's composition. A text keyboard on a phone composes Latin text, and an East
 * Asian input method composes on any keyboard: while it composes, the field takes nothing, moves
 * no focus and writes nothing back; the composed text is taken once, as the composition ends.
 * Both event orders are covered: `compositionend` after the last composing `input` (Chrome), and
 * a plain `input` after `compositionend` that repeats it (Safari).
 */

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** A synthetic event in the render's own tick is dropped, so every mount waits a moment. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

type Order = 'chrome' | 'safari';
const ORDERS: Order[] = ['chrome', 'safari'];
const CASES = ORDERS.flatMap((order) => [true, false].map((uppercase) => ({ order, uppercase })));

interface Heard {
    updates: string[];
    completes: string[];
    mismatches: number;
}

async function mountPin(props: Record<string, unknown>, follow = true) {
    const heard: Heard = { updates: [], completes: [], mismatches: 0 };
    const held: { wrapper?: VueWrapper } = {};
    const wrapper: VueWrapper = mount(PinField, {
        props: {
            modelValue: '',
            length: 4,
            charset: 'alphanumeric',
            ...props,
            'onUpdate:modelValue': (value: string) => {
                heard.updates.push(value);
                if (follow) void held.wrapper?.setProps({ modelValue: value });
            },
            onComplete: (value: string) => heard.completes.push(value),
            onMismatch: () => (heard.mismatches += 1),
        },
        attachTo: document.body,
    });
    held.wrapper = wrapper;
    mounted.push(wrapper);
    await settle();
    return { wrapper, heard };
}

const REPEAT = '[data-slot="pin-field-repeat"]';
const first = (wrapper: VueWrapper) =>
    wrapper
        .findAll<HTMLInputElement>('input')
        .filter((input) => input.element.closest(REPEAT) === null)
        .map((input) => input.element);
const second = (wrapper: VueWrapper) =>
    wrapper.findAll<HTMLInputElement>(`${REPEAT} input`).map((input) => input.element);
const shown = (inputs: HTMLInputElement[]) => inputs.map((i) => i.value).join('');

/** Starts a composition in `input` and leaves `value` standing in it, as a keyboard does. */
async function composeStart(input: HTMLInputElement, value: string) {
    input.focus();
    input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }));
    input.value = value;
    input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true, data: value }));
    await flushPromises();
}

/** Ends the composition in `input`, in the order a browser fires it. */
async function composeEnd(input: HTMLInputElement, data: string, order: Order) {
    input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data }));
    if (order === 'safari') {
        input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: false, data }));
    }
    await flushPromises();
}

/** Types `code` into a row a character at a time, with no composition. */
async function typeInto(inputs: () => HTMLInputElement[], single: boolean, code: string) {
    for (const character of code) {
        const row = inputs();
        const input = single ? row[0]! : row[Math.min(shown(row).length, row.length - 1)]!;
        input.value = single ? input.value + character : character;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await flushPromises();
    }
}

describe('PinField composition', () => {
    describe.each(CASES)(
        'in the boxes, $order order, uppercase $uppercase',
        ({ order, uppercase }) => {
            it('takes nothing while composing and the composed character once at the end', async () => {
                const { wrapper, heard } = await mountPin({ uppercase });
                const box = first(wrapper)[0]!;
                await composeStart(box, 'k');
                expect(heard.updates).toEqual([]);
                expect(box.value).toBe('k');
                expect(document.activeElement).toBe(box);

                await composeEnd(box, 'k', order);
                const kept = uppercase ? 'K' : 'k';
                expect(heard.updates).toEqual([kept]);
                expect(first(wrapper)[0]!.value).toBe(kept);
                expect(document.activeElement).toBe(first(wrapper)[1]);
            });

            it('fills the last box by composition and completes once', async () => {
                const { wrapper, heard } = await mountPin({ uppercase });
                await typeInto(() => first(wrapper), false, 'B1K');
                const last = first(wrapper)[3]!;
                await composeStart(last, 'x');
                expect(heard.completes).toEqual([]);
                await composeEnd(last, 'x', order);
                const code = uppercase ? 'B1KX' : 'B1Kx';
                expect(heard.updates.at(-1)).toBe(code);
                expect(heard.updates.filter((value) => value === code)).toHaveLength(1);
                expect(heard.completes).toEqual([code]);
            });

            it('refuses a composed character outside the charset and keeps the box as it was', async () => {
                const { wrapper, heard } = await mountPin({ uppercase });
                const box = first(wrapper)[0]!;
                await composeStart(box, 'é');
                await composeEnd(box, 'é', order);
                expect(heard.updates).toEqual([]);
                expect(first(wrapper)[0]!.value).toBe('');
                expect(document.activeElement).toBe(first(wrapper)[0]);
            });

            it('reports the composed character once to a parent that does not take it', async () => {
                const { wrapper, heard } = await mountPin({ uppercase }, false);
                const box = first(wrapper)[0]!;
                await composeStart(box, 'k');
                await composeEnd(box, 'k', order);
                expect(heard.updates).toEqual([uppercase ? 'K' : 'k']);
            });

            it('moves no focus on an arrow key pressed while composing', async () => {
                const { wrapper } = await mountPin({ uppercase, modelValue: 'B1' });
                const box = first(wrapper)[0]!;
                await composeStart(box, 'k');
                box.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'ArrowRight',
                        bubbles: true,
                        isComposing: true,
                    }),
                );
                await flushPromises();
                expect(document.activeElement).toBe(box);
            });
        },
    );

    describe.each(CASES)(
        'in the one input, $order order, uppercase $uppercase',
        ({ order, uppercase }) => {
            it('takes nothing while composing and the composed text once at the end', async () => {
                const { wrapper, heard } = await mountPin({ uppercase, variant: 'single' });
                const input = first(wrapper)[0]!;
                await typeInto(() => first(wrapper), true, 'B1');
                heard.updates.length = 0;

                await composeStart(input, 'B1k');
                expect(heard.updates).toEqual([]);
                expect(input.value).toBe('B1k');

                await composeEnd(input, 'k', order);
                const kept = uppercase ? 'B1K' : 'B1k';
                expect(heard.updates).toEqual([kept]);
                expect(input.value).toBe(kept);
            });

            it('completes once when the composition fills the field', async () => {
                const { wrapper, heard } = await mountPin({ uppercase, variant: 'single' });
                const input = first(wrapper)[0]!;
                await typeInto(() => first(wrapper), true, 'B1K');
                await composeStart(input, 'B1Kx');
                expect(heard.completes).toEqual([]);
                await composeEnd(input, 'x', order);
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
                async (single) => {
                    const { wrapper, heard } = await mountPin({
                        uppercase,
                        confirm: true,
                        modelValue: code,
                        variant: single ? 'single' : 'boxes',
                    });
                    await typeInto(() => second(wrapper), single, 'B1K');
                    const target = single ? second(wrapper)[0]! : second(wrapper)[3]!;
                    await composeStart(target, single ? 'B1Kx' : 'x');
                    expect(heard.completes).toEqual([]);
                    expect(heard.mismatches).toBe(0);
                    expect(target.value).toBe(single ? 'B1Kx' : 'x');

                    await composeEnd(target, 'x', order);
                    expect(heard.mismatches).toBe(0);
                    expect(heard.completes).toEqual([code]);
                    expect(single ? second(wrapper)[0]!.value : shown(second(wrapper))).toBe(code);
                },
            );
        },
    );

    describe('a composition that never reports its end', () => {
        it('is dropped when the box blurs, and the boxes take typing and Backspace again', async () => {
            const { wrapper, heard } = await mountPin({});
            const box = first(wrapper)[0]!;
            await composeStart(box, 'k');
            box.blur();
            await flushPromises();
            expect(first(wrapper)[0]!.value).toBe('');
            expect(heard.updates).toEqual([]);

            await typeInto(() => first(wrapper), false, 'B');
            expect(heard.updates).toEqual(['B']);
            const next = first(wrapper)[1]!;
            expect(document.activeElement).toBe(next);
            next.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
            await flushPromises();
            expect(document.activeElement).toBe(first(wrapper)[0]);
        });

        it('is dropped when the one input blurs, and it takes typing and Backspace again', async () => {
            const { wrapper, heard } = await mountPin({ variant: 'single' });
            const input = first(wrapper)[0]!;
            await composeStart(input, 'k');
            input.blur();
            await flushPromises();
            expect(input.value).toBe('');
            expect(heard.updates).toEqual([]);

            await typeInto(() => first(wrapper), true, 'B');
            expect(heard.updates).toEqual(['B']);
            input.value = '';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await flushPromises();
            expect(heard.updates).toEqual(['B', '']);
        });

        it('is dropped when the field is disabled, and typing acts once it is enabled', async () => {
            const { wrapper, heard } = await mountPin({});
            await composeStart(first(wrapper)[0]!, 'k');
            await wrapper.setProps({ disabled: true });
            await wrapper.setProps({ disabled: false });
            await settle();
            expect(first(wrapper)[0]!.value).toBe('');
            await typeInto(() => first(wrapper), false, 'B');
            expect(heard.updates).toEqual(['B']);
        });
    });

    it.each([false, true])('ignores a paste while composing (single %s)', async (single) => {
        const { wrapper, heard } = await mountPin({ variant: single ? 'single' : 'boxes' });
        const input = first(wrapper)[0]!;
        await composeStart(input, 'k');
        input.dispatchEvent(
            Object.assign(new Event('paste', { bubbles: true, cancelable: true }), {
                clipboardData: { getData: () => 'B1KX' },
            }),
        );
        await flushPromises();
        expect(heard.updates).toEqual([]);
    });
});
