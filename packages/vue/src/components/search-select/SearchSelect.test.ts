import { provideUiLabels } from '../../labels';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { ChevronDownIcon } from '../icon';
import SearchSelect from './SearchSelect.vue';

const options = [
    { value: 1, label: 'Ines Kowalski' },
    { value: 2, label: 'Tomas Rivera' },
    { value: 3, label: 'Priya Nair' },
];

const mounted: ReturnType<typeof mount>[] = [];

// Focus only behaves in a document, so every case that needs it mounts here.
function mountInDocument(props: Record<string, unknown> = {}) {
    const wrapper = mount(SearchSelect, {
        props: { modelValue: null, options, ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

afterEach(() => {
    while (mounted.length > 0) {
        mounted.pop()?.unmount();
    }
});

function trigger(wrapper: ReturnType<typeof mount>) {
    return wrapper.get('[data-testid="search-select-trigger"]');
}
function openMenu(wrapper: ReturnType<typeof mount>) {
    return trigger(wrapper).trigger('click');
}
function search(wrapper: ReturnType<typeof mount>) {
    return wrapper.get('[data-testid="search-select-search"]');
}

describe('SearchSelect', () => {
    it('marks its root so the page-density styles can find it', () => {
        const wrapper = mount(SearchSelect, { props: { modelValue: null, options } });

        expect(wrapper.attributes('data-slot')).toBe('search-select');
    });

    /**
     * `packages/tokens/src/density.css` selects `[data-slot='search-select'] > button` for
     * all four compact and dense height rules. A wrapper element between the two makes every
     * one of them miss: the control keeps its 32 px while the `input` and `select-trigger`
     * beside it go to 28 px, with no error and nothing else to notice it.
     */
    it('keeps the trigger a direct child of the slot element, which the density rules select', () => {
        const wrapper = mount(SearchSelect, { props: { modelValue: null, options } });

        expect(trigger(wrapper).element.parentElement).toBe(wrapper.element);
    });

    it('positions the clear button against the slot element, filled and empty alike', async () => {
        const wrapper = mountInDocument({ modelValue: 2 });
        const clear = wrapper.get('[aria-label="Clear selection"]');

        // `absolute` resolves against the nearest positioned ancestor. That is the root, which
        // is also the box the trigger fills, so the offsets below mean what they meant when
        // the trigger still had a wrapper of its own.
        expect(clear.element.parentElement).toBe(wrapper.element);
        expect(wrapper.classes()).toContain('relative');
        expect(clear.classes()).toEqual(
            expect.arrayContaining(['absolute', 'top-1/2', 'right-8', '-translate-y-1/2']),
        );

        // Open, the panel joins the root as a `fixed` sibling and takes no space, so the
        // root's box — and with it the clear button's offsets — is the trigger's box still.
        await openMenu(wrapper);
        expect(wrapper.get('[data-testid="search-select-panel"]').classes()).toContain('fixed');
        expect(clear.element.parentElement).toBe(wrapper.element);
    });

    /**
     * Pins the bug this positioning exists for: an absolutely positioned panel
     * is clipped by the nearest scrolling ancestor, and inside a dialog that is
     * the dialog's own body, so the list was cut off at the dialog's edge.
     */
    describe('positioning', () => {
        it('takes the panel out of the flow so no scrolling ancestor can clip it', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);

            const panel = wrapper.get('[data-testid="search-select-panel"]');

            expect(panel.classes()).toContain('fixed');
            expect(panel.classes()).not.toContain('absolute');
        });

        it('places the panel against the trigger and matches its width', async () => {
            const wrapper = mountInDocument();
            wrapper.element.getBoundingClientRect = () =>
                ({
                    left: 120,
                    right: 420,
                    top: 80,
                    bottom: 108,
                    width: 300,
                    height: 28,
                }) as DOMRect;

            await openMenu(wrapper);

            const style = wrapper.get('[data-testid="search-select-panel"]').attributes('style');
            expect(style).toContain('left: 120px');
            expect(style).toContain('width: 300px');
            expect(style).toContain('top: 112px');
        });

        // jsdom has no layout, so the panel measures zero high and the flip cannot trigger
        // here; this pins that the position still comes off the trigger rather than drifting.
        it('places the panel from the trigger even at the bottom edge', async () => {
            const wrapper = mountInDocument();
            wrapper.element.getBoundingClientRect = () =>
                ({
                    left: 10,
                    right: 210,
                    top: window.innerHeight - 40,
                    bottom: window.innerHeight - 12,
                    width: 200,
                    height: 28,
                }) as DOMRect;

            await openMenu(wrapper);

            const style = wrapper.get('[data-testid="search-select-panel"]').attributes('style');
            expect(style).toContain('left: 10px');
            expect(style).toContain(`top: ${window.innerHeight - 12 + 4}px`);
        });
    });

    it('shows the placeholder when nothing is selected', () => {
        const wrapper = mount(SearchSelect, {
            props: { modelValue: null, options, placeholder: 'Pick a mechanic' },
        });
        expect(trigger(wrapper).text()).toContain('Pick a mechanic');
    });

    it('shows the selected label for a numeric value', () => {
        const wrapper = mount(SearchSelect, { props: { modelValue: 2, options } });
        expect(trigger(wrapper).text()).toContain('Tomas Rivera');
    });

    it('opens on trigger click and lists every option', async () => {
        const wrapper = mount(SearchSelect, { props: { modelValue: null, options } });
        await openMenu(wrapper);
        expect(wrapper.find('[data-testid="search-select-search"]').exists()).toBe(true);
        expect(wrapper.findAll('[data-testid^="search-select-option-"]')).toHaveLength(3);
    });

    it('filters options client-side as the user types', async () => {
        const wrapper = mount(SearchSelect, { props: { modelValue: null, options } });
        await openMenu(wrapper);
        await search(wrapper).setValue('pri');
        const visible = wrapper.findAll('[data-testid^="search-select-option-"]');
        expect(visible).toHaveLength(1);
        expect(visible[0]!.text()).toContain('Priya Nair');
    });

    it('emits the native value type when an option is picked', async () => {
        const wrapper = mount(SearchSelect, { props: { modelValue: null, options } });
        await openMenu(wrapper);
        await wrapper.get('[data-testid="search-select-option-1"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([1]);
    });

    it('closes the menu after a selection', async () => {
        const wrapper = mount(SearchSelect, { props: { modelValue: null, options } });
        await openMenu(wrapper);
        await wrapper.get('[data-testid="search-select-option-1"]').trigger('click');
        expect(wrapper.find('[data-testid="search-select-search"]').exists()).toBe(false);
    });

    it('clears the selection when the clear button is pressed', async () => {
        const wrapper = mount(SearchSelect, { props: { modelValue: 2, options } });
        await wrapper.get('[aria-label="Clear selection"]').trigger('click');
        expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([null]);
    });

    it('hides the clear button when not clearable', () => {
        const wrapper = mount(SearchSelect, {
            props: { modelValue: 2, options, clearable: false },
        });
        expect(wrapper.find('[aria-label="Clear selection"]').exists()).toBe(false);
    });

    it('does not open when disabled', async () => {
        const wrapper = mount(SearchSelect, {
            props: { modelValue: null, options, disabled: true },
        });
        await openMenu(wrapper);
        expect(wrapper.find('[data-testid="search-select-search"]').exists()).toBe(false);
    });

    it('shows the empty state when nothing matches', async () => {
        const wrapper = mount(SearchSelect, {
            props: { modelValue: null, options, emptyText: 'Nothing on the bench' },
        });
        await openMenu(wrapper);
        await search(wrapper).setValue('zzz');
        expect(wrapper.text()).toContain('Nothing on the bench');
        expect(wrapper.findAll('[data-testid^="search-select-option-"]')).toHaveLength(0);
    });

    it('shows a loading row instead of the options while loading', async () => {
        const wrapper = mount(SearchSelect, {
            props: { modelValue: null, options, loading: true },
        });
        await openMenu(wrapper);
        expect(wrapper.text()).toContain('Loading…');
        expect(wrapper.findAll('[data-testid^="search-select-option-"]')).toHaveLength(0);
    });

    it('offers a quick-create row for an unmatched term when creatable', async () => {
        const wrapper = mount(SearchSelect, {
            props: { modelValue: null, options, creatable: true },
        });
        await openMenu(wrapper);
        await search(wrapper).setValue('Sam Brooks');
        const create = wrapper.get('[data-testid="search-select-create"]');
        expect(create.text()).toContain('Sam Brooks');
        await create.trigger('click');
        expect(wrapper.emitted('create')!.at(-1)).toEqual(['Sam Brooks']);
    });

    it('does not offer quick-create on an exact (case-insensitive) match', async () => {
        const wrapper = mount(SearchSelect, {
            props: { modelValue: null, options, creatable: true },
        });
        await openMenu(wrapper);
        await search(wrapper).setValue('ines kowalski');
        expect(wrapper.find('[data-testid="search-select-create"]').exists()).toBe(false);
    });

    it('folds the exact match as the search does: accents, the sharp s and case', async () => {
        const wrapper = mount(SearchSelect, {
            props: {
                modelValue: null,
                options: [...options, { value: 4, label: 'Jörg Weißmann' }],
                creatable: true,
            },
        });
        await openMenu(wrapper);
        for (const typed of ['jorg weissmann', 'JÖRG WEISSMANN', '  Jorg Weißmann ']) {
            await search(wrapper).setValue(typed);
            expect(wrapper.find('[data-testid="search-select-create"]').exists(), typed).toBe(
                false,
            );
        }
        // Only the three folds: `oe` is not `ö`, so a near name is still offered.
        await search(wrapper).setValue('joerg weissmann');
        expect(wrapper.find('[data-testid="search-select-create"]').exists()).toBe(true);
    });

    it('never offers quick-create when not creatable', async () => {
        const wrapper = mount(SearchSelect, { props: { modelValue: null, options } });
        await openMenu(wrapper);
        await search(wrapper).setValue('Sam Brooks');
        expect(wrapper.find('[data-testid="search-select-create"]').exists()).toBe(false);
    });

    describe('the quick-create row', () => {
        it("is offered while nothing is typed with createOnEmpty, and creates from ''", async () => {
            const wrapper = mountInDocument({ creatable: true, createOnEmpty: true });
            await openMenu(wrapper);
            const create = wrapper.get('[data-testid="search-select-create"]');
            expect(create.text()).toContain('Create new');
            const field = search(wrapper);
            for (let step = 0; step < 4; step += 1) {
                await field.trigger('keydown', { key: 'ArrowDown' });
            }
            expect(field.attributes('aria-activedescendant')).toBe(create.attributes('id'));
            await field.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('create')).toEqual([['']]);
        });

        it('enters at the empty create row on ArrowUp from no highlight', async () => {
            const wrapper = mountInDocument({ creatable: true, createOnEmpty: true });
            await openMenu(wrapper);
            const field = search(wrapper);
            await field.trigger('keydown', { key: 'ArrowUp' });
            expect(field.attributes('aria-activedescendant')).toBe(
                wrapper.get('[data-testid="search-select-create"]').attributes('id'),
            );
        });

        it('takes its empty wording from the label contract', async () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({ createOptionEmpty: 'Add a customer' });
                    return () =>
                        h(SearchSelect, {
                            modelValue: null,
                            options,
                            creatable: true,
                            createOnEmpty: true,
                        });
                },
            });
            const wrapper = mount(Host, { attachTo: document.body });
            mounted.push(wrapper);
            await openMenu(wrapper);
            expect(wrapper.get('[data-testid="search-select-create"]').text()).toContain(
                'Add a customer',
            );
        });

        it('stays on an exact match with hideCreateOnExactMatch off', async () => {
            const wrapper = mountInDocument({ creatable: true, hideCreateOnExactMatch: false });
            await openMenu(wrapper);
            await search(wrapper).setValue(' ines kowalski ');
            const create = wrapper.get('[data-testid="search-select-create"]');
            expect(create.text()).toContain('Create “ines kowalski”');
            await create.trigger('click');
            expect(wrapper.emitted('create')).toEqual([['ines kowalski']]);
        });

        it('says what createLabel gives it, for a typed term and for none', async () => {
            const createLabel = vi.fn((term: string) =>
                term === '' ? 'New customer' : `New customer “${term}”`,
            );
            const wrapper = mountInDocument({ creatable: true, createOnEmpty: true, createLabel });
            await openMenu(wrapper);
            expect(wrapper.get('[data-testid="search-select-create"]').text()).toContain(
                'New customer',
            );
            await search(wrapper).setValue('  Sam Brooks ');
            expect(wrapper.get('[data-testid="search-select-create"]').text()).toContain(
                'New customer “Sam Brooks”',
            );
            expect(createLabel).toHaveBeenLastCalledWith('Sam Brooks');
        });

        it('is not offered while nothing is typed without createOnEmpty', async () => {
            const wrapper = mountInDocument({ creatable: true });
            await openMenu(wrapper);
            expect(wrapper.find('[data-testid="search-select-create"]').exists()).toBe(false);
            // ArrowUp from no highlight enters at the last row, which is the last option.
            const field = search(wrapper);
            await field.trigger('keydown', { key: 'ArrowUp' });
            expect(field.attributes('aria-activedescendant')).toBe(
                wrapper.get('[data-testid="search-select-option-3"]').attributes('id'),
            );
            await search(wrapper).setValue('Sam Brooks');
            expect(wrapper.find('[data-testid="search-select-create"]').exists()).toBe(true);
        });

        it('is not offered while nothing is typed with createOnEmpty but not creatable', async () => {
            const wrapper = mountInDocument({ createOnEmpty: true });
            await openMenu(wrapper);
            expect(wrapper.find('[data-testid="search-select-create"]').exists()).toBe(false);
        });
    });

    it('does not filter internally but emits a debounced search when server-filtered', async () => {
        vi.useFakeTimers();
        const wrapper = mount(SearchSelect, {
            props: { modelValue: null, options, serverFilter: true },
        });
        await openMenu(wrapper);
        await search(wrapper).setValue('an');
        // all options stay visible: the parent owns filtering
        expect(wrapper.findAll('[data-testid^="search-select-option-"]')).toHaveLength(3);
        vi.advanceTimersByTime(300);
        expect(wrapper.emitted('search')!.at(-1)).toEqual(['an']);
        vi.useRealTimers();
    });

    it('reports no search for the old term after a pick inside the window', async () => {
        vi.useFakeTimers();
        try {
            const wrapper = mount(SearchSelect, {
                props: { modelValue: null, options, serverFilter: true },
            });
            await openMenu(wrapper);
            await search(wrapper).setValue('Pri');
            await wrapper.get('[data-testid="search-select-option-3"]').trigger('click');
            vi.advanceTimersByTime(300);
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([3]);
            expect(wrapper.emitted('search')).toBeUndefined();
        } finally {
            vi.useRealTimers();
        }
    });

    describe('the wait before a search', () => {
        beforeEach(() => void vi.useFakeTimers());
        afterEach(() => void vi.useRealTimers());

        // Fails if: the default moves, or a short term of a slow answer is asked for early.
        it('is a quarter of a second when `debounce` is not given', async () => {
            const wrapper = mountInDocument({ serverFilter: true });
            await openMenu(wrapper);
            await search(wrapper).setValue('an');
            vi.advanceTimersByTime(249);
            expect(wrapper.emitted('search')).toBeUndefined();
            vi.advanceTimersByTime(1);
            expect(wrapper.emitted('search')).toEqual([['an']]);
        });

        // Fails if: the wait is a constant, or runs from the first key rather than the last one.
        it('is `debounce` milliseconds from the last key', async () => {
            const wrapper = mountInDocument({ serverFilter: true, debounce: 600 });
            await openMenu(wrapper);
            await search(wrapper).setValue('a');
            vi.advanceTimersByTime(500);
            await search(wrapper).setValue('an');
            vi.advanceTimersByTime(599);
            expect(wrapper.emitted('search')).toBeUndefined();
            vi.advanceTimersByTime(1);
            expect(wrapper.emitted('search')).toEqual([['an']]);
        });

        // Fails if: 0 searches inside the key's own event, or falls back to the default.
        it('is the next task with 0, as in the SearchField', async () => {
            const wrapper = mountInDocument({ serverFilter: true, debounce: 0 });
            await openMenu(wrapper);
            await search(wrapper).setValue('an');
            expect(wrapper.emitted('search')).toBeUndefined();
            vi.advanceTimersByTime(0);
            expect(wrapper.emitted('search')).toEqual([['an']]);
        });

        // Fails if: a changed value is read once, or restarts a search already waiting.
        it('takes a changed value from the next key on', async () => {
            const wrapper = mountInDocument({ serverFilter: true, debounce: 1000 });
            await openMenu(wrapper);
            await search(wrapper).setValue('a');
            await wrapper.setProps({ debounce: 100 });
            vi.advanceTimersByTime(100);
            expect(wrapper.emitted('search')).toBeUndefined();
            vi.advanceTimersByTime(900);
            expect(wrapper.emitted('search')).toEqual([['a']]);
            await search(wrapper).setValue('an');
            vi.advanceTimersByTime(100);
            expect(wrapper.emitted('search')).toEqual([['a'], ['an']]);
        });

        // Fails if: opening waits too, or a longer wait lets the search of an earlier opening
        // through because the new term is the same text, the empty one included.
        it.each(['ab', ''])('drops the search for "%s" of an earlier opening', async (term) => {
            const wrapper = mountInDocument({
                serverFilter: true,
                searchOnOpen: true,
                debounce: 1000,
            });
            await openMenu(wrapper);
            expect(wrapper.emitted('search')).toEqual([['']]);
            await search(wrapper).setValue('abc');
            await search(wrapper).setValue(term);
            await search(wrapper).trigger('keydown', { key: 'Escape' });
            vi.advanceTimersByTime(100);
            await openMenu(wrapper);
            if (term !== '') {
                vi.advanceTimersByTime(700);
                await search(wrapper).setValue(term);
            }
            vi.advanceTimersByTime(950);
            expect(wrapper.emitted('search')).toEqual([[''], ['']]);
            vi.advanceTimersByTime(1000);
            expect(wrapper.emitted('search')).toEqual(
                term === '' ? [[''], ['']] : [[''], [''], [term]],
            );
        });

        // Fails if: a long wait lets Enter take a row of the old term's list, or ends the wait.
        it('chooses nothing on Enter while the search waits, and still searches once', async () => {
            const wrapper = mountInDocument({ serverFilter: true, debounce: 1000 });
            await openMenu(wrapper);
            await search(wrapper).trigger('keydown', { key: 'ArrowDown' });
            await search(wrapper).setValue('an');
            await search(wrapper).trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(trigger(wrapper).attributes('aria-expanded')).toBe('true');
            vi.advanceTimersByTime(1000);
            expect(wrapper.emitted('search')).toEqual([['an']]);
        });

        // Fails if: a key typed on the closed trigger waits by another clock than the field's.
        it('holds for a key typed on the closed trigger', async () => {
            const wrapper = mountInDocument({ serverFilter: true, debounce: 600 });
            await trigger(wrapper).trigger('keydown', { key: 'a' });
            vi.advanceTimersByTime(599);
            expect(wrapper.emitted('search')).toBeUndefined();
            vi.advanceTimersByTime(1);
            expect(wrapper.emitted('search')).toEqual([['a']]);
        });

        // Fails if: the timer outlives the component.
        it('leaves no timer behind when the select is gone', async () => {
            const wrapper = mountInDocument({ serverFilter: true, debounce: 600 });
            await openMenu(wrapper);
            vi.runOnlyPendingTimers();
            const resting = vi.getTimerCount();
            await search(wrapper).setValue('an');
            expect(vi.getTimerCount()).toBeGreaterThan(resting);
            wrapper.unmount();
            expect(vi.getTimerCount()).toBe(resting);
        });
    });

    describe('with the keyboard', () => {
        it('opens from the trigger with ArrowDown and ArrowUp, and puts focus in the search field', async () => {
            for (const key of ['ArrowDown', 'ArrowUp']) {
                const wrapper = mountInDocument();
                (trigger(wrapper).element as HTMLElement).focus();
                await trigger(wrapper).trigger('keydown', { key });

                expect(trigger(wrapper).attributes('aria-expanded')).toBe('true');
                expect(document.activeElement).toBe(search(wrapper).element);
            }
        });

        it('opens on a click, which is what Enter and Space on a button become', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            expect(trigger(wrapper).attributes('aria-expanded')).toBe('true');
            expect(document.activeElement).toBe(search(wrapper).element);
        });

        it('moves down and up, and chooses with Enter', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            const field = search(wrapper);

            await field.trigger('keydown', { key: 'ArrowDown' });
            await field.trigger('keydown', { key: 'ArrowDown' });
            await field.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([2]);
        });

        /**
         * The clamp is deliberate, not an oversight: CLAUDE.md's control-state recipe has a
         * listbox-shaped control stop at the ends, `Combobox` stops, and a user moves between
         * the two interchangeably. This control used to wrap.
         */
        it('stops at the last row rather than wrapping round to the first', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            const field = search(wrapper);

            for (let i = 0; i < 5; i += 1) {
                await field.trigger('keydown', { key: 'ArrowDown' });
            }
            await field.trigger('keydown', { key: 'Enter' });

            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([3]);
        });

        it('stops at the first row rather than wrapping round to the last', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            const field = search(wrapper);

            await field.trigger('keydown', { key: 'ArrowDown' });
            await field.trigger('keydown', { key: 'ArrowUp' });
            await field.trigger('keydown', { key: 'ArrowUp' });
            await field.trigger('keydown', { key: 'Enter' });

            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([1]);
        });

        // Arriving from no highlight at all is not an end, and `Combobox` does the same.
        it('enters the list at the last row when ArrowUp comes with nothing highlighted', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);

            await search(wrapper).trigger('keydown', { key: 'ArrowUp' });
            await search(wrapper).trigger('keydown', { key: 'Enter' });

            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([3]);
        });

        it('jumps to the first and last option with Home and End', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            const field = search(wrapper);

            await field.trigger('keydown', { key: 'End' });
            await field.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([3]);

            await openMenu(wrapper);
            await search(wrapper).trigger('keydown', { key: 'End' });
            await search(wrapper).trigger('keydown', { key: 'Home' });
            await search(wrapper).trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([1]);
        });

        it('chooses nothing on Enter while no option is highlighted', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            await search(wrapper).trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('does not let Enter submit the form around an open list', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            const event = new KeyboardEvent('keydown', {
                key: 'Enter',
                bubbles: true,
                cancelable: true,
            });
            search(wrapper).element.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(true);
        });

        it('closes on Escape without choosing, and gives focus back to the trigger', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            await search(wrapper).trigger('keydown', { key: 'Escape' });

            expect(wrapper.find('[data-testid="search-select-search"]').exists()).toBe(false);
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(document.activeElement).toBe(trigger(wrapper).element);
        });

        it('consumes Escape while open, so an enclosing dismissable stays', async () => {
            const wrapper = mountInDocument();
            const outer = vi.fn();
            document.body.addEventListener('keydown', outer);
            try {
                await openMenu(wrapper);
                await search(wrapper).trigger('keydown', { key: 'Escape' });
                expect(outer).not.toHaveBeenCalled();
                expect(wrapper.find('[data-testid="search-select-search"]').exists()).toBe(false);

                // Closed again, an Escape on the control belongs to whatever is outside.
                await trigger(wrapper).trigger('keydown', { key: 'Escape' });
                expect(outer).toHaveBeenCalledTimes(1);
            } finally {
                document.body.removeEventListener('keydown', outer);
            }
        });

        it('does not highlight a disabled option under the pointer', async () => {
            const wrapper = mountInDocument({
                options: [
                    { value: 1, label: 'Ines Kowalski' },
                    { value: 2, label: 'Tomas Rivera', disabled: true },
                ],
            });
            await openMenu(wrapper);
            await wrapper.get('[data-testid="search-select-option-2"]').trigger('mousemove');
            expect(wrapper.find('[data-active]').exists()).toBe(false);
            await wrapper.get('[data-testid="search-select-option-1"]').trigger('mousemove');
            expect(wrapper.find('[data-active]').exists()).toBe(true);
        });

        it('points aria-activedescendant at nothing while the rows are not rendered', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            await search(wrapper).trigger('keydown', { key: 'ArrowDown' });
            expect(search(wrapper).attributes('aria-activedescendant')).toBeDefined();

            await wrapper.setProps({ loading: true });

            expect(search(wrapper).attributes('aria-activedescendant')).toBeUndefined();
        });

        it('does not confirm a highlight set before a load while no row is rendered', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            await search(wrapper).trigger('keydown', { key: 'ArrowDown' });
            await wrapper.setProps({ loading: true });

            await search(wrapper).trigger('keydown', { key: 'Enter' });

            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        /**
         * The row is ink on a wash, and `--primary-on-wash` is the role that means exactly
         * that; `text-primary` is the role for ink on the page. Measured over a 5% wash of
         * `--primary` on `--popover` the washed ink is 5.40-10.94 across the six theme/mode
         * pairs. The panel's own instrument cannot check this: the row is `v-if`-gated, so it
         * is outside the walk and a clean panel says nothing about it.
         */
        it('inks the create row with the role that means ink on a wash', async () => {
            const wrapper = mountInDocument({ creatable: true });
            await openMenu(wrapper);
            await search(wrapper).setValue('Sam Brooks');

            const classes = wrapper.get('[data-testid="search-select-create"]').classes();
            expect(classes).toContain('text-primary-on-wash');
            expect(classes).not.toContain('text-primary');
        });

        it('keeps the plus sign out of the accessible name of the create row', async () => {
            const wrapper = mountInDocument({ creatable: true });
            await openMenu(wrapper);
            await search(wrapper).setValue('Sam Brooks');
            const plus = wrapper.get('[data-testid="search-select-create"] span');
            expect(plus.text()).toBe('＋');
            expect(plus.attributes('aria-hidden')).toBe('true');
        });

        it('gives focus back to the trigger after choosing', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            await search(wrapper).trigger('keydown', { key: 'ArrowDown' });
            await search(wrapper).trigger('keydown', { key: 'Enter' });

            expect(document.activeElement).toBe(trigger(wrapper).element);
        });

        it('gives focus back to the trigger after a click on an option', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            await wrapper.get('[data-testid="search-select-option-2"]').trigger('click');

            expect(document.activeElement).toBe(trigger(wrapper).element);
        });

        it('closes on Tab and leaves focus on the trigger, so Tab moves on from there', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            await search(wrapper).trigger('keydown', { key: 'Tab' });

            expect(wrapper.find('[data-testid="search-select-search"]').exists()).toBe(false);
            expect(document.activeElement).toBe(trigger(wrapper).element);
        });

        it('starts the highlight on the chosen option when opened over a value', async () => {
            const wrapper = mountInDocument({ modelValue: 2 });
            await openMenu(wrapper);

            expect(search(wrapper).attributes('aria-activedescendant')).toBe(
                wrapper.get('[data-testid="search-select-option-2"]').attributes('id'),
            );
        });

        it('skips disabled options when moving', async () => {
            const wrapper = mountInDocument({
                options: [
                    { value: 1, label: 'Ines Kowalski' },
                    { value: 2, label: 'Tomas Rivera', disabled: true },
                    { value: 3, label: 'Priya Nair' },
                ],
            });
            await openMenu(wrapper);
            await search(wrapper).trigger('keydown', { key: 'ArrowDown' });
            await search(wrapper).trigger('keydown', { key: 'ArrowDown' });
            await search(wrapper).trigger('keydown', { key: 'Enter' });

            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([3]);
        });

        /**
         * The create row sits one past the last option, so its index moves when the list
         * does. Under `serverFilter` with `creatable` the list arrives late, and a highlight
         * left where it was became a highlight on whichever option had taken that index —
         * Enter then chose an option the user never highlighted instead of creating.
         */
        it('keeps the highlight on the create row when a late result list arrives', async () => {
            const wrapper = mountInDocument({
                options: [],
                creatable: true,
                serverFilter: true,
            });
            await openMenu(wrapper);
            await search(wrapper).setValue('Sam Brooks');
            await search(wrapper).trigger('keydown', { key: 'ArrowDown' });
            expect(
                wrapper.get('[data-testid="search-select-create"]').attributes('data-active'),
            ).toBeDefined();

            // The parent answers the search, and the three options push the create row down.
            await wrapper.setProps({ options });

            expect(
                wrapper.get('[data-testid="search-select-create"]').attributes('data-active'),
            ).toBeDefined();
            expect(
                wrapper.find('[data-testid="search-select-option-1"]').attributes('data-active'),
            ).toBeUndefined();

            await search(wrapper).trigger('keydown', { key: 'Enter' });

            expect(wrapper.emitted('create')!.at(-1)).toEqual(['Sam Brooks']);
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('reaches the quick-create row with the arrow keys and chooses it with Enter', async () => {
            const wrapper = mountInDocument({ creatable: true });
            await openMenu(wrapper);
            await search(wrapper).setValue('Sam Brooks');
            await search(wrapper).trigger('keydown', { key: 'ArrowDown' });
            await search(wrapper).trigger('keydown', { key: 'Enter' });

            expect(wrapper.emitted('create')!.at(-1)).toEqual(['Sam Brooks']);
        });

        it('can be cleared from the keyboard: the clear button is a real button in the tab order', async () => {
            const wrapper = mountInDocument({ modelValue: 2 });
            const clear = wrapper.get('[aria-label="Clear selection"]');
            expect(clear.element.tagName).toBe('BUTTON');
            expect(clear.attributes('type')).toBe('button');
            expect(clear.attributes('tabindex')).toBeUndefined();

            await clear.trigger('click');

            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([null]);
            expect(document.activeElement).toBe(trigger(wrapper).element);
        });

        it('keeps the clear button out of the trigger, which may not contain a button', () => {
            const wrapper = mountInDocument({ modelValue: 2 });
            expect(trigger(wrapper).find('button').exists()).toBe(false);
            expect(trigger(wrapper).find('[role="button"]').exists()).toBe(false);
        });
    });

    describe('for a screen reader', () => {
        it('is a combobox over a listbox of options', async () => {
            const wrapper = mountInDocument();
            expect(trigger(wrapper).attributes('role')).toBe('combobox');
            expect(trigger(wrapper).attributes('aria-haspopup')).toBe('listbox');
            expect(trigger(wrapper).attributes('aria-expanded')).toBe('false');
            // The list is `v-if`-gated, so naming it while it is closed is a dangling IDREF.
            expect(trigger(wrapper).attributes('aria-controls')).toBeUndefined();

            await openMenu(wrapper);

            const listbox = wrapper.get('[role="listbox"]');
            expect(trigger(wrapper).attributes('aria-expanded')).toBe('true');
            expect(trigger(wrapper).attributes('aria-controls')).toBe(listbox.attributes('id'));
            expect(search(wrapper).attributes('aria-controls')).toBe(listbox.attributes('id'));
            expect(listbox.findAll('[role="option"]').map((o) => o.text())).toEqual(
                options.map((o) => o.label),
            );
        });

        it('names the search field, since it has no visible label', async () => {
            const wrapper = mountInDocument({ searchPlaceholder: 'Search the bench…' });
            await openMenu(wrapper);
            expect(search(wrapper).attributes('aria-label')).toBe('Search the bench…');
        });

        it('announces the highlighted option through aria-activedescendant', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            expect(search(wrapper).attributes('aria-activedescendant')).toBeUndefined();

            await search(wrapper).trigger('keydown', { key: 'ArrowDown' });

            const first = wrapper.get('[data-testid="search-select-option-1"]');
            expect(search(wrapper).attributes('aria-activedescendant')).toBe(
                first.attributes('id'),
            );
            expect(first.attributes('data-active')).toBeDefined();
            // The wash behind it is too faint to say where the keyboard is on its own.
            expect(first.classes()).toContain('ring-ring');
            expect(wrapper.get('[data-testid="search-select-option-2"]').classes()).not.toContain(
                'ring-ring',
            );
        });

        it('marks the chosen option as selected and only that one', async () => {
            const wrapper = mountInDocument({ modelValue: 3 });
            await openMenu(wrapper);

            expect(
                wrapper
                    .findAll('[role="option"]')
                    .filter((o) => o.attributes('aria-selected') === 'true')
                    .map((o) => o.text()),
            ).toEqual(['Priya Nair']);
        });

        it('marks a disabled option as disabled', async () => {
            const wrapper = mountInDocument({
                options: [{ value: 1, label: 'Ines Kowalski', disabled: true }],
            });
            await openMenu(wrapper);
            expect(wrapper.get('[role="option"]').attributes('aria-disabled')).toBe('true');
        });

        /**
         * The trigger is the bordered element and the one a `FormField` names, so the invalid
         * edge belongs there. Without it the playground's own page printed a red message
         * beside a control that still looked valid, next door to an `Input` that drew an edge.
         * The edge is at full strength: `border-destructive/50` measured 2.34-2.72 against
         * the page, under the 3:1 an edge needs, against 4.90-7.50 for the full one.
         */
        it('draws an invalid edge on the trigger, at full strength', () => {
            const wrapper = mountInDocument({ 'aria-invalid': 'true' });
            const edge = trigger(wrapper);

            expect(edge.attributes('aria-invalid')).toBe('true');
            expect(edge.classes()).toContain('aria-invalid:border-destructive');
            expect(edge.classes()).toContain('aria-invalid:ring-3');
            expect(edge.classes().filter((c) => c.includes('border-destructive/'))).toEqual([]);
        });

        it('takes the id and the description a form field hands it, on the trigger', () => {
            const wrapper = mountInDocument({
                id: 'assignee',
                'aria-describedby': 'assignee-error',
            });
            expect(trigger(wrapper).attributes('id')).toBe('assignee');
            expect(trigger(wrapper).attributes('aria-describedby')).toBe('assignee-error');
        });
    });

    describe('its three glyphs', () => {
        it('draws its own chevron, search glyph and cross', async () => {
            const wrapper = mountInDocument({ modelValue: 2 });
            await openMenu(wrapper);

            expect(trigger(wrapper).find('svg').exists()).toBe(true);
            expect(wrapper.find('[aria-label="Clear selection"] svg').exists()).toBe(true);
            expect(wrapper.find('[data-testid="search-select-panel"] svg').exists()).toBe(true);
        });

        it('lets a consumer replace the chevron, and only the chevron', () => {
            const wrapper = mountInDocument({ modelValue: 2 });
            const before = wrapper.findAll('svg').length;
            const custom = mount(SearchSelect, {
                props: { modelValue: 2, options },
                slots: { 'chevron-icon': '<b data-testid="mine">v</b>' },
            });
            expect(custom.find('[data-testid="mine"]').exists()).toBe(true);
            expect(trigger(custom).find('svg').exists()).toBe(false);
            // The cross is still the package's own.
            expect(custom.findAll('svg')).toHaveLength(before - 1);
        });

        it('lets a consumer replace the cross, and only the cross', () => {
            const custom = mount(SearchSelect, {
                props: { modelValue: 2, options },
                slots: { 'clear-icon': '<b data-testid="mine">x</b>' },
            });
            const button = custom.get('[aria-label="Clear selection"]');
            expect(button.find('[data-testid="mine"]').exists()).toBe(true);
            expect(button.find('svg').exists()).toBe(false);
            expect(trigger(custom).find('svg').exists()).toBe(true);
        });

        it('lets a consumer replace the search glyph, and only that', async () => {
            const custom = mount(SearchSelect, {
                props: { modelValue: null, options },
                slots: { 'search-icon': '<b data-testid="mine">?</b>' },
            });
            await openMenu(custom);
            const panel = custom.get('[data-testid="search-select-panel"]');
            expect(panel.find('[data-testid="mine"]').exists()).toBe(true);
            expect(panel.find('svg').exists()).toBe(false);
            expect(trigger(custom).find('svg').exists()).toBe(true);
        });
    });

    describe('the label contract', () => {
        const germanHost = (props: Record<string, unknown>) =>
            defineComponent({
                setup() {
                    provideUiLabels({
                        clearSelection: 'Auswahl entfernen',
                        loadingResults: 'Lädt…',
                        noMatches: 'Keine Treffer',
                        createOption: '„{term}“ anlegen',
                        search: 'Suchen…',
                    });
                    return () => h(SearchSelect, props as never);
                },
            });

        function host(props: Record<string, unknown>) {
            const wrapper = mount(germanHost(props), { attachTo: document.body });
            mounted.push(wrapper);
            return wrapper;
        }

        it('names the clear button and the search field from the contract', async () => {
            const wrapper = host({ modelValue: 2, options });

            expect(wrapper.find('[aria-label="Auswahl entfernen"]').exists()).toBe(true);

            await trigger(wrapper).trigger('click');
            const field = wrapper.get('[data-testid="search-select-search"]');
            expect(field.attributes('placeholder')).toBe('Suchen…');
            expect(field.attributes('aria-label')).toBe('Suchen…');
        });

        it('names the loading row and the empty row from the contract', async () => {
            const loading = host({ modelValue: null, options, loading: true });
            await trigger(loading).trigger('click');
            expect(loading.text()).toContain('Lädt…');
            expect(loading.text()).not.toContain('Loading…');

            const empty = host({ modelValue: null, options: [] });
            await trigger(empty).trigger('click');
            expect(empty.text()).toContain('Keine Treffer');
            expect(empty.text()).not.toContain('No matches');
        });

        /**
         * The create row is a template and not a prefix the component glues the query onto:
         * the quotation marks and the word order are the catalogue's, and the German wording
         * puts the query first, where a prefix could not.
         */
        it('builds the create row from the contract template, query and all', async () => {
            const wrapper = host({ modelValue: null, options, creatable: true });
            await trigger(wrapper).trigger('click');
            await wrapper.get('[data-testid="search-select-search"]').setValue('Sam Brooks');

            expect(wrapper.get('[data-testid="search-select-create"]').text()).toContain(
                '„Sam Brooks“ anlegen',
            );
        });

        it('lets the two props beat the contract, and says a word with nothing filled', async () => {
            const overridden = host({
                modelValue: null,
                options: [],
                searchPlaceholder: 'Search the bench…',
                emptyText: 'Nothing on the bench',
            });
            await trigger(overridden).trigger('click');
            expect(
                overridden.get('[data-testid="search-select-search"]').attributes('placeholder'),
            ).toBe('Search the bench…');
            expect(overridden.text()).toContain('Nothing on the bench');

            const plain = mountInDocument({ options: [], creatable: true });
            await openMenu(plain);
            expect(
                plain.get('[data-testid="search-select-search"]').attributes('placeholder'),
            ).toBe('Search…');
            expect(plain.text()).toContain('No matches');
            await search(plain).setValue('Sam Brooks');
            expect(plain.get('[data-testid="search-select-create"]').text()).toContain(
                'Create “Sam Brooks”',
            );
        });
    });

    it('keeps its focus ring apart from its own edge, and names a role once', async () => {
        const wrapper = mountInDocument({ creatable: true });
        await openMenu(wrapper);
        await search(wrapper).setValue('Sam Brooks');
        const html = wrapper.html();

        // The trigger's own ring, as class tokens: `toContain` over `html()` accepts
        // `ring-ring/50` as a hit for `ring-ring`, and a halved ring is the defect this is
        // meant to rule out — 1.79-3.92 against the page, under the 3:1 a non-text indicator
        // needs. The rest stays over the markup on purpose, because it covers four elements
        // at once: the trigger, the clear button, the option rows and the create row.
        const classes = trigger(wrapper).classes();
        expect(classes).toContain('focus-visible:ring-ring');
        expect(classes).toContain('focus-visible:ring-2');
        expect(classes).toContain('focus-visible:ring-offset-2');
        expect(classes).toContain('focus-visible:ring-offset-background');
        expect(classes).toContain('border-muted-foreground');

        expect(html).toContain('ring-offset-background');
        expect(html).not.toMatch(/ring-ring\/\d/);
        expect(html).not.toMatch(/dark:(ring|border|text)/);
        expect(html).not.toMatch(/-teal/);
    });

    describe('descriptions, hints, groups and tree options', () => {
        const shelf = [
            {
                value: 'p1',
                label: 'Brake pads, disc',
                description: 'Fits two-piston hydraulic calipers',
                hint: 'BP-204',
                group: 'Brakes',
            },
            { value: 'p2', label: 'Brake cable', group: 'Brakes', disabled: true },
            { value: 'p3', label: 'Chain, 11-speed', hint: 'CH-110', group: 'Drivetrain' },
            { value: 'p4', label: 'Bar tape' },
            { value: 'p5', label: 'Rotor, 160 mm', group: 'Brakes' },
            { value: 'p6', label: 'Inner tube 28"', group: 'Wheels' },
        ];
        const places = [
            { value: 'w', label: 'Workshop', depth: 0, path: 'Workshop' },
            { value: 'b1', label: 'Bench 1', depth: 1, path: 'Workshop / Bench 1' },
            { value: 'b2', label: 'Bench 2', depth: 1, path: 'Workshop / Bench 2' },
            { value: 'da', label: 'Drawer A', depth: 2, path: 'Workshop / Bench 2 / Drawer A' },
        ];

        function row(wrapper: ReturnType<typeof mount>, value: string | number) {
            return wrapper.get(`[data-testid="search-select-option-${value}"]`);
        }
        function drawnValues(wrapper: ReturnType<typeof mount>) {
            return wrapper
                .findAll('[role="option"]')
                .map((el) => el.attributes('data-testid')?.replace('search-select-option-', ''));
        }

        it("keeps today's output without the new props", async () => {
            const wrapper = mount(SearchSelect, { props: { modelValue: 2, options } });
            expect(trigger(wrapper).text()).toBe('Tomas Rivera');
            await openMenu(wrapper);
            expect(wrapper.find('[data-slot="search-select-group"]').exists()).toBe(false);
            const list = wrapper.get('[role="listbox"]');
            // Comments are not the DOM a reader or a style sees, and the rows' template leaves one.
            const html = list
                .html()
                .replaceAll(list.attributes('id')!, 'LIST')
                .replace(/\s*<!--[^]*?-->/g, '');
            expect(html).toMatchInlineSnapshot(`
              "<ul id="LIST" role="listbox" tabindex="-1" class="max-h-56 overflow-auto p-1">
                <li id="LIST-row-0" data-testid="search-select-option-1" role="option" aria-selected="false" class="cursor-pointer rounded px-2 py-1.5 text-sm hover:bg-muted">Ines Kowalski</li>
                <li id="LIST-row-1" data-testid="search-select-option-2" data-active="" role="option" aria-selected="true" class="cursor-pointer rounded px-2 py-1.5 text-sm hover:bg-muted font-semibold bg-accent text-accent-foreground ring-2 ring-ring ring-inset">Tomas Rivera</li>
                <li id="LIST-row-2" data-testid="search-select-option-3" role="option" aria-selected="false" class="cursor-pointer rounded px-2 py-1.5 text-sm hover:bg-muted">Priya Nair</li>
              </ul>"
            `);
        });

        it('draws a description under the label and describes the row with it', async () => {
            const wrapper = mountInDocument({
                options: [
                    {
                        value: 'p1',
                        label: 'Brake pads, disc',
                        description: 'Fits two-piston hydraulic calipers',
                    },
                ],
            });
            await openMenu(wrapper);
            const option = row(wrapper, 'p1');
            const description = option.get('[data-slot="search-select-description"]');
            expect(description.text()).toBe('Fits two-piston hydraulic calipers');
            expect(option.attributes('aria-describedby')).toBe(description.attributes('id'));
            expect(description.classes()).toEqual(
                expect.arrayContaining(['truncate', 'text-xs', 'text-muted-foreground']),
            );
            // The label alone names the row; the second line describes it.
            expect(option.attributes('aria-label')).toBe('Brake pads, disc');
        });

        it("draws a hint at the row's end and describes the row with both", async () => {
            const wrapper = mountInDocument({ options: shelf });
            await openMenu(wrapper);
            const option = row(wrapper, 'p1');
            const descId = option.get('[data-slot="search-select-description"]').attributes('id');
            const hint = option.get('[data-slot="search-select-hint"]');
            expect(hint.text()).toBe('BP-204');
            expect(option.attributes('aria-describedby')).toBe(
                `${descId} ${hint.attributes('id')}`,
            );
            expect(option.classes()).toEqual(
                expect.arrayContaining(['flex', 'justify-between', 'group/option']),
            );
            // A row with neither draws neither, and no attribute.
            expect(row(wrapper, 'p4').attributes('aria-describedby')).toBeUndefined();
            expect(row(wrapper, 'p4').classes()).not.toContain('group/option');
        });

        it('matches the description, the hint and the path when filtering locally', async () => {
            const wrapper = mountInDocument({ options: [...shelf, ...places] });
            await openMenu(wrapper);
            await search(wrapper).setValue('hydraulic');
            expect(drawnValues(wrapper)).toEqual(['p1']);
            await search(wrapper).setValue('ch-110');
            expect(drawnValues(wrapper)).toEqual(['p3']);
            await search(wrapper).setValue('bench 2 /');
            expect(drawnValues(wrapper)).toEqual(['da']);
        });

        it('groups rows under headings named by role="group"', async () => {
            const wrapper = mountInDocument({ options: shelf });
            await openMenu(wrapper);
            const group = wrapper.get('[data-slot="search-select-group"]');
            expect(group.element.tagName).toBe('LI');
            expect(group.attributes('role')).toBe('group');
            const heading = group.get('[data-slot="search-select-group-heading"]');
            expect(group.attributes('aria-labelledby')).toBe(heading.attributes('id'));
            expect(heading.text()).toBe('Brakes');
            expect(heading.classes()).toEqual([
                'px-2',
                'pt-2',
                'pb-1',
                'text-xs',
                'font-semibold',
                'text-muted-foreground',
            ]);
            expect(group.get('ul').attributes('role')).toBe('none');
        });

        it('orders groups by their first option and keeps ungrouped options in place', async () => {
            const wrapper = mountInDocument({ options: shelf });
            await openMenu(wrapper);
            expect(
                wrapper.findAll('[data-slot="search-select-group-heading"]').map((h) => h.text()),
            ).toEqual(['Brakes', 'Drivetrain', 'Wheels']);
            expect(drawnValues(wrapper)).toEqual(['p1', 'p2', 'p5', 'p3', 'p4', 'p6']);
            // The ungrouped run is a plain row of the listbox, with no group around it.
            expect(row(wrapper, 'p4').element.parentElement?.getAttribute('role')).toBe('listbox');
        });

        it('drops the heading of a group with no match', async () => {
            const wrapper = mountInDocument({ options: shelf });
            await openMenu(wrapper);
            await search(wrapper).setValue('chain');
            expect(
                wrapper.findAll('[data-slot="search-select-group-heading"]').map((h) => h.text()),
            ).toEqual(['Drivetrain']);
        });

        it('walks grouped rows in drawn order', async () => {
            const wrapper = mountInDocument({ options: shelf });
            await openMenu(wrapper);
            const field = search(wrapper);
            const active = () =>
                wrapper
                    .get('[data-active]')
                    .attributes('data-testid')
                    ?.replace('search-select-option-', '');

            await field.trigger('keydown', { key: 'ArrowDown' });
            expect(active()).toBe('p1');
            // Over the disabled brake cable, still inside the first group.
            await field.trigger('keydown', { key: 'ArrowDown' });
            expect(active()).toBe('p5');
            // Across the group boundary into the next group.
            await field.trigger('keydown', { key: 'ArrowDown' });
            expect(active()).toBe('p3');
            expect(field.attributes('aria-activedescendant')).toBe(
                wrapper.get('[data-active]').attributes('id'),
            );
            await field.trigger('keydown', { key: 'ArrowUp' });
            await field.trigger('keydown', { key: 'ArrowUp' });
            await field.trigger('keydown', { key: 'ArrowUp' });
            // Clamped at the first row.
            expect(active()).toBe('p1');
            await field.trigger('keydown', { key: 'End' });
            expect(active()).toBe('p6');
            await field.trigger('keydown', { key: 'Enter' });
            expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual(['p6']);
        });

        it('starts the highlight on the chosen option in drawn order', async () => {
            const wrapper = mountInDocument({ options: shelf, modelValue: 'p4' });
            await openMenu(wrapper);
            const field = search(wrapper);
            expect(wrapper.get('[data-active]').attributes('data-testid')).toBe(
                'search-select-option-p4',
            );
            await field.trigger('keydown', { key: 'ArrowDown' });
            expect(wrapper.get('[data-active]').attributes('data-testid')).toBe(
                'search-select-option-p6',
            );
        });

        it('indents a tree row by its depth', async () => {
            const wrapper = mountInDocument({
                options: [
                    ...places,
                    { value: 'neg', label: 'Below', depth: -1 },
                    { value: 'frac', label: 'Between', depth: 1.7 },
                ],
            });
            await openMenu(wrapper);
            expect(row(wrapper, 'da').attributes('style')).toContain(
                'padding-inline-start: 2.5rem',
            );
            expect(row(wrapper, 'w').attributes('style')).toContain('padding-inline-start: 0.5rem');
            expect(row(wrapper, 'neg').attributes('style')).toContain(
                'padding-inline-start: 0.5rem',
            );
            expect(row(wrapper, 'frac').attributes('style')).toContain(
                'padding-inline-start: 1.5rem',
            );
            expect(row(wrapper, 'da').text()).toBe('Drawer A');
        });

        it('names a tree row by its path', async () => {
            const wrapper = mountInDocument({ options: places });
            await openMenu(wrapper);
            expect(row(wrapper, 'da').attributes('aria-label')).toBe(
                'Workshop / Bench 2 / Drawer A',
            );
        });

        it('shows matches flat with their path while searching', async () => {
            const wrapper = mountInDocument({ options: places });
            await openMenu(wrapper);
            await search(wrapper).setValue('drawer');
            const option = row(wrapper, 'da');
            expect(option.text()).toBe('Workshop / Bench 2 / Drawer A');
            expect(option.attributes('style') ?? '').not.toContain('padding-inline-start');
        });

        it('keeps a chosen value the options do not hold', async () => {
            const wrapper = mountInDocument({
                modelValue: 99,
                selectedLabel: 'Former customer',
            });
            const text = trigger(wrapper).get('span');
            expect(text.text()).toBe('Former customer');
            expect(text.classes()).not.toContain('text-muted-foreground');
            expect(wrapper.find('[aria-label="Clear selection"]').exists()).toBe(true);
            await openMenu(wrapper);
            expect(wrapper.find('[data-active]').exists()).toBe(false);
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('lets an option that holds the value win over selectedLabel', () => {
            const wrapper = mount(SearchSelect, {
                props: { modelValue: 2, options, selectedLabel: 'Former customer' },
            });
            expect(trigger(wrapper).text()).toBe('Tomas Rivera');
        });

        it('shows the placeholder for a value the options do not hold without selectedLabel', () => {
            const wrapper = mount(SearchSelect, { props: { modelValue: 99, options } });
            const text = trigger(wrapper).get('span');
            expect(text.text()).toBe('Select…');
            expect(text.classes()).toContain('text-muted-foreground');
        });

        it('keeps the literal placeholder whatever the label contract provides', () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({ search: 'Suchen' });
                    return () => h(SearchSelect, { modelValue: null, options });
                },
            });
            const wrapper = mount(Host);
            expect(wrapper.get('[data-testid="search-select-trigger"]').text()).toBe('Select…');
        });

        it('asks for the first page on open when searchOnOpen and serverFilter', async () => {
            const wrapper = mountInDocument({ serverFilter: true, searchOnOpen: true });
            await openMenu(wrapper);
            expect(wrapper.emitted('search')).toEqual([['']]);
        });

        it('does not search on open without serverFilter', async () => {
            const wrapper = mountInDocument({ searchOnOpen: true });
            await openMenu(wrapper);
            expect(wrapper.emitted('search')).toBeUndefined();
            const plain = mountInDocument({ serverFilter: true });
            await openMenu(plain);
            expect(plain.emitted('search')).toBeUndefined();
        });

        it('lets no stale search overtake searchOnOpen after a quick close and reopen', async () => {
            vi.useFakeTimers();
            try {
                const wrapper = mountInDocument({ serverFilter: true, searchOnOpen: true });
                await openMenu(wrapper);
                await search(wrapper).setValue('ab');
                await search(wrapper).trigger('keydown', { key: 'Escape' });
                vi.advanceTimersByTime(100);
                await openMenu(wrapper);
                vi.advanceTimersByTime(300);
                expect(wrapper.emitted('search')).toEqual([[''], ['']]);
            } finally {
                vi.useRealTimers();
            }
        });

        it('shows a tree row without a path flat while searching', async () => {
            const wrapper = mountInDocument({
                options: [
                    { value: 'w', label: 'Workshop', depth: 0 },
                    { value: 'sk', label: 'Spoke key', depth: 2 },
                ],
            });
            await openMenu(wrapper);
            expect(row(wrapper, 'sk').attributes('style')).toContain(
                'padding-inline-start: 2.5rem',
            );
            await search(wrapper).setValue('spoke');
            expect(row(wrapper, 'sk').attributes('style') ?? '').not.toContain(
                'padding-inline-start',
            );
        });

        it('accepts a readonly options array', () => {
            const frozen = Object.freeze([...options]) as readonly (typeof options)[number][];
            const wrapper = mount(SearchSelect, { props: { modelValue: 1, options: frozen } });
            expect(trigger(wrapper).text()).toBe('Ines Kowalski');
        });
    });

    describe('a mark, an unavailable value and the trigger hint', () => {
        const statuses = [
            { value: 'bench', label: 'On the bench', colour: 'var(--primary)' },
            { value: 'parts', label: 'Waiting for parts', colour: '#d97706' },
            { value: 'ready', label: 'Ready for pick-up' },
        ];
        const row = (wrapper: ReturnType<typeof mount>, value: string) =>
            wrapper.get(`[data-testid="search-select-option-${value}"]`);
        const mark = (el: { find: (s: string) => { exists(): boolean } }) =>
            el.find('[data-slot="search-select-mark"]');

        it('draws a colour dot before the label in the row and in the trigger, hidden', async () => {
            const wrapper = mountInDocument({ modelValue: 'parts', options: statuses });
            const inTrigger = trigger(wrapper).get('[data-slot="search-select-mark"]');
            expect((inTrigger.element as HTMLElement).style.backgroundColor).toBe(
                'rgb(217, 119, 6)',
            );
            expect(inTrigger.attributes('aria-hidden')).toBe('true');
            expect(inTrigger.classes()).toEqual(
                expect.arrayContaining([
                    'size-2.5',
                    'rounded-full',
                    'ring-1',
                    'ring-foreground/15',
                ]),
            );
            // Before the label, so the text moves right by the mark and the gap.
            expect(inTrigger.element.nextElementSibling?.textContent).toBe('Waiting for parts');
            await openMenu(wrapper);
            const dot = row(wrapper, 'parts').get('[data-slot="search-select-mark"]');
            expect(dot.attributes('style')).toContain('background-color');
            expect(dot.attributes('aria-hidden')).toBe('true');
            expect(row(wrapper, 'parts').classes()).toEqual(
                expect.arrayContaining(['flex', 'items-start', 'gap-[9px]']),
            );
            // The label alone names the row; the dot is not read.
            expect(row(wrapper, 'parts').text()).toBe('Waiting for parts');
            expect(mark(row(wrapper, 'ready')).exists()).toBe(false);
            expect(row(wrapper, 'ready').classes()).not.toContain('gap-[9px]');
        });

        it('draws the option-mark slot for the rows and the trigger, and the slot wins', async () => {
            const places: string[] = [];
            const wrapper = mount(SearchSelect, {
                props: { modelValue: 'parts', options: statuses },
                attachTo: document.body,
                slots: {
                    'option-mark': (scope: {
                        option: { value: string | number };
                        place: string;
                    }) => {
                        places.push(`${scope.option.value}:${scope.place}`);
                        return scope.option.value === 'ready'
                            ? []
                            : h('svg', { 'data-testid': `glyph-${scope.option.value}` });
                    },
                },
            });
            mounted.push(wrapper);
            const inTrigger = trigger(wrapper).get('[data-slot="search-select-mark"]');
            expect(inTrigger.find('[data-testid="glyph-parts"]').exists()).toBe(true);
            expect(inTrigger.attributes('style')).toBeUndefined();
            expect(inTrigger.classes()).toEqual(
                expect.arrayContaining(['shrink-0', 'text-muted-foreground']),
            );
            expect(places).toContain('parts:trigger');
            await openMenu(wrapper);
            expect(places).toContain('bench:row');
            const marks = row(wrapper, 'parts').findAll('[data-slot="search-select-mark"]');
            expect(marks).toHaveLength(1);
            expect(marks[0]!.attributes('aria-hidden')).toBe('true');
            expect(marks[0]!.attributes('style')).toBeUndefined();
            expect(marks[0]!.classes()).toEqual(
                expect.arrayContaining([
                    'text-muted-foreground',
                    'group-hover/option:text-foreground',
                    'group-aria-selected/option:text-foreground',
                    'group-data-active/option:text-accent-foreground',
                ]),
            );
            // A slot that draws nothing for an option leaves no empty mark behind.
            expect(mark(row(wrapper, 'ready')).exists()).toBe(false);
        });

        it('marks a kept value as unavailable, in italic with a neutral tag before the clear button', () => {
            const wrapper = mountInDocument({
                modelValue: 'jonas',
                options,
                selectedLabel: 'Jonas Brandt',
                selectedUnavailable: true,
            });
            const value = trigger(wrapper).get('span');
            expect(value.text()).toBe('Jonas Brandt');
            expect(value.classes()).toEqual(expect.arrayContaining(['italic', 'truncate']));
            expect(value.classes()).not.toContain('pr-6');
            const tag = trigger(wrapper).get('[data-slot="search-select-unavailable"]');
            expect(tag.text()).toBe('Unavailable');
            expect(tag.classes()).toEqual(
                expect.arrayContaining(['bg-muted', 'text-foreground', 'shrink-0', 'me-6']),
            );
            expect(tag.classes()).not.toContain('truncate');
            // Part of the trigger's text, so the combobox is heard with it.
            expect(trigger(wrapper).text()).toBe('Jonas BrandtUnavailable');
        });

        it('names the tag from unavailableLabel or the contract, and leaves a held value alone', () => {
            const own = mountInDocument({
                modelValue: 'jonas',
                options,
                selectedLabel: 'Jonas Brandt',
                selectedUnavailable: true,
                unavailableLabel: 'Left the workshop',
            });
            expect(own.get('[data-slot="search-select-unavailable"]').text()).toBe(
                'Left the workshop',
            );
            const Host = defineComponent({
                setup() {
                    provideUiLabels({ selectUnavailable: 'Nicht verfügbar' });
                    return () =>
                        h(SearchSelect, {
                            modelValue: 'jonas',
                            options,
                            selectedLabel: 'Jonas Brandt',
                            selectedUnavailable: true,
                        });
                },
            });
            const german = mount(Host);
            mounted.push(german);
            expect(german.get('[data-slot="search-select-unavailable"]').text()).toBe(
                'Nicht verfügbar',
            );
            const held = mountInDocument({ modelValue: 2, options, selectedUnavailable: true });
            expect(held.find('[data-slot="search-select-unavailable"]').exists()).toBe(false);
            expect(trigger(held).get('span').classes()).not.toContain('italic');
        });

        it('switches the description and the hint to --foreground on a hovered row', async () => {
            const wrapper = mountInDocument({
                options: [
                    { value: 'p', label: 'Disc rotor', description: 'Six-bolt', hint: 'DR-160' },
                ],
            });
            await openMenu(wrapper);
            for (const slot of ['search-select-description', 'search-select-hint']) {
                expect(wrapper.get(`[data-slot="${slot}"]`).classes()).toContain(
                    'group-hover/option:text-foreground',
                );
            }
            expect(row(wrapper, 'p').classes()).toContain('group/option');
        });

        it("draws a match's ancestors in the description's ink and its last segment in the row's", async () => {
            const wrapper = mountInDocument({
                options: [
                    {
                        value: 'db',
                        label: 'Drawer B',
                        depth: 2,
                        path: 'Workshop / Bench 2 / Drawer B',
                    },
                    { value: 'sr', label: 'Drawer room', depth: 0, path: 'Drawer room' },
                ],
            });
            await openMenu(wrapper);
            await search(wrapper).setValue('drawer');
            const ancestors = row(wrapper, 'db').get('[data-slot="search-select-path"]');
            expect(ancestors.text()).toBe('Workshop / Bench 2 /');
            expect(ancestors.element.textContent).toBe('Workshop / Bench 2 / ');
            expect(ancestors.classes()).toEqual(
                expect.arrayContaining([
                    'text-muted-foreground',
                    'group-hover/option:text-foreground',
                    'group-aria-selected/option:text-foreground',
                    'group-data-active/option:text-accent-foreground',
                ]),
            );
            expect(row(wrapper, 'db').classes()).toContain('group/option');
            expect(row(wrapper, 'db').text()).toBe('Workshop / Bench 2 / Drawer B');
            expect(row(wrapper, 'db').attributes('aria-label')).toBe(
                'Workshop / Bench 2 / Drawer B',
            );
            // A path without ancestors is drawn whole in the row's ink.
            expect(row(wrapper, 'sr').find('[data-slot="search-select-path"]').exists()).toBe(
                false,
            );
            expect(row(wrapper, 'sr').text()).toBe('Drawer room');
        });

        it('stops the indent at four steps and starts a deeper row with a hidden marker', async () => {
            const deep = 'Workshop / Bench 2 / Drawer A / Box / Tray / Bag';
            const wrapper = mountInDocument({
                options: [
                    {
                        value: 'd4',
                        label: 'Tray',
                        depth: 4,
                        path: 'Workshop / Bench 2 / Drawer A / Box / Tray',
                    },
                    { value: 'd6', label: 'Bag', depth: 6, path: deep },
                ],
            });
            await openMenu(wrapper);
            expect(row(wrapper, 'd6').attributes('style')).toContain(
                'padding-inline-start: 4.5rem',
            );
            expect(row(wrapper, 'd4').attributes('style')).toContain(
                'padding-inline-start: 4.5rem',
            );
            const marker = row(wrapper, 'd6').get('[data-slot="search-select-deeper"]');
            expect(marker.attributes('aria-hidden')).toBe('true');
            expect(marker.element.textContent).toBe('… / ');
            expect(marker.classes()).toContain('text-muted-foreground');
            expect(row(wrapper, 'd6').attributes('aria-label')).toBe(deep);
            expect(row(wrapper, 'd4').find('[data-slot="search-select-deeper"]').exists()).toBe(
                false,
            );
            // Searching draws the row flat, by its path, with no marker.
            await search(wrapper).setValue('bag');
            expect(row(wrapper, 'd6').find('[data-slot="search-select-deeper"]').exists()).toBe(
                false,
            );
        });

        it("describes a row by hintLabel in the hint's place, while the row shows the hint", async () => {
            const wrapper = mountInDocument({
                options: [
                    {
                        value: 'Europe/Berlin',
                        label: 'Berlin',
                        description: 'Central European Time',
                        hint: 'UTC+01:00',
                        hintLabel: 'currently UTC+01:00',
                    },
                ],
            });
            await openMenu(wrapper);
            const option = wrapper.get('[role="option"]');
            expect(option.get('[data-slot="search-select-hint"]').text()).toBe('UTC+01:00');
            const described = option
                .attributes('aria-describedby')!
                .split(' ')
                .map((id) => document.getElementById(id)!.textContent!.trim());
            expect(described).toEqual(['Central European Time', 'currently UTC+01:00']);
        });

        it("draws the chosen option's hint in the trigger with hintInTrigger, before the clear button", () => {
            const zones = [{ value: 'b', label: 'Berlin', hint: 'UTC+01:00' }];
            const wrapper = mountInDocument({
                modelValue: 'b',
                options: zones,
                hintInTrigger: true,
            });
            const hint = trigger(wrapper).get('[data-slot="search-select-trigger-hint"]');
            expect(hint.text()).toBe('UTC+01:00');
            expect(hint.classes()).toEqual(
                expect.arrayContaining([
                    'shrink-0',
                    'text-[11px]',
                    'text-muted-foreground',
                    'tabular-nums',
                    'me-6',
                ]),
            );
            expect(trigger(wrapper).get('span').classes()).not.toContain('pr-6');
            const off = mountInDocument({ modelValue: 'b', options: zones });
            expect(off.find('[data-slot="search-select-trigger-hint"]').exists()).toBe(false);
            const empty = mountInDocument({
                modelValue: null,
                options: zones,
                hintInTrigger: true,
            });
            expect(empty.find('[data-slot="search-select-trigger-hint"]').exists()).toBe(false);
        });
    });

    describe('a held key and a composition', () => {
        it('chooses and moves nothing while an input method composes', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            await search(wrapper).trigger('keydown', { key: 'ArrowDown' });
            await search(wrapper).trigger('keydown', { key: 'ArrowDown', isComposing: true });
            await search(wrapper).trigger('keydown', { key: 'ArrowDown', keyCode: 229 });
            expect(wrapper.get('[data-active]').text()).toBe('Ines Kowalski');
            await search(wrapper).trigger('keydown', { key: 'Enter', isComposing: true });
            await search(wrapper).trigger('keydown', { key: 'Enter', keyCode: 229 });
            await search(wrapper).trigger('keydown', { key: 'Escape', isComposing: true });
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
            expect(wrapper.find('[data-testid="search-select-search"]').exists()).toBe(true);
        });

        it('closes on the first Escape only, and swallows the ones a held key repeats', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            const repeated = new KeyboardEvent('keydown', {
                key: 'Escape',
                repeat: true,
                bubbles: true,
                cancelable: true,
            });
            search(wrapper).element.dispatchEvent(repeated);
            await wrapper.vm.$nextTick();
            expect(repeated.defaultPrevented).toBe(true);
            expect(wrapper.find('[data-testid="search-select-search"]').exists()).toBe(true);
            await search(wrapper).trigger('keydown', { key: 'Escape' });
            expect(wrapper.find('[data-testid="search-select-search"]').exists()).toBe(false);
        });

        it('does not open again from an arrow key a held key repeats', async () => {
            const wrapper = mountInDocument();
            await trigger(wrapper).trigger('keydown', { key: 'ArrowDown', repeat: true });
            expect(trigger(wrapper).attributes('aria-expanded')).toBe('false');
        });
    });

    describe('the fix wave', () => {
        it('draws no comment node in a trigger given none of the new props', () => {
            const wrapper = mountInDocument({ modelValue: 1 });
            expect(trigger(wrapper).element.innerHTML).not.toContain('<!--');
        });

        it('asks the option-mark slot once per row and render', async () => {
            const calls: string[] = [];
            const wrapper = mount(SearchSelect, {
                props: { modelValue: null, options },
                attachTo: document.body,
                slots: {
                    'option-mark': (scope: {
                        option: { value: string | number };
                        place: string;
                    }) => {
                        calls.push(`${scope.option.value}:${scope.place}`);
                        return h('svg');
                    },
                },
            });
            mounted.push(wrapper);
            await openMenu(wrapper);
            calls.length = 0;
            await wrapper.findAll('[role="option"]')[1]!.trigger('mousemove');
            const rows = wrapper.findAll('[role="option"]').length;
            expect(calls.filter((c) => c.endsWith(':row'))).toHaveLength(rows);
        });

        it('emits the list opening and closing once each', async () => {
            const wrapper = mountInDocument();
            await openMenu(wrapper);
            await search(wrapper).trigger('keydown', { key: 'Escape' });
            expect(wrapper.emitted('update:open')).toEqual([[true], [false]]);
        });

        it('reports the list and declares no open prop: v-model:open writes no attribute', async () => {
            expect(Object.keys(SearchSelect.props ?? {})).not.toContain('open');
            const state = { open: false };
            const wrapper = mountInDocument({
                open: state.open,
                'onUpdate:open': (next: boolean) => {
                    state.open = next;
                    void wrapper.setProps({ open: next } as Record<string, unknown>);
                },
            });
            expect(trigger(wrapper).attributes('open')).toBeUndefined();
            await openMenu(wrapper);
            expect(state.open).toBe(true);
            expect(trigger(wrapper).attributes('open')).toBeUndefined();
            // Reports, does not control: the model going false leaves the list open.
            await wrapper.setProps({ open: false } as Record<string, unknown>);
            expect(wrapper.find('[data-testid="search-select-search"]').exists()).toBe(true);
            expect(trigger(wrapper).attributes('open')).toBeUndefined();
        });

        it('sends nothing when it is unmounted while open', async () => {
            const onOpen = vi.fn();
            const wrapper = mountInDocument({ 'onUpdate:open': onOpen });
            await openMenu(wrapper);
            wrapper.unmount();
            mounted.splice(mounted.indexOf(wrapper), 1);
            expect(onOpen.mock.calls).toEqual([[true]]);
        });
    });
});

