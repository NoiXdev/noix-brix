import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import Button from '../button/Button.vue';
import SearchField from '../search-field/SearchField.vue';
import ActiveFilters from './ActiveFilters.vue';
import FilterBar from './FilterBar.vue';
import FilterBarStatus from './FilterBarStatus.vue';
import ResultCount from './ResultCount.vue';

enableAutoUnmount(afterEach);
afterEach(() => vi.unstubAllGlobals());

/** A stand-in for window.matchMedia that answers every query with `matches`. */
function stubMatchMedia(matches: boolean): void {
    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => ({
            matches,
            media,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    );
}

const slot = (name: string) => `[data-slot="${name}"]`;

function bar(props: Record<string, unknown> = {}, active = true) {
    return mount(FilterBar, {
        props: { label: 'Filter jobs', ...props },
        slots: {
            search: () => h(SearchField, { label: 'Search jobs' }),
            default: () => h('button', { type: 'button', 'data-testid': 'quick' }, 'Ready'),
            actions: () => h(Button, { 'data-testid': 'export' }, () => 'Export'),
            ...(active
                ? {
                      active: () => h('span', { 'data-testid': 'pills' }, 'pills'),
                      count: () => h(ResultCount, { shown: 12, total: 137, noun: 'jobs' }),
                  }
                : {}),
        },
        attachTo: document.body,
    });
}

const status = (wrapper: ReturnType<typeof mount>) => wrapper.get(slot('filter-bar-status'));

describe('FilterBar', () => {
    it('is a search landmark named by its label', () => {
        stubMatchMedia(true);
        const wrapper = bar();
        const root = wrapper.get(slot('filter-bar'));
        expect(root.element).toBe(wrapper.element);
        expect(root.attributes('role')).toBe('search');
        expect(root.attributes('aria-label')).toBe('Filter jobs');
        expect(wrapper.get(slot('filter-bar-row')).classes()).toEqual([
            'flex',
            'flex-wrap',
            'items-center',
            'gap-2',
            'px-3',
            'py-2.5',
        ]);
        expect(wrapper.get(slot('filter-bar-actions')).classes()).toEqual(
            expect.arrayContaining(['ms-auto', 'flex', 'items-center', 'gap-2']),
        );
    });

    it('draws the second row only while filtered: the pills, Reset, then the count', () => {
        stubMatchMedia(true);
        const filtered = bar();
        const row = filtered.get(slot('filter-bar-active'));
        expect(row.classes()).toEqual(
            expect.arrayContaining(['flex', 'flex-wrap', 'gap-x-2', 'gap-y-1.5', 'px-3', 'pb-2.5']),
        );
        const order = [...row.element.children].map(
            (el) => el.getAttribute('data-testid') ?? el.getAttribute('data-slot'),
        );
        expect(order).toEqual(['pills', 'filter-bar-reset', 'filter-bar-status']);
        expect(status(filtered).classes()).toContain('ms-auto');

        // Nothing filtered: the row holds only its empty status and takes no room.
        const idle = bar({}, false).get(slot('filter-bar-active'));
        expect(idle.classes()).toEqual(['flex']);
        expect(idle.find(slot('filter-bar-reset')).exists()).toBe(false);
        expect(idle.text()).toBe('');
        // A slot that renders nothing is no content.
        const empty = mount(FilterBar, {
            props: { label: 'Filter jobs' },
            slots: { active: () => [], actions: () => [], search: () => [] },
        });
        expect(empty.get(slot('filter-bar-active')).classes()).toEqual(['flex']);
        expect(empty.find(slot('filter-bar-actions')).exists()).toBe(false);
        expect(empty.find(slot('filter-bar-search')).exists()).toBe(false);
    });

    it('draws Reset as the page draws its links, and emits reset', async () => {
        stubMatchMedia(true);
        const wrapper = bar();
        const reset = wrapper.get(slot('filter-bar-reset'));
        expect(reset.element.tagName).toBe('BUTTON');
        expect(reset.attributes('type')).toBe('button');
        expect(reset.text()).toBe('Reset filters');
        expect(reset.classes()).toEqual(
            expect.arrayContaining([
                'text-primary-on-wash',
                'text-[12.5px]',
                'font-semibold',
                'underline',
                'underline-offset-3',
                'focus-visible:ring-2',
                'focus-visible:ring-offset-2',
            ]),
        );
        expect(reset.classes()).not.toContain('hover:underline');
        await reset.trigger('click');
        expect(wrapper.emitted('reset')).toEqual([[]]);
    });

    it('keeps the count and Reset under the first row of a folded bar, open or shut', async () => {
        stubMatchMedia(false);
        const wrapper = bar({ activeCount: 2 });
        const line = wrapper.get(slot('filter-bar-summary'));
        expect(line.element.previousElementSibling).toBe(
            wrapper.get(slot('filter-bar-row')).element,
        );
        expect(line.text()).toBe('12 of 137 jobsReset filters');
        const [first, second] = [...line.element.children];
        expect(first!.getAttribute('data-slot')).toBe('filter-bar-status');
        expect(second!.getAttribute('data-slot')).toBe('filter-bar-reset');
        expect(second!.classList.contains('ms-auto')).toBe(true);
        expect(wrapper.find('[data-testid="pills"]').exists()).toBe(false);

        await wrapper.get(slot('filter-bar-fold')).trigger('click');
        const region = wrapper.get(slot('filter-bar-region'));
        expect(region.find('[data-testid="pills"]').exists()).toBe(true);
        expect(region.find(slot('filter-bar-reset')).exists()).toBe(false);
        expect(region.find(slot('filter-bar-status')).exists()).toBe(false);
        expect(wrapper.get(slot('filter-bar-summary')).element.previousElementSibling).toBe(
            region.element,
        );
    });

    it('mounts its status with the bar, empty, outside the fold', () => {
        for (const wide of [true, false]) {
            stubMatchMedia(wide);
            const wrapper = bar({}, false);
            const region = status(wrapper);
            expect(region.attributes('role')).toBe('status');
            expect(region.text()).toBe('');
            expect(wrapper.find(slot('filter-bar-region')).exists()).toBe(false);
            wrapper.unmount();
        }
    });

    it('sets the count into the status already there, in one change', async () => {
        stubMatchMedia(true);
        const shown = ref<number | null>(null);
        const query = ref('');
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        FilterBar,
                        { label: 'Filter jobs' },
                        {
                            search: () =>
                                h(SearchField, {
                                    label: 'Search jobs',
                                    modelValue: query.value,
                                    'onUpdate:modelValue': (next: string) => (query.value = next),
                                }),
                            ...(shown.value === null
                                ? {}
                                : {
                                      count: () =>
                                          h(ResultCount, {
                                              shown: shown.value!,
                                              total: 137,
                                              noun: 'jobs',
                                          }),
                                  }),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        const region = status(wrapper).element;
        let batches = 0;
        const observer = new MutationObserver(() => (batches += 1));
        observer.observe(region, { childList: true, characterData: true, subtree: true });
        try {
            shown.value = 12;
            await nextTick();
            await Promise.resolve();
            expect(batches).toBe(1);
            expect(status(wrapper).element).toBe(region);
            expect(region.textContent).toBe('12 of 137 jobs');
            // The count is the bar's status's text, not a second live region inside it.
            expect(region.querySelector('[role]')).toBeNull();

            // Typing re-renders the bar; the count has not moved, so nothing is said.
            const input = wrapper.get('input').element as HTMLInputElement;
            input.value = 'brake';
            input.dispatchEvent(new InputEvent('input', { bubbles: true }));
            await nextTick();
            await Promise.resolve();
            expect(batches).toBe(1);
        } finally {
            observer.disconnect();
        }
    });

    it('draws its status as one live region around a count', () => {
        const wrapper = mount(FilterBarStatus, {
            props: { class: 'ms-auto' },
            slots: { default: () => h(ResultCount, { shown: 3, total: 9 }) },
        });
        expect(wrapper.attributes('role')).toBe('status');
        expect(wrapper.classes()).toEqual(['ms-auto']);
        expect(wrapper.text()).toBe('3 of 9');
        expect(wrapper.get('[data-slot="result-count"]').attributes('role')).toBeUndefined();
    });

    it('takes the width of its search slot, 260px unless told', () => {
        stubMatchMedia(true);
        expect(bar().get(slot('filter-bar-search')).attributes('style')).toContain('width: 260px');
        expect(
            bar({ searchWidth: '180px' }).get(slot('filter-bar-search')).attributes('style'),
        ).toContain('width: 180px');
        stubMatchMedia(false);
        const folded = bar({ searchWidth: '180px' }).get(slot('filter-bar-search'));
        expect(folded.attributes('style')).toBeUndefined();
        expect(folded.classes()).toEqual(['min-w-0', 'flex-1']);
    });

    it('renders one branch', async () => {
        stubMatchMedia(true);
        const wide = bar({ activeCount: 2 });
        expect(wide.find(slot('filter-bar-fold')).exists()).toBe(false);
        expect(wide.findAll('[data-testid="quick"]')).toHaveLength(1);
        expect(wide.findAll('[data-testid="export"]')).toHaveLength(1);
        expect(wide.findAll('[data-testid="pills"]')).toHaveLength(1);
        wide.unmount();

        stubMatchMedia(false);
        const narrow = bar({ activeCount: 2 });
        const fold = narrow.get(slot('filter-bar-fold'));
        expect(fold.attributes('type')).toBe('button');
        expect(fold.attributes('aria-expanded')).toBe('false');
        expect(fold.attributes('aria-controls')).toBeUndefined();
        expect(narrow.findAll('input')).toHaveLength(1);
        expect(narrow.find('[data-testid="quick"]').exists()).toBe(false);
        expect(narrow.find('[data-testid="export"]').exists()).toBe(false);
        expect(narrow.find('[data-testid="pills"]').exists()).toBe(false);

        await fold.trigger('click');
        expect(fold.attributes('aria-expanded')).toBe('true');
        const region = narrow.get(slot('filter-bar-region'));
        expect(fold.attributes('aria-controls')).toBe(region.attributes('id'));
        expect(region.findAll('[data-testid="quick"]')).toHaveLength(1);
        expect(region.findAll('[data-testid="export"]')).toHaveLength(1);
        expect(region.findAll('[data-testid="pills"]')).toHaveLength(1);
        expect(narrow.findAll('[data-testid="quick"]')).toHaveLength(1);

        await fold.trigger('click');
        expect(narrow.find(slot('filter-bar-region')).exists()).toBe(false);
    });

    it('folds below the breakpoint it is given', () => {
        const media: string[] = [];
        vi.stubGlobal(
            'matchMedia',
            vi.fn((query: string) => {
                media.push(query);
                return {
                    matches: false,
                    media: query,
                    addEventListener: vi.fn(),
                    removeEventListener: vi.fn(),
                };
            }),
        );
        bar({ foldBelow: 'lg' });
        expect(media).toContain('(min-width: 1024px)');
    });

    it('names the fold with its count', () => {
        stubMatchMedia(false);
        const counted = bar({ activeCount: 2 });
        const fold = counted.get(slot('filter-bar-fold'));
        expect(fold.attributes('aria-label')).toBe('Filter, 2 active');
        const pill = fold.get(slot('filter-bar-fold-count'));
        expect(pill.text()).toBe('2');
        expect(pill.attributes('aria-hidden')).toBe('true');
        expect(pill.classes()).toEqual(
            expect.arrayContaining(['bg-primary', 'text-primary-foreground', 'rounded-full']),
        );
        expect(fold.text()).toContain('Filter');
        counted.unmount();

        for (const none of [undefined, 0, Number.NaN]) {
            const plain = bar({ activeCount: none });
            const button = plain.get(slot('filter-bar-fold'));
            expect(button.attributes('aria-label')).toBeUndefined();
            expect(button.find(slot('filter-bar-fold-count')).exists()).toBe(false);
            expect(button.text()).toBe('Filter');
            plain.unmount();
        }
    });

    it('hands focus to the field when the row goes', async () => {
        stubMatchMedia(true);
        const filters = ref([{ id: 'mechanic', label: 'Mechanic: Pavel Idris' }]);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        FilterBar,
                        { label: 'Filter jobs' },
                        {
                            search: () => h(SearchField, { label: 'Search jobs' }),
                            ...(filters.value.length > 0
                                ? {
                                      active: () =>
                                          h(ActiveFilters, {
                                              filters: filters.value,
                                              onRemove: (id: string) =>
                                                  (filters.value = filters.value.filter(
                                                      (f) => f.id !== id,
                                                  )),
                                          }),
                                  }
                                : {}),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        const remove = wrapper.get('[data-slot="chip-remove"]');
        (remove.element as HTMLElement).focus();
        await remove.trigger('click');
        await nextTick();
        expect(wrapper.find('[data-slot="chip"]').exists()).toBe(false);
        expect(document.activeElement).toBe(wrapper.get('input').element);
    });

    it('hands focus to the field when Reset clears the row', async () => {
        stubMatchMedia(true);
        const filters = ref([{ id: 'mechanic', label: 'Mechanic: Pavel Idris' }]);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        FilterBar,
                        { label: 'Filter jobs', onReset: () => (filters.value = []) },
                        {
                            search: () => h(SearchField, { label: 'Search jobs' }),
                            ...(filters.value.length > 0
                                ? { active: () => h(ActiveFilters, { filters: filters.value }) }
                                : {}),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        const reset = wrapper.get(slot('filter-bar-reset'));
        (reset.element as HTMLElement).focus();
        await reset.trigger('click');
        await nextTick();
        expect(wrapper.find(slot('filter-bar-reset')).exists()).toBe(false);
        expect(document.activeElement).toBe(wrapper.get('input').element);
    });

    it('leaves focus alone when the row goes while it is elsewhere', async () => {
        stubMatchMedia(true);
        const show = ref(true);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        FilterBar,
                        { label: 'Filter jobs' },
                        {
                            search: () => h(SearchField, { label: 'Search jobs' }),
                            default: () => h('button', { type: 'button', id: 'ready' }, 'Ready'),
                            ...(show.value ? { active: () => h('span', 'pills') } : {}),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        const ready = wrapper.get('#ready').element as HTMLElement;
        ready.focus();
        show.value = false;
        await nextTick();
        expect(document.activeElement).toBe(ready);
    });

    /** A wide bar with no search field, its pills under a page that owns the filters. */
    function noSearch(quick: boolean, keepMounted = false) {
        stubMatchMedia(true);
        const filters = ref([{ id: 'mechanic', label: 'Mechanic: Pavel Idris' }]);
        const pills = () =>
            h(ActiveFilters, {
                filters: filters.value,
                onRemove: (id: string) =>
                    (filters.value = filters.value.filter((f) => f.id !== id)),
            });
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(
                        FilterBar,
                        { label: 'Filter jobs', onReset: () => (filters.value = []) },
                        {
                            ...(quick
                                ? {
                                      default: () =>
                                          h('button', { type: 'button', id: 'ready' }, 'Ready'),
                                  }
                                : {}),
                            ...(keepMounted || filters.value.length > 0 ? { active: pills } : {}),
                        },
                    ),
            }),
            { attachTo: document.body },
        );
        return { wrapper, filters };
    }

    it('hands focus to the first control left when the row goes in a bar with no field', async () => {
        const { wrapper } = noSearch(true);
        const remove = wrapper.get('[data-slot="chip-remove"]');
        (remove.element as HTMLElement).focus();
        await remove.trigger('click');
        await nextTick();
        expect(document.activeElement).toBe(wrapper.get('#ready').element);
    });

    it('hands focus to the first control left when Reset clears a bar with no field', async () => {
        const { wrapper } = noSearch(true);
        const reset = wrapper.get(slot('filter-bar-reset'));
        (reset.element as HTMLElement).focus();
        await reset.trigger('click');
        await nextTick();
        expect(document.activeElement).toBe(wrapper.get('#ready').element);
    });

    it('hands focus to its own region when no control is left in it', async () => {
        const { wrapper } = noSearch(false);
        const root = wrapper.get(slot('filter-bar')).element as HTMLElement;
        expect(root.getAttribute('tabindex')).toBe('-1');
        const reset = wrapper.get(slot('filter-bar-reset'));
        (reset.element as HTMLElement).focus();
        await reset.trigger('click');
        await nextTick();
        expect(document.activeElement).toBe(root);
    });

    it('draws no Reset and no line for pills kept mounted with an empty list', async () => {
        const { wrapper, filters } = noSearch(true, true);
        expect(wrapper.find(slot('filter-bar-reset')).exists()).toBe(true);
        filters.value = [];
        await nextTick();
        await nextTick();
        expect(wrapper.find(slot('active-filters')).exists()).toBe(true);
        expect(wrapper.find(slot('filter-bar-reset')).exists()).toBe(false);
        expect(wrapper.get(slot('filter-bar-active')).classes()).toEqual(['flex']);
    });

    it('draws no Reset for pills mounted with an empty list from the start', async () => {
        stubMatchMedia(true);
        const wrapper = mount(FilterBar, {
            props: { label: 'Filter jobs' },
            slots: { active: () => h(ActiveFilters, { filters: [] }) },
            attachTo: document.body,
        });
        await nextTick();
        expect(wrapper.find(slot('active-filters')).exists()).toBe(true);
        expect(wrapper.find(slot('filter-bar-reset')).exists()).toBe(false);
    });

    it("hands the last pill's focus on when the pills stay mounted with an empty list", async () => {
        const { wrapper } = noSearch(true, true);
        const remove = wrapper.get('[data-slot="chip-remove"]');
        (remove.element as HTMLElement).focus();
        await remove.trigger('click');
        await nextTick();
        await nextTick();
        expect(wrapper.find(slot('filter-bar-reset')).exists()).toBe(false);
        expect(document.activeElement).toBe(wrapper.get('#ready').element);
    });

    it('puts class and attributes on the root', () => {
        stubMatchMedia(true);
        const wrapper = mount(FilterBar, {
            props: { label: 'Filter jobs' },
            attrs: { class: 'border-b', 'data-testid': 'bar' },
        });
        expect(wrapper.classes()).toContain('border-b');
        expect(wrapper.attributes('data-testid')).toBe('bar');
    });
});
