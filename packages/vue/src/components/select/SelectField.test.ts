import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { provideUiLabels } from '../../labels';
import FormField from '../form-field/FormField.vue';
import SelectField from './SelectField.vue';
import type { SelectFieldOption } from './types';

// Hooks run last-registered first: the wrappers unmount, then the body is emptied.
afterEach(() => {
    document.body.innerHTML = '';
});
enableAutoUnmount(afterEach);

const sizes: readonly SelectFieldOption[] = [
    { value: 's', label: 'Small' },
    { value: 'm', label: 'Medium' },
    { value: 'l', label: 'Large' },
    { value: 'xl', label: 'XL', disabled: true },
];

/** The engine mounts the list across turns, so a step waits on a real timer. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 30));

const trigger = (): HTMLElement => document.body.querySelector('[role="combobox"]')!;
const options = (): HTMLElement[] => [
    ...document.body.querySelectorAll<HTMLElement>('[role="option"]'),
];
const option = (name: string): HTMLElement => {
    const found = options().find((o) => o.textContent?.trim() === name);
    if (!found) throw new Error(`the open list offers no option named "${name}"`);
    return found;
};

/** The documented path: focus the trigger, press Enter, then press the option. */
async function choose(name: string): Promise<void> {
    trigger().focus();
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle();
    const row = option(name);
    row.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
    row.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0 }),
    );
    await settle();
}

const mountField = (props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) =>
    mount(SelectField, {
        props: { options: sizes, ...props },
        attrs,
        attachTo: document.body,
    });

