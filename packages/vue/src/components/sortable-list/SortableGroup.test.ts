import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { h } from 'vue';
import SortableGroup from './SortableGroup.vue';
import SortableList from './SortableList.vue';

describe('SortableGroup', () => {
    it('renders its slot', () => {
        const wrapper = mount(SortableGroup, {
            props: { label: 'Workshop' },
            slots: { default: () => h('div', { 'data-own': '' }, 'Benches') },
        });
        expect(wrapper.find('[data-own]').text()).toBe('Benches');
        wrapper.unmount();
    });

    it('is the root of the live regions, and its lists draw none', () => {
        const wrapper = mount(SortableGroup, {
            props: { label: 'Workshop' },
            slots: {
                default: () =>
                    h(SortableList, {
                        listId: 'bench-1',
                        label: 'Bench 1 · Mara',
                        items: [{ id: '1040', label: '#1040 Gear tune' }],
                    }),
            },
        });
        const root = wrapper.find('[data-slot="sortable-group"]');
        expect(root.find('[data-slot="sortable-group-live"]').attributes('role')).toBe('status');
        expect(root.find('[data-slot="sortable-group-alert"]').attributes('role')).toBe('alert');
        expect(wrapper.find('[data-slot="sortable-list-live"]').exists()).toBe(false);
        wrapper.unmount();
    });

    it('takes the consumer’s class and attributes on its root', () => {
        const wrapper = mount(SortableGroup, {
            props: { label: 'Workshop', class: 'grid gap-4' },
            attrs: { id: 'benches', 'data-own': 'yes' },
        });
        const root = wrapper.find('[data-slot="sortable-group"]');
        expect(root.classes()).toEqual(['grid', 'gap-4']);
        expect(root.attributes('id')).toBe('benches');
        expect(root.attributes('data-own')).toBe('yes');
        expect(root.attributes('role')).toBe('group');
        expect(root.attributes('aria-label')).toBe('Workshop');
        wrapper.unmount();
    });
});
