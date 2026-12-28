import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { describe, expect, it } from 'vitest';
import CheckboxField from './CheckboxField.vue';

/** A labelled field in a form, left to keep its own state; records every value it emits. */
function mountInForm(attrs: Record<string, unknown> = {}, props: Record<string, unknown> = {}) {
    const emitted: boolean[] = [];
    const Host = defineComponent({
        setup: () => () =>
            h('form', [
                h(CheckboxField, {
                    label: 'Notify the customer',
                    description: 'Sends an email when the job is done.',
                    name: 'notify',
                    'onUpdate:modelValue': (value: boolean) => emitted.push(value),
                    ...props,
                    ...attrs,
                }),
            ]),
    });
    const wrapper = mount(Host, { attachTo: document.body });
    const form = wrapper.get('form').element as HTMLFormElement;
    return { wrapper, form, emitted };
}

const settle = async () => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
};

describe('CheckboxField in a form', () => {
    it('changes once for one press on the box', async () => {
        const { wrapper, emitted } = mountInForm();
        await wrapper.get('[role="checkbox"]').trigger('click');
        await settle();
        expect(emitted).toEqual([true]);
        expect(wrapper.get('[role="checkbox"]').attributes('aria-checked')).toBe('true');
        wrapper.unmount();
    });

    it('changes once for one press on the label', async () => {
        const { wrapper, emitted } = mountInForm();
        (wrapper.get('label').element as HTMLElement).click();
        await settle();
        expect(emitted).toEqual([true]);
        wrapper.unmount();
    });

    it('changes once for one press on the description', async () => {
        const { wrapper, emitted } = mountInForm();
        await wrapper.get('[data-slot="checkbox-field-description"]').trigger('click');
        await settle();
        expect(emitted).toEqual([true]);
        wrapper.unmount();
    });

    it("puts the value in the form's data", async () => {
        const { wrapper, form } = mountInForm();
        expect(new FormData(form).get('notify')).toBeNull();
        await wrapper.get('[role="checkbox"]').trigger('click');
        await settle();
        expect(new FormData(form).get('notify')).toBe('on');
        wrapper.unmount();
    });

    it('hands required to the box', async () => {
        const { wrapper } = mountInForm({ required: true });
        await settle();
        expect(wrapper.get('[role="checkbox"]').attributes('aria-required')).toBe('true');
        expect(
            (wrapper.find('[data-slot="checkbox-field"] input').element as HTMLInputElement)
                .required,
        ).toBe(true);
        wrapper.unmount();
    });

    it('posts nothing when disabled with a reason, and posts with a reason alone', async () => {
        const reason = 'The customer has no email address on file.';
        const posted = async (props: Record<string, unknown>) => {
            const { wrapper, form } = mountInForm({}, { modelValue: true, ...props });
            await settle();
            const value = new FormData(form).get('notify');
            wrapper.unmount();
            return value;
        };
        expect(await posted({ disabled: true, disabledReason: reason })).toBeNull();
        expect(await posted({ disabledReason: reason })).toBe('on');
        expect(await posted({ disabled: true })).toBeNull();
        expect(await posted({})).toBe('on');
    });

    it('does not forward a click on an input inside the row', async () => {
        const { wrapper, emitted } = mountInForm();
        const input = wrapper.find('[data-slot="checkbox-field"] input');
        expect(input.exists()).toBe(true);
        input.element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await settle();
        expect(emitted).toEqual([]);
        wrapper.unmount();
    });
});
