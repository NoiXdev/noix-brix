import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { SearchSelect } from './SearchSelect';
import type { SearchSelectAction } from './types';

const options = [
    { value: 1, label: 'Ines Kowalski' },
    { value: 2, label: 'Tomas Rivera' },
    { value: 3, label: 'Priya Nair' },
];

function PlusGlyph(props: { className?: string }) {
    return <svg {...props} data-glyph="plus" />;
}

function actions(): (SearchSelectAction & { onSelect: Mock<() => void> })[] {
    return [
        { id: 'new', label: 'New customer…', icon: PlusGlyph, onSelect: vi.fn<() => void>() },
        { id: 'import', label: 'Import from the address book…', onSelect: vi.fn<() => void>() },
    ];
}

afterEach(cleanup);

type Props = React.ComponentProps<typeof SearchSelect>;

const trigger = (): HTMLButtonElement =>
    screen.getByTestId<HTMLButtonElement>('search-select-trigger');
const search = (): HTMLInputElement => screen.getByTestId<HTMLInputElement>('search-select-search');
const list = (): HTMLElement => screen.getByRole('listbox');
const actionRows = (): HTMLElement[] =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-slot="search-select-action"]'));
const rules = (): HTMLElement[] =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-slot="search-select-action-rule"]'));
const open = (): boolean => fireEvent.click(trigger());
const key = (name: string): boolean => fireEvent.keyDown(search(), { key: name });
const type = (text: string): boolean => fireEvent.change(search(), { target: { value: text } });
const activeId = (): string | null => search().getAttribute('aria-activedescendant');

function setup(props: Partial<Props> = {}) {
    const onValueChange = vi.fn();
    const onCreate = vi.fn();
    const view = render(
        <SearchSelect
            value={null}
            options={options}
            onValueChange={onValueChange}
            onCreate={onCreate}
            {...props}
        />,
    );
    return { ...view, onValueChange, onCreate };
}

/** What the list holds, in order, one word per kind of item. */
function shape(): string[] {
    return Array.from(list().children).map((li) => {
        const el = li as HTMLElement;
        if (el.dataset.slot === 'search-select-none') return 'none';
        if (el.dataset.slot === 'search-select-action') return `action:${el.dataset.actionId}`;
        if (el.dataset.slot === 'search-select-action-rule') return 'rule';
        if (el.dataset.testid === 'search-select-create') return 'create';
        if (el.dataset.testid?.startsWith('search-select-option-')) return 'option';
        return `line:${el.textContent?.trim()}`;
    });
}

