import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import Button from '../button/Button.vue';
import SearchField from '../search-field/SearchField.vue';
import ActiveFilters from './ActiveFilters.vue';
import FilterBar from './FilterBar.vue';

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
            ...(active ? { active: () => h('span', { 'data-testid': 'pills' }, 'pills') } : {}),
        },
        attachTo: document.body,
    });
}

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

    it('draws the second row only while filtered', () => {
        stubMatchMedia(true);
        const filtered = bar();
        const row = filtered.get(slot('filter-bar-active'));
        expect(row.find('[data-testid="pills"]').exists()).toBe(true);
        expect(row.classes()).toEqual(
            expect.arrayContaining(['flex', 'flex-wrap', 'gap-x-2', 'gap-y-1.5', 'px-3', 'pb-2.5']),
        );
        expect(bar({}, false).find(slot('filter-bar-active')).exists()).toBe(false);
        // A slot that renders nothing is no content.
        const empty = mount(FilterBar, {
            props: { label: 'Filter jobs' },
            slots: { active: () => [] },
        });
        expect(empty.find(slot('filter-bar-active')).exists()).toBe(false);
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
        expect(wrapper.find(slot('filter-bar-active')).exists()).toBe(false);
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
