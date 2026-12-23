import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import SearchSelect from './SearchSelect.vue';
import type { SearchSelectAction } from './types';

const options = [
    { value: 1, label: 'Ines Kowalski' },
    { value: 2, label: 'Tomas Rivera' },
    { value: 3, label: 'Priya Nair' },
];

const PlusGlyph = defineComponent({
    name: 'PlusGlyph',
    setup:
        (_, { attrs }) =>
        () =>
            h('svg', { ...attrs, 'data-glyph': 'plus' }),
});

function actions(): (SearchSelectAction & { onSelect: Mock<() => void> })[] {
    return [
        { id: 'new', label: 'New customer…', icon: PlusGlyph, onSelect: vi.fn<() => void>() },
        { id: 'import', label: 'Import from the address book…', onSelect: vi.fn<() => void>() },
    ];
}

const mounted: ReturnType<typeof mount>[] = [];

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

type Wrapper = ReturnType<typeof mount>;
const trigger = (w: Wrapper) => w.get('[data-testid="search-select-trigger"]');
const search = (w: Wrapper) => w.get('[data-testid="search-select-search"]');
const list = (w: Wrapper) => w.get('[role="listbox"]');
const actionRows = (w: Wrapper) => w.findAll('[data-slot="search-select-action"]');
const rule = (w: Wrapper) => w.findAll('[data-slot="search-select-action-rule"]');
const press = (w: Wrapper, key: string) => search(w).trigger('keydown', { key });

/** What the list holds, in order, one word per kind of item. */
function shape(w: Wrapper): string[] {
    return Array.from(list(w).element.children).map((li) => {
        const el = li as HTMLElement;
        if (el.dataset.slot === 'search-select-none') return 'none';
        if (el.dataset.slot === 'search-select-action') return `action:${el.dataset.actionId}`;
        if (el.dataset.slot === 'search-select-action-rule') return 'rule';
        if (el.dataset.testid === 'search-select-create') return 'create';
        if (el.dataset.testid?.startsWith('search-select-option-')) return 'option';
        return `line:${el.textContent?.trim()}`;
    });
}

function activeId(w: Wrapper): string | undefined {
    return search(w).attributes('aria-activedescendant');
}

