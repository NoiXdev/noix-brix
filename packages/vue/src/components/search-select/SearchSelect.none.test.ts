import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { provideUiLabels } from '../../labels';
import SearchSelect from './SearchSelect.vue';

const options = [
    { value: 1, label: 'Ines Kowalski' },
    { value: 2, label: 'Tomas Rivera', disabled: true },
    { value: 3, label: 'Priya Nair' },
];

const mounted: ReturnType<typeof mount>[] = [];

function mountInDocument(props: Record<string, unknown> = {}) {
    const wrapper = mount(SearchSelect, {
        props: { modelValue: null, options, noneOption: 'No mechanic', ...props },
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

type Wrapper = ReturnType<typeof mount>;
const trigger = (w: Wrapper) => w.get('[data-testid="search-select-trigger"]');
const search = (w: Wrapper) => w.get('[data-testid="search-select-search"]');
const list = (w: Wrapper) => w.get('[role="listbox"]');
const noneRow = (w: Wrapper) => w.find('[data-slot="search-select-none"]');
const press = (w: Wrapper, key: string) => search(w).trigger('keydown', { key });
const activeId = (w: Wrapper) => search(w).attributes('aria-activedescendant');

/** What the list holds, in order, one word per kind of item. */
function shape(w: Wrapper): string[] {
    return Array.from(list(w).element.children).map((li) => {
        const el = li as HTMLElement;
        if (el.dataset.slot === 'search-select-none') return 'none';
        if (el.dataset.slot === 'search-select-action') return 'action';
        if (el.dataset.slot === 'search-select-action-rule') return 'rule';
        if (el.dataset.testid?.startsWith('search-select-option-')) return 'option';
        return `line:${el.textContent?.trim()}`;
    });
}

describe('SearchSelect noneOption', () => {
    it('draws a first row with the given words, from the option row strings', async () => {
        const wrapper = mountInDocument();
        await trigger(wrapper).trigger('click');

        expect(shape(wrapper)).toEqual(['none', 'option', 'option', 'option']);
        const row = noneRow(wrapper);
        expect(row.text()).toBe('No mechanic');
        expect(row.attributes('role')).toBe('option');
        expect(row.attributes('aria-selected')).toBe('true');
        // The chosen row's weight, under the highlight an open over null puts on it.
        expect(row.classes()).toEqual(expect.arrayContaining(['font-semibold', 'bg-accent']));
        await press(wrapper, 'ArrowDown');
        // Without the highlight the chosen row's own wash, from `OPTION_ROW_CHOSEN`.
        expect(noneRow(wrapper).classes()).toEqual(
            expect.arrayContaining(['bg-muted', 'font-semibold']),
        );
    });

    it('draws nothing new without the prop', async () => {
        const wrapper = mountInDocument({ noneOption: undefined });
        await trigger(wrapper).trigger('click');

        expect(shape(wrapper)).toEqual(['option', 'option', 'option']);
        expect(wrapper.find('[data-slot="search-select-none"]').exists()).toBe(false);
    });

    it('takes the contract words for true, and the caller wording over them', async () => {
        const wrapper = mountInDocument({ noneOption: true });
        await trigger(wrapper).trigger('click');
        expect(noneRow(wrapper).text()).toBe('None');

        const Host = defineComponent({
            setup() {
                provideUiLabels({ selectNone: 'Keine Auswahl' });
                return () => h(SearchSelect, { modelValue: null, options, noneOption: true });
            },
        });
        const host = mount(Host, { attachTo: document.body });
        mounted.push(host);
        await host.get('[data-testid="search-select-trigger"]').trigger('click');
        expect(host.get('[data-slot="search-select-none"]').text()).toBe('Keine Auswahl');
    });

    it('is drawn while a value is chosen, and not marked chosen then', async () => {
        const wrapper = mountInDocument({ modelValue: 3 });
        await trigger(wrapper).trigger('click');

        const row = noneRow(wrapper);
        expect(row.attributes('aria-selected')).toBe('false');
        expect(row.classes()).not.toContain('bg-muted');
        // The highlight starts on the chosen option, one past the none row.
        expect(activeId(wrapper)).toBe(
            wrapper.get('[data-testid="search-select-option-3"]').attributes('id'),
        );
    });

    it('chooses null by a click and closes the list', async () => {
        const wrapper = mountInDocument({ modelValue: 1 });
        await trigger(wrapper).trigger('click');
        await noneRow(wrapper).trigger('click');

        expect(wrapper.emitted('update:modelValue')).toEqual([[null]]);
        expect(wrapper.find('[data-testid="search-select-panel"]').exists()).toBe(false);
        expect(document.activeElement).toBe(trigger(wrapper).element);
    });

    it('is reached by the keyboard like any row', async () => {
        const wrapper = mountInDocument({ modelValue: 1 });
        await trigger(wrapper).trigger('click');
        await nextTick();
        const none = noneRow(wrapper).attributes('id');

        await press(wrapper, 'ArrowUp');
        expect(activeId(wrapper)).toBe(none);
        expect(noneRow(wrapper).attributes('data-active')).toBe('');
        // Clamped at the first row.
        await press(wrapper, 'ArrowUp');
        expect(activeId(wrapper)).toBe(none);
        // ArrowDown passes over the disabled option to the third.
        await press(wrapper, 'ArrowDown');
        await press(wrapper, 'ArrowDown');
        expect(activeId(wrapper)).toBe(
            wrapper.get('[data-testid="search-select-option-3"]').attributes('id'),
        );
        await press(wrapper, 'Home');
        expect(activeId(wrapper)).toBe(none);
        await press(wrapper, 'Enter');
        expect(wrapper.emitted('update:modelValue')).toEqual([[null]]);
    });

    it('opens over null on the none row', async () => {
        const wrapper = mountInDocument();
        await trigger(wrapper).trigger('click');

        expect(activeId(wrapper)).toBe(noneRow(wrapper).attributes('id'));
    });

    it('is not drawn while a term is typed, so the first match is the first row', async () => {
        const wrapper = mountInDocument();
        await trigger(wrapper).trigger('click');
        await search(wrapper).setValue('pri');

        expect(shape(wrapper)).toEqual(['option']);
        await press(wrapper, 'ArrowDown');
        await press(wrapper, 'Enter');
        expect(wrapper.emitted('update:modelValue')).toEqual([[3]]);
    });

    it('stands alone over an empty list, with no "No matches" line', async () => {
        const wrapper = mountInDocument({ options: [] });
        await trigger(wrapper).trigger('click');

        expect(shape(wrapper)).toEqual(['none']);
    });

    it('stays above the loading line and keeps its highlight when results arrive', async () => {
        const wrapper = mountInDocument({ loading: true, options: [] });
        await trigger(wrapper).trigger('click');
        expect(shape(wrapper)).toEqual(['none', 'line:Loading…']);
        expect(activeId(wrapper)).toBe(noneRow(wrapper).attributes('id'));

        await wrapper.setProps({ loading: false, options });
        expect(shape(wrapper)).toEqual(['none', 'option', 'option', 'option']);
        expect(activeId(wrapper)).toBe(noneRow(wrapper).attributes('id'));
    });

    it('keeps an option highlight on its option when the list changes', async () => {
        const wrapper = mountInDocument({ modelValue: 3 });
        await trigger(wrapper).trigger('click');

        await wrapper.setProps({ options: [{ value: 4, label: 'Lena Brandt' }, ...options] });
        expect(activeId(wrapper)).toBe(
            wrapper.get('[data-testid="search-select-option-3"]').attributes('id'),
        );
        await press(wrapper, 'Enter');
        expect(wrapper.emitted('update:modelValue')).toEqual([[3]]);
    });

    it('puts the action rule between itself and the actions', async () => {
        const wrapper = mountInDocument({
            options: [],
            actions: [{ id: 'new', label: 'New mechanic…', onSelect: () => undefined }],
        });
        await trigger(wrapper).trigger('click');

        expect(shape(wrapper)).toEqual(['none', 'rule', 'action']);
        await press(wrapper, 'End');
        await press(wrapper, 'ArrowUp');
        expect(activeId(wrapper)).toBe(noneRow(wrapper).attributes('id'));
    });

    it('re-emits null for Enter right after opening over null', async () => {
        const wrapper = mountInDocument();
        await trigger(wrapper).trigger('click');
        await press(wrapper, 'Enter');

        expect(wrapper.emitted('update:modelValue')).toEqual([[null]]);
    });

    it('draws before the groups, with the rows and headings numbered after it', async () => {
        const wrapper = mountInDocument({
            options: [
                { value: 1, label: 'Ines Kowalski', group: 'Front desk' },
                { value: 2, label: 'Tomas Rivera', group: 'Workshop' },
                { value: 3, label: 'Priya Nair', group: 'Front desk' },
            ],
        });
        await trigger(wrapper).trigger('click');

        const listId = list(wrapper).attributes('id');
        expect(noneRow(wrapper).attributes('id')).toBe(`${listId}-row-0`);
        const heads = wrapper.findAll('[data-slot="search-select-group-heading"]');
        expect(heads.map((head) => head.text())).toEqual(['Front desk', 'Workshop']);
        const groups = wrapper.findAll('[data-slot="search-select-group"]');
        expect(groups.map((group) => group.attributes('aria-labelledby'))).toEqual(
            heads.map((head) => head.attributes('id')),
        );
        const ids = [1, 3, 2].map((value) =>
            wrapper.get(`[data-testid="search-select-option-${value}"]`).attributes('id'),
        );
        expect(ids).toEqual([`${listId}-row-1`, `${listId}-row-2`, `${listId}-row-3`]);

        expect(activeId(wrapper)).toBe(`${listId}-row-0`);
        await press(wrapper, 'ArrowDown');
        expect(activeId(wrapper)).toBe(ids[0]);
        await press(wrapper, 'End');
        await press(wrapper, 'Enter');
        expect(wrapper.emitted('update:modelValue')).toEqual([[2]]);
    });

    it('keeps an option highlight on its option when noneOption comes and goes', async () => {
        const wrapper = mountInDocument({ modelValue: 3 });
        await trigger(wrapper).trigger('click');
        const optionId = () =>
            wrapper.get('[data-testid="search-select-option-3"]').attributes('id');

        await wrapper.setProps({ noneOption: undefined });
        expect(noneRow(wrapper).exists()).toBe(false);
        expect(activeId(wrapper)).toBe(optionId());

        await wrapper.setProps({ noneOption: 'No mechanic' });
        expect(noneRow(wrapper).exists()).toBe(true);
        expect(activeId(wrapper)).toBe(optionId());
        await press(wrapper, 'Enter');
        expect(wrapper.emitted('update:modelValue')).toEqual([[3]]);
    });

    it('drops a highlight loading parked once the none row is highlighted', async () => {
        const wrapper = mountInDocument({
            modelValue: 3,
            actions: [{ id: 'new', label: 'New mechanic…', onSelect: () => undefined }],
        });
        await trigger(wrapper).trigger('click');

        // Loading takes the option's highlight away and parks it.
        await wrapper.setProps({ loading: true });
        expect(activeId(wrapper)).toBeUndefined();
        await press(wrapper, 'Home');
        expect(activeId(wrapper)).toBe(noneRow(wrapper).attributes('id'));
        await wrapper.setProps({ loading: false });
        expect(activeId(wrapper)).toBe(noneRow(wrapper).attributes('id'));

        // The none row goes, and a later list change must not put the old option back.
        await wrapper.setProps({ noneOption: undefined });
        expect(activeId(wrapper)).toBeUndefined();
        await wrapper.setProps({ options: [...options] });
        expect(activeId(wrapper)).toBeUndefined();
    });

    it('leaves the clear button as it was', async () => {
        const wrapper = mountInDocument({ modelValue: 1 });
        expect(wrapper.find('[data-slot="search-select-clear"]').exists()).toBe(true);
        await wrapper.setProps({ modelValue: null });
        expect(wrapper.find('[data-slot="search-select-clear"]').exists()).toBe(false);
        expect(trigger(wrapper).text()).toBe('Select…');
    });
});
