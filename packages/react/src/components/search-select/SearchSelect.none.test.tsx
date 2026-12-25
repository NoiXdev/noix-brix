import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { SearchSelect } from './SearchSelect';

const options = [
    { value: 1, label: 'Ines Kowalski' },
    { value: 2, label: 'Tomas Rivera', disabled: true },
    { value: 3, label: 'Priya Nair' },
];

afterEach(cleanup);

type Props = React.ComponentProps<typeof SearchSelect>;

const trigger = (): HTMLButtonElement =>
    screen.getByTestId<HTMLButtonElement>('search-select-trigger');
const search = (): HTMLInputElement => screen.getByTestId<HTMLInputElement>('search-select-search');
const list = (): HTMLElement => screen.getByRole('listbox');
const noneRow = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('[data-slot="search-select-none"]');
const open = (): boolean => fireEvent.click(trigger());
const key = (name: string): boolean => fireEvent.keyDown(search(), { key: name });
const type = (text: string): boolean => fireEvent.change(search(), { target: { value: text } });
const activeId = (): string | null => search().getAttribute('aria-activedescendant');
const optionId = (value: number): string | null =>
    screen.getByTestId(`search-select-option-${value}`).getAttribute('id');

function setup(props: Partial<Props> = {}) {
    const onValueChange = vi.fn();
    const view = render(
        <SearchSelect
            value={null}
            options={options}
            noneOption="No mechanic"
            onValueChange={onValueChange}
            {...props}
        />,
    );
    return { ...view, onValueChange };
}

/** What the list holds, in order, one word per kind of item. */
function shape(): string[] {
    return Array.from(list().children).map((li) => {
        const el = li as HTMLElement;
        if (el.dataset.slot === 'search-select-none') return 'none';
        if (el.dataset.slot === 'search-select-action') return 'action';
        if (el.dataset.slot === 'search-select-action-rule') return 'rule';
        if (el.dataset.testid?.startsWith('search-select-option-')) return 'option';
        return `line:${el.textContent?.trim()}`;
    });
}

