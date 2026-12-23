import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import * as barrel from '../../index';
import { FormField } from '../form-field';
import PinField from './PinField.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/**
 * A synthetic event dispatched in the same tick as the render is dropped (Vue ignores an event
 * stamped no later than its listener's attach time), so every mount waits a moment of real time.
 */
const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

interface Heard {
    updates: string[];
    completes: string[];
}

/** Mounted to the document (focus needs it), with v-model wired back and the events recorded. */
async function mountPin(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const heard: Heard = { updates: [], completes: [] };
    const held: { wrapper?: VueWrapper } = {};
    const wrapper: VueWrapper = mount(PinField, {
        props: {
            modelValue: '',
            ...props,
            'onUpdate:modelValue': (value: string) => {
                heard.updates.push(value);
                void held.wrapper?.setProps({ modelValue: value });
            },
            onComplete: (value: string) => heard.completes.push(value),
        },
        attrs,
        attachTo: document.body,
    });
    held.wrapper = wrapper;
    mounted.push(wrapper);
    await settle();
    return { wrapper, heard };
}

const boxes = (wrapper: VueWrapper) => wrapper.findAll('input');
const values = (wrapper: VueWrapper) => boxes(wrapper).map((box) => box.element.value);
const active = (wrapper: VueWrapper) =>
    boxes(wrapper).findIndex((box) => box.element === document.activeElement);

async function type(wrapper: VueWrapper, index: number, text: string) {
    await boxes(wrapper)[index]!.setValue(text);
    await flushPromises();
}

async function paste(wrapper: VueWrapper, index: number, text: string) {
    await boxes(wrapper)[index]!.trigger('paste', { clipboardData: { getData: () => text } });
    await flushPromises();
}

async function key(wrapper: VueWrapper, index: number, name: string) {
    await boxes(wrapper)[index]!.trigger('keydown', { key: name });
    await flushPromises();
}

describe('PinField', () => {
    describe('the boxes you type into', () => {
        it('shows one box per digit and moves on as each is typed', async () => {
            const { wrapper, heard } = await mountPin();
            expect(boxes(wrapper)).toHaveLength(6);

            await type(wrapper, 0, '4');
            expect(heard.updates).toEqual(['4']);
            expect(active(wrapper)).toBe(1);

            await type(wrapper, 1, '2');
            expect(heard.updates).toEqual(['4', '42']);
            expect(values(wrapper).join('')).toBe('42');
            expect(active(wrapper)).toBe(2);
        });

        it('sizes itself to `length`', async () => {
            const { wrapper } = await mountPin({ length: 4 });
            expect(boxes(wrapper)).toHaveLength(4);
            await wrapper.setProps({ length: 8 });
            expect(boxes(wrapper)).toHaveLength(8);
        });

        it('stays on the last box when the last digit is typed', async () => {
            const { wrapper } = await mountPin({ length: 3, modelValue: '12' });
            await type(wrapper, 2, '3');
            expect(active(wrapper)).toBe(2);
        });

        it('walks back a box on backspace from an empty one', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '12' });
            boxes(wrapper)[2]!.element.focus();
            await key(wrapper, 2, 'Backspace');
            expect(active(wrapper)).toBe(1);
            // It only walks: the digit in the box it arrives at is the next backspace's to take.
            expect(heard.updates).toEqual([]);
            expect(values(wrapper).join('')).toBe('12');
        });

        it('keeps the browser from also deleting in the box it walks back to', async () => {
            const { wrapper } = await mountPin({ modelValue: '12' });
            const event = new KeyboardEvent('keydown', {
                key: 'Backspace',
                bubbles: true,
                cancelable: true,
            });
            boxes(wrapper)[2]!.element.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(true);
            // A filled box is left to the browser, whose deletion the input event then reports.
            const inFilled = new KeyboardEvent('keydown', {
                key: 'Backspace',
                bubbles: true,
                cancelable: true,
            });
            boxes(wrapper)[1]!.element.dispatchEvent(inFilled);
            expect(inFilled.defaultPrevented).toBe(false);
        });

        it('takes the digit out of a box on backspace in a filled one', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '123' });
            await type(wrapper, 1, '');
            expect(heard.updates).toEqual(['13']);
            expect(values(wrapper).join('')).toBe('13');
        });

        it('replaces the digit of a filled box', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '123' });
            await type(wrapper, 1, '9');
            expect(heard.updates).toEqual(['193']);
        });

        it('spreads a pasted code across the boxes and stops at the last', async () => {
            const { wrapper, heard } = await mountPin({ length: 6 });
            await paste(wrapper, 0, '123456789');
            expect(heard.updates).toEqual(['123456']);
            expect(values(wrapper)).toEqual(['1', '2', '3', '4', '5', '6']);
            expect(active(wrapper)).toBe(5);
        });

        it('spreads a short paste from the box it lands in and focuses the next empty one', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '12' });
            await paste(wrapper, 2, '345');
            expect(heard.updates).toEqual(['12345']);
            expect(active(wrapper)).toBe(5);
        });

        it('keeps the digits after a paste in the middle of a whole code', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '123456' });
            await paste(wrapper, 1, '99');
            expect(heard.updates).toEqual(['199456']);
            expect(active(wrapper)).toBe(3);
        });

        it('lands a paste beyond the first empty box in the first empty box', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '1' });
            await paste(wrapper, 4, '99');
            expect(heard.updates).toEqual(['199']);
            expect(active(wrapper)).toBe(3);
        });

        it('does nothing for a paste with no digit in it, even over a value it would tidy', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '12ab' });
            await paste(wrapper, 2, 'xyz');
            expect(heard.updates).toEqual([]);
        });

        it('selects a box’s digit as it takes the focus, so the next digit replaces it', async () => {
            const { wrapper } = await mountPin({ modelValue: '123' });
            boxes(wrapper)[1]!.element.focus();
            const box = boxes(wrapper)[1]!.element;
            expect([box.selectionStart, box.selectionEnd]).toEqual([0, 1]);
        });

        it('takes only the digits of what is pasted', async () => {
            const { wrapper, heard } = await mountPin();
            await paste(wrapper, 0, '12 34-56');
            expect(heard.updates).toEqual(['123456']);
        });

        it('treats several characters arriving in one box as a paste', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '987654' });
            await type(wrapper, 1, '12');
            // From the box it landed in, over the digits that were there, six boxes and no more.
            expect(heard.updates).toEqual(['912654']);
        });

        it('ignores anything that is not a digit', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '12' });
            await type(wrapper, 2, 'a');
            await type(wrapper, 2, '-');
            await paste(wrapper, 2, 'abc');
            expect(heard.updates).toEqual([]);
            // The letter is not left standing in the box, either.
            expect(boxes(wrapper)[2]!.element.value).toBe('');
        });

        it('does not take a letter typed over a filled box for a deletion', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '123' });
            await type(wrapper, 1, 'x');
            expect(heard.updates).toEqual([]);
            expect(boxes(wrapper)[1]!.element.value).toBe('2');
        });

        it('lands a digit typed beyond the first empty box in the first empty box', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '1' });
            await type(wrapper, 4, '9');
            expect(heard.updates).toEqual(['19']);
            expect(values(wrapper).join('')).toBe('19');
            expect(active(wrapper)).toBe(2);
        });

        it('moves between boxes with the arrow keys', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '123' });
            boxes(wrapper)[1]!.element.focus();
            await key(wrapper, 1, 'ArrowRight');
            expect(active(wrapper)).toBe(2);
            await key(wrapper, 2, 'ArrowLeft');
            await key(wrapper, 1, 'ArrowLeft');
            expect(active(wrapper)).toBe(0);
            await key(wrapper, 0, 'ArrowLeft');
            expect(active(wrapper)).toBe(0);
            expect(heard.updates).toEqual([]);
        });

        it('holds one tab stop, on the first empty box, so Tab leaves the field', async () => {
            const { wrapper } = await mountPin({ modelValue: '12' });
            expect(boxes(wrapper).map((box) => box.element.tabIndex)).toEqual([
                -1, -1, 0, -1, -1, -1,
            ]);
            await wrapper.setProps({ modelValue: '123456' });
            expect(boxes(wrapper).map((box) => box.element.tabIndex)).toEqual([
                -1, -1, -1, -1, -1, 0,
            ]);
        });

        it('masks by default and shows the digits when asked not to', async () => {
            const { wrapper } = await mountPin({ modelValue: '12' });
            expect(boxes(wrapper).every((box) => box.attributes('type') === 'password')).toBe(true);
            await wrapper.setProps({ masked: false });
            expect(boxes(wrapper).every((box) => box.attributes('type') === 'text')).toBe(true);
            expect(boxes(wrapper).every((box) => box.attributes('inputmode') === 'numeric')).toBe(
                true,
            );
        });

        it('focuses the first empty box on mount when asked to', async () => {
            const { wrapper } = await mountPin({ autofocus: true, modelValue: '12' });
            expect(active(wrapper)).toBe(2);
        });

        it('takes no focus on mount unless asked to', async () => {
            const { wrapper } = await mountPin();
            expect(boxes(wrapper)).toHaveLength(6);
            expect(active(wrapper)).toBe(-1);
        });
    });

    describe('complete', () => {
        it('emits once, and only for what a person typed', async () => {
            const { wrapper, heard } = await mountPin({ length: 4 });

            // The model arriving from outside as a whole code is not a person completing one.
            await wrapper.setProps({ modelValue: '1234' });
            await flushPromises();
            expect(heard.completes).toEqual([]);

            // The same code typed is.
            await wrapper.setProps({ modelValue: '' });
            for (const [index, digit] of ['1', '2', '3', '4'].entries()) {
                await type(wrapper, index, digit);
            }
            expect(heard.completes).toEqual(['1234']);
            expect(heard.updates).toEqual(['1', '12', '123', '1234']);
        });

        it('does not emit while the code is short', async () => {
            const { wrapper, heard } = await mountPin({ length: 4 });
            await type(wrapper, 0, '1');
            await type(wrapper, 1, '2');
            await type(wrapper, 2, '3');
            expect(heard.completes).toEqual([]);
        });

        it('emits for a paste that fills every box', async () => {
            const { wrapper, heard } = await mountPin({ length: 4 });
            await paste(wrapper, 0, '9876');
            expect(heard.completes).toEqual(['9876']);
        });

        it('emits again for a changed digit of a code that was already whole', async () => {
            const { wrapper, heard } = await mountPin({ length: 3, modelValue: '123' });
            await type(wrapper, 2, '4');
            expect(heard.completes).toEqual(['124']);
        });

        it('emits nothing when a typed digit leaves the model as it was', async () => {
            const { wrapper, heard } = await mountPin({ length: 3, modelValue: '123' });
            await type(wrapper, 2, '3');
            expect(heard.updates).toEqual([]);
            expect(heard.completes).toEqual([]);
        });
    });

    describe('the boxes that only reflect', () => {
        it('draws one box per digit, filled to the value, and takes no input', async () => {
            const { wrapper } = await mountPin({
                interactive: false,
                modelValue: '123',
                length: 5,
            });
            expect(boxes(wrapper)).toHaveLength(0);
            const drawn = wrapper.findAll('[data-pin-box]');
            expect(drawn).toHaveLength(5);
            expect(drawn.map((box) => box.text())).toEqual(['•', '•', '•', '', '']);
        });

        it('shows the digits when it is not masked', async () => {
            const { wrapper } = await mountPin({
                interactive: false,
                masked: false,
                modelValue: '123',
                length: 4,
            });
            expect(wrapper.findAll('[data-pin-box]').map((box) => box.text())).toEqual([
                '1',
                '2',
                '3',
                '',
            ]);
        });

        it('follows the value it is given', async () => {
            const { wrapper } = await mountPin({ interactive: false, modelValue: '1', length: 3 });
            await wrapper.setProps({ modelValue: '12' });
            expect(wrapper.findAll('[data-pin-box]').map((box) => box.text())).toEqual([
                '•',
                '•',
                '',
            ]);
        });

        it('draws the readout in the foreground ink, which a muted ground can carry as text', async () => {
            const { wrapper } = await mountPin({ interactive: false, modelValue: '1', length: 2 });
            const box = wrapper.get('[data-pin-box]');
            expect(box.classes()).toContain('bg-muted');
            expect(box.classes()).toContain('text-foreground');
            expect(box.classes()).not.toContain('text-muted-foreground');
        });

        it('emits nothing at all when it is not interactive', async () => {
            const { wrapper, heard } = await mountPin({ interactive: false, length: 3 });
            expect(wrapper.findAll('[data-pin-box]')).toHaveLength(3);
            await wrapper.setProps({ modelValue: '123' });
            await wrapper.setProps({ modelValue: '' });
            for (const event of ['click', 'keydown', 'paste', 'input', 'focus']) {
                await wrapper.trigger(event, {
                    key: 'Backspace',
                    clipboardData: { getData: () => '1' },
                });
                for (const box of wrapper.findAll('[data-pin-box]')) {
                    await box.trigger(event, { key: '1', clipboardData: { getData: () => '123' } });
                }
            }
            await flushPromises();
            expect(heard.updates).toEqual([]);
            expect(heard.completes).toEqual([]);
        });

        it('does not take a tab stop, and hides its boxes from a screen reader', async () => {
            const { wrapper } = await mountPin({ interactive: false, modelValue: '12' });
            expect(wrapper.findAll('[data-pin-box]')).toHaveLength(6);
            for (const box of wrapper.findAll('[data-pin-box]')) {
                expect(box.attributes('tabindex')).toBeUndefined();
                expect(box.attributes('aria-hidden')).toBe('true');
            }
        });

        it('says how many digits there are instead of reading out bullets', async () => {
            const { wrapper } = await mountPin({
                interactive: false,
                modelValue: '123',
                length: 6,
            });
            expect(wrapper.get('[role="group"]').text()).toContain('Digits entered: 3 of 6');
        });

        it('says the digits themselves when it is not masked', async () => {
            const { wrapper } = await mountPin({
                interactive: false,
                masked: false,
                modelValue: '123',
                length: 6,
            });
            expect(wrapper.get('[data-pin-readout]').text()).toBe('123');
        });
    });

    describe('while disabled', () => {
        it('takes no input while disabled', async () => {
            const { wrapper, heard } = await mountPin({ disabled: true, modelValue: '12' });
            expect(boxes(wrapper).every((box) => box.element.disabled)).toBe(true);

            // A disabled control gets no events from a person; one dispatched by hand does reach
            // the handlers, and they must refuse it too.
            const first = boxes(wrapper)[0]!.element;
            first.value = '9';
            first.dispatchEvent(new Event('input', { bubbles: true }));
            const pasteEvent = new Event('paste', { bubbles: true, cancelable: true });
            Object.assign(pasteEvent, { clipboardData: { getData: () => '987654' } });
            first.dispatchEvent(pasteEvent);
            await flushPromises();
            expect(heard.updates).toEqual([]);
            expect(heard.completes).toEqual([]);
        });

        it('does not tidy a stored value on a keystroke while disabled', async () => {
            // `abc` draws as nothing, so Backspace in box 0 WOULD emit `''` were the field enabled:
            // the guard is the only thing between the keystroke and the event.
            const { wrapper, heard } = await mountPin({ disabled: true, modelValue: 'abc' });
            const event = new KeyboardEvent('keydown', {
                key: 'Backspace',
                bubbles: true,
                cancelable: true,
            });
            boxes(wrapper)[0]!.element.dispatchEvent(event);
            await flushPromises();
            expect(heard.updates).toEqual([]);
            expect(event.defaultPrevented).toBe(false);
        });

        it('would have tidied that stored value had it been enabled', async () => {
            // The premise of the test above: the same keystroke does emit when not disabled.
            const { wrapper, heard } = await mountPin({ modelValue: 'abc' });
            boxes(wrapper)[0]!.element.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }),
            );
            await flushPromises();
            expect(heard.updates).toEqual(['']);
        });

        it('dims its boxes while disabled', async () => {
            const { wrapper } = await mountPin({ disabled: true });
            expect(boxes(wrapper)[0]!.classes()).toContain('disabled:opacity-50');
        });

        it('does not take the focus on mount', async () => {
            const { wrapper } = await mountPin({ disabled: true, autofocus: true });
            expect(boxes(wrapper)).toHaveLength(6);
            expect(active(wrapper)).toBe(-1);
        });
    });

    describe('a value it would not itself have produced', () => {
        it('shows only as many digits as it has boxes, and says nothing until someone edits', async () => {
            const { wrapper, heard } = await mountPin({ length: 4, modelValue: '123456' });
            expect(values(wrapper)).toEqual(['1', '2', '3', '4']);
            expect(heard.updates).toEqual([]);
        });

        it('lets a person take a too-long value down, digit by digit, to nothing', async () => {
            const { wrapper, heard } = await mountPin({ length: 3, modelValue: '12345' });
            await type(wrapper, 2, '');
            expect(heard.updates).toEqual(['12']);
            await type(wrapper, 1, '');
            await type(wrapper, 0, '');
            expect(heard.updates).toEqual(['12', '1', '']);
        });

        it('lets a person confirm the shown digits and so drop the ones that are not drawn', async () => {
            const { wrapper, heard } = await mountPin({ length: 3, modelValue: '12345' });
            await type(wrapper, 2, '3');
            expect(heard.updates).toEqual(['123']);
        });

        it('lets a person replace a too-long value with a pasted one', async () => {
            const { wrapper, heard } = await mountPin({ length: 3, modelValue: '12345' });
            await paste(wrapper, 0, '987');
            expect(heard.updates).toEqual(['987']);
        });

        it('continues a too-short value from where it stops', async () => {
            const { wrapper, heard } = await mountPin({ length: 4, modelValue: '12' });
            expect(values(wrapper)).toEqual(['1', '2', '', '']);
            await type(wrapper, 2, '3');
            await type(wrapper, 3, '4');
            expect(heard.updates).toEqual(['123', '1234']);
            expect(heard.completes).toEqual(['1234']);
        });

        it('draws the digits of a value with non-digits in it, and leaves the value alone', async () => {
            const { wrapper, heard } = await mountPin({ length: 6, modelValue: '12ab34' });
            expect(values(wrapper)).toEqual(['1', '2', '3', '4', '', '']);
            expect(heard.updates).toEqual([]);
        });

        it('lets a person correct a value with non-digits in it by typing on', async () => {
            const { wrapper, heard } = await mountPin({ length: 6, modelValue: '12ab34' });
            await type(wrapper, 4, '5');
            expect(heard.updates).toEqual(['12345']);
        });

        it('lets a person clear a value that holds no digit at all', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: 'abc' });
            expect(values(wrapper)).toEqual(['', '', '', '', '', '']);
            boxes(wrapper)[0]!.element.focus();
            await key(wrapper, 0, 'Backspace');
            expect(heard.updates).toEqual(['']);
        });

        it('lets a person clear it with the Delete key as well', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: 'abc' });
            await key(wrapper, 0, 'Delete');
            expect(heard.updates).toEqual(['']);
        });

        it('lets a person tidy a value with non-digits in it by backspacing from the empty box', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '12ab' });
            await key(wrapper, 2, 'Backspace');
            expect(heard.updates).toEqual(['12']);
        });

        it('does not rewrite a value that is already whole when backspace only walks back', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '12' });
            await key(wrapper, 2, 'Backspace');
            expect(heard.updates).toEqual([]);
        });

        it('treats an empty model as an empty field', async () => {
            const { wrapper, heard } = await mountPin({ modelValue: '' });
            expect(values(wrapper)).toEqual(['', '', '', '', '', '']);
            expect(heard.updates).toEqual([]);
        });

        it('treats a null model, as an API sends for a code not yet set, as an empty field', async () => {
            const { wrapper } = await mountPin({ modelValue: null });
            expect(values(wrapper)).toEqual(['', '', '', '', '', '']);
        });

        it('shows a value that arrives after mount', async () => {
            const { wrapper } = await mountPin({ length: 4 });
            await wrapper.setProps({ modelValue: '9876' });
            expect(values(wrapper)).toEqual(['9', '8', '7', '6']);
        });
    });

    describe('what the page reaches it by', () => {
        it('is exported from the root barrel, because it carries no optional peer', () => {
            expect(barrel.PinField).toBe(PinField);
        });

        it('carries the form-field and label slots, and one input slot on every box', async () => {
            const { wrapper } = await mountPin({ label: 'Access code' });
            expect(wrapper.attributes('data-slot')).toBe('form-field');
            expect(wrapper.get('label').attributes('data-slot')).toBe('label');
            expect(wrapper.findAll('[data-slot="input"]')).toHaveLength(6);
            expect(boxes(wrapper).every((box) => box.attributes('data-slot') === 'input')).toBe(
                true,
            );
        });

        it('carries the input slot on the boxes that only reflect, too', async () => {
            const { wrapper } = await mountPin({ interactive: false, length: 4 });
            expect(wrapper.findAll('[data-pin-box][data-slot="input"]')).toHaveLength(4);
        });

        it('puts class and style on the outer element and other attributes on the group', async () => {
            const { wrapper } = await mountPin(
                {},
                { class: 'mt-4', style: 'width: 20rem', 'data-testid': 'pin' },
            );
            expect(wrapper.classes()).toContain('mt-4');
            expect(wrapper.attributes('style')).toContain('width: 20rem');
            expect(wrapper.attributes('data-testid')).toBeUndefined();
            expect(wrapper.get('[role="group"]').attributes('data-testid')).toBe('pin');
        });
    });

    describe('what it says', () => {
        it('names the group after its label', async () => {
            const { wrapper } = await mountPin({ label: 'Access code' });
            const group = wrapper.get('[role="group"]');
            const label = wrapper.get('label');
            expect(group.attributes('aria-labelledby')).toBe(label.attributes('id'));
            expect(label.text()).toBe('Access code');
            expect(group.attributes('aria-label')).toBeUndefined();
        });

        it('names the group from the contract where there is no label', async () => {
            const { wrapper } = await mountPin();
            const group = wrapper.get('[role="group"]');
            expect(group.attributes('aria-label')).toBe('Security code');
            expect(group.attributes('aria-labelledby')).toBeUndefined();
        });

        it('names each box by its place, in the contract’s wording', async () => {
            const { wrapper } = await mountPin({ length: 4 });
            expect(boxes(wrapper).map((box) => box.attributes('aria-label'))).toEqual([
                'Digit 1 of 4',
                'Digit 2 of 4',
                'Digit 3 of 4',
                'Digit 4 of 4',
            ]);
        });

        it('lets `labels` replace the words member by member', async () => {
            const { wrapper } = await mountPin({
                length: 2,
                labels: { pinFieldDigit: 'Stelle {position}/{total}' },
            });
            expect(boxes(wrapper).map((box) => box.attributes('aria-label'))).toEqual([
                'Stelle 1/2',
                'Stelle 2/2',
            ]);
            expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe('Security code');
        });

        it('keeps the contract’s wording for a member `labels` names as undefined', async () => {
            const { wrapper } = await mountPin({
                length: 2,
                labels: { pinFieldDigit: undefined, pinFieldGroup: undefined },
            });
            expect(boxes(wrapper)[0]!.attributes('aria-label')).toBe('Digit 1 of 2');
            expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe('Security code');
        });

        it('takes its wording from a provider above it', async () => {
            const host = defineComponent({
                setup() {
                    provideUiLabels({
                        pinFieldGroup: 'Sicherheitscode',
                        pinFieldDigit: 'Ziffer {position} von {total}',
                    });
                    return () => h(PinField, { modelValue: '', length: 2 });
                },
            });
            const wrapper = mount(host, { attachTo: document.body });
            mounted.push(wrapper);
            expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe('Sicherheitscode');
            expect(wrapper.get('input').attributes('aria-label')).toBe('Ziffer 1 von 2');
        });

        it('takes the readout’s wording from the contract and from `labels`', async () => {
            const { wrapper } = await mountPin({
                interactive: false,
                modelValue: '12',
                length: 4,
                labels: { pinFieldFilled: '{filled}/{total}' },
            });
            expect(wrapper.get('[data-pin-readout]').text()).toBe('2/4');
        });
    });
});

