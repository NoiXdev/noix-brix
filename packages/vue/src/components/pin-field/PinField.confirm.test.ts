import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { DOMWrapper, VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { FormField } from '../form-field';
import PinField from './PinField.vue';

/*
 * `confirm`: a second row that asks for the code again (approved 2026-12-10). Every case that
 * types runs in both variants, the boxes and the one input under drawn boxes.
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
    order: string[];
}

async function mountPin(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const heard: Heard = { updates: [], completes: [], mismatches: 0, order: [] };
    const held: { wrapper?: VueWrapper } = {};
    const wrapper: VueWrapper = mount(PinField, {
        props: {
            modelValue: '',
            length: 4,
            confirm: true,
            ...props,
            'onUpdate:modelValue': (value: string) => {
                heard.updates.push(value);
                heard.order.push('model');
                void held.wrapper?.setProps({ modelValue: value });
            },
            onComplete: (value: string) => heard.completes.push(value),
            onMismatch: () => (heard.mismatches += 1),
        },
        attrs,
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
const focused = () => document.activeElement;

/** Types `code` into a row a digit at a time, as a person would. */
async function typeInto(
    inputs: () => DOMWrapper<HTMLInputElement>[],
    variant: Variant,
    code: string,
) {
    for (const digit of code) {
        if (variant === 'boxes') {
            const row = inputs();
            const at = Math.min(shown(row).length, row.length - 1);
            await row[at]!.setValue(digit);
        } else {
            const input = inputs()[0]!.element;
            input.value = input.value + digit;
            input.dispatchEvent(new Event('input', { bubbles: true }));
        }
        await flushPromises();
    }
}

async function pasteInto(input: DOMWrapper<HTMLInputElement>, text: string) {
    await input.trigger('paste', { clipboardData: { getData: () => text } });
    await flushPromises();
}

const matchLine = (wrapper: VueWrapper) => wrapper.get('[data-slot="pin-field-match"]');
const mismatchLine = (wrapper: VueWrapper) => wrapper.find('[data-slot="pin-field-mismatch"]');

describe('PinField with confirm', () => {
    describe('2. the second row', () => {
        it.each(VARIANTS)(
            'draws a second row of the same boxes under the first (%s)',
            async (variant) => {
                const { wrapper } = await mountPin({ variant, label: 'New locker PIN' });
                const repeat = wrapper.get(REPEAT);
                expect(repeat.findAll('[data-slot="input"]')).toHaveLength(4);
                const rowOneBoxes = wrapper
                    .findAll('[data-slot="input"]')
                    .filter((box) => box.element.closest(REPEAT) === null);
                expect(rowOneBoxes).toHaveLength(4);
                // The same box look: the second row's boxes carry every class the first row's do.
                const look = (el: Element) =>
                    [...el.classList].filter((c) => !c.startsWith('aria-'));
                expect(look(repeat.findAll('[data-slot="input"]')[1]!.element)).toEqual(
                    expect.arrayContaining(look(rowOneBoxes[1]!.element)),
                );
                expect(second(wrapper).every((i) => i.attributes('type') === 'password')).toBe(
                    true,
                );
                // The first row keeps `label`; the second has the contract's above it.
                const labels = wrapper.findAll('label').map((l) => l.text());
                expect(labels).toEqual(['New locker PIN', 'Repeat the PIN']);
                expect(
                    repeat.element.compareDocumentPosition(wrapper.findAll('label')[0]!.element),
                ).toBe(Node.DOCUMENT_POSITION_PRECEDING);
            },
        );

        it('names each row as its own group, by its own label', async () => {
            const { wrapper } = await mountPin({ label: 'New locker PIN' });
            const groups = wrapper.findAll('[role="group"]');
            expect(groups).toHaveLength(2);
            const [one, two] = wrapper.findAll('label');
            expect(groups[0]!.attributes('aria-labelledby')).toBe(one!.attributes('id'));
            expect(groups[1]!.attributes('aria-labelledby')).toBe(two!.attributes('id'));
            expect(groups[1]!.attributes('aria-label')).toBeUndefined();
            expect(second(wrapper).map((i) => i.attributes('aria-label'))).toEqual([
                'Digit 1 of 4',
                'Digit 2 of 4',
                'Digit 3 of 4',
                'Digit 4 of 4',
            ]);
        });

        it('names the second one input by its own label in single mode', async () => {
            const { wrapper } = await mountPin({ variant: 'single', label: 'New locker PIN' });
            const input = second(wrapper)[0]!;
            const label = wrapper.findAll('label')[1]!;
            expect(label.attributes('for')).toBe(input.attributes('id'));
            expect(input.attributes('id')).not.toBe(first(wrapper)[0]!.attributes('id'));
            expect(input.attributes('aria-label')).toBeUndefined();
            expect(wrapper.find('[role="group"]').exists()).toBe(false);
        });

        it.each(VARIANTS)('follows `masked` and `length` (%s)', async (variant) => {
            const { wrapper } = await mountPin({ variant, masked: false, length: 6 });
            expect(wrapper.get(REPEAT).findAll('[data-slot="input"]')).toHaveLength(6);
            expect(second(wrapper).every((i) => i.attributes('type') === 'text')).toBe(true);
        });
    });

    describe('3. until the first row is whole', () => {
        it.each(VARIANTS)(
            'draws the second row disabled and takes no input (%s)',
            async (variant) => {
                const { wrapper, heard } = await mountPin({ variant, modelValue: '12' });
                for (const input of second(wrapper)) {
                    expect(input.attributes('disabled')).toBeDefined();
                }
                if (variant === 'single') {
                    for (const box of wrapper.get(REPEAT).findAll('[data-pin-box]')) {
                        expect(box.classes()).toContain('opacity-50');
                    }
                } else {
                    expect(second(wrapper)[0]!.classes()).toContain('disabled:opacity-50');
                }
                // A browser sends a disabled input nothing; a paste dispatched at it is refused too.
                const event = new Event('paste', { bubbles: true, cancelable: true });
                Object.assign(event, { clipboardData: { getData: () => '1234' } });
                second(wrapper)[0]!.element.dispatchEvent(event);
                await flushPromises();
                expect(shown(second(wrapper))).toBe('');
                expect(heard.completes).toEqual([]);
                expect(heard.mismatches).toBe(0);
            },
        );

        it.each(VARIANTS)(
            'moves the focus to the second row once the first is typed whole (%s)',
            async (variant) => {
                const { wrapper, heard } = await mountPin({ variant });
                await typeInto(() => first(wrapper), variant, '4821');
                expect(heard.updates.at(-1)).toBe('4821');
                expect(second(wrapper).every((i) => i.attributes('disabled') === undefined)).toBe(
                    true,
                );
                expect(focused()).toBe(second(wrapper)[0]!.element);
            },
        );

        it.each(VARIANTS)(
            'moves the focus to the second row after a paste fills the first (%s)',
            async (variant) => {
                const { wrapper } = await mountPin({ variant });
                await pasteInto(first(wrapper)[0]!, '48 21');
                expect(focused()).toBe(second(wrapper)[0]!.element);
            },
        );
    });

    describe('4. a match', () => {
        it.each(VARIANTS)(
            'fires complete only when both rows hold the same code (%s)',
            async (variant) => {
                const { wrapper, heard } = await mountPin({ variant });
                await typeInto(() => first(wrapper), variant, '4821');
                expect(heard.completes).toEqual([]);
                await typeInto(() => second(wrapper), variant, '482');
                expect(heard.completes).toEqual([]);
                expect(matchLine(wrapper).text()).toBe('');
                await typeInto(() => second(wrapper), variant, '1');
                expect(heard.completes).toEqual(['4821']);
                expect(heard.mismatches).toBe(0);
            },
        );

        it.each(VARIANTS)(
            'says the codes match in a polite line with a tick (%s)',
            async (variant) => {
                const { wrapper } = await mountPin({ variant });
                await typeInto(() => first(wrapper), variant, '4821');
                const line = matchLine(wrapper);
                // The live region is on the page before it speaks, empty.
                expect(line.attributes('aria-live')).toBe('polite');
                expect(line.text()).toBe('');
                await pasteInto(second(wrapper)[0]!, '4821');
                expect(line.text()).toBe('The PINs match');
                expect(line.find('svg').attributes('aria-hidden')).toBe('true');
                expect(line.classes()).toContain('text-success-on-wash');
                expect(mismatchLine(wrapper).exists()).toBe(false);
            },
        );

        it('does not fire complete again for a digit retyped as it was', async () => {
            const { wrapper, heard } = await mountPin();
            await typeInto(() => first(wrapper), 'boxes', '4821');
            await typeInto(() => second(wrapper), 'boxes', '4821');
            await second(wrapper)[3]!.setValue('1');
            await flushPromises();
            expect(heard.completes).toEqual(['4821']);
        });
    });

    describe('5. a mismatch', () => {
        it.each(VARIANTS)(
            'clears the second row, marks it invalid and returns the focus (%s)',
            async (variant) => {
                const { wrapper, heard } = await mountPin({ variant });
                await typeInto(() => first(wrapper), variant, '4821');
                await typeInto(() => second(wrapper), variant, '4812');
                expect(heard.mismatches).toBe(1);
                expect(heard.completes).toEqual([]);
                expect(shown(second(wrapper))).toBe('');
                expect(
                    wrapper
                        .get(REPEAT)
                        .findAll('[data-pin-box]')
                        .map((b) => b.text())
                        .join(''),
                ).toBe('');
                expect(focused()).toBe(second(wrapper)[0]!.element);
                for (const input of second(wrapper)) {
                    expect(input.attributes('aria-invalid')).toBe('true');
                }
                const edged = wrapper.get(REPEAT).find('[data-slot="input"]');
                expect(edged.attributes('aria-invalid')).toBe('true');
                expect(edged.classes()).toEqual(
                    expect.arrayContaining([
                        'aria-invalid:border-destructive',
                        'aria-invalid:ring-3',
                        'aria-invalid:ring-destructive/20',
                    ]),
                );
                const message = mismatchLine(wrapper);
                expect(message.text()).toBe('The PINs do not match. Enter the PIN again.');
                expect(message.attributes('role')).toBe('alert');
                expect(message.classes()).toContain('text-destructive');
                expect(matchLine(wrapper).text()).toBe('');
                // The first row and the model are as they were.
                expect(heard.updates.at(-1)).toBe('4821');
            },
        );

        it.each(VARIANTS)('takes a pasted wrong code as a mismatch too (%s)', async (variant) => {
            const { wrapper, heard } = await mountPin({ variant, modelValue: '4821' });
            await pasteInto(second(wrapper)[0]!, '1111');
            expect(heard.mismatches).toBe(1);
            expect(shown(second(wrapper))).toBe('');
        });

        it.each(VARIANTS)(
            'clears the invalid state and the message on the first keystroke (%s)',
            async (variant) => {
                const { wrapper } = await mountPin({ variant, modelValue: '4821' });
                await pasteInto(second(wrapper)[0]!, '1111');
                await typeInto(() => second(wrapper), variant, '4');
                expect(mismatchLine(wrapper).exists()).toBe(false);
                expect(second(wrapper)[0]!.attributes('aria-invalid')).toBeUndefined();
                expect(shown(second(wrapper))).toBe('4');
            },
        );

        it.each(VARIANTS)(
            'clears them on a Backspace into the empty row as well (%s)',
            async (variant) => {
                const { wrapper } = await mountPin({ variant, modelValue: '4821' });
                await pasteInto(second(wrapper)[0]!, '1111');
                await second(wrapper)[0]!.trigger('keydown', { key: 'Backspace' });
                await flushPromises();
                expect(mismatchLine(wrapper).exists()).toBe(false);
            },
        );

        it.each(VARIANTS)('never makes two announcements of one mismatch (%s)', async (variant) => {
            const { wrapper, heard } = await mountPin({ variant, modelValue: '4821' });
            await pasteInto(second(wrapper)[0]!, '1111');
            const alerts = () =>
                document.querySelectorAll('[role="alert"], [aria-live="assertive"]');
            expect(alerts()).toHaveLength(1);
            const alert = alerts()[0]!;
            // The polite line says nothing, and the box the focus returns to is not described by
            // the message, which would read it a second time as the focus lands.
            expect(matchLine(wrapper).text()).toBe('');
            expect(second(wrapper)[0]!.attributes('aria-describedby')).toBeUndefined();
            // A render that is not a new mismatch leaves the same node standing: not inserted again.
            await wrapper.setProps({ label: 'New locker PIN' });
            await flushPromises();
            expect(alerts()).toHaveLength(1);
            expect(alerts()[0]).toBe(alert);
            expect(heard.mismatches).toBe(1);
        });

        it('announces a second mismatch after a keystroke cleared the first', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '4821' });
            await pasteInto(second(wrapper)[0]!, '1111');
            const firstAlert = mismatchLine(wrapper).element;
            await typeInto(() => second(wrapper), 'boxes', '2222');
            expect(heard.mismatches).toBe(2);
            expect(mismatchLine(wrapper).element).not.toBe(firstAlert);
        });
    });

    describe('Backspace and the arrows in the second row', () => {
        it('walks back across the boxes and takes their digits out', async () => {
            const { wrapper } = await mountPin({ modelValue: '4821' });
            await typeInto(() => second(wrapper), 'boxes', '48');
            expect(focused()).toBe(second(wrapper)[2]!.element);
            const event = new KeyboardEvent('keydown', {
                key: 'Backspace',
                bubbles: true,
                cancelable: true,
            });
            second(wrapper)[2]!.element.dispatchEvent(event);
            await flushPromises();
            expect(event.defaultPrevented).toBe(true);
            expect(focused()).toBe(second(wrapper)[1]!.element);
            await second(wrapper)[1]!.setValue('');
            await flushPromises();
            expect(shown(second(wrapper))).toBe('4');
            expect(focused()).toBe(second(wrapper)[1]!.element);
            await second(wrapper)[1]!.trigger('keydown', { key: 'ArrowLeft' });
            await flushPromises();
            expect(focused()).toBe(second(wrapper)[0]!.element);
        });

        it('takes the last digit out of the second one input', async () => {
            const { wrapper } = await mountPin({ variant: 'single', modelValue: '4821' });
            await typeInto(() => second(wrapper), 'single', '482');
            const input = second(wrapper)[0]!.element;
            input.value = '48';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await flushPromises();
            expect(
                wrapper
                    .get(REPEAT)
                    .findAll('[data-pin-box]')
                    .map((b) => b.text()),
            ).toEqual(['•', '•', '', '']);
        });

        it.each(VARIANTS)('refuses a letter in the second row (%s)', async (variant) => {
            const { wrapper } = await mountPin({ variant, modelValue: '4821' });
            const input = second(wrapper)[0]!.element;
            input.value = 'a';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await flushPromises();
            expect(input.value).toBe('');
        });
    });

    describe('6. the model', () => {
        it.each(VARIANTS)(
            'stays the first row: the second emits no update (%s)',
            async (variant) => {
                const { wrapper, heard } = await mountPin({ variant });
                await typeInto(() => first(wrapper), variant, '4821');
                const before = [...heard.updates];
                await typeInto(() => second(wrapper), variant, '4821');
                expect(heard.updates).toEqual(before);
            },
        );

        it.each(VARIANTS)(
            'clears the second row when the first is edited (%s)',
            async (variant) => {
                const { wrapper } = await mountPin({ variant, modelValue: '4821' });
                await typeInto(() => second(wrapper), variant, '48');
                if (variant === 'boxes') {
                    await first(wrapper)[3]!.setValue('7');
                } else {
                    const input = first(wrapper)[0]!.element;
                    input.value = '482';
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                }
                await flushPromises();
                expect(shown(second(wrapper))).toBe('');
                expect(
                    wrapper
                        .get(REPEAT)
                        .findAll('[data-pin-box]')
                        .map((b) => b.text())
                        .join(''),
                ).toBe('');
            },
        );

        it('takes the match line away when the first row is edited after a match', async () => {
            const { wrapper } = await mountPin({ modelValue: '4821' });
            await pasteInto(second(wrapper)[0]!, '4821');
            expect(matchLine(wrapper).text()).toBe('The PINs match');
            await first(wrapper)[3]!.setValue('');
            await flushPromises();
            expect(matchLine(wrapper).text()).toBe('');
            expect(second(wrapper)[0]!.attributes('disabled')).toBeDefined();
        });

        it('takes the mismatch message away when the first row is edited', async () => {
            const { wrapper } = await mountPin({ modelValue: '4821' });
            await pasteInto(second(wrapper)[0]!, '1111');
            await first(wrapper)[3]!.setValue('7');
            await flushPromises();
            expect(mismatchLine(wrapper).exists()).toBe(false);
            expect(second(wrapper)[0]!.attributes('aria-invalid')).toBeUndefined();
        });

        it.each(VARIANTS)(
            'clears the second row for a value set from outside, and completes nothing (%s)',
            async (variant) => {
                const { wrapper, heard } = await mountPin({ variant, modelValue: '4821' });
                await typeInto(() => second(wrapper), variant, '48');
                await wrapper.setProps({ modelValue: '7777' });
                await flushPromises();
                expect(shown(second(wrapper))).toBe('');
                expect(heard.completes).toEqual([]);
                await wrapper.setProps({ modelValue: '4821' });
                await flushPromises();
                expect(heard.completes).toEqual([]);
                expect(matchLine(wrapper).text()).toBe('');
            },
        );
    });

    describe('7. with the other props', () => {
        it('draws the readout alone when it is not interactive', async () => {
            const { wrapper } = await mountPin({ interactive: false, modelValue: '48' });
            expect(wrapper.find(REPEAT).exists()).toBe(false);
            expect(wrapper.find('[data-pin-readout]').exists()).toBe(true);
            expect(wrapper.findAll('[role="group"]')).toHaveLength(1);
        });

        it.each(VARIANTS)('disables both rows (%s)', async (variant) => {
            const { wrapper } = await mountPin({ variant, modelValue: '4821', disabled: true });
            for (const input of [...first(wrapper), ...second(wrapper)]) {
                expect(input.attributes('disabled')).toBeDefined();
            }
        });

        it('disables both rows inside a disabled form field, and names the second by its label', async () => {
            const wrapper = mount(
                defineComponent({
                    setup: () => () =>
                        h(
                            FormField,
                            { label: 'New locker PIN', disabled: true },
                            {
                                default: () =>
                                    h(PinField, { modelValue: '4821', length: 4, confirm: true }),
                            },
                        ),
                }),
                { attachTo: document.body },
            );
            mounted.push(wrapper);
            await settle();
            const inputs = wrapper.findAll('input');
            expect(inputs).toHaveLength(8);
            expect(inputs.every((i) => i.attributes('disabled') !== undefined)).toBe(true);
            const groups = wrapper.findAll('[role="group"]');
            const repeatLabel = wrapper.get(`${REPEAT} label`);
            expect(groups[1]!.attributes('aria-labelledby')).toBe(repeatLabel.attributes('id'));
            expect(repeatLabel.text()).toBe('Repeat the PIN');
        });

        it.each(VARIANTS)(
            'keeps every input of the second row at autocomplete off (%s)',
            async (variant) => {
                const { wrapper } = await mountPin({ variant, autocomplete: 'new-password' });
                expect(first(wrapper)[0]!.attributes('autocomplete')).toBe('new-password');
                for (const input of second(wrapper)) {
                    expect(input.attributes('autocomplete')).toBe('off');
                }
                if (variant === 'boxes') {
                    expect(second(wrapper)[0]!.attributes('maxlength')).toBe('1');
                } else {
                    expect(second(wrapper)[0]!.attributes('maxlength')).toBe('4');
                }
            },
        );

        it.each(VARIANTS)('focuses the first row on mount, as before (%s)', async (variant) => {
            const { wrapper } = await mountPin({ variant, autofocus: true });
            await flushPromises();
            expect(focused()).toBe(first(wrapper)[0]!.element);
        });
    });

    describe('8. what it says', () => {
        it('takes the three phrases from `labels`, member by member', async () => {
            const { wrapper } = await mountPin({
                modelValue: '4821',
                labels: {
                    pinFieldRepeat: 'Type it once more',
                    pinFieldMatch: 'Both the same',
                    pinFieldMismatch: undefined,
                },
            });
            expect(wrapper.get(`${REPEAT} label`).text()).toBe('Type it once more');
            await pasteInto(second(wrapper)[0]!, '1111');
            expect(mismatchLine(wrapper).text()).toBe(
                'The PINs do not match. Enter the PIN again.',
            );
            await pasteInto(second(wrapper)[0]!, '4821');
            expect(matchLine(wrapper).text()).toBe('Both the same');
        });

        it('takes them from a provider above it', async () => {
            const host = defineComponent({
                setup() {
                    provideUiLabels({
                        pinFieldRepeat: 'PIN wiederholen',
                        pinFieldMatch: 'Die PINs stimmen überein',
                    });
                    return () => h(PinField, { modelValue: '4821', length: 4, confirm: true });
                },
            });
            const wrapper = mount(host, { attachTo: document.body });
            mounted.push(wrapper);
            await settle();
            expect(wrapper.get(`${REPEAT} label`).text()).toBe('PIN wiederholen');
            await wrapper.get(`${REPEAT} input`).trigger('paste', {
                clipboardData: { getData: () => '4821' },
            });
            await flushPromises();
            expect(wrapper.get('[data-slot="pin-field-match"]').text()).toBe(
                'Die PINs stimmen überein',
            );
        });
    });

    describe('the order of the handlers', () => {
        it("runs a consumer's input listener on the one input before its own, and not on the second row", async () => {
            const consumer: string[] = [];
            const { wrapper, heard } = await mountPin(
                { variant: 'single' },
                {
                    onInput: () => {
                        consumer.push('input');
                        heard.order.push('consumer');
                    },
                },
            );
            const input = first(wrapper)[0]!.element;
            input.value = '4';
            input.dispatchEvent(new Event('input', { bubbles: true }));
            await flushPromises();
            expect(heard.order).toEqual(['consumer', 'model']);
            await typeInto(() => first(wrapper), 'single', '821');
            const heardBefore = consumer.length;
            await typeInto(() => second(wrapper), 'single', '48');
            expect(consumer).toHaveLength(heardBefore);
        });

        it("keeps a consumer's listener on the first group, which the second row is outside", async () => {
            const consumer: string[] = [];
            const { wrapper } = await mountPin(
                { modelValue: '4821' },
                { onInput: () => consumer.push('input') },
            );
            await typeInto(() => second(wrapper), 'boxes', '48');
            expect(consumer).toEqual([]);
            await first(wrapper)[3]!.setValue('7');
            expect(consumer).toEqual(['input']);
        });
    });
});
