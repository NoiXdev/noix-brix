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
    }
});
