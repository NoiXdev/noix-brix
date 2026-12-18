import { flushPromises, mount } from '@vue/test-utils';
import type { DOMWrapper, VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import PinField from './PinField.vue';

/*
 * The PIN field's character sets: `charset="alphanumeric"` takes ASCII letters as well as digits,
 * and `uppercase` raises them as they are typed or pasted. Every case runs in both variants where
 * both apply. The codes are the workshop's: the bench display's pairing code and a locker code.
 */

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** A synthetic event in the render's own tick is dropped, so every mount waits a moment. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

type Variant = 'boxes' | 'single';
const VARIANTS: Variant[] = ['boxes', 'single'];

interface Heard {
    updates: string[];
    completes: string[];
    mismatches: number;
}

async function mountPin(props: Record<string, unknown> = {}, follow = true) {
    const heard: Heard = { updates: [], completes: [], mismatches: 0 };
    const held: { wrapper?: VueWrapper } = {};
    const wrapper: VueWrapper = mount(PinField, {
        props: {
            modelValue: '',
            length: 8,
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
const inRepeat = (input: DOMWrapper<HTMLInputElement>) => input.element.closest(REPEAT) !== null;
/** The first row's inputs: its boxes, or its one input. */
const first = (wrapper: VueWrapper) =>
    wrapper.findAll<HTMLInputElement>('input').filter((input) => !inRepeat(input));
/** The second row's inputs. */
const second = (wrapper: VueWrapper) => wrapper.findAll<HTMLInputElement>(`${REPEAT} input`);
const shown = (inputs: DOMWrapper<HTMLInputElement>[]) =>
    inputs.map((i) => i.element.value).join('');

/** Types `code` into a row a character at a time, as a person would. */
async function typeInto(
    inputs: () => DOMWrapper<HTMLInputElement>[],
    variant: Variant,
    code: string,
) {
    for (const character of code) {
        if (variant === 'boxes') {
            const row = inputs();
            const at = Math.min(shown(row).length, row.length - 1);
            await row[at]!.setValue(character);
        } else {
            const input = inputs()[0]!.element;
            input.value = input.value + character;
            input.dispatchEvent(new Event('input', { bubbles: true }));
        }
        await flushPromises();
    }
}

async function pasteInto(input: DOMWrapper<HTMLInputElement>, text: string) {
    await input.trigger('paste', { clipboardData: { getData: () => text } });
    await flushPromises();
}

/** A form around the field, so `checkValidity()` reads every control the field draws. */
function mountInForm(props: Record<string, unknown>) {
    const form = document.createElement('form');
    document.body.append(form);
    const wrapper = mount(PinField, { props: { length: 8, ...props }, attachTo: form });
    mounted.push(wrapper);
    return { wrapper, form };
}

describe('PinField character sets', () => {
    it('draws digits exactly as before when no charset is given', async () => {
        const { wrapper } = await mountPin();
        for (const box of first(wrapper)) {
            expect(box.attributes('inputmode')).toBe('numeric');
            expect(box.attributes('autocapitalize')).toBeUndefined();
            expect(box.attributes('autocorrect')).toBeUndefined();
            expect(box.attributes('spellcheck')).toBeUndefined();
        }
        expect(first(wrapper)[0]!.attributes('aria-label')).toBe('Digit 1 of 8');
    });

    for (const variant of VARIANTS) {
        it(`opens a text keyboard and keeps it from capitalising (${variant})`, async () => {
            const { wrapper } = await mountPin({ variant, charset: 'alphanumeric' });
            for (const input of first(wrapper)) {
                expect(input.attributes('inputmode')).toBe('text');
                expect(input.attributes('autocapitalize')).toBe('off');
                expect(input.attributes('autocorrect')).toBe('off');
                expect(input.attributes('spellcheck')).toBe('false');
            }
            const raised = await mountPin({ variant, charset: 'alphanumeric', uppercase: true });
            for (const input of first(raised.wrapper)) {
                expect(input.attributes('autocapitalize')).toBe('characters');
            }
        });
    }

    it('names each box a character', async () => {
        const { wrapper } = await mountPin({ charset: 'alphanumeric' });
        expect(first(wrapper).map((box) => box.attributes('aria-label'))).toEqual(
            Array.from({ length: 8 }, (_, i) => `Character ${i + 1} of 8`),
        );
        const own = await mountPin({
            charset: 'alphanumeric',
            labels: { pinFieldCharacter: 'Sign {position}/{total}' },
        });
        expect(first(own.wrapper)[0]!.attributes('aria-label')).toBe('Sign 1/8');
    });

    for (const variant of VARIANTS) {
        it(`takes a letter and moves on (${variant})`, async () => {
            const { wrapper, heard } = await mountPin({ variant, charset: 'alphanumeric' });
            await typeInto(() => first(wrapper), variant, 'k');
            expect(heard.updates).toEqual(['k']);
            if (variant === 'boxes') {
                expect(document.activeElement).toBe(first(wrapper)[1]!.element);
            }
        });

        it(`upper-cases a typed letter (${variant})`, async () => {
            const { wrapper, heard } = await mountPin({
                variant,
                charset: 'alphanumeric',
                uppercase: true,
            });
            await typeInto(() => first(wrapper), variant, 'k');
            expect(heard.updates).toEqual(['K']);
            expect(first(wrapper)[0]!.element.value).toBe('K');
        });
    }

    it('writes back the kept letter when the model does not change', async () => {
        const { wrapper, heard } = await mountPin({
            charset: 'alphanumeric',
            uppercase: true,
            modelValue: 'K',
        });
        const box = first(wrapper)[0]!.element;
        box.value = 'k';
        box.dispatchEvent(new Event('input', { bubbles: true }));
        await flushPromises();
        expect(heard.updates).toEqual([]);
        expect(box.value).toBe('K');
    });

    for (const variant of VARIANTS) {
        it(`refuses what is outside the set (${variant})`, async () => {
            const { wrapper, heard } = await mountPin({ variant, charset: 'alphanumeric' });
            for (const character of ['-', ' ', 'é', '٣']) {
                await typeInto(() => first(wrapper), variant, character);
                expect(first(wrapper)[0]!.element.value).toBe('');
            }
            expect(heard.updates).toEqual([]);
            const plain = await mountPin({ variant });
            await typeInto(() => first(plain.wrapper), variant, 'k');
            expect(first(plain.wrapper)[0]!.element.value).toBe('');
            expect(plain.heard.updates).toEqual([]);
        });

        it(`spreads a paste and completes once (${variant})`, async () => {
            const raised = await mountPin({ variant, charset: 'alphanumeric', uppercase: true });
            await pasteInto(first(raised.wrapper)[0]!, 'k7-rx 2m4q');
            expect(raised.heard.updates).toEqual(['K7RX2M4Q']);
            expect(raised.heard.completes).toEqual(['K7RX2M4Q']);
            const kept = await mountPin({ variant, charset: 'alphanumeric' });
            await pasteInto(first(kept.wrapper)[0]!, 'k7-rx 2m4q');
            expect(kept.heard.updates).toEqual(['k7rx2m4q']);
            expect(kept.heard.completes).toEqual(['k7rx2m4q']);
        });

        it(`fires no complete for a code set from outside (${variant})`, async () => {
            const { wrapper, heard } = await mountPin({ variant, charset: 'alphanumeric' });
            await wrapper.setProps({ modelValue: 'K7RX2M4Q' });
            await flushPromises();
            expect(heard.completes).toEqual([]);
            expect(heard.updates).toEqual([]);
        });

        it(`draws a stored value as the boxes can show it and leaves it alone (${variant})`, async () => {
            const { wrapper, heard } = await mountPin(
                {
                    variant,
                    charset: 'alphanumeric',
                    uppercase: true,
                    masked: false,
                    modelValue: 'k7-rx',
                },
                false,
            );
            const drawn = (wrapper.element as HTMLElement).querySelectorAll('[data-pin-box]');
            if (variant === 'boxes') {
                expect(shown(first(wrapper))).toBe('K7RX');
            } else {
                expect([...drawn].map((box) => box.textContent).join('')).toBe('K7RX');
                expect(first(wrapper)[0]!.element.value).toBe('K7RX');
            }
            expect(heard.updates).toEqual([]);
            if (variant === 'boxes') {
                await first(wrapper)[4]!.trigger('keydown', { key: 'Backspace' });
            } else {
                const input = first(wrapper)[0]!;
                input.element.value = '';
                await input.trigger('keydown', { key: 'Backspace' });
            }
            await flushPromises();
            expect(heard.updates).toEqual(['K7RX']);
        });
    }

    it('announces characters on the readout', async () => {
        const { wrapper } = await mountPin({
            interactive: false,
            charset: 'alphanumeric',
            modelValue: 'K7R',
        });
        expect(wrapper.get('[data-pin-readout]').text()).toBe('Characters entered: 3 of 8');
        const digits = await mountPin({ interactive: false, modelValue: '123' });
        expect(digits.wrapper.get('[data-pin-readout]').text()).toBe('Digits entered: 3 of 8');
    });

    for (const variant of VARIANTS) {
        it(`builds the native pattern from the set (${variant})`, () => {
            const { wrapper } = mountInForm({ variant, required: true, charset: 'alphanumeric' });
            const inputs = first(wrapper);
            if (variant === 'boxes') {
                for (const box of inputs) expect(box.attributes('pattern')).toBe('[A-Za-z0-9]');
            } else {
                expect(inputs[0]!.attributes('pattern')).toBe('[A-Za-z0-9]{8}');
                expect(inputs[0]!.attributes('minlength')).toBe('8');
            }
            const raised = mountInForm({
                variant,
                required: true,
                charset: 'alphanumeric',
                uppercase: true,
            });
            const raisedInputs = first(raised.wrapper);
            if (variant === 'boxes') {
                for (const box of raisedInputs) expect(box.attributes('pattern')).toBe('[A-Z0-9]');
            } else {
                expect(raisedInputs[0]!.attributes('pattern')).toBe('[A-Z0-9]{8}');
                const own = mountInForm({
                    variant,
                    required: true,
                    charset: 'alphanumeric',
                    pattern: 'K[A-Z0-9]{7}',
                });
                expect(first(own.wrapper)[0]!.attributes('pattern')).toBe('K[A-Z0-9]{7}');
            }
            const whole = mountInForm({
                variant,
                required: true,
                charset: 'alphanumeric',
                uppercase: true,
                modelValue: 'K7RX2M4Q',
            });
            expect(whole.form.checkValidity()).toBe(true);
        });

        it(`compares the two rows exactly under confirm (${variant})`, async () => {
            const exact = await mountPin({
                variant,
                length: 4,
                confirm: true,
                charset: 'alphanumeric',
                modelValue: 'b1k3',
            });
            await typeInto(() => second(exact.wrapper), variant, 'B1K3');
            expect(exact.heard.mismatches).toBe(1);
            expect(exact.heard.completes).toEqual([]);

            const raised = await mountPin({
                variant,
                length: 4,
                confirm: true,
                charset: 'alphanumeric',
                uppercase: true,
            });
            await typeInto(() => first(raised.wrapper), variant, 'b1k3');
            await typeInto(() => second(raised.wrapper), variant, 'b1k3');
            expect(raised.heard.mismatches).toBe(0);
            expect(raised.heard.completes).toEqual(['B1K3']);
            for (const input of second(raised.wrapper)) {
                expect(input.attributes('inputmode')).toBe('text');
                expect(input.attributes('autocapitalize')).toBe('characters');
                expect(input.attributes('autocorrect')).toBe('off');
                expect(input.attributes('spellcheck')).toBe('false');
            }
        });
    }

    it('leaves a digits first box holding its digit alone when a refused character follows it', async () => {
        // The first box has no `maxlength` once `autocomplete` is on, so `5a` can stand in it.
        const { wrapper, heard } = await mountPin({
            autocomplete: 'one-time-code',
            modelValue: '5',
        });
        const box = first(wrapper)[0]!;
        expect(box.attributes('maxlength')).toBeUndefined();
        await box.setValue('5a');
        await flushPromises();
        expect(box.element.value).toBe('5');
        expect(heard.updates).toEqual([]);
    });

    it("lets a consumer's autocapitalize and autocorrect win on the one input", async () => {
        const wrapper = mount(PinField, {
            props: { modelValue: '', variant: 'single', charset: 'alphanumeric', uppercase: true },
            attrs: { autocapitalize: 'words', autocorrect: 'on' },
        });
        mounted.push(wrapper);
        const input = wrapper.get('input');
        expect(input.attributes('autocapitalize')).toBe('words');
        expect(input.attributes('autocorrect')).toBe('on');
    });
});
