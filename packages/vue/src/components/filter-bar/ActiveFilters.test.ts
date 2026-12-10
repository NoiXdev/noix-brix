import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { provideUiLabels } from '../../labels';
import ActiveFilters from './ActiveFilters.vue';

enableAutoUnmount(afterEach);

const FILTERS = [
    { id: 'mechanic', label: 'Mechanic: Pavel Idris' },
    { id: 'booked', label: 'Booked: this week' },
];

/** The pills under a parent that drops a filter when its pill asks. */
function harness(start = FILTERS) {
    const filters = ref(start);
    const resets: number[] = [];
    const wrapper = mount(
        defineComponent({
            setup: () => () =>
                h(ActiveFilters, {
                    filters: filters.value,
                    onRemove: (id: string) =>
                        (filters.value = filters.value.filter((f) => f.id !== id)),
                    onReset: () => resets.push(1),
                }),
        }),
        { attachTo: document.body },
    );
    return { wrapper, filters, resets };
}

describe('ActiveFilters', () => {
    it('draws a neutral removable chip per filter with a border edge, then Reset', () => {
        const { wrapper } = harness();
        const root = wrapper.get('[data-slot="active-filters"]');
        expect(root.classes()).toEqual(['contents']);
        const chips = wrapper.findAll('[data-slot="chip"]');
        expect(chips.map((c) => c.get('[data-slot="chip-label"]').text())).toEqual([
            'Mechanic: Pavel Idris',
            'Booked: this week',
        ]);
        for (const chip of chips) {
            expect(chip.attributes('data-kind')).toBe('removable');
            expect(chip.attributes('data-tone')).toBe('neutral');
            expect(chip.classes()).toContain('border-border');
            expect(chip.classes()).not.toContain('border-transparent');
            expect(chip.classes()).toContain('max-w-[24ch]');
            expect(chip.classes()).not.toContain('max-w-full');
        }
        const reset = wrapper.get('[data-slot="active-filters-reset"]');
        expect(reset.element.tagName).toBe('BUTTON');
        expect(reset.attributes('type')).toBe('button');
        expect(reset.text()).toBe('Reset filters');
        expect(reset.classes()).toEqual(
            expect.arrayContaining([
                'text-primary-on-wash',
                'text-[12.5px]',
                'font-medium',
                'hover:underline',
                'focus-visible:ring-2',
                'focus-visible:ring-offset-2',
            ]),
        );
        // The reset follows the pills.
        expect(reset.element.previousElementSibling).toBe(chips[1]!.element);
    });

    it('names each remove button', () => {
        const { wrapper } = harness();
        expect(
            wrapper.findAll('[data-slot="chip-remove"]').map((b) => b.attributes('aria-label')),
        ).toEqual(['Remove filter Mechanic: Pavel Idris', 'Remove filter Booked: this week']);
    });

    it('takes its wording from the label contract', () => {
        const wrapper = mount(
            defineComponent({
                setup() {
                    provideUiLabels({
                        filterRemove: 'Filter {label} entfernen',
                        filterReset: 'Filter zurücksetzen',
                    });
                    return () => h(ActiveFilters, { filters: FILTERS.slice(0, 1) });
                },
            }),
        );
        expect(wrapper.get('[data-slot="chip-remove"]').attributes('aria-label')).toBe(
            'Filter Mechanic: Pavel Idris entfernen',
        );
        expect(wrapper.get('[data-slot="active-filters-reset"]').text()).toBe(
            'Filter zurücksetzen',
        );
    });

    it('emits remove with the id, and reset', async () => {
        const wrapper = mount(ActiveFilters, { props: { filters: FILTERS } });
        await wrapper.findAll('[data-slot="chip-remove"]')[1]!.trigger('click');
        expect(wrapper.emitted('remove')).toEqual([['booked']]);
        await wrapper.get('[data-slot="active-filters-reset"]').trigger('click');
        expect(wrapper.emitted('reset')).toEqual([[]]);
    });

    it('moves focus to the next pill when one goes', async () => {
        const { wrapper } = harness();
        const first = wrapper.findAll('[data-slot="chip-remove"]')[0]!;
        (first.element as HTMLElement).focus();
        await first.trigger('click');
        await nextTick();
        expect(document.activeElement).toBe(wrapper.get('[data-slot="chip-remove"]').element);
    });

    it('hands focus to reset when the last pill goes', async () => {
        const { wrapper, filters } = harness(FILTERS.slice(0, 1));
        const only = wrapper.get('[data-slot="chip-remove"]');
        (only.element as HTMLElement).focus();
        await only.trigger('click');
        await nextTick();
        expect(filters.value).toEqual([]);
        expect(document.activeElement).toBe(
            wrapper.get('[data-slot="active-filters-reset"]').element,
        );
    });

    it('leaves focus alone when a pill goes while it is elsewhere', async () => {
        const outside = document.createElement('button');
        document.body.append(outside);
        try {
            const { filters } = harness();
            outside.focus();
            filters.value = [];
            await nextTick();
            expect(document.activeElement).toBe(outside);
        } finally {
            outside.remove();
        }
    });
});
