import { provideUiLabels } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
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

    it('never offers quick-create when not creatable', async () => {
        const wrapper = mount(SearchSelect, { props: { modelValue: null, options } });
        await openMenu(wrapper);
        await search(wrapper).setValue('Sam Brooks');
        expect(wrapper.find('[data-testid="search-select-create"]').exists()).toBe(false);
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
});