describe('SelectField', () => {
    it('draws one tag as a full-width select', () => {
        const wrapper = mountField();
        const classes = wrapper.get('[data-slot="select-trigger"]').classes();
        expect(classes).toContain('w-full');
        expect(classes).not.toContain('w-fit');
    });

    it('lists the options and chooses one', async () => {
        const wrapper = mountField();
        await choose('Medium');
        expect(wrapper.emitted('update:modelValue')).toEqual([['m']]);
    });

    it('draws a disabled option disabled', async () => {
        mountField();
        trigger().focus();
        trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await settle();
        expect(options().map((o) => o.textContent?.trim())).toEqual([
            'Small',
            'Medium',
            'Large',
            'XL',
        ]);
        expect(option('XL').getAttribute('aria-disabled')).toBe('true');
    });

    it("uses the label contract's placeholder", () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({ selectPlaceholder: 'Pick a size…' });
                return () => h(SelectField, { options: sizes });
            },
        });
        const host = mount(Host, { attachTo: document.body });
        expect(host.get('[data-slot="select-trigger"]').text()).toBe('Pick a size…');
        host.unmount();
        expect(mountField().get('[data-slot="select-trigger"]').text()).toBe('Select…');
    });

    it('takes a placeholder of its own', () => {
        const wrapper = mountField({ placeholder: 'Frame size' });
        expect(wrapper.get('[data-slot="select-trigger"]').text()).toBe('Frame size');
    });

    it('does not draw an option with an empty value', async () => {
        mountField({ options: [{ value: '', label: 'None' }, ...sizes] });
        trigger().focus();
        trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await settle();
        expect(options().map((o) => o.textContent?.trim())).not.toContain('None');
        expect(options()).toHaveLength(4);
    });

    it('lands id, aria-describedby and aria-invalid on the trigger', () => {
        const wrapper = mount(
            {
                components: { FormField, SelectField },
                setup: () => ({ sizes }),
                template: `<FormField label="Frame size" error="Choose a size.">
                    <template #default="{ id, describedBy }">
                        <SelectField :id="id" :aria-describedby="describedBy" aria-invalid="true" :options="sizes" />
                    </template>
                    <template #note>Measured from the seat tube.</template>
                </FormField>`,
            },
            { attachTo: document.body },
        );
        const button = wrapper.get('[data-slot="select-trigger"]');
        const label = wrapper.get('label');
        expect(label.attributes('for')).toBe(button.attributes('id'));
        const described = button.attributes('aria-describedby')!.split(' ');
        const texts = described.map((id) => document.getElementById(id)?.textContent?.trim());
        expect(texts).toEqual(['Measured from the seat tube.', 'Choose a size.']);
        expect(button.attributes('aria-invalid')).toBe('true');
        expect(button.classes()).toContain('aria-invalid:border-destructive');
        // Nothing of the attributes lands anywhere else.
        expect(wrapper.findAll('[aria-invalid]')).toHaveLength(1);
    });

    it('disables the trigger', () => {
        const wrapper = mountField({ disabled: true });
        expect(wrapper.get('[data-slot="select-trigger"]').attributes('disabled')).toBeDefined();
    });

    it('keeps a value the options do not hold', async () => {
        const wrapper = mountField({ modelValue: 'xxl', placeholder: 'Frame size' });
        await settle();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        // The placeholder's words, as the React field shows them; the trigger is not marked as
        // showing a placeholder, because a value is held.
        expect(wrapper.get('[data-slot="select-value"]').text()).toBe('Frame size');
        expect(wrapper.get('[data-slot="select-trigger"]').attributes('data-placeholder')).toBe(
            undefined,
        );
        expect(wrapper.props('modelValue')).toBe('xxl');
    });

    it('keeps its own value when uncontrolled', async () => {
        mountField();
        await choose('Large');
        expect(trigger().textContent?.trim()).toBe('Large');
    });

    it('follows a parent that owns the value', async () => {
        const chosen = ref('s');
        const wrapper = mount(
            {
                components: { SelectField },
                setup: () => ({ chosen, sizes }),
                template: `<SelectField v-model="chosen" :options="sizes" />`,
            },
            { attachTo: document.body },
        );
        // The closed list registers its options on a later turn, and the label comes from them.
        await settle();
        expect(wrapper.get('[data-slot="select-trigger"]').text()).toBe('Small');
        await choose('Medium');
        expect(chosen.value).toBe('m');
    });

    it('submits through name', async () => {
        mount(
            {
                components: { SelectField },
                setup: () => ({ sizes }),
                template: `<form><SelectField name="frame" model-value="l" required :options="sizes" /></form>`,
            },
            { attachTo: document.body },
        );
        await settle();
        const form = document.body.querySelector('form')!;
        expect(new FormData(form).get('frame')).toBe('l');
        expect(form.querySelector('select')?.required).toBe(true);
    });

    it('merges a consumer class on the trigger', () => {
        const wrapper = mountField({}, { class: 'w-64' });
        const classes = wrapper.get('[data-slot="select-trigger"]').classes();
        expect(classes).toContain('w-64');
        expect(classes).not.toContain('w-full');
    });

    it('takes the small size', () => {
        const wrapper = mountField({ size: 'sm' });
        expect(wrapper.get('[data-slot="select-trigger"]').attributes('data-size')).toBe('sm');
    });

    it('follows the documented test path', async () => {
        const wrapper = mount(
            {
                components: { FormField, SelectField },
                setup: () => ({ sizes }),
                template: `<FormField label="Frame size">
                    <template #default="{ id, describedBy }">
                        <SelectField :id="id" :aria-describedby="describedBy" :options="sizes" />
                    </template>
                </FormField>`,
            },
            { attachTo: document.body },
        );
        // Find the trigger by its role and name, open it with focus and Enter, press the option.
        const named = [...document.body.querySelectorAll<HTMLElement>('[role="combobox"]')].find(
            (el) => document.querySelector(`label[for="${el.id}"]`)?.textContent === 'Frame size',
        )!;
        named.focus();
        named.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await settle();
        const row = option('Medium');
        row.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
        row.dispatchEvent(
            new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0 }),
        );
        await settle();
        expect(wrapper.findComponent(SelectField).emitted('update:modelValue')).toEqual([['m']]);
    });
});

describe('SelectField link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof SelectField>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});
