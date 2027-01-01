import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import SegmentedChoice from './SegmentedChoice.vue';
import type { SegmentedOption } from './segmentedOption';

const options: SegmentedOption[] = [
    { value: 'own', label: 'Own bench' },
    { value: 'group', label: 'Group rear_wheel_team' },
];

const mountChoice = (label?: (scope: { option: SegmentedOption }) => unknown) =>
    mount(SegmentedChoice, {
        props: { modelValue: 'own', options, groupLabel: 'Visibility' },
        slots: label ? { label } : {},
    });

describe('SegmentedChoice label slot', () => {
    it('draws an option in place of its label, and the label names it', () => {
        const wrapper = mountChoice(({ option }) =>
            option.value === 'group' ? ['Group rear_', h('wbr'), 'wheel_', h('wbr'), 'team'] : [],
        );
        const group = wrapper.get('[data-testid="segmented-group"]');
        expect(group.element.querySelectorAll('wbr')).toHaveLength(2);
        expect(group.text()).toBe('Group rear_wheel_team');
        expect(group.attributes('aria-label')).toBe('Group rear_wheel_team');
        // A slot that draws nothing for an option leaves it its label, and no attribute.
        const own = wrapper.get('[data-testid="segmented-own"]');
        expect(own.text()).toBe('Own bench');
        expect(own.attributes('aria-label')).toBeUndefined();
    });

    it('chooses an option drawn by the slot', async () => {
        const wrapper = mountChoice(({ option }) => h('b', option.label));
        await wrapper.get('[data-testid="segmented-group"] b').trigger('click');
        expect(wrapper.emitted('update:modelValue')).toEqual([['group']]);
    });

    it('draws a plain label as it did', () => {
        const wrapper = mountChoice();
        const own = wrapper.get('[data-testid="segmented-own"]');
        expect(own.element.innerHTML).toBe('Own bench');
        expect(own.attributes('aria-label')).toBeUndefined();
    });
});
