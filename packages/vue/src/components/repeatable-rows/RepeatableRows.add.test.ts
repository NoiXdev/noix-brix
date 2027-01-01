import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import RepeatableRows from './RepeatableRows.vue';

const LONG = 'Add front_derailleur_cable_housing_replacement_2026';

function addOf(rows: string[]) {
    const wrapper = mount(RepeatableRows<string>, {
        props: {
            modelValue: rows,
            columns: [{ key: 'part', label: 'Part' }],
            create: () => '',
            addLabel: LONG,
        },
    });
    const slot = wrapper.get('[data-slot="repeatable-rows-add"]');
    return { slot, button: slot.get('button') };
}

describe('RepeatableRows add button', () => {
    it.each([
        ['under the rows', ['Chain']],
        ['in the empty state', []],
    ])('wraps a long label inside the width it has, %s', (_where, rows) => {
        const { slot, button } = addOf(rows);
        expect(slot.classes()).toEqual(expect.arrayContaining(['min-w-0', 'max-w-full']));
        expect(button.classes()).toEqual(
            expect.arrayContaining(['h-auto', 'max-w-full', 'whitespace-normal', 'wrap-anywhere']),
        );
        expect(button.classes()).not.toContain('whitespace-nowrap');
        expect(button.text()).toBe(LONG);
    });

    it('keeps the small button for a short label: at least its 28px, and its type', () => {
        const { button } = addOf(['Chain']);
        expect(button.classes()).toEqual(
            expect.arrayContaining(['min-h-7', 'px-2.5', 'text-[0.8rem]']),
        );
        expect(button.classes()).not.toContain('h-7');
        expect(button.attributes('data-size')).toBe('sm');
    });
});
