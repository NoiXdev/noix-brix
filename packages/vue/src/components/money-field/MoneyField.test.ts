import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import * as barrel from '../../index';
import { FormField } from '../form-field';
import MoneyField from './MoneyField.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    document.documentElement.lang = '';
});

/** Vue drops a synthetic event dispatched in the render's own tick: wait real time first. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

interface Heard {
    values: (number | null)[];
    refusals: (string | null)[];
}

async function mountField(props: Record<string, unknown> = {}) {
    const heard: Heard = { values: [], refusals: [] };
    const wrapper = mount(MoneyField, {
        props: {
            currency: 'EUR',
            locale: 'de-DE',
            'onUpdate:modelValue': (value: number | null) => heard.values.push(value),
            'onRefusal-change': (message: string | null) => heard.refusals.push(message),
            ...props,
        },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    await settle();
    return { wrapper, heard, input: wrapper.get<HTMLInputElement>('input') };
}

async function type(input: ReturnType<VueWrapper['get']>, text: string) {
    await input.trigger('focus');
    await input.setValue(text);
    await flushPromises();
}

async function blur(input: ReturnType<VueWrapper['get']>) {
    await input.trigger('blur');
    await flushPromises();
}

const box = (wrapper: VueWrapper) => wrapper.get('[data-slot="input"]');
/** The box's children in order, by slot, so the symbol's side can be read. */
const order = (wrapper: VueWrapper) =>
    Array.from(box(wrapper).element.children).map(
        (child) => child.getAttribute('data-slot') ?? child.className,
    );

