import { mount, type VueWrapper } from '@vue/test-utils';
import { defineComponent, h, nextTick, ref } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import RadioGroup from './RadioGroup.vue';
import type { RadioOption } from './radioOption';

const OPTIONS: RadioOption[] = [
    { value: 'sms', label: 'Text message', description: 'Sent as soon as the job is ready.' },
    { value: 'phone', label: 'Phone call', description: "On the front desk's call list." },
    {
        value: 'email',
        label: 'Email',
        description: 'A written note.',
        disabled: true,
        reason: 'No email address on file for this customer.',
    },
    { value: 'post', label: 'Letter' },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function make(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(RadioGroup, {
        props: { options: OPTIONS, groupLabel: 'How should we tell the customer?', ...props },
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}
const radios = (w: VueWrapper) => w.findAll('[role="radio"]');
const checked = (w: VueWrapper) =>
    radios(w)
        .filter((r) => r.attributes('aria-checked') === 'true')
        .map((r) => r.find('[data-slot="radio-label"]').text());

describe('RadioGroup', () => {
    it('is a radiogroup named by groupLabel', () => {
        const root = make().get('[data-slot="radio-group"]');
        expect(root.attributes('role')).toBe('radiogroup');
        expect(root.attributes('aria-label')).toBe('How should we tell the customer?');
        expect(radios(make())).toHaveLength(4);
    });

    it('draws a label and a description per option', () => {
        const first = radios(make())[0]!;
        expect(first.attributes('data-slot')).toBe('radio-option');
        expect(first.attributes('type')).toBe('button');
        expect(first.get('[data-slot="radio-label"]').text()).toBe('Text message');
        expect(first.get('[data-slot="radio-description"]').text()).toBe(
            'Sent as soon as the job is ready.',
        );
        expect(radios(make())[3]!.find('[data-slot="radio-description"]').exists()).toBe(false);
    });

    it('marks the chosen option and only that one', () => {
        const wrapper = make({ modelValue: 'phone' });
        expect(checked(wrapper)).toEqual(['Phone call']);
        const circle = radios(wrapper)[1]!.get('[data-slot="radio-indicator"]');
        for (const cls of [
            'rounded-full',
            'group-aria-checked:bg-primary',
            'group-aria-checked:border-primary',
        ])
            expect(circle.classes()).toContain(cls);
        expect(radios(wrapper)[1]!.find('[data-slot="radio-dot"]').classes()).toContain(
            'group-aria-checked:block',
        );
    });

    it('asks for the clicked option', async () => {
        const wrapper = make({ modelValue: 'sms' });
        await radios(wrapper)[1]!.trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([['phone']]);
    });

    it('keeps its own value when uncontrolled', async () => {
        const wrapper = make();
        expect(checked(wrapper)).toEqual([]);
        await radios(wrapper)[1]!.trigger('click');
        expect(checked(wrapper)).toEqual(['Phone call']);
    });

    it('shows a v-model set back to undefined as nothing chosen, and submits nothing', async () => {
        const value = ref<string | undefined>(undefined);
        const Host = defineComponent({
            setup: () => () =>
                h(RadioGroup, {
                    options: OPTIONS,
                    groupLabel: 'How should we tell the customer?',
                    name: 'contact',
                    modelValue: value.value,
                    'onUpdate:modelValue': (next: string) => (value.value = next),
                }),
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await radios(wrapper)[1]!.trigger('click');
        expect(checked(wrapper)).toEqual(['Phone call']);
        expect(wrapper.find('[data-slot="radio-input"]').exists()).toBe(true);
        value.value = undefined;
        await nextTick();
        expect(checked(wrapper)).toEqual([]);
        expect(wrapper.find('[data-slot="radio-input"]').exists()).toBe(false);
    });

    it('holds a value given without a listener', async () => {
        const wrapper = make({ modelValue: 'sms' });
        await radios(wrapper)[1]!.trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([['phone']]);
        expect(checked(wrapper)).toEqual(['Text message']);
    });

    it('asks for nothing when the chosen option is pressed again', async () => {
        const wrapper = make({ modelValue: 'phone' });
        await radios(wrapper)[1]!.trigger('click');
        await radios(wrapper)[1]!.trigger('keydown', { key: ' ' });
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('submits nothing while nothing is chosen, the group is disabled or the choice is gone', async () => {
        expect(make({ name: 'contact' }).find('[data-slot="radio-input"]').exists()).toBe(false);
        const off = make({ name: 'contact', modelValue: 'phone', disabled: true });
        expect(off.find('[data-slot="radio-input"]').exists()).toBe(false);
        const gone = make({ name: 'contact', modelValue: 'phone' });
        expect(gone.find('[data-slot="radio-input"]').exists()).toBe(true);
        await gone.setProps({ options: OPTIONS.filter((o) => o.value !== 'phone') });
        expect(checked(gone)).toEqual([]);
        expect(gone.find('[data-slot="radio-input"]').exists()).toBe(false);
    });

    it('submits nothing while the chosen option is disabled, as a disabled native radio', () => {
        const locked = make({ name: 'contact', modelValue: 'email' });
        expect(checked(locked)).toEqual(['Email']);
        expect(locked.find('[data-slot="radio-input"]').exists()).toBe(false);
    });

    it('leaves an arrow pressed with a modifier to the browser', async () => {
        const wrapper = make({ modelValue: 'sms' });
        for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
            const event = new KeyboardEvent('keydown', {
                key: 'ArrowDown',
                bubbles: true,
                cancelable: true,
                [modifier]: true,
            });
            radios(wrapper)[0]!.element.dispatchEvent(event);
            expect(event.defaultPrevented, modifier).toBe(false);
        }
        await nextTick();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('moves and chooses with the arrows', async () => {
        const Host = defineComponent({
            setup() {
                const value = ref('sms');
                return () =>
                    h(RadioGroup, {
                        options: OPTIONS,
                        groupLabel: 'g',
                        modelValue: value.value,
                        'onUpdate:modelValue': (v: string) => (value.value = v),
                    });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await radios(wrapper)[0]!.trigger('keydown', { key: 'ArrowDown' });
        expect(checked(wrapper)).toEqual(['Phone call']);
        expect(document.activeElement).toBe(radios(wrapper)[1]!.element);
        await radios(wrapper)[1]!.trigger('keydown', { key: 'ArrowRight' });
        expect(checked(wrapper)).toEqual(['Letter']);
        await radios(wrapper)[3]!.trigger('keydown', { key: 'ArrowUp' });
        expect(checked(wrapper)).toEqual(['Phone call']);
        await radios(wrapper)[1]!.trigger('keydown', { key: 'ArrowLeft' });
        expect(checked(wrapper)).toEqual(['Text message']);
    });

    it('wraps from the last option to the first and back', async () => {
        const wrapper = make({ modelValue: 'post' });
        await radios(wrapper)[3]!.trigger('keydown', { key: 'ArrowDown' });
        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['sms']);
        await wrapper.setProps({ modelValue: 'sms' });
        await radios(wrapper)[0]!.trigger('keydown', { key: 'ArrowUp' });
        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['post']);
    });

    it('jumps to the ends with Home and End', async () => {
        const wrapper = make({ modelValue: 'phone' });
        await radios(wrapper)[1]!.trigger('keydown', { key: 'End' });
        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['post']);
        await radios(wrapper)[1]!.trigger('keydown', { key: 'Home' });
        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['sms']);
    });

    it('steps over a disabled option', async () => {
        const wrapper = make({ modelValue: 'phone' });
        await radios(wrapper)[1]!.trigger('keydown', { key: 'ArrowDown' });
        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['post']);
        await radios(wrapper)[2]!.trigger('click');
        expect(wrapper.emitted('update:modelValue')).toHaveLength(1);
        expect(radios(wrapper)[2]!.attributes('aria-disabled')).toBe('true');
    });

    it('chooses the focused option with Space and ignores Enter', async () => {
        const wrapper = make({ modelValue: 'sms' });
        const enter = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        radios(wrapper)[1]!.element.dispatchEvent(enter);
        expect(enter.defaultPrevented).toBe(true);
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        await radios(wrapper)[1]!.trigger('keydown', { key: ' ' });
        expect(wrapper.emitted('update:modelValue')).toEqual([['phone']]);
    });

    it('is one tab stop', () => {
        const wrapper = make({ modelValue: 'phone' });
        expect(radios(wrapper).map((r) => r.attributes('tabindex'))).toEqual([
            '-1',
            '0',
            '-1',
            '-1',
        ]);
    });

    it('offers the first enabled option when nothing is chosen', () => {
        const wrapper = make();
        expect(radios(wrapper).map((r) => r.attributes('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
        ]);
    });

    it('shows a disabled chosen option as checked but makes the first enabled one the tab stop', async () => {
        const wrapper = make({ modelValue: 'email' });
        expect(checked(wrapper)).toEqual(['Email']);
        expect(radios(wrapper).map((r) => r.attributes('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
        ]);
        await radios(wrapper)[0]!.trigger('keydown', { key: 'ArrowDown' });
        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['phone']);
    });

    it('checks nothing for a value that names no option', () => {
        expect(checked(make({ modelValue: 'fax' }))).toEqual([]);
    });

    it('has no tab stop and chooses nothing when every option is disabled', async () => {
        const wrapper = make({ disabled: true, modelValue: 'sms' });
        expect(radios(wrapper).map((r) => r.attributes('tabindex'))).toEqual([
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        await radios(wrapper)[1]!.trigger('click');
        await radios(wrapper)[0]!.trigger('keydown', { key: 'ArrowDown' });
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.get('[role="radiogroup"]').attributes('aria-disabled')).toBe('true');
    });

    it("reads a disabled option's reason with it", () => {
        const wrapper = make();
        const email = radios(wrapper)[2]!;
        const ids = email.attributes('aria-describedby')!.split(' ');
        const texts = ids.map((id) => document.getElementById(id)?.textContent);
        expect(texts).toEqual(['A written note.', 'No email address on file for this customer.']);
        const reason = email.get('[data-slot="radio-reason"]');
        expect(reason.classes().join(' ')).not.toContain('opacity');
        expect(email.get('[data-slot="radio-description"]').classes().join(' ')).not.toContain(
            'opacity',
        );
        const labelId = email.attributes('aria-labelledby')!;
        expect(document.getElementById(labelId)?.textContent).toBe('Email');
        expect(radios(wrapper)[3]!.attributes('aria-describedby')).toBeUndefined();
    });

    it('draws the invalid edge on every circle at full strength', () => {
        const wrapper = make({}, { 'aria-invalid': 'true' });
        const root = wrapper.get('[role="radiogroup"]');
        expect(root.attributes('aria-invalid')).toBe('true');
        expect(root.classes()).toContain('group/rg');
        for (const circle of wrapper.findAll('[data-slot="radio-indicator"]')) {
            expect(circle.classes()).toContain('group-aria-invalid/rg:border-destructive');
            expect(circle.classes()).toContain('group-aria-invalid/rg:ring-destructive/20');
            expect(circle.classes()).toContain('dark:group-aria-invalid/rg:ring-destructive/40');
            expect(circle.classes().join(' ')).not.toMatch(/border-destructive\/\d/);
        }
    });

    it('carries aria-required', () => {
        expect(
            make({ required: true }).get('[role="radiogroup"]').attributes('aria-required'),
        ).toBe('true');
        expect(make().get('[role="radiogroup"]').attributes('aria-required')).toBeUndefined();
    });

    // Pins the Vue half of what the React group now does: a fallthrough attribute reaches the
    // group whatever `required` is.
    it('takes aria-required from the attributes it is given', () => {
        expect(
            make({}, { 'aria-required': 'true' })
                .get('[role="radiogroup"]')
                .attributes('aria-required'),
        ).toBe('true');
    });

    // Fails if: `required` overrides an explicit `aria-required`; both packages give the attribute's.
    it('gives an explicit aria-required over required', () => {
        expect(
            make({ required: true }, { 'aria-required': 'false' })
                .get('[role="radiogroup"]')
                .attributes('aria-required'),
        ).toBe('false');
    });

    // Fails if: a group with no name stays silent in development, as Tabs and Dialog do not.
    it('warns once in development when it has no name', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mount(RadioGroup, { props: { options: OPTIONS } });
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`RadioGroup`');
        wrapper.unmount();
        for (const attrs of [
            { 'aria-label': 'Contact by' },
            { 'aria-labelledby': 'contact-label' },
        ]) {
            mount(RadioGroup, { props: { options: OPTIONS }, attrs }).unmount();
        }
        mount(RadioGroup, { props: { options: OPTIONS, groupLabel: 'Contact by' } }).unmount();
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });

    // Fails if: `groupLabel` is required again (Vue warns of a missing required prop).
    it('is named by an aria-labelledby without groupLabel', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mount(RadioGroup, {
            props: { options: OPTIONS },
            attrs: { 'aria-labelledby': 'contact-label' },
        });
        const root = wrapper.get('[data-slot="radio-group"]');
        expect(root.attributes('aria-labelledby')).toBe('contact-label');
        expect(root.attributes('aria-label')).toBeUndefined();
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
        wrapper.unmount();
    });

    it('writes the value into a hidden input when named', async () => {
        const wrapper = make({ name: 'contact', modelValue: 'phone' });
        const input = wrapper.get('[data-slot="radio-input"]');
        expect(input.attributes('type')).toBe('hidden');
        expect(input.attributes('name')).toBe('contact');
        expect((input.element as HTMLInputElement).value).toBe('phone');
        expect(make().find('[data-slot="radio-input"]').exists()).toBe(false);
    });

    it('puts the id and the class on the group', () => {
        const root = make({ id: 'contact', class: 'mt-2' }).get('[role="radiogroup"]');
        expect(root.attributes('id')).toBe('contact');
        expect(root.classes()).toContain('mt-2');
    });

    it('lays the list out vertically by default and horizontally on request', () => {
        const vertical = make().get('[role="radiogroup"]');
        expect(vertical.classes()).toContain('grid');
        expect(vertical.attributes('aria-orientation')).toBe('vertical');
        const horizontal = make({ orientation: 'horizontal' }).get('[role="radiogroup"]');
        expect(horizontal.classes()).toContain('flex');
        expect(horizontal.classes()).toContain('gap-x-[22px]');
        expect(horizontal.attributes('aria-orientation')).toBe('horizontal');
    });

    it('puts the focus ring on the circle', () => {
        const wrapper = make();
        expect(wrapper.get('[data-slot="radio-indicator"]').classes()).toContain(
            'group-focus-visible:ring-2',
        );
        expect(radios(wrapper)[0]!.classes()).toContain('outline-none');
        expect(radios(wrapper)[0]!.classes()).not.toContain('focus-visible:ring-2');
    });

    it('fades a disabled option’s circle and label', () => {
        const email = radios(make())[2]!;
        expect(email.get('[data-slot="radio-indicator"]').classes()).toContain(
            'group-aria-disabled:opacity-50',
        );
        expect(email.get('[data-slot="radio-label"]').classes()).toContain(
            'group-aria-disabled:opacity-50',
        );
    });
});
