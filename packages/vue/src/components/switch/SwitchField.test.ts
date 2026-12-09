import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import SwitchField from './SwitchField.vue';

const control = (wrapper: VueWrapper) => wrapper.get('[role="switch"]');

/** The name a `<label for>` gives the switch, read as assistive technology would. */
function nameOf(wrapper: VueWrapper): string {
    const id = control(wrapper).attributes('id');
    return wrapper.find(`label[for="${id}"]`).text();
}

/** The text the ids in `aria-describedby` name, in order. */
function descriptionOf(wrapper: VueWrapper): string {
    const ids = (control(wrapper).attributes('aria-describedby') ?? '').split(/\s+/);
    return ids
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .filter(Boolean)
        .join(' ');
}

function mountField(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    return mount(SwitchField, {
        props: { label: 'Text the customer', ...props },
        attrs,
        attachTo: document.body,
    });
}

describe('SwitchField', () => {
    it('names the switch by its label', () => {
        const wrapper = mountField();
        expect(nameOf(wrapper)).toBe('Text the customer');
        wrapper.unmount();
    });

    it('describes the switch with the description', () => {
        const wrapper = mountField({ description: 'Sent once, when the job is marked done.' });
        expect(descriptionOf(wrapper)).toBe('Sent once, when the job is marked done.');
        wrapper.unmount();
    });

    it("joins a consumer's aria-describedby", () => {
        const hint = document.createElement('p');
        hint.id = 'sms-cost';
        hint.textContent = 'Each text costs the workshop.';
        document.body.append(hint);
        const wrapper = mountField(
            { description: 'Sent once, when the job is marked done.' },
            { 'aria-describedby': 'sms-cost' },
        );
        expect(control(wrapper).attributes('aria-describedby')!.split(' ')[0]).toBe('sms-cost');
        expect(descriptionOf(wrapper)).toBe(
            'Each text costs the workshop. Sent once, when the job is marked done.',
        );
        wrapper.unmount();
        hint.remove();
    });

    it('toggles from the label', async () => {
        const wrapper = mountField({ modelValue: false });
        await wrapper.get('label').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
        wrapper.unmount();
    });

    it('toggles from the description', async () => {
        const wrapper = mountField({ modelValue: false, description: 'Sent once.' });
        await wrapper.get('[data-slot="switch-field-description"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
        wrapper.unmount();
    });

    it('does not toggle when a press ends a text selection in the description', async () => {
        const wrapper = mountField({ modelValue: false, description: 'Sent once.' });
        const selection = vi
            .spyOn(window, 'getSelection')
            .mockReturnValue({ toString: () => 'Sent' } as Selection);
        try {
            await wrapper.get('[data-slot="switch-field-description"]').trigger('click');
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        } finally {
            selection.mockRestore();
        }
        wrapper.unmount();
    });

    it('does not toggle twice from the switch', async () => {
        const wrapper = mountField({ modelValue: false, description: 'Sent once.' });
        await control(wrapper).trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
        wrapper.unmount();
    });

    it('does nothing when disabled', async () => {
        const wrapper = mountField({
            modelValue: false,
            disabled: true,
            description: 'Sent once.',
        });
        await wrapper.get('label').trigger('click');
        await wrapper.get('[data-slot="switch-field-description"]').trigger('click');
        await control(wrapper).trigger('click');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.get('label').classes()).toEqual(
            expect.arrayContaining(['opacity-50', 'cursor-not-allowed']),
        );
        wrapper.unmount();
    });

    it('keeps its own value when uncontrolled', async () => {
        const wrapper = mountField();
        expect(control(wrapper).attributes('aria-checked')).toBe('false');
        await wrapper.get('label').trigger('click');
        await flushPromises();
        expect(control(wrapper).attributes('aria-checked')).toBe('true');
        wrapper.unmount();
    });

    it('lands the id on the switch', () => {
        const wrapper = mountField({ id: 'notify-done' }, { 'data-testid': 'notify' });
        expect(control(wrapper).attributes('id')).toBe('notify-done');
        expect(control(wrapper).attributes('data-testid')).toBe('notify');
        expect(wrapper.get('label').attributes('for')).toBe('notify-done');
        wrapper.unmount();
    });

    it('merges a consumer class on the row', () => {
        const wrapper = mountField({ class: 'max-w-sm' }, { style: 'margin-top: 4px' });
        const row = wrapper.get('[data-slot="switch-field"]');
        expect(row.classes()).toEqual(expect.arrayContaining(['grid', 'max-w-sm']));
        expect(row.attributes('style')).toContain('margin-top');
        expect(control(wrapper).classes()).not.toContain('max-w-sm');
        wrapper.unmount();
    });

    it('sets the small switch on the label line', () => {
        const small = mountField({ size: 'sm' });
        expect(control(small).classes()).toContain('mt-0.5');
        small.unmount();
        const regular = mountField();
        expect(control(regular).classes()).not.toContain('mt-0.5');
        regular.unmount();
    });
});