describe('SearchSelect placeholder from the label contract', () => {
    const host = (props: Record<string, unknown>) =>
        defineComponent({
            setup() {
                provideUiLabels({ selectPlaceholder: 'Auswählen…' });
                return () => h(SearchSelect, { modelValue: null, options, ...props });
            },
        });

    it('takes the resting text from the contract', () => {
        const wrapper = mount(host({}));
        mounted.push(wrapper);
        expect(trigger(wrapper).text()).toBe('Auswählen…');
    });

    it('lets a placeholder beat the contract', () => {
        const wrapper = mount(host({ placeholder: 'Mechaniker wählen' }));
        mounted.push(wrapper);
        expect(trigger(wrapper).text()).toBe('Mechaniker wählen');
    });
});

describe('SearchSelect search without accents', () => {
    // A customer of the demo workshop whose name is written with an umlaut.
    const customers = [
        { value: 1, label: 'Jana Müller' },
        { value: 2, label: 'Tomas Rivera' },
    ];

    it('lists the accented option for a plain term and offers no create row for its spelling', async () => {
        const wrapper = mount(SearchSelect, {
            props: { modelValue: null, options: customers, creatable: true },
        });
        await openMenu(wrapper);
        await search(wrapper).setValue('jana muller');
        expect(wrapper.findAll('[data-testid^="search-select-option-"]')).toHaveLength(1);
        expect(wrapper.get('[data-testid^="search-select-option-"]').text()).toContain(
            'Jana Müller',
        );
        // The existence check folds as the search does, so the plain spelling names the option.
        expect(wrapper.find('[data-testid="search-select-create"]').exists()).toBe(false);
    });

    it('still offers the plain spelling with hideCreateOnExactMatch off', async () => {
        const wrapper = mount(SearchSelect, {
            props: {
                modelValue: null,
                options: customers,
                creatable: true,
                hideCreateOnExactMatch: false,
            },
        });
        await openMenu(wrapper);
        await search(wrapper).setValue('jana muller');
        expect(wrapper.get('[data-testid="search-select-create"]').text()).toContain('jana muller');
    });
});