describe('PinField, autocomplete and the single input', () => {
    const single = (wrapper: VueWrapper) => wrapper.get<HTMLInputElement>('input');
    const drawn = (wrapper: VueWrapper) =>
        wrapper.findAll('[data-pin-box]').map((box) => box.text());
    async function fill(wrapper: VueWrapper, value: string) {
        const input = single(wrapper).element;
        input.value = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await flushPromises();
    }

    it("keeps today's output without the new props", async () => {
        const { wrapper } = await mountPin();
        expect(boxes(wrapper)).toHaveLength(6);
        for (const box of boxes(wrapper)) {
            expect(box.attributes('autocomplete')).toBe('off');
            expect(box.attributes('maxlength')).toBe('1');
        }
        expect(wrapper.find('[role="group"]').exists()).toBe(true);
    });

    it('puts autocomplete on the first box', async () => {
        const { wrapper } = await mountPin({ autocomplete: 'one-time-code' });
        expect(boxes(wrapper).map((box) => box.attributes('autocomplete'))).toEqual([
            'one-time-code',
            'off',
            'off',
            'off',
            'off',
            'off',
        ]);
        expect(boxes(wrapper)[0]!.attributes('maxlength')).toBeUndefined();
        expect(boxes(wrapper)[1]!.attributes('maxlength')).toBe('1');
    });

    it('spreads a whole filled code from the first box', async () => {
        const { wrapper, heard } = await mountPin({ autocomplete: 'one-time-code' });
        await type(wrapper, 0, '482193');
        expect(values(wrapper)).toEqual(['4', '8', '2', '1', '9', '3']);
        expect(heard.updates).toEqual(['482193']);
        expect(heard.completes).toEqual(['482193']);
    });

    it('draws one input under the boxes in single mode', async () => {
        const { wrapper } = await mountPin({
            variant: 'single',
            length: 4,
            autocomplete: 'current-password',
        });
        const inputs = wrapper.findAll('input');
        expect(inputs).toHaveLength(1);
        expect(inputs[0]!.attributes('maxlength')).toBeUndefined();
        expect(inputs[0]!.attributes()).toMatchObject({
            inputmode: 'numeric',
            autocomplete: 'current-password',
            type: 'password',
            spellcheck: 'false',
        });
        const boxesDrawn = wrapper.findAll('[data-pin-box]');
        expect(boxesDrawn).toHaveLength(4);
        for (const box of boxesDrawn) {
            expect(box.attributes('aria-hidden')).toBe('true');
            expect(box.attributes('data-slot')).toBe('input');
        }
        // The input comes first, so the boxes can read its focus through `peer-`.
        const row = inputs[0]!.element.parentElement!;
        expect(row.firstElementChild).toBe(inputs[0]!.element);
        expect(wrapper.find('[role="group"]').exists()).toBe(false);
    });

    it('takes a whole code that arrives as input in single mode, and keeps maxlength with autocomplete off', async () => {
        const { wrapper } = await mountPin({
            variant: 'single',
            length: 6,
            autocomplete: 'one-time-code',
        });
        const input = wrapper.get<HTMLInputElement>('input');
        expect(input.attributes('maxlength')).toBeUndefined();
        await input.setValue('123 456');
        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['123456']);
        const off = await mountPin({ variant: 'single', length: 6 });
        expect(off.wrapper.get('input').attributes('maxlength')).toBe('6');
    });

    it('names the single input by its label', async () => {
        const { wrapper } = await mountPin({ variant: 'single', label: 'Bench lock PIN' });
        const label = wrapper.get('label');
        expect(label.attributes('for')).toBe(single(wrapper).attributes('id'));
        expect(single(wrapper).attributes('aria-label')).toBeUndefined();
    });

    it('names it pinFieldGroup without a label', async () => {
        const { wrapper } = await mountPin({ variant: 'single' });
        expect(single(wrapper).attributes('aria-label')).toBe('Security code');
    });

    it('lands attributes on the single input', async () => {
        const { wrapper } = await mountPin(
            { variant: 'single', label: 'Bench lock PIN' },
            { id: 'bench-lock', name: 'lock', 'aria-describedby': 'lock-hint', 'data-test': 'x' },
        );
        expect(single(wrapper).attributes()).toMatchObject({
            id: 'bench-lock',
            name: 'lock',
            'aria-describedby': 'lock-hint',
            'data-test': 'x',
        });
        expect(wrapper.get('label').attributes('for')).toBe('bench-lock');
    });

    it('draws the value in the boxes', async () => {
        const masked = await mountPin({ variant: 'single', length: 4, modelValue: '48' });
        expect(drawn(masked.wrapper)).toEqual(['•', '•', '', '']);
        const plain = await mountPin({
            variant: 'single',
            length: 4,
            modelValue: '48',
            masked: false,
        });
        expect(drawn(plain.wrapper)).toEqual(['4', '8', '', '']);
        expect(single(plain.wrapper).attributes('type')).toBe('text');
    });

    it('completes from an autofill', async () => {
        const { wrapper, heard } = await mountPin({ variant: 'single', length: 4 });
        await fill(wrapper, '4821');
        expect(heard.updates).toEqual(['4821']);
        expect(heard.completes).toEqual(['4821']);
    });

    it('takes the last digit on Backspace', async () => {
        const { wrapper, heard } = await mountPin({
            variant: 'single',
            length: 4,
            modelValue: '482',
        });
        await fill(wrapper, '48');
        expect(heard.updates).toEqual(['48']);
        expect(heard.completes).toEqual([]);
    });

    it('refuses a letter in single mode', async () => {
        const { wrapper, heard } = await mountPin({
            variant: 'single',
            length: 4,
            modelValue: '48',
        });
        await fill(wrapper, '48a');
        expect(heard.updates).toEqual([]);
        expect(single(wrapper).element.value).toBe('48');
        await fill(wrapper, '4-8-2');
        expect(heard.updates).toEqual(['482']);
        expect(single(wrapper).element.value).toBe('482');
    });

    it('does not complete for a value set from outside', async () => {
        const { wrapper, heard } = await mountPin({ variant: 'single', length: 4 });
        await wrapper.setProps({ modelValue: '4821' });
        await flushPromises();
        expect(single(wrapper).element.value).toBe('4821');
        expect(drawn(wrapper)).toEqual(['•', '•', '•', '•']);
        expect(heard.completes).toEqual([]);
    });

    it('keeps the caret at the end', async () => {
        const { wrapper } = await mountPin({ variant: 'single', length: 4, modelValue: '48' });
        const input = single(wrapper).element;
        input.focus();
        input.setSelectionRange(0, 0);
        await single(wrapper).trigger('focus');
        expect(input.selectionStart).toBe(2);
        await fill(wrapper, '482');
        expect(input.selectionStart).toBe(3);
    });

    it('puts the focus ring variants on the current box only', async () => {
        const { wrapper } = await mountPin({ variant: 'single', length: 4, modelValue: '48' });
        const ringed = wrapper
            .findAll('[data-pin-box]')
            .map((box) => box.classes().includes('peer-focus-visible:ring-2'));
        expect(ringed).toEqual([false, false, true, false]);
        expect(single(wrapper).classes()).toContain('peer');
        const whole = await mountPin({ variant: 'single', length: 4, modelValue: '4821' });
        expect(
            whole.wrapper
                .findAll('[data-pin-box]')
                .map((box) => box.classes().includes('peer-focus-visible:ring-2')),
        ).toEqual([false, false, false, true]);
    });

    it('ignores variant when not interactive', async () => {
        const { wrapper } = await mountPin({
            variant: 'single',
            interactive: false,
            modelValue: '12',
        });
        expect(wrapper.findAll('input')).toHaveLength(0);
        expect(wrapper.find('[role="group"]').exists()).toBe(true);
        expect(wrapper.find('[data-pin-readout]').exists()).toBe(true);
    });

    it('disables the single input and fades the boxes', async () => {
        const { wrapper, heard } = await mountPin({ variant: 'single', disabled: true });
        expect(single(wrapper).attributes('disabled')).toBeDefined();
        for (const box of wrapper.findAll('[data-pin-box]')) {
            expect(box.classes()).toContain('opacity-50');
        }
        await fill(wrapper, '12');
        expect(heard.updates).toEqual([]);
    });

    it('clears a stored value that draws as nothing on Backspace', async () => {
        const { wrapper, heard } = await mountPin({ variant: 'single', modelValue: 'abc' });
        await settle();
        await single(wrapper).trigger('keydown', { key: 'Backspace' });
        expect(heard.updates).toEqual(['']);
    });

    it('fits the row to its boxes and gives the input a 16px font', async () => {
        const { wrapper } = await mountPin({ variant: 'single' });
        // The row would stretch to its column, and the input lying over it with it.
        expect(single(wrapper).element.parentElement!.classList).toContain('w-fit');
        // Under 16px a phone zooms the page when the input takes the focus.
        expect(single(wrapper).classes()).toContain('text-base');
    });

    it('filters a paste to digits before it cuts it to length', async () => {
        const { wrapper, heard } = await mountPin({ variant: 'single' });
        const event = new Event('paste', { bubbles: true, cancelable: true });
        Object.assign(event, { clipboardData: { getData: () => '123 456' } });
        single(wrapper).element.dispatchEvent(event);
        await flushPromises();
        expect(event.defaultPrevented).toBe(true);
        expect(heard.updates).toEqual(['123456']);
        expect(heard.completes).toEqual(['123456']);
        expect(single(wrapper).element.value).toBe('123456');
    });

    it('appends a pasted code to the digits already typed', async () => {
        const { wrapper, heard } = await mountPin({
            variant: 'single',
            length: 4,
            modelValue: '4',
        });
        await single(wrapper).trigger('paste', { clipboardData: { getData: () => '8-21' } });
        await flushPromises();
        expect(heard.updates).toEqual(['4821']);
        expect(heard.completes).toEqual(['4821']);
    });

    it('replaces a whole code with a paste of at least the length', async () => {
        const { wrapper, heard } = await mountPin({
            variant: 'single',
            length: 4,
            modelValue: '1111',
        });
        await single(wrapper).trigger('paste', { clipboardData: { getData: () => '8-21 79' } });
        await flushPromises();
        expect(heard.updates).toEqual(['8217']);
        expect(heard.completes).toEqual(['8217']);
        expect(single(wrapper).element.value).toBe('8217');
    });

    it('replaces a part code with a paste of at least the length', async () => {
        const { wrapper, heard } = await mountPin({
            variant: 'single',
            length: 4,
            modelValue: '12',
        });
        await single(wrapper).trigger('paste', { clipboardData: { getData: () => '8217' } });
        await flushPromises();
        expect(heard.updates).toEqual(['8217']);
    });

    it('is named by the FormField around it', async () => {
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        FormField,
                        { label: 'Bench lock PIN' },
                        {
                            default: ({ id, describedBy }: { id: string; describedBy?: string }) =>
                                h(PinField, {
                                    variant: 'single',
                                    id,
                                    'aria-describedby': describedBy,
                                }),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle();
        const input = single(wrapper);
        expect(wrapper.get('label').attributes('for')).toBe(input.attributes('id'));
        expect(input.attributes('aria-label')).toBeUndefined();
    });

    it("takes a consumer's aria-label or aria-labelledby over its own", async () => {
        const named = await mountPin({ variant: 'single' }, { 'aria-label': 'Door code' });
        expect(single(named.wrapper).attributes('aria-label')).toBe('Door code');
        const labelled = await mountPin(
            { variant: 'single', label: 'Bench lock PIN' },
            { 'aria-label': 'Door code' },
        );
        expect(single(labelled.wrapper).attributes('aria-label')).toBe('Door code');
        const pointed = await mountPin({ variant: 'single' }, { 'aria-labelledby': 'door-title' });
        expect(single(pointed.wrapper).attributes('aria-label')).toBeUndefined();
        expect(single(pointed.wrapper).attributes('aria-labelledby')).toBe('door-title');
    });

    it.each([
        ['an empty aria-label', { 'aria-label': '' }],
        ['a blank aria-label', { 'aria-label': '  ' }],
        ['an empty aria-labelledby', { 'aria-labelledby': '' }],
        ['a blank aria-labelledby', { 'aria-labelledby': ' ' }],
    ])('writes the contract name over %s', async (_, attrs) => {
        const { wrapper } = await mountPin({ variant: 'single' }, attrs);
        expect(single(wrapper).attributes('aria-label')).toBe('Security code');
    });

    it('takes no empty aria-label over its label', async () => {
        const { wrapper } = await mountPin(
            { variant: 'single', label: 'Bench lock PIN' },
            { 'aria-label': '' },
        );
        expect(single(wrapper).attributes('aria-label')).toBeUndefined();
    });

    it.each([
        ['a press', 'click', {}],
        ['an arrow', 'keyup', { key: 'ArrowLeft' }],
        ['Home', 'keyup', { key: 'Home' }],
        ['a selection', 'select', {}],
    ])('puts the caret back at the end after %s', async (_, event, init) => {
        const { wrapper, heard } = await mountPin({
            variant: 'single',
            length: 4,
            modelValue: '12',
        });
        const input = single(wrapper).element;
        input.focus();
        input.setSelectionRange(0, 0);
        await single(wrapper).trigger(event, init);
        expect(input.selectionStart).toBe(2);
        // The next digit lands where the caret is, as a browser would put it.
        const at = input.selectionStart ?? 0;
        await fill(wrapper, input.value.slice(0, at) + '3' + input.value.slice(at));
        expect(heard.updates).toEqual(['123']);
    });
});
