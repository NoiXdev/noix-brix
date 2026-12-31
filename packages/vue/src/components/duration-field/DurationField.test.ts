import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import * as barrel from '../../index';
import { provideUiLabels } from '../../labels';
import { FormField } from '../form-field';
import DurationField from './DurationField.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** Vue drops a synthetic event dispatched in the render's own tick: wait real time first. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

interface Heard {
    values: (number | null)[];
    refusals: (string | null)[];
}

async function mountField(props: Record<string, unknown> = {}) {
    const heard: Heard = { values: [], refusals: [] };
    const wrapper = mount(DurationField, {
        props: {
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

const unit = (wrapper: VueWrapper) => wrapper.get('[data-slot="duration-field-unit"]');
const box = (wrapper: VueWrapper) => wrapper.get('[data-slot="input"]');

describe('DurationField', () => {
    it('keeps its one column within the space it is given', async () => {
        // A shrinkable track: a wide control inside shrinks rather than widening the field.
        const { wrapper } = await mountField();
        expect(wrapper.element.classList).toContain('grid-cols-[minmax(0,1fr)]');
    });

    it('is on the root barrel', () => {
        expect(barrel.DurationField).toBe(DurationField);
    });

    it('is a text input', async () => {
        const { input } = await mountField();
        expect(input.attributes('type')).toBe('text');
        expect(input.attributes('inputmode')).toBe('text');
        expect(input.attributes('role')).toBeUndefined();
        expect(input.attributes('data-slot')).toBe('duration-field-input');
    });

    it('writes its value as h:mm', async () => {
        const { input } = await mountField({ modelValue: 45 });
        expect(input.element.value).toBe('0:45');
    });

    it('normalises on blur', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: null });
        await type(input, '90m');
        expect(heard.values).toEqual([]);
        await blur(input);
        expect(input.element.value).toBe('1:30');
        expect(heard.values).toEqual([90]);
        expect(wrapper.emitted('refusal-change')).toBeUndefined();
    });

    it('normalises on Enter', async () => {
        const { input, heard } = await mountField();
        await type(input, '1,5');
        await input.trigger('keydown', { key: 'Enter' });
        await flushPromises();
        expect(input.element.value).toBe('1:30');
        expect(heard.values).toEqual([90]);
    });

    describe('in seconds', () => {
        it('reads and writes durations with their units, as whole seconds', async () => {
            const { wrapper, input, heard } = await mountField({ unit: 'seconds', modelValue: 30 });
            expect(input.element.value).toBe('30s');
            await type(input, '90s');
            expect(unit(wrapper).text()).toBe('= 1m 30s');
            await blur(input);
            expect(input.element.value).toBe('1m 30s');
            expect(heard).toEqual({ values: [90], refusals: [] });
        });

        it('draws no unit beside the text at rest, and names it for assistive technology', async () => {
            const { wrapper, input } = await mountField({ unit: 'seconds', modelValue: 300 });
            expect(wrapper.find('[data-slot="duration-field-unit"]').exists()).toBe(false);
            const described = document.getElementById(input.attributes('aria-describedby')!)!;
            expect(described.textContent).toBe('hours, minutes and seconds');
            await type(input, '5m');
            expect(wrapper.find('[data-slot="duration-field-unit"]').exists()).toBe(false);
        });

        it('refuses a number without a unit, and past min and max in its own words', async () => {
            const { input, heard } = await mountField({ unit: 'seconds', min: 10, max: 86_400 });
            for (const text of ['30', '5s', '2d']) {
                await type(input, text);
                await blur(input);
                expect(input.element.value).toBe(text);
            }
            expect(heard.values).toEqual([]);
            expect(heard.refusals.filter(Boolean)).toEqual([
                'Type a duration such as 30s, 1m 30s or 5m.',
                'At least 10s.',
                'At most 1d.',
            ]);
        });

        it('rounds up to a step in seconds and says the step with its unit', async () => {
            const { wrapper, input, heard } = await mountField({ unit: 'seconds', step: 90 });
            await type(input, '2m');
            await blur(input);
            expect(input.element.value).toBe('3m');
            expect(heard.values).toEqual([180]);
            expect(wrapper.get('[data-slot="duration-field-status"]').text()).toBe(
                'Rounded up to a multiple of 1m 30s (typed 2m).',
            );
        });

        it('posts whole seconds', async () => {
            const { wrapper, input } = await mountField({ unit: 'seconds', name: 'interval' });
            await type(input, '1m 30s');
            await blur(input);
            expect(wrapper.get<HTMLInputElement>('input[type="hidden"]').element.value).toBe('90');
        });

        it('writes the same number again when the unit changes, but not over typed text', async () => {
            const { wrapper, input, heard } = await mountField({ modelValue: 90 });
            expect(input.element.value).toBe('1:30');
            await wrapper.setProps({ unit: 'seconds' });
            expect(input.element.value).toBe('1m 30s');
            await type(input, '2m');
            await wrapper.setProps({ unit: 'minutes' });
            expect(input.element.value).toBe('2m');
            expect(heard.values).toEqual([]);
        });

        it('names its unit in the development warning', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { input } = await mountField({ unit: 'seconds', modelValue: 1.5 });
            expect(input.element.value).toBe('');
            expect(warn.mock.calls.flat().join(' ')).toContain('not a whole number of seconds');
            warn.mockRestore();
        });
    });

    it('shows the unit at rest', async () => {
        const { wrapper } = await mountField({ modelValue: 90 });
        expect(unit(wrapper).text()).toBe('h');
        expect(unit(wrapper).attributes('aria-hidden')).toBe('true');
    });

    it('shows the reading while typing', async () => {
        const { wrapper, input } = await mountField();
        await type(input, '90m');
        expect(unit(wrapper).text()).toBe('= 1:30 h');
        expect(unit(wrapper).attributes('aria-hidden')).toBe('true');
        await type(input, '1:30');
        expect(unit(wrapper).text()).toBe('h');
        await type(input, '1h 75');
        expect(unit(wrapper).text()).toBe('h');
        await blur(input);
        expect(unit(wrapper).text()).toBe('h');
    });

    it('keeps refused text: unreadable', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 30 });
        await type(input, '1h 75');
        await blur(input);
        expect(input.element.value).toBe('1h 75');
        expect(heard.values).toEqual([]);
        expect(heard.refusals).toEqual(['Type a duration such as 1:30, 1,5 or 90m.']);
        expect(input.attributes('aria-invalid')).toBe('true');
        expect(box(wrapper).attributes('aria-invalid')).toBe('true');
        await type(input, '1h 7');
        expect(heard.refusals).toEqual(['Type a duration such as 1:30, 1,5 or 90m.', null]);
        expect(input.attributes('aria-invalid')).toBeUndefined();
    });

    it('keeps refused text: over max and under min', async () => {
        const { input, heard } = await mountField({ modelValue: 30, max: 720, min: 15 });
        await type(input, '14:00');
        await blur(input);
        expect(input.element.value).toBe('14:00');
        expect(heard.refusals).toEqual(['At most 12:00 h.']);
        await type(input, '0:10');
        await blur(input);
        expect(heard.refusals).toEqual(['At most 12:00 h.', null, 'At least 0:15 h.']);
        expect(heard.values).toEqual([]);
    });

    it('says the rounding', async () => {
        const { wrapper, input, heard } = await mountField({ step: 15 });
        await type(input, '0:38');
        await blur(input);
        expect(input.element.value).toBe('0:45');
        expect(heard.values).toEqual([45]);
        const status = wrapper.get('[data-slot="duration-field-status"]');
        expect(status.text()).toBe('Rounded up to a multiple of 15 min (typed 0:38).');
        expect(input.attributes('aria-describedby')?.split(' ')).toContain(status.attributes('id'));
        await type(input, '0:4');
        expect(wrapper.find('[data-slot="duration-field-status"]').exists()).toBe(false);
    });

    it('draws no status when the step leaves the reading as it is', async () => {
        const { wrapper, input } = await mountField({ step: 15 });
        await type(input, '0:45');
        await blur(input);
        expect(wrapper.find('[data-slot="duration-field-status"]').exists()).toBe(false);
    });

    it('empties to null', async () => {
        const { input, heard } = await mountField({ modelValue: 90 });
        await type(input, '  ');
        await blur(input);
        expect(input.element.value).toBe('');
        expect(heard.values).toEqual([null]);
    });

    it('keeps its own value when uncontrolled', async () => {
        const { input, heard } = await mountField();
        await type(input, '2');
        await blur(input);
        expect(input.element.value).toBe('2:00');
        expect(heard.values).toEqual([120]);
    });

    it('follows a new value from the parent while not focused', async () => {
        const { wrapper, input } = await mountField({ modelValue: 30 });
        await wrapper.setProps({ modelValue: 75 });
        expect(input.element.value).toBe('1:15');
        await wrapper.setProps({ modelValue: null });
        expect(input.element.value).toBe('');
    });

    it('names the unit, appended to a form field label', async () => {
        const Host = defineComponent(
            () => () =>
                h(
                    FormField,
                    { label: 'Labour time' },
                    {
                        default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                            h(DurationField, { ...attrs, modelValue: 90 }),
                    },
                ),
        );
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        const input = wrapper.get('input');
        // The name is the referenced nodes' text, joined by a space (accname 2.F.iii).
        const ids = input.attributes('aria-labelledby')!.split(' ');
        const name = ids.map((id) => document.getElementById(id)?.textContent?.trim()).join(' ');
        expect(name).toBe('Labour time hours and minutes');
        expect(input.attributes('aria-describedby')).toBeUndefined();
    });

    it('names the unit in the description without a labelledby', async () => {
        const { input } = await mountField({ 'aria-label': 'Labour time' });
        const described = input.attributes('aria-describedby')!.split(' ');
        const words = described.map((id) => document.getElementById(id)?.textContent).join(' ');
        expect(words).toBe('hours and minutes');
        expect(input.attributes('aria-labelledby')).toBeUndefined();
    });

    it('binds a form field’s attrs', async () => {
        const Host = defineComponent(
            () => () =>
                h(
                    FormField,
                    { label: 'Labour time', hint: 'Up to twelve hours.', error: 'Too long.' },
                    {
                        default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                            h(DurationField, { ...attrs, modelValue: 90 }),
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
            'Up to twelve hours.',
            'Too long.',
        ]);
        expect(input.attributes('id')).toBe(wrapper.get('label').attributes('for'));
    });

    it('takes a disabled state and fades the box', async () => {
        const { wrapper, input } = await mountField({ disabled: true });
        expect(input.attributes('disabled')).toBeDefined();
        expect(box(wrapper).classes()).toContain('has-[input:disabled]:opacity-50');
    });

    it('lands class and style on the root and other attributes on the input', async () => {
        const { wrapper, input } = await mountField({
            class: 'max-w-40',
            style: 'margin: 1px',
            id: 'labour',
            name: 'labour',
        });
        expect(wrapper.attributes('data-slot')).toBe('duration-field');
        expect(wrapper.classes()).toContain('max-w-40');
        expect(wrapper.attributes('style')).toContain('margin: 1px');
        expect(input.attributes('id')).toBe('labour');
        expect(input.attributes('name')).toBeUndefined();
        expect(wrapper.get('input[type="hidden"]').attributes('name')).toBe('labour');
        expect(input.classes()).not.toContain('max-w-40');
    });

    it('never commits on a blur or an Enter with nothing typed', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 38, step: 15, max: 30 });
        await input.trigger('focus');
        await input.trigger('keydown', { key: 'Enter' });
        await blur(input);
        expect(heard.values).toEqual([]);
        expect(heard.refusals).toEqual([]);
        expect(input.element.value).toBe('0:38');
        expect(wrapper.find('[data-slot="duration-field-status"]').exists()).toBe(false);
        expect(input.attributes('aria-invalid')).toBeUndefined();
        await wrapper.setProps({ readonly: true } as Record<string, unknown>);
        await input.trigger('focus');
        await blur(input);
        expect(heard.values).toEqual([]);
    });

    it('shows a new value from the parent while focused and not typed in', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 30 });
        await input.trigger('focus');
        await wrapper.setProps({ modelValue: 75 });
        expect(input.element.value).toBe('1:15');
        await blur(input);
        expect(heard.values).toEqual([]);
    });

    it('drops typed text for a reset from the parent, with focus in it, and writes nothing', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 30 });
        await type(input, '2');
        await wrapper.setProps({ modelValue: 75 });
        expect(input.element.value).toBe('1:15');
        await blur(input);
        expect(heard.values).toEqual([]);
        expect(input.element.value).toBe('1:15');
    });

    it('keeps typed text over an echo of its own last write', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 30 });
        await type(input, '2');
        await blur(input);
        expect(heard.values).toEqual([120]);
        await type(input, '3');
        await wrapper.setProps({ modelValue: 120 });
        expect(input.element.value).toBe('3');
        await blur(input);
        expect(heard.values).toEqual([120, 180]);
    });

    it('drops typed text for a reset to its own earlier write once the parent gave another', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 30 });
        await type(input, '2');
        await blur(input);
        expect(heard.values).toEqual([120]);
        await wrapper.setProps({ modelValue: 75 });
        expect(input.element.value).toBe('1:15');
        await type(input, '3');
        await wrapper.setProps({ modelValue: 120 });
        expect(input.element.value).toBe('2:00');
        await blur(input);
        expect(heard.values).toEqual([120]);
        expect(input.element.value).toBe('2:00');
    });

    it('posts through a form named by the form attribute', async () => {
        const form = document.createElement('form');
        form.id = 'elsewhere';
        document.body.append(form);
        const { input } = await mountField({ modelValue: 45, name: 'outside', form: 'elsewhere' });
        const hidden = document.querySelector<HTMLInputElement>('input[type="hidden"]')!;
        expect(hidden.form).toBe(form);
        expect(input.element.form).toBe(form);
        expect(new FormData(form).get('outside')).toBe('45');
    });

    it('clears a refusal when the parent gives a new value, and on unmount', async () => {
        const { wrapper, input, heard } = await mountField({ modelValue: 30 });
        await type(input, 'soon');
        await blur(input);
        expect(heard.refusals).toHaveLength(1);
        await wrapper.setProps({ modelValue: 120 });
        expect(input.element.value).toBe('2:00');
        expect(input.attributes('aria-invalid')).toBeUndefined();
        expect(box(wrapper).attributes('aria-invalid')).toBeUndefined();
        expect(heard.refusals.at(-1)).toBeNull();
        expect(heard.refusals).toHaveLength(2);
        await type(input, 'soon');
        await blur(input);
        wrapper.unmount();
        mounted.splice(mounted.indexOf(wrapper), 1);
        expect(heard.refusals).toHaveLength(4);
        expect(heard.refusals.at(-1)).toBeNull();
    });

    it('posts the minutes and blocks a submit while it refuses', async () => {
        const submitted: (string | null)[] = [];
        const Host = defineComponent({
            setup: () => {
                const value = ref<number | null>(90);
                return () =>
                    h(
                        'form',
                        {
                            onSubmit: (event: Event) => {
                                event.preventDefault();
                                const data = new FormData(event.target as HTMLFormElement);
                                submitted.push(data.get('labour') as string | null);
                            },
                        },
                        [
                            h(DurationField, {
                                name: 'labour',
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
        form.requestSubmit();
        expect(submitted).toEqual(['90']);
        await type(input, 'soon');
        await input.trigger('keydown', { key: 'Enter' });
        expect(input.element.validity.valid).toBe(false);
        expect(form.checkValidity()).toBe(false);
        form.requestSubmit();
        expect(submitted).toEqual(['90']);
        await type(input, '1:45');
        await input.trigger('keydown', { key: 'Enter' });
        expect(input.element.validity.valid).toBe(true);
        form.requestSubmit();
        expect(submitted).toEqual(['90', '105']);
        await type(input, '');
        await blur(input);
        form.requestSubmit();
        expect(submitted.at(-1)).toBe('');
    });

    it('draws an unusable value as empty and warns, never throws', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        try {
            for (const value of [90.5, -5]) {
                const { input } = await mountField({ modelValue: value });
                expect(input.element.value).toBe('');
            }
            expect(warn.mock.calls.flat().join(' ')).toContain('modelValue');
        } finally {
            warn.mockRestore();
        }
    });

    it('says a rounding and a reading through one live region', async () => {
        const { wrapper, input } = await mountField({ step: 15 });
        const regions = wrapper.findAll('[role="status"]');
        expect(regions).toHaveLength(1);
        const region = regions[0]!;
        expect(region.attributes('aria-live')).toBe('polite');
        expect(region.text()).toBe('');
        vi.useFakeTimers();
        try {
            await input.trigger('focus');
            await input.setValue('1,5');
            expect(region.text()).toBe('');
            vi.advanceTimersByTime(800);
            await wrapper.vm.$nextTick();
            expect(region.text()).toBe('= 1:30 h');
            await input.setValue('0:38');
            expect(region.text()).toBe('');
            await input.trigger('blur');
            expect(region.text()).toBe('Rounded up to a multiple of 15 min (typed 0:38).');
            vi.advanceTimersByTime(800);
            await wrapper.vm.$nextTick();
            expect(region.text()).toBe('Rounded up to a multiple of 15 min (typed 0:38).');
        } finally {
            vi.useRealTimers();
        }
    });

    it('runs a consumer listener before its own', async () => {
        const seen: (number | null)[][] = [];
        const heard: (number | null)[] = [];
        const wrapper = mount(DurationField, {
            props: {
                'onUpdate:modelValue': (value: number | null) => heard.push(value),
                onBlur: () => seen.push([...heard]),
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await settle();
        const input = wrapper.get('input');
        await type(input, '1:30');
        await blur(input);
        expect(seen).toEqual([[]]);
        expect(heard).toEqual([90]);
    });

    it('takes its wording from the label contract', async () => {
        const Host = defineComponent(() => {
            provideUiLabels({
                durationFieldUnitShort: 'Std.',
                durationFieldReading: '= {duration} Std.',
            });
            const value = ref<number | null>(30);
            return () =>
                h(DurationField, {
                    modelValue: value.value,
                    'onUpdate:modelValue': (next: number | null) => (value.value = next),
                });
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        expect(wrapper.get('[data-slot="duration-field-unit"]').text()).toBe('Std.');
        const input = wrapper.get('input');
        await type(input, '1,5');
        expect(wrapper.get('[data-slot="duration-field-unit"]').text()).toBe('= 1:30 Std.');
    });

    it('draws the field box in tabular figures, the text at the end', async () => {
        const { wrapper, input } = await mountField();
        expect(box(wrapper).classes()).toEqual(
            expect.arrayContaining(['tabular-nums', 'focus-within:ring-2']),
        );
        expect(input.classes()).toContain('text-end');
    });
});

describe('DurationField types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, inputmode or autocomplete, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof DurationField>['$props']>[] = [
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
