import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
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
    return {
        wrapper,
        heard,
        input: wrapper.get<HTMLInputElement>('input:not([type="hidden"])'),
    };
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
    it('keeps its one column within the space it is given', async () => {
        // A shrinkable track: a wide control inside shrinks rather than widening the field.
        const { wrapper } = await mountField();
        expect(wrapper.element.classList).toContain('grid-cols-[minmax(0,1fr)]');
    });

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
        expect(input.attributes('name')).toBeUndefined();
        expect(wrapper.get('input[type="hidden"]').attributes('name')).toBe('price');
        expect(input.attributes('disabled')).toBeDefined();
    });

    it('never commits on a blur or an Enter with nothing typed', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 100000, max: 50000 });
        await input.trigger('focus');
        await input.trigger('keydown', { key: 'Enter' });
        await blur(input);
        expect(heard.values).toEqual([]);
        expect(heard.refusals).toEqual([]);
        expect(input.attributes('aria-invalid')).toBeUndefined();
        expect(input.element.value).toBe('1.000,00');
        await wrapper.setProps({ readonly: true } as Record<string, unknown>);
        await input.trigger('focus');
        await blur(input);
        expect(heard.values).toEqual([]);
        expect(heard.refusals).toEqual([]);
    });

    it('shows a new value from the parent while focused and not typed in', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 100000 });
        await input.trigger('focus');
        await wrapper.setProps({ modelValue: 250000 });
        expect(input.element.value).toBe('2.500,00');
        await blur(input);
        expect(heard.values).toEqual([]);
    });

    it('drops typed text for a reset from the parent, with focus in it, and writes nothing', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 100000 });
        await type(input, '12');
        await wrapper.setProps({ modelValue: 250000 });
        expect(input.element.value).toBe('2.500,00');
        await blur(input);
        expect(heard.values).toEqual([]);
        expect(input.element.value).toBe('2.500,00');
    });

    it('keeps typed text over an echo of its own last write', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 100000 });
        await type(input, '12');
        await blur(input);
        expect(heard.values).toEqual([1200]);
        await type(input, '13');
        await wrapper.setProps({ modelValue: 1200 });
        expect(input.element.value).toBe('13');
        await blur(input);
        expect(heard.values).toEqual([1200, 1300]);
    });

    it('drops typed text for a reset to its own earlier write once the parent gave another', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 100000 });
        await type(input, '12');
        await blur(input);
        expect(heard.values).toEqual([1200]);
        await wrapper.setProps({ modelValue: 250000 });
        expect(input.element.value).toBe('2.500,00');
        await type(input, '13');
        await wrapper.setProps({ modelValue: 1200 });
        expect(input.element.value).toBe('12,00');
        await blur(input);
        expect(heard.values).toEqual([1200]);
        expect(input.element.value).toBe('12,00');
    });

    it('posts through a form named by the form attribute', async () => {
        const form = document.createElement('form');
        form.id = 'elsewhere';
        document.body.append(form);
        const { input } = await mountField({
            modelValue: 2990,
            name: 'outside',
            form: 'elsewhere',
        });
        const hidden = document.querySelector<HTMLInputElement>('input[type="hidden"]')!;
        expect(hidden.form).toBe(form);
        expect(input.element.form).toBe(form);
        expect(new FormData(form).get('outside')).toBe('2990');
    });

    it('clears a refusal when the parent gives a new value, and on unmount', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 500 });
        await type(input, 'abc');
        await blur(input);
        expect(heard.refusals).toEqual(['Type an amount such as 12,50.']);
        await wrapper.setProps({ modelValue: 7700 });
        expect(input.element.value).toBe('77,00');
        expect(input.attributes('aria-invalid')).toBeUndefined();
        expect(box(wrapper).attributes('aria-invalid')).toBeUndefined();
        expect(heard.refusals).toEqual(['Type an amount such as 12,50.', null]);
        await type(input, 'abc');
        await blur(input);
        wrapper.unmount();
        mounted.splice(mounted.indexOf(wrapper), 1);
        expect(heard.refusals).toEqual([
            'Type an amount such as 12,50.',
            null,
            'Type an amount such as 12,50.',
            null,
        ]);
    });

    it('posts the minor units and blocks a submit while it refuses', async () => {
        const submitted: (string | null)[] = [];
        const Host = defineComponent({
            setup: () => {
                const value = ref<number | null>(2990);
                return () =>
                    h(
                        'form',
                        {
                            onSubmit: (event: Event) => {
                                event.preventDefault();
                                const data = new FormData(event.target as HTMLFormElement);
                                submitted.push(data.get('price') as string | null);
                            },
                        },
                        [
                            h(MoneyField, {
                                currency: 'EUR',
                                locale: 'de-DE',
                                name: 'price',
                                modelValue: value.value,
                                'onUpdate:modelValue': (next: number | null) =>
                                    (value.value = next),
                            }),
                        ],
                    );
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        const form = wrapper.get('form').element as HTMLFormElement;
        const input = wrapper.get<HTMLInputElement>('input:not([type="hidden"])');
        expect(input.attributes('name')).toBeUndefined();
        form.requestSubmit();
        expect(submitted).toEqual(['2990']);
        await type(input, '35,0O');
        await input.trigger('keydown', { key: 'Enter' });
        expect(input.element.validity.valid).toBe(false);
        expect(input.element.validationMessage).toBe('Type an amount such as 12,50.');
        expect(form.checkValidity()).toBe(false);
        form.requestSubmit();
        expect(submitted).toEqual(['2990']);
        await type(input, '35');
        await input.trigger('keydown', { key: 'Enter' });
        expect(input.element.validity.valid).toBe(true);
        form.requestSubmit();
        expect(submitted).toEqual(['2990', '3500']);
        await type(input, '');
        await blur(input);
        form.requestSubmit();
        expect(submitted.at(-1)).toBe('');
    });

    it('draws an unusable value as empty and warns, never throws', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        try {
            const float = await mountField({ modelValue: 19.99 * 100 });
            expect(float.input.element.value).toBe('');
            expect(warn.mock.calls.flat().join(' ')).toContain('modelValue');
            const none = await mountField({ modelValue: 1250, currency: '' });
            expect(none.input.element.value).toBe('');
            expect(warn.mock.calls.flat().join(' ')).toContain('currency');
            const unknown = await mountField({ modelValue: 1250, currency: 'EURO' });
            expect(unknown.input.element.value).toBe('');
        } finally {
            warn.mockRestore();
        }
    });

    it('carries the minor digits the standard gives, or the backend stores', async () => {
        const huf = await mountField({ modelValue: 1500000, currency: 'HUF' });
        expect(huf.input.element.value).toBe('15.000,00');
        const stored = await mountField({ modelValue: 15000, currency: 'HUF', fractionDigits: 0 });
        expect(stored.input.element.value).toBe('15.000');
        await type(stored.input, '20000');
        await blur(stored.input);
        expect(stored.heard.values).toEqual([20000]);
    });

    it('reads its own text in a locale with digits of its own', async () => {
        for (const locale of ['ar-EG', 'fa', 'bn', 'my']) {
            const { input, heard } = await mountField({ modelValue: 123450, locale });
            const shown = input.element.value;
            await type(input, shown);
            await blur(input);
            expect(heard.refusals, locale).toEqual([]);
            expect(input.element.value, locale).toBe(shown);
        }
    });

    it('takes a disabled state and fades the box', async () => {
        const { wrapper, input } = await mountField({ modelValue: 1250, disabled: true });
        expect(input.attributes('disabled')).toBeDefined();
        expect(box(wrapper).classes()).toContain('has-[input:disabled]:opacity-50');
    });

    it('keeps its own value when uncontrolled', async () => {
        const { input, heard } = await mountField();
        await type(input, '7');
        await blur(input);
        expect(heard.values).toEqual([700]);
        expect(input.element.value).toBe('7,00');
    });

    it('follows a new value from the parent while not focused', async () => {
        const { wrapper, input } = await mountField({ modelValue: 1250 });
        await wrapper.setProps({ modelValue: 9900 });
        expect(input.element.value).toBe('99,00');
    });
});

describe('MoneyField types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, inputmode or autocomplete, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof MoneyField>['$props']>[] = [
            // @ts-expect-error — the input writes its own `type`
            { type: 'submit' },
            // @ts-expect-error — the input writes its own `inputmode`
            { inputmode: 'text' },
            // @ts-expect-error — the input writes its own `autocomplete`
            { autocomplete: 'on' },
        ];
        expect(written).toHaveLength(3);
    });
});
