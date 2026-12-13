import { flushPromises, mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { describe, expect, it } from 'vitest';
import SwitchField from './SwitchField.vue';

/** A labelled field in a form, left to keep its own state; records every value it emits. */
function mountInForm() {
    const emitted: boolean[] = [];
    const Host = defineComponent({
        setup: () => () =>
            h('form', [
                h(SwitchField, {
                    label: 'Text the customer',
                    description: 'Sent once, when the job is marked done.',
                    name: 'notify',
                    'onUpdate:modelValue': (value: boolean) => emitted.push(value),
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

describe('SwitchField in a form', () => {
    it('changes once for one press on the switch', async () => {
        const { wrapper, emitted } = mountInForm();
        await wrapper.get('[role="switch"]').trigger('click');
        await settle();
        expect(emitted).toEqual([true]);
        expect(wrapper.get('[role="switch"]').attributes('aria-checked')).toBe('true');
        wrapper.unmount();
    });

    it('changes once for one press on the label', async () => {
        const { wrapper, emitted } = mountInForm();
        (wrapper.get('label').element as HTMLElement).click();
        await settle();
        expect(emitted).toEqual([true]);
        expect(wrapper.get('[role="switch"]').attributes('aria-checked')).toBe('true');
        wrapper.unmount();
    });

    it('changes once for one press on the description', async () => {
        const { wrapper, emitted } = mountInForm();
        await wrapper.get('[data-slot="switch-field-description"]').trigger('click');
        await settle();
        expect(emitted).toEqual([true]);
        expect(wrapper.get('[role="switch"]').attributes('aria-checked')).toBe('true');
        wrapper.unmount();
    });

    it("puts the value in the form's data", async () => {
        const { wrapper, form } = mountInForm();
        expect(new FormData(form).get('notify')).toBeNull();
        await wrapper.get('[role="switch"]').trigger('click');
        await settle();
        expect(new FormData(form).get('notify')).toBe('on');
        wrapper.unmount();
    });

    it('does not forward a click on an input inside the row', async () => {
        const { wrapper, emitted } = mountInForm();
        const input = wrapper.find('[data-slot="switch-field"] input');
        expect(input.exists()).toBe(true);
        input.element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await settle();
        expect(emitted).toEqual([]);
        wrapper.unmount();
    });
});

describe('SwitchField outside a form', () => {
    it('still toggles from the description', async () => {
        const wrapper = mount(SwitchField, {
            props: { label: 'Text the customer', description: 'Sent once.' },
            attachTo: document.body,
        });
        await wrapper.get('[data-slot="switch-field-description"]').trigger('click');
        await settle();
        expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
        wrapper.unmount();
    });

    it('toggles from a press on the row itself', async () => {
        const wrapper = mount(SwitchField, {
            props: { label: 'Text the customer', description: 'Sent once.' },
            attachTo: document.body,
        });
        await wrapper.get('[data-slot="switch-field"]').trigger('click');
        await settle();
        expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
        wrapper.unmount();
    });
});
