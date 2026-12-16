import { provideUiLabels } from '../../labels';
import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import UntilDatePicker from './UntilDatePicker.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** Mounted with both models wired back, as a parent's v-model and v-model:open-end would. */
function mountPicker(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const wrapper: VueWrapper = mount(UntilDatePicker, {
        props: {
            modelValue: '',
            openEnd: false,
            ...props,
            'onUpdate:modelValue': (value: string) => wrapper.setProps({ modelValue: value }),
            'onUpdate:openEnd': (value: boolean) => wrapper.setProps({ openEnd: value }),
        },
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

function toggle(wrapper: VueWrapper) {
    return wrapper.get('[data-testid="until-open-end"]');
}

describe('UntilDatePicker', () => {
    it('passes locale, format and weekStart to its field', () => {
        const w = mountPicker({
            modelValue: '2026-03-05',
            locale: 'en-US',
            format: 'locale',
            weekStart: 'sun',
        });

        expect(w.get<HTMLInputElement>('input').element.value).toBe('03/05/2026');
        expect(w.getComponent({ name: 'DatePicker' }).props()).toMatchObject({
            locale: 'en-US',
            format: 'locale',
            weekStart: 'sun',
        });
    });

    it('shows the date field and an unpressed open-end button beside it', () => {
        const w = mountPicker({ modelValue: '2022-06-30' }, { 'data-testid': 'until' });

        expect(w.get<HTMLInputElement>('input[data-testid="until"]').element.value).toBe(
            '30.06.2022',
        );
        expect(toggle(w).text()).toBe('until today');
        expect(toggle(w).attributes('aria-pressed')).toBe('false');
    });

    it('turns the open end on and empties the date when the button is pressed', async () => {
        const w = mountPicker({ modelValue: '2022-06-30' }, { 'data-testid': 'until' });

        await toggle(w).trigger('click');

        expect(w.emitted('update:openEnd')).toEqual([[true]]);
        expect(w.emitted('update:modelValue')).toEqual([['']]);
        expect(toggle(w).attributes('aria-pressed')).toBe('true');
        expect(w.find('input').exists()).toBe(false);
        expect(w.get('[data-testid="until-today"]').text()).toBe('Today');
    });

    it('does not emit a date when the end is opened over an empty field', async () => {
        const w = mountPicker({ modelValue: '' }, { 'data-testid': 'until' });

        await toggle(w).trigger('click');

        expect(w.emitted('update:openEnd')).toEqual([[true]]);
        expect(w.emitted('update:modelValue')).toBeUndefined();
    });

    it('brings an editable date field back, empty, when the button is pressed again', async () => {
        const w = mountPicker({ openEnd: true }, { 'data-testid': 'until' });

        await toggle(w).trigger('click');

        expect(w.emitted('update:openEnd')).toEqual([[false]]);
        const field = w.get<HTMLInputElement>('input[data-testid="until"]');
        expect(field.element.value).toBe('');
        expect(field.element.disabled).toBe(false);

        await field.setValue('01.02.2023');
        await field.trigger('blur');
        expect(w.emitted('update:modelValue')).toEqual([['2023-02-01']]);
    });

    it('draws the open-end label in the primary role, not in a brand rung', () => {
        const w = mountPicker({ openEnd: true }, { 'data-testid': 'until' });

        const cls = w.get('[data-testid="until-today"]').classes();
        expect(cls).toContain('text-primary');
        expect(cls.some((c) => /^(dark:)?text-brand/.test(c))).toBe(false);
    });

    it('gives the open-end button a focus ring, in the fill ink while it is pressed', async () => {
        const w = mountPicker({}, { 'data-testid': 'until' });

        expect(toggle(w).classes()).toContain('focus-visible:ring-2');
        expect(toggle(w).classes()).toContain('focus-visible:ring-ring');

        await toggle(w).trigger('click');
        expect(toggle(w).classes()).toContain('focus-visible:ring-primary-foreground');
    });

    it('only the button switches: the rest of the row is no click target', async () => {
        const w = mountPicker({}, { 'data-testid': 'until' });

        await w.trigger('click');

        expect(w.emitted('update:openEnd')).toBeUndefined();
    });

    it('takes its button text from the contract when openEndLabel is absent', () => {
        const Harness = defineComponent({
            setup() {
                provideUiLabels({ dateOpenEnd: 'ongoing' });
                return () => h(UntilDatePicker, { modelValue: '', openEnd: false });
            },
        });
        const w = mount(Harness, { attachTo: document.body });
        mounted.push(w);

        expect(w.get('button[aria-pressed]').text()).toBe('ongoing');
    });

    it('lets openEndLabel override the contract', () => {
        const Harness = defineComponent({
            setup() {
                provideUiLabels({ dateOpenEnd: 'ongoing' });
                return () =>
                    h(UntilDatePicker, { modelValue: '', openEnd: false, openEndLabel: 'running' });
            },
        });
        const w = mount(Harness, { attachTo: document.body });
        mounted.push(w);

        expect(w.get('button[aria-pressed]').text()).toBe('running');
    });

    it('locks the button and the field when disabled', () => {
        const w = mountPicker({ disabled: true }, { 'data-testid': 'until' });

        expect(toggle(w).attributes('disabled')).toBeDefined();
        expect(w.get('input').attributes('disabled')).toBeDefined();
    });
});

describe('UntilDatePicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no placeholder, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof UntilDatePicker>['$props']>[] = [
            // @ts-expect-error — the date picker inside writes its own `placeholder`
            { placeholder: 'Pick a day' },
        ];
        expect(written).toHaveLength(1);
    });
});
