import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import PinField from './PinField.vue';

/*
 * The PIN field in a form: a consumer's `data-*` attributes on the repeat row's inputs, the focus
 * handle and native validation. Every case runs in both variants where both apply.
 */

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

type Variant = 'boxes' | 'single';
const VARIANTS: Variant[] = ['boxes', 'single'];

function mountPin(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(PinField, {
        props: { length: 4, ...props },
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const REPEAT = '[data-slot="pin-field-repeat"]';

function repeatInputs(wrapper: VueWrapper): HTMLInputElement[] {
    const root = wrapper.element as HTMLElement;
    return [...root.querySelectorAll<HTMLInputElement>(`${REPEAT} input`)];
}

describe('PinField repeat row and the consumer’s data attributes', () => {
    for (const variant of VARIANTS) {
        it(`puts every data attribute on each repeat input, and nothing else (${variant})`, () => {
            let heard = 0;
            const wrapper = mountPin(
                { confirm: true, variant, modelValue: '1234' },
                {
                    'data-form-type': 'other',
                    'data-ignore-fill': '',
                    id: 'own-pin',
                    name: 'pin',
                    'aria-describedby': 'pin-hint',
                    class: 'own-class',
                    style: 'color: red',
                    autocomplete: 'one-time-code',
                    onFocus: () => (heard += 1),
                },
            );
            const inputs = repeatInputs(wrapper);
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
                input.dispatchEvent(new FocusEvent('focus'));
            }
            expect(heard).toBe(0);
            if (variant === 'boxes') {
                for (const input of inputs) expect(input.dataset.slot).toBe('input');
            }
        });

        it(`keeps the component's own data-slot on the repeat row (${variant})`, () => {
            const wrapper = mountPin(
                { confirm: true, variant },
                { 'data-slot': 'own-slot', 'data-form-type': 'other' },
            );
            const row = (wrapper.element as HTMLElement).querySelector(REPEAT);
            expect(row).not.toBeNull();
            if (variant === 'boxes') {
                for (const input of repeatInputs(wrapper)) {
                    expect(input.dataset.slot).toBe('input');
                    expect(input.dataset.formType).toBe('other');
                }
            }
        });

        it(`keeps the test id and the slot off the repeat row, and copies the rest (${variant})`, () => {
            const wrapper = mountPin(
                { confirm: true, variant },
                {
                    'data-testid': 'pin',
                    'data-slot': 'own-slot',
                    'data-cy': 'pin-cy',
                    'data-test': 'pin-test',
                },
            );
            const root = wrapper.element as HTMLElement;
            expect(root.querySelectorAll('[data-testid="pin"]')).toHaveLength(1);
            expect(root.querySelector('[data-testid="pin"]')?.closest(REPEAT)).toBeNull();
            const inputs = repeatInputs(wrapper);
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
function firstRow(wrapper: VueWrapper): HTMLInputElement[] {
    const root = wrapper.element as HTMLElement;
    return [...root.querySelectorAll<HTMLInputElement>('input')].filter(
        (input) => input.closest(REPEAT) === null,
    );
}

function focusHandle(wrapper: VueWrapper): { focus(): void } {
    return wrapper.vm as unknown as { focus(): void };
}

/** A form around the field, so `checkValidity()` reads every control the field draws. */
function mountInForm(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const form = document.createElement('form');
    document.body.append(form);
    const wrapper = mount(PinField, {
        props: { length: 4, ...props },
        attrs,
        attachTo: form,
    });
    mounted.push(wrapper);
    return { wrapper, form };
}

describe('PinField focus handle', () => {
    it('puts the caret in the first empty box', () => {
        const wrapper = mountPin({ modelValue: '12' });
        focusHandle(wrapper).focus();
        expect(document.activeElement).toBe(firstRow(wrapper)[2]);
    });

    it('puts the caret in the first box of an empty field', () => {
        const wrapper = mountPin({ modelValue: '' });
        focusHandle(wrapper).focus();
        expect(document.activeElement).toBe(firstRow(wrapper)[0]);
    });

    it('puts the caret in the last box when every box is filled', () => {
        const wrapper = mountPin({ modelValue: '1234' });
        focusHandle(wrapper).focus();
        expect(document.activeElement).toBe(firstRow(wrapper)[3]);
    });

    it('puts the caret in the one input under variant="single"', () => {
        const wrapper = mountPin({ modelValue: '12', variant: 'single' });
        focusHandle(wrapper).focus();
        expect(document.activeElement).toBe(firstRow(wrapper)[0]);
    });

    for (const variant of VARIANTS) {
        it(`does nothing and does not throw while disabled (${variant})`, () => {
            const outside = document.createElement('button');
            document.body.append(outside);
            outside.focus();
            const wrapper = mountPin({ variant, disabled: true });
            expect(() => focusHandle(wrapper).focus()).not.toThrow();
            expect(document.activeElement).toBe(outside);
        });

        it(`does nothing and does not throw while read-only (${variant})`, () => {
            const outside = document.createElement('button');
            document.body.append(outside);
            outside.focus();
            const wrapper = mountPin({ variant, interactive: false, modelValue: '12' });
            expect(() => focusHandle(wrapper).focus()).not.toThrow();
            expect(document.activeElement).toBe(outside);
        });
    }
});

describe('PinField native validation', () => {
    it('makes every box required, so a partly filled code fails the form', () => {
        const { wrapper, form } = mountInForm({ required: true, modelValue: '12' });
        const boxes = firstRow(wrapper);
        expect(boxes).toHaveLength(4);
        for (const box of boxes) expect(box.required).toBe(true);
        expect(boxes[2]!.validity.valueMissing).toBe(true);
        expect(form.checkValidity()).toBe(false);
    });

    it('lets a whole code in boxes pass the form', () => {
        const { form } = mountInForm({ required: true, modelValue: '1234' });
        expect(form.checkValidity()).toBe(true);
    });

    it('gives every box a pattern for one digit with required', () => {
        const { wrapper } = mountInForm({ required: true });
        for (const box of firstRow(wrapper)) expect(box.getAttribute('pattern')).toBe('\\d');
    });

    it('leaves the group without aria-required, as it was', () => {
        const { wrapper } = mountInForm({ required: true });
        const group = (wrapper.element as HTMLElement).querySelector('[role="group"]');
        expect(group?.hasAttribute('aria-required')).toBe(false);
        expect(group?.hasAttribute('required')).toBe(false);
    });

    it('makes the one input required under variant="single"', () => {
        const { wrapper, form } = mountInForm({ required: true, variant: 'single' });
        const [input] = firstRow(wrapper);
        expect(input!.required).toBe(true);
        expect(input!.validity.valueMissing).toBe(true);
        expect(form.checkValidity()).toBe(false);
    });

    it('builds the pattern and the lengths from length under variant="single"', () => {
        const { wrapper, form } = mountInForm({
            required: true,
            variant: 'single',
            length: 6,
            modelValue: '123',
        });
        const [input] = firstRow(wrapper);
        expect(input!.getAttribute('pattern')).toBe('\\d{6}');
        expect(input!.getAttribute('minlength')).toBe('6');
        expect(input!.getAttribute('maxlength')).toBe('6');
        expect(input!.validity.patternMismatch).toBe(true);
        expect(form.checkValidity()).toBe(false);
    });

    it('lets a whole code pass under variant="single"', () => {
        const { form } = mountInForm({ required: true, variant: 'single', modelValue: '1234' });
        expect(form.checkValidity()).toBe(true);
    });

    it('keeps a consumer\'s own pattern under variant="single"', () => {
        const { wrapper, form } = mountInForm({
            required: true,
            variant: 'single',
            modelValue: '0000',
            pattern: '(?!0000)\\d{4}',
        });
        const [input] = firstRow(wrapper);
        expect(input!.getAttribute('pattern')).toBe('(?!0000)\\d{4}');
        expect(form.checkValidity()).toBe(false);
    });

    for (const variant of VARIANTS) {
        it(`does not make the repeat row required (${variant})`, () => {
            const { wrapper } = mountInForm({
                required: true,
                variant,
                confirm: true,
                modelValue: '1234',
            });
            for (const input of repeatInputs(wrapper)) {
                expect(input.required).toBe(false);
                expect(input.hasAttribute('pattern')).toBe(false);
                expect(input.hasAttribute('minlength')).toBe(false);
            }
        });

        it(`adds nothing without required (${variant})`, () => {
            const { wrapper, form } = mountInForm({ variant, modelValue: '12' });
            for (const input of firstRow(wrapper)) {
                expect(input.hasAttribute('required')).toBe(false);
                expect(input.hasAttribute('pattern')).toBe(false);
                expect(input.hasAttribute('minlength')).toBe(false);
            }
            expect(form.checkValidity()).toBe(true);
        });
    }
});
