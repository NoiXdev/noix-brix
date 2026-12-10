import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { provideUiLabels } from '../../labels';
import ActiveFilters from './ActiveFilters.vue';
import FilterBar from './FilterBar.vue';

enableAutoUnmount(afterEach);
afterEach(() => vi.unstubAllGlobals());

const FILTERS = [
    { id: 'mechanic', label: 'Mechanic: Pavel Idris' },
    { id: 'booked', label: 'Booked: this week' },
];

/** The pills under a parent that drops a filter when its pill asks. */
function harness(start = FILTERS) {
    const filters = ref(start);
    const wrapper = mount(
        defineComponent({
            setup: () => () =>
                h(ActiveFilters, {
                    filters: filters.value,
                    onRemove: (id: string) =>
                        (filters.value = filters.value.filter((f) => f.id !== id)),
                }),
        }),
        { attachTo: document.body },
    );
    return { wrapper, filters };
}

/** The pills in a wide filter bar, which draws Reset, under a page that owns the filters. */
function inBar(start: { id: string; label: string }[]) {
    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => ({
            matches: true,
            media,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        })),
    );
    const filters = ref(start);
    const wrapper = mount(
        defineComponent({
            setup: () => () =>
                h(
                    FilterBar,
                    { label: 'Filter jobs' },
                    { active: () => h(ActiveFilters, { filters: filters.value }) },
                ),
        }),
        { attachTo: document.body },
    );
    const removes = () => wrapper.findAll('[data-slot="chip-remove"]');
    return { wrapper, filters, removes };
}

describe('ActiveFilters', () => {
    it('draws a neutral removable chip per filter with a border edge, and nothing else', () => {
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
        // Reset is the filter bar's, so it can stay outside a folded bar's region.
        expect(root.element.children).toHaveLength(2);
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
                    });
                    return () => h(ActiveFilters, { filters: FILTERS.slice(0, 1) });
                },
            }),
        );
        expect(wrapper.get('[data-slot="chip-remove"]').attributes('aria-label')).toBe(
            'Filter Mechanic: Pavel Idris entfernen',
        );
    });

    it('emits remove with the id', async () => {
        const wrapper = mount(ActiveFilters, { props: { filters: FILTERS } });
        await wrapper.findAll('[data-slot="chip-remove"]')[1]!.trigger('click');
        expect(wrapper.emitted('remove')).toEqual([['booked']]);
    });

    it('moves focus to the next pill when one goes', async () => {
        const { wrapper } = harness();
        const first = wrapper.findAll('[data-slot="chip-remove"]')[0]!;
        (first.element as HTMLElement).focus();
        await first.trigger('click');
        await nextTick();
        expect(document.activeElement).toBe(wrapper.get('[data-slot="chip-remove"]').element);
    });

    it('hands focus to the next pill, else the previous, else the bar', async () => {
        const three = [...FILTERS, { id: 'tyre', label: 'Tyre: 28 inch' }];
        const { wrapper, filters, removes } = inBar(three);
        const label = () => document.activeElement?.getAttribute('aria-label');

        // The page drops the middle pill while its button holds focus: the next one takes it.
        (removes()[1]!.element as HTMLElement).focus();
        filters.value = [three[0]!, three[2]!];
        await nextTick();
        expect(label()).toBe('Remove filter Tyre: 28 inch');

        // The last pill goes: the previous one takes it.
        filters.value = [three[0]!];
        await nextTick();
        expect(label()).toBe('Remove filter Mechanic: Pavel Idris');

        // No pill is left: the bar draws no Reset for an empty list and holds no other control,
        // so its own region takes it.
        filters.value = [];
        await nextTick();
        await nextTick();
        expect(wrapper.find('[data-slot="filter-bar-reset"]').exists()).toBe(false);
        expect(document.activeElement).toBe(wrapper.get('[data-slot="filter-bar"]').element);
    });

    it("hands the last pill's focus to its own root outside a bar", async () => {
        const { wrapper } = harness([FILTERS[0]!]);
        const root = wrapper.get('[data-slot="active-filters"]').element as HTMLElement;
        expect(root.getAttribute('tabindex')).toBe('-1');
        const remove = wrapper.get('[data-slot="chip-remove"]');
        (remove.element as HTMLElement).focus();
        await remove.trigger('click');
        await nextTick();
        await nextTick();
        expect(document.activeElement).toBe(root);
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