describe('SearchSelect link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof SearchSelect>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});

describe('SearchSelect size', () => {
    const geometry = (props: Record<string, unknown>) => {
        const wrapper = mount(SearchSelect, {
            props: { modelValue: 1, options, clearable: true, ...props },
        });
        mounted.push(wrapper);
        const clear = wrapper.get('[data-slot="search-select-clear"]');
        return {
            trigger: trigger(wrapper),
            label: trigger(wrapper).get('span'),
            chevron: trigger(wrapper).get('span:last-child > svg'),
            clear,
            clearGlyph: clear.get('svg'),
        };
    };

    it('keeps the default trigger and writes no data-size when no size is given', () => {
        const parts = geometry({});
        expect(parts.trigger.attributes('data-size')).toBeUndefined();
        expect(parts.trigger.classes()).toEqual(
            expect.arrayContaining(['h-8', 'gap-1.5', 'rounded-lg', 'px-2.5', 'py-1']),
        );
        expect(parts.label.classes()).toContain('pr-6');
        expect(parts.chevron.classes()).toContain('size-4');
        expect(parts.clear.classes()).toContain('right-8');
        expect(parts.clearGlyph.classes()).toContain('size-4');
    });

    it('draws the same markup for size="default" as for no size', () => {
        const plain = mount(SearchSelect, { props: { modelValue: 1, options, clearable: true } });
        const given = mount(SearchSelect, {
            props: { modelValue: 1, options, clearable: true, size: 'default' },
        });
        mounted.push(plain, given);
        expect(given.html()).toBe(plain.html());
    });

    it('draws the compact trigger for size="sm": 28px, the sm corner, 14px glyphs', () => {
        const parts = geometry({ size: 'sm' });
        expect(parts.trigger.attributes('data-size')).toBe('sm');
        const classes = parts.trigger.classes();
        expect(classes).toEqual(
            expect.arrayContaining([
                'h-7',
                'gap-1',
                'rounded-[min(var(--radius-md),10px)]',
                'px-2',
                'py-0.5',
                '[&_svg:not([class*=size-])]:size-3.5',
                'text-sm',
                'border-muted-foreground',
                'focus-visible:ring-2',
                'focus-visible:ring-offset-2',
                'aria-invalid:border-destructive',
                'disabled:opacity-50',
            ]),
        );
        for (const replaced of ['h-8', 'gap-1.5', 'rounded-lg', 'px-2.5', 'py-1']) {
            expect(classes).not.toContain(replaced);
        }
        expect(parts.label.classes()).toContain('pr-5');
        expect(parts.label.classes()).not.toContain('pr-6');
        expect(parts.chevron.classes()).toContain('size-3.5');
        expect(parts.chevron.classes()).not.toContain('size-4');
        expect(parts.clear.classes()).toContain('right-[26px]');
        expect(parts.clear.classes()).not.toContain('right-8');
        expect(parts.clearGlyph.classes()).toContain('size-3.5');
        expect(parts.clearGlyph.classes()).not.toContain('size-4');
    });

    it("shrinks a mark's package icon to 14px at sm, its size-4 included", () => {
        const wrapper = mount(SearchSelect, {
            props: { modelValue: 1, options, size: 'sm' },
            slots: { 'option-mark': () => h(ChevronDownIcon) },
        });
        mounted.push(wrapper);
        const button = trigger(wrapper);
        // An arbitrary variant with a descendant step outranks the icon's own `size-4` class.
        expect(button.classes()).toContain('[&_[data-slot=search-select-mark]_svg]:size-3.5');
        const glyph = button.get('[data-slot="search-select-mark"] > svg');
        expect(glyph.classes()).toContain('size-4');
        const plain = mount(SearchSelect, {
            props: { modelValue: 1, options },
            slots: { 'option-mark': () => h(ChevronDownIcon) },
        });
        mounted.push(plain);
        expect(trigger(plain).classes()).not.toContain(
            '[&_[data-slot=search-select-mark]_svg]:size-3.5',
        );
    });

    it('keeps the clear room after a trailing hint at the sm size', () => {
        const wrapper = mount(SearchSelect, {
            props: {
                modelValue: 1,
                options: [{ value: 1, label: 'Ines Kowalski', hint: '12' }],
                clearable: true,
                hintInTrigger: true,
                size: 'sm',
            },
        });
        mounted.push(wrapper);
        const hint = wrapper.get('[data-slot="search-select-trigger-hint"]');
        expect(hint.classes()).toContain('me-5');
        expect(hint.classes()).not.toContain('me-6');
    });
});