describe('SearchSelect actions', () => {
    it('draws a rule and one row per action after the options', async () => {
        const wrapper = mountInDocument({ actions: actions() });
        await trigger(wrapper).trigger('click');

        expect(shape(wrapper)).toEqual([
            'option',
            'option',
            'option',
            'rule',
            'action:new',
            'action:import',
        ]);
        const [first, second] = actionRows(wrapper);
        expect(first!.attributes('role')).toBe('option');
        expect(first!.attributes('aria-selected')).toBe('false');
        expect(first!.text()).toBe('New customer…');
        expect(first!.classes()).toEqual(
            expect.arrayContaining(['font-medium', 'text-primary-on-wash', 'hover:bg-muted']),
        );
        const glyph = first!.get('[data-glyph="plus"]');
        expect(glyph.attributes('aria-hidden')).toBe('true');
        expect(glyph.classes()).toEqual(expect.arrayContaining(['size-4', 'shrink-0']));
        expect(second!.find('svg').exists()).toBe(false);

        const [line] = rule(wrapper);
        expect(line!.attributes('role')).toBe('presentation');
        expect(line!.attributes('aria-hidden')).toBe('true');
        expect(line!.classes()).toEqual(['bg-border', '-mx-1', 'my-1', 'h-px']);
    });

    it('draws the actions after the quick-create row', async () => {
        const wrapper = mountInDocument({ actions: actions(), creatable: true });
        await trigger(wrapper).trigger('click');
        await search(wrapper).setValue('Ine');

        expect(shape(wrapper)).toEqual(['option', 'create', 'rule', 'action:new', 'action:import']);
    });

    it('draws the actions alone for an empty list and no term', async () => {
        const wrapper = mountInDocument({ options: [], actions: actions() });
        await trigger(wrapper).trigger('click');

        expect(shape(wrapper)).toEqual(['action:new', 'action:import']);
    });

    it('never filters an action, and says nothing matched above them', async () => {
        const wrapper = mountInDocument({ actions: actions() });
        await trigger(wrapper).trigger('click');
        await search(wrapper).setValue('zzz');

        expect(shape(wrapper)).toEqual(['line:No matches', 'rule', 'action:new', 'action:import']);
    });

    it('draws the loading line, the rule and the actions, and reaches the actions', async () => {
        const list = actions();
        const wrapper = mountInDocument({ actions: list, loading: true });
        await trigger(wrapper).trigger('click');

        expect(shape(wrapper)).toEqual(['line:Loading…', 'rule', 'action:new', 'action:import']);
        await press(wrapper, 'ArrowDown');
        expect(activeId(wrapper)).toBe(actionRows(wrapper)[0]!.attributes('id'));
        await press(wrapper, 'Enter');
        expect(list[0]!.onSelect).toHaveBeenCalledTimes(1);
    });

    it('calls onSelect once on a press, after closing with the focus on the trigger', async () => {
        const list = actions();
        let seen: { open: boolean; focus: boolean } | undefined;
        list[0]!.onSelect.mockImplementation(() => {
            seen = {
                open: wrapper.emitted('update:open')?.at(-1)?.[0] === true,
                focus: document.activeElement === trigger(wrapper).element,
            };
        });
        const wrapper = mountInDocument({ actions: list, modelValue: 2 });
        await trigger(wrapper).trigger('click');
        await actionRows(wrapper)[0]!.trigger('click');

        expect(list[0]!.onSelect).toHaveBeenCalledTimes(1);
        expect(list[1]!.onSelect).not.toHaveBeenCalled();
        expect(seen).toEqual({ open: false, focus: true });
        expect(wrapper.find('[data-testid="search-select-panel"]').exists()).toBe(false);
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.emitted('create')).toBeUndefined();
    });

    it('hands onSelect the term typed, trimmed, and an empty one when nothing was', async () => {
        const list = actions();
        const wrapper = mountInDocument({ actions: list });
        await trigger(wrapper).trigger('click');
        await search(wrapper).setValue('  Sam Brooks ');
        await actionRows(wrapper)[0]!.trigger('click');
        expect(list[0]!.onSelect).toHaveBeenCalledWith('Sam Brooks');

        await trigger(wrapper).trigger('click');
        await press(wrapper, 'End');
        await press(wrapper, 'Enter');
        expect(list[1]!.onSelect).toHaveBeenCalledWith('');
    });

    it('draws the empty create row before the actions, and runs an action while loading', async () => {
        const list = actions();
        const wrapper = mountInDocument({ actions: list, creatable: true, createOnEmpty: true });
        await trigger(wrapper).trigger('click');
        expect(shape(wrapper)).toEqual([
            'option',
            'option',
            'option',
            'create',
            'rule',
            'action:new',
            'action:import',
        ]);

        await wrapper.setProps({ loading: true });
        expect(shape(wrapper)).toEqual(['line:Loading…', 'rule', 'action:new', 'action:import']);
        await press(wrapper, 'ArrowDown');
        await press(wrapper, 'Enter');
        expect(list[0]!.onSelect).toHaveBeenCalledTimes(1);
        expect(wrapper.emitted('create')).toBeUndefined();
    });

    it('orders the none row, the options, the empty create row and the actions, and clamps', async () => {
        const list = actions();
        const wrapper = mountInDocument({
            actions: list,
            creatable: true,
            createOnEmpty: true,
            noneOption: true,
        });
        await trigger(wrapper).trigger('click');
        expect(shape(wrapper)).toEqual([
            'none',
            'option',
            'option',
            'option',
            'create',
            'rule',
            'action:new',
            'action:import',
        ]);
        const ids = Array.from(
            wrapper.get('[role="listbox"]').element.querySelectorAll('[role="option"]'),
        ).map((el) => el.id);
        expect(ids).toHaveLength(7);
        await press(wrapper, 'Home');
        expect(activeId(wrapper)).toBe(ids[0]);
        for (const id of ids.slice(1)) {
            await press(wrapper, 'ArrowDown');
            expect(activeId(wrapper)).toBe(id);
        }
        await press(wrapper, 'ArrowDown');
        expect(activeId(wrapper)).toBe(ids[6]);
        await press(wrapper, 'ArrowUp');
        await press(wrapper, 'ArrowUp');
        expect(activeId(wrapper)).toBe(
            wrapper.get('[data-testid="search-select-create"]').attributes('id'),
        );
        await press(wrapper, 'Enter');
        expect(wrapper.emitted('create')).toEqual([['']]);
        expect(list[0]!.onSelect).not.toHaveBeenCalled();

        await trigger(wrapper).trigger('click');
        await press(wrapper, 'End');
        await press(wrapper, 'Enter');
        expect(list[1]!.onSelect).toHaveBeenCalledWith('');
    });

    it('enters at the last action on ArrowUp from no highlight with createOnEmpty', async () => {
        const wrapper = mountInDocument({
            actions: actions(),
            creatable: true,
            createOnEmpty: true,
        });
        await trigger(wrapper).trigger('click');
        await press(wrapper, 'ArrowUp');
        expect(activeId(wrapper)).toBe(actionRows(wrapper)[1]!.attributes('id'));
    });

    it('calls onSelect on Enter on the highlighted action and leaves the value', async () => {
        const list = actions();
        const wrapper = mountInDocument({ actions: list });
        await trigger(wrapper).trigger('click');
        await press(wrapper, 'End');
        await press(wrapper, 'Enter');

        expect(list[1]!.onSelect).toHaveBeenCalledTimes(1);
        expect(list[0]!.onSelect).not.toHaveBeenCalled();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(document.activeElement).toBe(trigger(wrapper).element);
    });

    it('walks the options, the create row and the actions, and stops at both ends', async () => {
        const wrapper = mountInDocument({ actions: actions(), creatable: true });
        await trigger(wrapper).trigger('click');
        await search(wrapper).setValue('i');
        // Ines Kowalski, Tomas Rivera, Priya Nair all hold an "i"; then the create row.
        const ids = Array.from(list(wrapper).element.querySelectorAll('[role="option"]')).map(
            (el) => el.id,
        );
        expect(ids).toHaveLength(6);

        for (const id of ids) {
            await press(wrapper, 'ArrowDown');
            expect(activeId(wrapper)).toBe(id);
        }
        await press(wrapper, 'ArrowDown');
        expect(activeId(wrapper)).toBe(ids[5]);

        for (const id of ids.slice().reverse().slice(1)) {
            await press(wrapper, 'ArrowUp');
            expect(activeId(wrapper)).toBe(id);
        }
        await press(wrapper, 'ArrowUp');
        expect(activeId(wrapper)).toBe(ids[0]);

        await press(wrapper, 'End');
        expect(activeId(wrapper)).toBe(ids[5]);
        await press(wrapper, 'Home');
        expect(activeId(wrapper)).toBe(ids[0]);
    });

    it('enters at the last action on ArrowUp from no highlight', async () => {
        const wrapper = mountInDocument({ actions: actions() });
        await trigger(wrapper).trigger('click');
        await press(wrapper, 'ArrowUp');

        const last = actionRows(wrapper)[1]!;
        expect(activeId(wrapper)).toBe(last.attributes('id'));
        expect(last.attributes('data-active')).toBe('');
        expect(last.classes()).toEqual(
            expect.arrayContaining(['bg-accent', 'text-accent-foreground', 'ring-2', 'ring-inset']),
        );
        expect(last.classes()).not.toContain('text-primary-on-wash');
    });

    it('takes the highlight from the pointer', async () => {
        const wrapper = mountInDocument({ actions: actions() });
        await trigger(wrapper).trigger('click');
        await actionRows(wrapper)[0]!.trigger('mousemove');

        expect(activeId(wrapper)).toBe(actionRows(wrapper)[0]!.attributes('id'));
    });

    it('keeps a highlighted action highlighted when the options reload', async () => {
        const wrapper = mountInDocument({ actions: actions(), serverFilter: true });
        await trigger(wrapper).trigger('click');
        await press(wrapper, 'End');
        expect(activeId(wrapper)).toBe(actionRows(wrapper)[1]!.attributes('id'));

        await wrapper.setProps({ loading: true });
        expect(activeId(wrapper)).toBe(actionRows(wrapper)[1]!.attributes('id'));

        await wrapper.setProps({ loading: false, options: [options[0]!] });
        await nextTick();
        expect(shape(wrapper)).toEqual(['option', 'rule', 'action:new', 'action:import']);
        expect(activeId(wrapper)).toBe(actionRows(wrapper)[1]!.attributes('id'));

        await press(wrapper, 'Enter');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('drops a highlighted option while loading and puts it back by its value afterwards', async () => {
        const wrapper = mountInDocument({ actions: actions(), serverFilter: true, modelValue: 2 });
        const option = (value: number) =>
            wrapper.get(`[data-testid="search-select-option-${value}"]`);
        await trigger(wrapper).trigger('click');
        expect(activeId(wrapper)).toBe(option(2).attributes('id'));

        await wrapper.setProps({ loading: true });
        expect(activeId(wrapper)).toBeUndefined();
        expect(actionRows(wrapper).some((row) => row.attributes('data-active') === '')).toBe(false);

        await wrapper.setProps({ loading: false });
        await nextTick();
        expect(activeId(wrapper)).toBe(option(2).attributes('id'));

        await wrapper.setProps({ loading: true });
        await wrapper.setProps({ loading: false, options: [options[2]!, options[1]!] });
        await nextTick();
        expect(activeId(wrapper)).toBe(option(2).attributes('id'));
        expect(option(2).attributes('data-active')).toBe('');
    });

    it('keeps the highlight on a row when the actions shrink under it', async () => {
        const wrapper = mountInDocument({ actions: actions() });
        const option = (value: number) =>
            wrapper.get(`[data-testid="search-select-option-${value}"]`);
        await trigger(wrapper).trigger('click');
        await press(wrapper, 'End');

        await wrapper.setProps({ actions: [actions()[0]!] });
        await nextTick();
        expect(activeId(wrapper)).toBe(actionRows(wrapper)[0]!.attributes('id'));
        await press(wrapper, 'ArrowUp');
        expect(activeId(wrapper)).toBe(option(3).attributes('id'));

        await press(wrapper, 'End');
        await wrapper.setProps({ actions: [] });
        await nextTick();
        expect(activeId(wrapper)).toBe(option(3).attributes('id'));
        await press(wrapper, 'ArrowUp');
        expect(activeId(wrapper)).toBe(option(2).attributes('id'));
    });

    it('passes over a disabled option in the walk across options, create row and actions', async () => {
        const wrapper = mountInDocument({
            actions: actions(),
            creatable: true,
            options: [options[0]!, { ...options[1]!, disabled: true }, options[2]!],
        });
        await trigger(wrapper).trigger('click');
        await search(wrapper).setValue('i');
        const ids = Array.from(list(wrapper).element.querySelectorAll('[role="option"]')).map(
            (el) => el.id,
        );
        expect(ids).toHaveLength(6);
        const walk = [ids[0], ids[2], ids[3], ids[4], ids[5]];

        for (const id of walk) {
            await press(wrapper, 'ArrowDown');
            expect(activeId(wrapper)).toBe(id);
        }
        for (const id of walk.slice().reverse().slice(1)) {
            await press(wrapper, 'ArrowUp');
            expect(activeId(wrapper)).toBe(id);
        }
    });

    it('keeps a highlighted action while the create row comes and goes', async () => {
        const wrapper = mountInDocument({
            actions: actions(),
            creatable: true,
            serverFilter: true,
            options: [],
        });
        await trigger(wrapper).trigger('click');
        await search(wrapper).setValue('Ines Kowalski');
        expect(shape(wrapper)).toEqual(['create', 'rule', 'action:new', 'action:import']);
        await press(wrapper, 'End');
        expect(activeId(wrapper)).toBe(actionRows(wrapper)[1]!.attributes('id'));

        await wrapper.setProps({ options: [options[0]!] });
        await nextTick();
        expect(shape(wrapper)).toEqual(['option', 'rule', 'action:new', 'action:import']);
        expect(activeId(wrapper)).toBe(actionRows(wrapper)[1]!.attributes('id'));

        await wrapper.setProps({ options: [] });
        await nextTick();
        expect(shape(wrapper)).toEqual(['create', 'rule', 'action:new', 'action:import']);
        expect(activeId(wrapper)).toBe(actionRows(wrapper)[1]!.attributes('id'));
        await press(wrapper, 'Enter');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('draws today’s list without actions or with an empty array', async () => {
        const html = async (props: Record<string, unknown>) => {
            const wrapper = mountInDocument(props);
            await trigger(wrapper).trigger('click');
            await search(wrapper).setValue('zzz');
            const text = list(wrapper).element.innerHTML;
            wrapper.unmount();
            mounted.pop();
            return text.replace(/id="[^"]*"/g, '');
        };
        const plain = await html({});
        expect(await html({ actions: [] })).toBe(plain);
        expect(plain).not.toContain('search-select-action');
    });
});