describe('MoneyField', () => {
    it('is on the root barrel', () => {
        expect(barrel.MoneyField).toBe(MoneyField);
    });

    it('is a decimal text input', async () => {
        const { input } = await mountField();
        expect(input.attributes('type')).toBe('text');
        expect(input.attributes('inputmode')).toBe('decimal');
        expect(input.attributes('role')).toBeUndefined();
        expect(input.attributes('data-slot')).toBe('money-field-input');
    });

    it('right-aligns in tabular figures', async () => {
        const { wrapper, input } = await mountField();
        expect(box(wrapper).classes()).toContain('tabular-nums');
        expect(input.classes()).toContain('text-end');
    });

    it('formats on blur and not while typing', async () => {
        const { input, heard } = await mountField({ modelValue: null });
        await type(input, '1234.5');
        expect(input.element.value).toBe('1234.5');
        expect(heard.values).toEqual([]);
        await blur(input);
        expect(input.element.value).toBe('1.234,50');
        expect(heard.values).toEqual([123450]);
    });

    it('formats on Enter', async () => {
        const { input, heard } = await mountField();
        await type(input, '12,5');
        await input.trigger('keydown', { key: 'Enter' });
        await flushPromises();
        expect(input.element.value).toBe('12,50');
        expect(heard.values).toEqual([1250]);
    });

    it('places the symbol where the locale does', async () => {
        const de = await mountField({ modelValue: 1250 });
        expect(order(de.wrapper)).toEqual(['money-field-input', 'money-field-symbol', 'sr-only']);
        expect(de.wrapper.get('[data-slot="money-field-symbol"]').text()).toBe('€');
        expect(de.wrapper.get('[data-slot="money-field-symbol"]').attributes('aria-hidden')).toBe(
            'true',
        );
        const gb = await mountField({ modelValue: 1250, locale: 'en-GB', currency: 'GBP' });
        expect(order(gb.wrapper)).toEqual(['money-field-symbol', 'money-field-input', 'sr-only']);
        expect(gb.input.element.value).toBe('12.50');
    });

    it('takes the locale from the document when none is given', async () => {
        document.documentElement.lang = 'en-GB';
        const { input } = await mountField({ modelValue: 123450, locale: undefined });
        expect(input.element.value).toBe('1,234.50');
    });

    it('keeps refused text: unreadable', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 500 });
        await type(input, '12,3,4');
        await blur(input);
        expect(input.element.value).toBe('12,3,4');
        expect(heard.values).toEqual([]);
        expect(heard.refusals).toEqual(['Type an amount such as 12,50.']);
        expect(input.attributes('aria-invalid')).toBe('true');
        expect(box(wrapper).attributes('aria-invalid')).toBe('true');
        await type(input, '12,3');
        expect(heard.refusals).toEqual(['Type an amount such as 12,50.', null]);
    });

    it('keeps refused text: a negative without allowNegative', async () => {
        const { input, heard } = await mountField({ modelValue: 500 });
        await type(input, '-5,00');
        await blur(input);
        expect(input.element.value).toBe('-5,00');
        expect(heard.refusals).toEqual(['The amount cannot be negative.']);
        expect(heard.values).toEqual([]);
    });

    it('keeps refused text: over max and under min', async () => {
        const { input, heard } = await mountField({ modelValue: 500, max: 50000, min: 100 });
        await type(input, '600');
        await blur(input);
        expect(input.element.value).toBe('600');
        expect(heard.refusals).toEqual(['At most 500,00 €.']);
        await type(input, '0,50');
        await blur(input);
        expect(heard.refusals).toEqual(['At most 500,00 €.', null, 'At least 1,00 €.']);
        expect(heard.values).toEqual([]);
    });

    it('takes a credit with allowNegative and writes a true minus sign', async () => {
        const { input, heard } = await mountField({ allowNegative: true });
        await type(input, '-12');
        await blur(input);
        expect(input.element.value).toBe('−12,00');
        expect(heard.values).toEqual([-1200]);
    });

    it('takes the minor digits from the currency', async () => {
        const { input, heard } = await mountField({ currency: 'JPY', locale: 'ja-JP' });
        await type(input, '1500');
        await blur(input);
        expect(input.element.value).toBe('1,500');
        expect(heard.values).toEqual([1500]);
    });

    it('names the currency', async () => {
        const Host = defineComponent(
            () => () =>
                h(
                    FormField,
                    { label: 'Price' },
                    {
                        default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                            h(MoneyField, {
                                ...attrs,
                                currency: 'EUR',
                                locale: 'de-DE',
                                modelValue: 1250,
                            }),
                    },
                ),
        );
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        const input = wrapper.get('input');
        const ids = input.attributes('aria-labelledby')!.split(' ');
        const name = ids.map((id) => document.getElementById(id)?.textContent?.trim()).join(' ');
        expect(name).toBe('Price Euro');
        expect(name.endsWith('Euro')).toBe(true);
    });

    it('names the currency in the description without a labelledby', async () => {
        const { input } = await mountField({ 'aria-label': 'Price' });
        const described = input.attributes('aria-describedby')!.split(' ');
        expect(described.map((id) => document.getElementById(id)?.textContent).join(' ')).toBe(
            'Euro',
        );
    });

    it('empties to null', async () => {
        const { input, heard } = await mountField({ modelValue: 1250 });
        await type(input, ' ');
        await blur(input);
        expect(input.element.value).toBe('');
        expect(heard.values).toEqual([null]);
    });

    it('binds a form field’s attrs', async () => {
        const Host = defineComponent(
            () => () =>
                h(
                    FormField,
                    { label: 'Price', hint: 'Including tax.', error: 'Too high.' },
                    {
                        default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                            h(MoneyField, {
                                ...attrs,
                                currency: 'EUR',
                                locale: 'de-DE',
                                modelValue: 1250,
                            }),
                    },
                ),
        );
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        const input = wrapper.get('input');
        expect(input.attributes('aria-invalid')).toBe('true');
        expect(wrapper.get('[data-slot="input"]').attributes('aria-invalid')).toBe('true');
        const described = input.attributes('aria-describedby')!.split(' ');
        expect(described.map((id) => document.getElementById(id)?.textContent)).toEqual([
            'Including tax.',
            'Too high.',
        ]);
        expect(input.attributes('id')).toBe(wrapper.get('label').attributes('for'));
    });

    it('lands class and style on the root and other attributes on the input', async () => {
        const { wrapper, input } = await mountField({
            class: 'max-w-40',
            name: 'price',
            disabled: true,
        });
        expect(wrapper.attributes('data-slot')).toBe('money-field');
        expect(wrapper.classes()).toContain('max-w-40');
        expect(input.attributes('name')).toBe('price');
        expect(input.attributes('disabled')).toBeDefined();
    });
});
