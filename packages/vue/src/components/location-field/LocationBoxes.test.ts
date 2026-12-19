import { LOCATION_FIELD_LABELS } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import LocationBoxes from './LocationBoxes.vue';

const base = {
    precision: 6,
    text: LOCATION_FIELD_LABELS,
    disabled: false,
    readonly: false,
    invalid: false,
};

describe('LocationBoxes', () => {
    it('shows a holdable point in its shortest form and anything else empty', () => {
        const shown = mount(LocationBoxes, {
            props: { ...base, modelValue: { lat: 50.5, lng: -0 } },
        });
        expect(shown.findAll('input').map((i) => i.element.value)).toEqual(['50.5', '0']);
        const out = mount(LocationBoxes, {
            props: { ...base, modelValue: { lat: Number.NaN, lng: 1 } },
        });
        expect(out.findAll('input').map((i) => i.element.value)).toEqual(['', '']);
    });

    it('follows a new value from the parent', async () => {
        const wrapper = mount(LocationBoxes, { props: { ...base, modelValue: null } });
        await wrapper.setProps({ modelValue: { lat: 1.25, lng: 2 } });
        expect(wrapper.findAll('input').map((i) => i.element.value)).toEqual(['1.25', '2']);
    });

    it('marks a read-only box dashed and its input read-only', () => {
        const wrapper = mount(LocationBoxes, {
            props: { ...base, readonly: true, modelValue: null },
        });
        expect(wrapper.get('[data-slot="location-field-box"]').classes()).toContain(
            'border-dashed',
        );
        expect(wrapper.get('input').attributes('readonly')).toBeDefined();
    });

    it("overwrites typed text with a parent value equal to the boxes' last write", async () => {
        const wrapper = mount(LocationBoxes, { props: { ...base, modelValue: null } });
        const [lat, lng] = wrapper.findAll('input');
        await lat!.setValue('50.95');
        await lng!.setValue('7');
        await lng!.trigger('keydown', { key: 'Enter' });
        expect(wrapper.emitted('update:modelValue')).toEqual([[{ lat: 50.95, lng: 7 }]]);
        await lat!.setValue('51');
        await wrapper.setProps({ modelValue: { lat: 50.95, lng: 7 } });
        expect(lat!.element.value).toBe('50.95');
    });
});