describe('SearchSelect noneOption', () => {
    it('draws a first row with the given words, from the option row strings', () => {
        setup();
        open();

        expect(shape()).toEqual(['none', 'option', 'option', 'option']);
        const row = noneRow()!;
        expect(row.textContent).toBe('No mechanic');
        expect(row.getAttribute('role')).toBe('option');
        expect(row.getAttribute('aria-selected')).toBe('true');
        // The chosen row's weight, under the highlight an open over null puts on it.
        expect(Array.from(row.classList)).toEqual(
            expect.arrayContaining(['font-semibold', 'bg-accent']),
        );
        key('ArrowDown');
        // Without the highlight the chosen row's own wash, from `OPTION_ROW_CHOSEN`.
        expect(Array.from(noneRow()!.classList)).toEqual(
            expect.arrayContaining(['bg-muted', 'font-semibold']),
        );
    });

    it('draws nothing new without the prop', () => {
        setup({ noneOption: undefined });
        open();

        expect(shape()).toEqual(['option', 'option', 'option']);
        expect(noneRow()).toBeNull();
    });

    it('takes the contract words for true, and the caller wording over them', () => {
        setup({ noneOption: true });
        open();
        expect(noneRow()!.textContent).toBe('None');
        cleanup();

        render(
            <UiLabelsProvider labels={{ selectNone: 'Keine Auswahl' }}>
                <SearchSelect value={null} options={options} noneOption />
            </UiLabelsProvider>,
        );
        open();
        expect(noneRow()!.textContent).toBe('Keine Auswahl');
    });

    it('is drawn while a value is chosen, and not marked chosen then', () => {
        setup({ value: 3 });
        open();

        const row = noneRow()!;
        expect(row.getAttribute('aria-selected')).toBe('false');
        expect(Array.from(row.classList)).not.toContain('bg-muted');
        // The highlight starts on the chosen option, one past the none row.
        expect(activeId()).toBe(optionId(3));
    });

    it('chooses null by a click and closes the list', () => {
        const { onValueChange } = setup({ value: 1 });
        open();
        fireEvent.click(noneRow()!);

        expect(onValueChange.mock.calls).toEqual([[null]]);
        expect(screen.queryByTestId('search-select-panel')).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('is reached by the keyboard like any row', () => {
        const { onValueChange } = setup({ value: 1 });
        open();
        const none = noneRow()!.getAttribute('id');

        key('ArrowUp');
        expect(activeId()).toBe(none);
        expect(noneRow()!.getAttribute('data-active')).toBe('');
        // Clamped at the first row.
        key('ArrowUp');
        expect(activeId()).toBe(none);
        // ArrowDown passes over the disabled option to the third.
        key('ArrowDown');
        key('ArrowDown');
        expect(activeId()).toBe(optionId(3));
        key('Home');
        expect(activeId()).toBe(none);
        key('Enter');
        expect(onValueChange.mock.calls).toEqual([[null]]);
    });

    it('opens over null on the none row', () => {
        setup();
        open();

        expect(activeId()).toBe(noneRow()!.getAttribute('id'));
    });

    it('is not drawn while a term is typed, so the first match is the first row', () => {
        const { onValueChange } = setup();
        open();
        type('pri');

        expect(shape()).toEqual(['option']);
        key('ArrowDown');
        key('Enter');
        expect(onValueChange.mock.calls).toEqual([[3]]);
    });

    it('stands alone over an empty list, with no "No matches" line', () => {
        setup({ options: [] });
        open();

        expect(shape()).toEqual(['none']);
    });

    it('stays above the loading line and keeps its highlight when results arrive', () => {
        const view = setup({ loading: true, options: [] });
        open();
        expect(shape()).toEqual(['none', 'line:Loading…']);
        expect(activeId()).toBe(noneRow()!.getAttribute('id'));

        view.rerender(<SearchSelect value={null} options={options} noneOption="No mechanic" />);
        expect(shape()).toEqual(['none', 'option', 'option', 'option']);
        expect(activeId()).toBe(noneRow()!.getAttribute('id'));
    });

    it('keeps an option highlight on its option when the list changes', () => {
        const view = setup({ value: 3 });
        open();

        view.rerender(
            <SearchSelect
                value={3}
                options={[{ value: 4, label: 'Lena Brandt' }, ...options]}
                noneOption="No mechanic"
                onValueChange={view.onValueChange}
            />,
        );
        expect(activeId()).toBe(optionId(3));
        key('Enter');
        expect(view.onValueChange.mock.calls).toEqual([[3]]);
    });

    it('puts the action rule between itself and the actions', () => {
        setup({
            options: [],
            actions: [{ id: 'new', label: 'New mechanic…', onSelect: () => undefined }],
        });
        open();

        expect(shape()).toEqual(['none', 'rule', 'action']);
        key('End');
        key('ArrowUp');
        expect(activeId()).toBe(noneRow()!.getAttribute('id'));
    });

    it('re-emits null for Enter right after opening over null', () => {
        const { onValueChange } = setup();
        open();
        key('Enter');

        expect(onValueChange.mock.calls).toEqual([[null]]);
    });

    it('draws before the groups, with the rows and headings numbered after it', () => {
        const { onValueChange } = setup({
            options: [
                { value: 1, label: 'Ines Kowalski', group: 'Front desk' },
                { value: 2, label: 'Tomas Rivera', group: 'Workshop' },
                { value: 3, label: 'Priya Nair', group: 'Front desk' },
            ],
        });
        open();

        const listId = list().getAttribute('id');
        expect(noneRow()!.getAttribute('id')).toBe(`${listId}-row-0`);
        const heads = Array.from(
            document.querySelectorAll<HTMLElement>('[data-slot="search-select-group-heading"]'),
        );
        expect(heads.map((head) => head.textContent)).toEqual(['Front desk', 'Workshop']);
        const groups = Array.from(
            document.querySelectorAll<HTMLElement>('[data-slot="search-select-group"]'),
        );
        expect(groups.map((group) => group.getAttribute('aria-labelledby'))).toEqual(
            heads.map((head) => head.getAttribute('id')),
        );
        const ids = [1, 3, 2].map((value) => optionId(value));
        expect(ids).toEqual([`${listId}-row-1`, `${listId}-row-2`, `${listId}-row-3`]);

        expect(activeId()).toBe(`${listId}-row-0`);
        key('ArrowDown');
        expect(activeId()).toBe(ids[0]);
        key('End');
        key('Enter');
        expect(onValueChange.mock.calls).toEqual([[2]]);
    });

    it('keeps an option highlight on its option when noneOption comes and goes', () => {
        const view = setup({ value: 3 });
        open();
        const draw = (noneOption: string | undefined) =>
            view.rerender(
                <SearchSelect
                    value={3}
                    options={options}
                    noneOption={noneOption}
                    onValueChange={view.onValueChange}
                />,
            );

        draw(undefined);
        expect(noneRow()).toBeNull();
        expect(activeId()).toBe(optionId(3));

        draw('No mechanic');
        expect(noneRow()).not.toBeNull();
        expect(activeId()).toBe(optionId(3));
        key('Enter');
        expect(view.onValueChange.mock.calls).toEqual([[3]]);
    });

    it('drops a highlight loading parked once the none row is highlighted', () => {
        const actions = [{ id: 'new', label: 'New mechanic…', onSelect: () => undefined }];
        const view = setup({ value: 3, actions });
        open();
        const draw = (props: Partial<Props>) =>
            view.rerender(
                <SearchSelect
                    value={3}
                    options={options}
                    noneOption="No mechanic"
                    actions={actions}
                    {...props}
                />,
            );

        // Loading takes the option's highlight away and parks it.
        draw({ loading: true });
        expect(activeId()).toBeNull();
        key('Home');
        expect(activeId()).toBe(noneRow()!.getAttribute('id'));
        draw({});
        expect(activeId()).toBe(noneRow()!.getAttribute('id'));

        // The none row goes, and a later list change must not put the old option back.
        draw({ noneOption: undefined });
        expect(activeId()).toBeNull();
        draw({ noneOption: undefined, options: [...options] });
        expect(activeId()).toBeNull();
    });

    it('leaves the clear button as it was', () => {
        const view = setup({ value: 1 });
        expect(document.querySelector('[data-slot="search-select-clear"]')).not.toBeNull();
        view.rerender(<SearchSelect value={null} options={options} noneOption="No mechanic" />);
        expect(document.querySelector('[data-slot="search-select-clear"]')).toBeNull();
        expect(trigger().textContent).toBe('Select…');
    });
});