describe('SearchSelect actions', () => {
    it('draws a rule and one row per action after the options', () => {
        setup({ actions: actions() });
        open();

        expect(shape()).toEqual([
            'option',
            'option',
            'option',
            'rule',
            'action:new',
            'action:import',
        ]);
        const [first, second] = actionRows();
        expect(first!.getAttribute('role')).toBe('option');
        expect(first!.getAttribute('aria-selected')).toBe('false');
        expect(first!.textContent).toBe('New customer…');
        expect(Array.from(first!.classList)).toEqual(
            expect.arrayContaining(['font-medium', 'text-primary-on-wash', 'hover:bg-muted']),
        );
        const glyph = first!.querySelector('[data-glyph="plus"]')!;
        expect(glyph.getAttribute('aria-hidden')).toBe('true');
        expect(Array.from(glyph.classList)).toEqual(expect.arrayContaining(['size-4', 'shrink-0']));
        expect(second!.querySelector('svg')).toBeNull();

        const [line] = rules();
        expect(line!.getAttribute('role')).toBe('presentation');
        expect(line!.getAttribute('aria-hidden')).toBe('true');
        expect(Array.from(line!.classList)).toEqual(['bg-border', '-mx-1', 'my-1', 'h-px']);
    });

    it('draws the actions after the quick-create row', () => {
        setup({ actions: actions(), creatable: true });
        open();
        type('Ine');

        expect(shape()).toEqual(['option', 'create', 'rule', 'action:new', 'action:import']);
    });

    it('draws the actions alone for an empty list and no term', () => {
        setup({ options: [], actions: actions() });
        open();

        expect(shape()).toEqual(['action:new', 'action:import']);
    });

    it('never filters an action, and says nothing matched above them', () => {
        setup({ actions: actions() });
        open();
        type('zzz');

        expect(shape()).toEqual(['line:No matches', 'rule', 'action:new', 'action:import']);
    });

    it('draws the loading line, the rule and the actions, and reaches the actions', () => {
        const list = actions();
        setup({ actions: list, loading: true });
        open();

        expect(shape()).toEqual(['line:Loading…', 'rule', 'action:new', 'action:import']);
        key('ArrowDown');
        expect(activeId()).toBe(actionRows()[0]!.id);
        key('Enter');
        expect(list[0]!.onSelect).toHaveBeenCalledTimes(1);
    });

    it('calls onSelect once on a press, after closing with the focus on the trigger', () => {
        const list = actions();
        const onOpenChange = vi.fn();
        let seen: { open: boolean; focus: boolean } | undefined;
        list[0]!.onSelect.mockImplementation(() => {
            seen = {
                open: onOpenChange.mock.calls.at(-1)?.[0] === true,
                focus: document.activeElement === trigger(),
            };
        });
        const { onValueChange, onCreate } = setup({ actions: list, value: 2, onOpenChange });
        open();
        fireEvent.click(actionRows()[0]!);

        expect(list[0]!.onSelect).toHaveBeenCalledTimes(1);
        expect(list[1]!.onSelect).not.toHaveBeenCalled();
        expect(seen).toEqual({ open: false, focus: true });
        expect(screen.queryByTestId('search-select-panel')).toBeNull();
        expect(onValueChange).not.toHaveBeenCalled();
        expect(onCreate).not.toHaveBeenCalled();
    });

    it('hands onSelect the term typed, trimmed, and an empty one when nothing was', () => {
        const list = actions();
        setup({ actions: list });
        open();
        type('  Sam Brooks ');
        fireEvent.click(actionRows()[0]!);
        expect(list[0]!.onSelect).toHaveBeenCalledWith('Sam Brooks');

        open();
        key('End');
        key('Enter');
        expect(list[1]!.onSelect).toHaveBeenCalledWith('');
    });

    it('draws the empty create row before the actions, and runs an action while loading', () => {
        const list = actions();
        const { onCreate, rerender } = setup({
            actions: list,
            creatable: true,
            createOnEmpty: true,
        });
        open();
        expect(shape()).toEqual([
            'option',
            'option',
            'option',
            'create',
            'rule',
            'action:new',
            'action:import',
        ]);

        rerender(
            <SearchSelect
                value={null}
                options={options}
                onCreate={onCreate}
                actions={list}
                creatable
                createOnEmpty
                loading
            />,
        );
        expect(shape()).toEqual(['line:Loading…', 'rule', 'action:new', 'action:import']);
        key('ArrowDown');
        key('Enter');
        expect(list[0]!.onSelect).toHaveBeenCalledTimes(1);
        expect(onCreate).not.toHaveBeenCalled();
    });

    it('orders the none row, the options, the empty create row and the actions, and clamps', () => {
        const list = actions();
        const { onCreate } = setup({
            actions: list,
            creatable: true,
            createOnEmpty: true,
            noneOption: true,
        });
        open();
        expect(shape()).toEqual([
            'none',
            'option',
            'option',
            'option',
            'create',
            'rule',
            'action:new',
            'action:import',
        ]);
        const ids = Array.from(screen.getByRole('listbox').querySelectorAll('[role="option"]')).map(
            (el) => el.id,
        );
        expect(ids).toHaveLength(7);
        key('Home');
        expect(activeId()).toBe(ids[0]);
        for (const id of ids.slice(1)) {
            key('ArrowDown');
            expect(activeId()).toBe(id);
        }
        key('ArrowDown');
        expect(activeId()).toBe(ids[6]);
        key('ArrowUp');
        key('ArrowUp');
        expect(activeId()).toBe(screen.getByTestId('search-select-create').id);
        key('Enter');
        expect(onCreate).toHaveBeenCalledTimes(1);
        expect(onCreate).toHaveBeenCalledWith('');
        expect(list[0]!.onSelect).not.toHaveBeenCalled();

        open();
        key('End');
        key('Enter');
        expect(list[1]!.onSelect).toHaveBeenCalledWith('');
    });

    it('enters at the last action on ArrowUp from no highlight with createOnEmpty', () => {
        setup({ actions: actions(), creatable: true, createOnEmpty: true });
        open();
        key('ArrowUp');
        expect(activeId()).toBe(actionRows()[1]!.id);
    });

    it('calls onSelect on Enter on the highlighted action and leaves the value', () => {
        const list = actions();
        const { onValueChange } = setup({ actions: list });
        open();
        key('End');
        key('Enter');

        expect(list[1]!.onSelect).toHaveBeenCalledTimes(1);
        expect(list[0]!.onSelect).not.toHaveBeenCalled();
        expect(onValueChange).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(trigger());
    });

    it('walks the options, the create row and the actions, and stops at both ends', () => {
        setup({ actions: actions(), creatable: true });
        open();
        type('i');
        const ids = Array.from(list().querySelectorAll('[role="option"]')).map((el) => el.id);
        expect(ids).toHaveLength(6);

        for (const id of ids) {
            key('ArrowDown');
            expect(activeId()).toBe(id);
        }
        key('ArrowDown');
        expect(activeId()).toBe(ids[5]);

        for (const id of ids.slice().reverse().slice(1)) {
            key('ArrowUp');
            expect(activeId()).toBe(id);
        }
        key('ArrowUp');
        expect(activeId()).toBe(ids[0]);

        key('End');
        expect(activeId()).toBe(ids[5]);
        key('Home');
        expect(activeId()).toBe(ids[0]);
    });

    it('enters at the last action on ArrowUp from no highlight', () => {
        setup({ actions: actions() });
        open();
        key('ArrowUp');

        const last = actionRows()[1]!;
        expect(activeId()).toBe(last.id);
        expect(last.getAttribute('data-active')).toBe('');
        expect(Array.from(last.classList)).toEqual(
            expect.arrayContaining(['bg-accent', 'text-accent-foreground', 'ring-2', 'ring-inset']),
        );
        expect(last.classList.contains('text-primary-on-wash')).toBe(false);
    });

    it('takes the highlight from the pointer', () => {
        setup({ actions: actions() });
        open();
        fireEvent.mouseMove(actionRows()[0]!);

        expect(activeId()).toBe(actionRows()[0]!.id);
    });

    it('keeps a highlighted action highlighted when the options reload', () => {
        const list = actions();
        const { rerender, onValueChange } = setup({ actions: list, serverFilter: true });
        open();
        key('End');
        expect(activeId()).toBe(actionRows()[1]!.id);

        rerender(
            <SearchSelect
                value={null}
                options={options}
                actions={list}
                serverFilter
                loading
                onValueChange={onValueChange}
            />,
        );
        expect(activeId()).toBe(actionRows()[1]!.id);

        rerender(
            <SearchSelect
                value={null}
                options={[options[0]!]}
                actions={list}
                serverFilter
                onValueChange={onValueChange}
            />,
        );
        expect(shape()).toEqual(['option', 'rule', 'action:new', 'action:import']);
        expect(activeId()).toBe(actionRows()[1]!.id);

        key('Enter');
        expect(onValueChange).not.toHaveBeenCalled();
        expect(list[1]!.onSelect).toHaveBeenCalledTimes(1);
    });

    it('drops a highlighted option while loading and puts it back by its value afterwards', () => {
        const list = actions();
        const draw = (props: Partial<Props>) => (
            <SearchSelect
                value={2}
                options={options}
                actions={list}
                serverFilter
                onValueChange={() => {}}
                {...props}
            />
        );
        const option = (value: number) => screen.getByTestId(`search-select-option-${value}`);
        const { rerender } = render(draw({}));
        open();
        expect(activeId()).toBe(option(2).id);

        rerender(draw({ loading: true }));
        expect(activeId()).toBeNull();
        expect(actionRows().some((row) => row.getAttribute('data-active') === '')).toBe(false);

        rerender(draw({}));
        expect(activeId()).toBe(option(2).id);

        rerender(draw({ loading: true }));
        rerender(draw({ options: [options[2]!, options[1]!] }));
        expect(activeId()).toBe(option(2).id);
        expect(option(2).getAttribute('data-active')).toBe('');
    });

    it('keeps the highlight on a row when the actions shrink under it', () => {
        const draw = (list: SearchSelectAction[]) => (
            <SearchSelect value={null} options={options} actions={list} onValueChange={() => {}} />
        );
        const option = (value: number) => screen.getByTestId(`search-select-option-${value}`);
        const { rerender } = render(draw(actions()));
        open();
        key('End');

        rerender(draw([actions()[0]!]));
        expect(activeId()).toBe(actionRows()[0]!.id);
        key('ArrowUp');
        expect(activeId()).toBe(option(3).id);

        key('End');
        rerender(draw([]));
        expect(activeId()).toBe(option(3).id);
        key('ArrowUp');
        expect(activeId()).toBe(option(2).id);
    });

    it('passes over a disabled option in the walk across options, create row and actions', () => {
        setup({
            actions: actions(),
            creatable: true,
            options: [options[0]!, { ...options[1]!, disabled: true }, options[2]!],
        });
        open();
        type('i');
        const ids = Array.from(list().querySelectorAll('[role="option"]')).map((el) => el.id);
        expect(ids).toHaveLength(6);
        const walk = [ids[0], ids[2], ids[3], ids[4], ids[5]];

        for (const id of walk) {
            key('ArrowDown');
            expect(activeId()).toBe(id);
        }
        for (const id of walk.slice().reverse().slice(1)) {
            key('ArrowUp');
            expect(activeId()).toBe(id);
        }
    });

    it('keeps a highlighted action while the create row comes and goes', () => {
        const list = actions();
        const onValueChange = vi.fn();
        const draw = (given: typeof options) => (
            <SearchSelect
                value={null}
                options={given}
                actions={list}
                creatable
                serverFilter
                onValueChange={onValueChange}
                onCreate={() => {}}
            />
        );
        const { rerender } = render(draw([]));
        open();
        type('Ines Kowalski');
        expect(shape()).toEqual(['create', 'rule', 'action:new', 'action:import']);
        key('End');
        expect(activeId()).toBe(actionRows()[1]!.id);

        rerender(draw([options[0]!]));
        expect(shape()).toEqual(['option', 'rule', 'action:new', 'action:import']);
        expect(activeId()).toBe(actionRows()[1]!.id);

        rerender(draw([]));
        expect(shape()).toEqual(['create', 'rule', 'action:new', 'action:import']);
        expect(activeId()).toBe(actionRows()[1]!.id);
        key('Enter');
        expect(onValueChange).not.toHaveBeenCalled();
        expect(list[1]!.onSelect).toHaveBeenCalledTimes(1);
    });

    it('draws today’s list without actions or with an empty array', () => {
        const html = (props: Partial<Props>) => {
            const view = setup(props);
            open();
            type('zzz');
            const text = list().innerHTML;
            view.unmount();
            return text.replace(/id="[^"]*"/g, '');
        };
        const plain = html({});
        expect(html({ actions: [] })).toBe(plain);
        expect(plain).not.toContain('search-select-action');
    });
});
