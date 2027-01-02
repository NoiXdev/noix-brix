import { createRef, useState, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { ChevronDownIcon } from '../icon';
import { SearchSelect } from './SearchSelect';
import type { SearchSelectOption } from './types';

// What draws nothing, and so falls back to the default glyph, as a Vue slot that renders
// nothing does.
const NOTHING: [string, ReactNode][] = [
    ['undefined', undefined],
    ['null', null],
    ['false', false],
    ['true', true],
    ['an empty string', ''],
    ['whitespace', '  '],
    ['an empty fragment', <></>],
];

const options = [
    { value: 1, label: 'Ines Kowalski' },
    { value: 2, label: 'Tomas Rivera' },
    { value: 3, label: 'Priya Nair' },
];

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

type Props = React.ComponentProps<typeof SearchSelect>;

const trigger = (): HTMLButtonElement =>
    screen.getByTestId<HTMLButtonElement>('search-select-trigger');
const search = (): HTMLInputElement => screen.getByTestId<HTMLInputElement>('search-select-search');
const panel = (): HTMLElement => screen.getByTestId('search-select-panel');
const option = (value: number): HTMLElement => screen.getByTestId(`search-select-option-${value}`);
const create = (): HTMLElement => screen.getByTestId('search-select-create');
const hasSearch = (): boolean => screen.queryByTestId('search-select-search') !== null;
const root = (container: HTMLElement): HTMLElement =>
    container.querySelector<HTMLElement>('[data-slot="search-select"]')!;
const open = (): boolean => fireEvent.click(trigger());
const key = (name: string): boolean => fireEvent.keyDown(search(), { key: name });
const type = (text: string): boolean => fireEvent.change(search(), { target: { value: text } });

function setup(props: Partial<Props> = {}) {
    const onValueChange = vi.fn();
    const onCreate = vi.fn();
    const onSearch = vi.fn();
    const view = render(
        <SearchSelect
            value={null}
            options={options}
            onValueChange={onValueChange}
            onCreate={onCreate}
            onSearch={onSearch}
            {...props}
        />,
    );
    return { ...view, onValueChange, onCreate, onSearch };
}

/** A parent that takes every choice, the way a form does. */
function Host(props: Partial<Props>) {
    const [value, setValue] = useState<string | number | null>(null);
    return <SearchSelect value={value} onValueChange={setValue} options={options} {...props} />;
}

describe('SearchSelect', () => {
    it('marks its root so the page-density styles can find it', () => {
        const { container } = setup();

        expect(root(container)).not.toBeNull();
        expect(root(container).getAttribute('data-slot')).toBe('search-select');
    });

    /**
     * `packages/tokens/src/density.css` selects `[data-slot='search-select'] > button` for
     * all four compact and dense height rules. A wrapper element between the two makes every
     * one of them miss: the control keeps its 32 px while the `input` and `select-trigger`
     * beside it go to 28 px, with no error and nothing else to notice it.
     */
    it('keeps the trigger a direct child of the slot element, which the density rules select', () => {
        const { container } = setup();

        expect(trigger().parentElement).toBe(root(container));
    });

    it('positions the clear button against the slot element, filled and empty alike', () => {
        const { container } = setup({ value: 2 });
        const clear = screen.getByLabelText('Clear selection');

        // `absolute` resolves against the nearest positioned ancestor. That is the root, which
        // is also the box the trigger fills, so the offsets below mean what they meant when
        // the trigger still had a wrapper of its own.
        expect(clear.parentElement).toBe(root(container));
        expect(root(container).classList.contains('relative')).toBe(true);
        for (const name of ['absolute', 'top-1/2', 'right-8', '-translate-y-1/2']) {
            expect(clear.classList.contains(name)).toBe(true);
        }

        // Open, the panel joins the root as a `fixed` sibling and takes no space, so the
        // root's box — and with it the clear button's offsets — is the trigger's box still.
        open();
        expect(panel().classList.contains('fixed')).toBe(true);
        expect(clear.parentElement).toBe(root(container));
    });

    /**
     * Pins the bug this positioning exists for: an absolutely positioned panel
     * is clipped by the nearest scrolling ancestor, and inside a dialog that is
     * the dialog's own body, so the list was cut off at the dialog's edge.
     */
    describe('positioning', () => {
        it('takes the panel out of the flow so no scrolling ancestor can clip it', () => {
            setup();
            open();

            expect(panel().classList.contains('fixed')).toBe(true);
            expect(panel().classList.contains('absolute')).toBe(false);
        });

        it('places the panel against the trigger and matches its width', () => {
            const { container } = setup();
            root(container).getBoundingClientRect = () =>
                ({
                    left: 120,
                    right: 420,
                    top: 80,
                    bottom: 108,
                    width: 300,
                    height: 28,
                }) as DOMRect;

            open();

            const style = panel().getAttribute('style') ?? '';
            expect(style).toContain('left: 120px');
            expect(style).toContain('width: 300px');
            expect(style).toContain('top: 112px');
        });

        // jsdom has no layout, so the panel measures zero high and the flip cannot trigger
        // here; this pins that the position still comes off the trigger rather than drifting.
        it('places the panel from the trigger even at the bottom edge', () => {
            const { container } = setup();
            root(container).getBoundingClientRect = () =>
                ({
                    left: 10,
                    right: 210,
                    top: window.innerHeight - 40,
                    bottom: window.innerHeight - 12,
                    width: 200,
                    height: 28,
                }) as DOMRect;

            open();

            const style = panel().getAttribute('style') ?? '';
            expect(style).toContain('left: 10px');
            expect(style).toContain(`top: ${window.innerHeight - 12 + 4}px`);
        });

        it('follows the trigger when the page scrolls, and stops once closed', () => {
            const { container } = setup();
            let top = 80;
            root(container).getBoundingClientRect = () =>
                ({
                    left: 10,
                    right: 210,
                    top,
                    bottom: top + 28,
                    width: 200,
                    height: 28,
                }) as DOMRect;

            open();
            expect(panel().getAttribute('style')).toContain('top: 112px');

            top = 200;
            act(() => {
                window.dispatchEvent(new Event('scroll'));
            });
            expect(panel().getAttribute('style')).toContain('top: 232px');

            key('Escape');
            top = 400;
            act(() => {
                window.dispatchEvent(new Event('scroll'));
            });
            open();
            expect(panel().getAttribute('style')).toContain('top: 432px');
        });
    });

    it('shows the placeholder when nothing is selected', () => {
        setup({ placeholder: 'Pick a mechanic' });
        expect(trigger().textContent).toContain('Pick a mechanic');
    });

    it('says the contract\'s "Select…" when no placeholder is given', () => {
        setup();
        expect(trigger().textContent).toContain('Select…');
    });

    it('shows the selected label for a numeric value', () => {
        setup({ value: 2 });
        expect(trigger().textContent).toContain('Tomas Rivera');
    });

    it('opens on trigger click and lists every option', () => {
        setup();
        open();
        expect(hasSearch()).toBe(true);
        expect(screen.getAllByTestId(/^search-select-option-/)).toHaveLength(3);
    });

    it('filters options client-side as the user types', () => {
        setup();
        open();
        type('pri');
        const visible = screen.getAllByTestId(/^search-select-option-/);
        expect(visible).toHaveLength(1);
        expect(visible[0]!.textContent).toContain('Priya Nair');
    });

    it('emits the native value type when an option is picked', () => {
        const { onValueChange } = setup();
        open();
        fireEvent.click(option(1));
        expect(onValueChange).toHaveBeenLastCalledWith(1);
    });

    it('closes the menu after a selection', () => {
        setup();
        open();
        fireEvent.click(option(1));
        expect(hasSearch()).toBe(false);
    });

    it('clears the selection when the clear button is pressed', () => {
        const { onValueChange } = setup({ value: 2 });
        fireEvent.click(screen.getByLabelText('Clear selection'));
        expect(onValueChange).toHaveBeenLastCalledWith(null);
    });

    it('hides the clear button when not clearable', () => {
        setup({ value: 2, clearable: false });
        expect(screen.queryByLabelText('Clear selection')).toBeNull();
    });

    it('hides the clear button when disabled, and does not open', () => {
        setup({ value: 2, disabled: true });
        expect(screen.queryByLabelText('Clear selection')).toBeNull();
        open();
        expect(hasSearch()).toBe(false);
    });

    it('does not open when disabled', () => {
        setup({ disabled: true });
        open();
        expect(hasSearch()).toBe(false);
        expect(trigger().disabled).toBe(true);
    });

    it('does not open from the keyboard when disabled', () => {
        setup({ disabled: true });
        fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
        expect(hasSearch()).toBe(false);
    });

    it('shows the empty state when nothing matches', () => {
        setup({ emptyText: 'Nothing on the bench' });
        open();
        type('zzz');
        expect(panel().textContent).toContain('Nothing on the bench');
        expect(screen.queryAllByTestId(/^search-select-option-/)).toHaveLength(0);
    });

    it('shows a loading row instead of the options while loading', () => {
        setup({ loading: true });
        open();
        expect(panel().textContent).toContain('Loading…');
        expect(screen.queryAllByTestId(/^search-select-option-/)).toHaveLength(0);
    });

    it('offers a quick-create row for an unmatched term when creatable', () => {
        const { onCreate } = setup({ creatable: true });
        open();
        type('Sam Brooks');
        expect(create().textContent).toContain('Sam Brooks');
        fireEvent.click(create());
        expect(onCreate).toHaveBeenLastCalledWith('Sam Brooks');
    });

    it('trims the term it offers to create', () => {
        const { onCreate } = setup({ creatable: true });
        open();
        type('  Sam Brooks  ');
        fireEvent.click(create());
        expect(onCreate).toHaveBeenLastCalledWith('Sam Brooks');
    });

    it('does not offer quick-create on an exact (case-insensitive) match', () => {
        setup({ creatable: true });
        open();
        type('ines kowalski');
        expect(screen.queryByTestId('search-select-create')).toBeNull();
    });

    it('folds the exact match as the search does: accents, the sharp s and case', () => {
        setup({ creatable: true, options: [...options, { value: 4, label: 'Jörg Weißmann' }] });
        open();
        for (const typed of ['jorg weissmann', 'JÖRG WEISSMANN', '  Jorg Weißmann ']) {
            type(typed);
            expect(screen.queryByTestId('search-select-create'), typed).toBeNull();
        }
        // Only the three folds: `oe` is not `ö`, so a near name is still offered.
        type('joerg weissmann');
        expect(screen.queryByTestId('search-select-create')).not.toBeNull();
    });

    it('never offers quick-create when not creatable', () => {
        setup();
        open();
        type('Sam Brooks');
        expect(screen.queryByTestId('search-select-create')).toBeNull();
    });

    describe('the quick-create row', () => {
        it("is offered while nothing is typed with createOnEmpty, and creates from ''", () => {
            const { onCreate } = setup({ creatable: true, createOnEmpty: true });
            open();
            expect(create().textContent).toContain('Create new');
            for (let step = 0; step < 4; step += 1) key('ArrowDown');
            expect(search().getAttribute('aria-activedescendant')).toBe(create().id);
            key('Enter');
            expect(onCreate).toHaveBeenCalledTimes(1);
            expect(onCreate).toHaveBeenCalledWith('');
        });

        it('enters at the empty create row on ArrowUp from no highlight', () => {
            setup({ creatable: true, createOnEmpty: true });
            open();
            key('ArrowUp');
            expect(search().getAttribute('aria-activedescendant')).toBe(create().id);
        });

        it('takes its empty wording from the label contract', () => {
            render(
                <UiLabelsProvider labels={{ createOptionEmpty: 'Add a customer' }}>
                    <SearchSelect value={null} options={options} creatable createOnEmpty />
                </UiLabelsProvider>,
            );
            open();
            expect(create().textContent).toContain('Add a customer');
        });

        it('stays on an exact match with hideCreateOnExactMatch off', () => {
            const { onCreate } = setup({ creatable: true, hideCreateOnExactMatch: false });
            open();
            type(' ines kowalski ');
            expect(create().textContent).toContain('Create “ines kowalski”');
            fireEvent.click(create());
            expect(onCreate).toHaveBeenCalledWith('ines kowalski');
        });

        it('says what createLabel gives it, for a typed term and for none', () => {
            const createLabel = vi.fn((term: string) =>
                term === '' ? 'New customer' : `New customer “${term}”`,
            );
            setup({ creatable: true, createOnEmpty: true, createLabel });
            open();
            expect(create().textContent).toContain('New customer');
            type('  Sam Brooks ');
            expect(create().textContent).toContain('New customer “Sam Brooks”');
            expect(createLabel).toHaveBeenLastCalledWith('Sam Brooks');
        });

        it('is not offered while nothing is typed without createOnEmpty', () => {
            setup({ creatable: true });
            open();
            expect(screen.queryByTestId('search-select-create')).toBeNull();
            // ArrowUp from no highlight enters at the last row, which is the last option.
            key('ArrowUp');
            expect(search().getAttribute('aria-activedescendant')).toBe(option(3).id);
            type('Sam Brooks');
            expect(create()).not.toBeNull();
        });

        it('is not offered while nothing is typed with createOnEmpty but not creatable', () => {
            setup({ createOnEmpty: true });
            open();
            expect(screen.queryByTestId('search-select-create')).toBeNull();
        });
    });

    it('does not filter internally but reports a debounced search when server-filtered', () => {
        vi.useFakeTimers();
        const { onSearch } = setup({ serverFilter: true });
        open();
        type('an');
        // all options stay visible: the parent owns filtering
        expect(screen.getAllByTestId(/^search-select-option-/)).toHaveLength(3);
        expect(onSearch).not.toHaveBeenCalled();
        act(() => {
            vi.advanceTimersByTime(300);
        });
        expect(onSearch).toHaveBeenLastCalledWith('an');
    });

    it('reports no search for the old term after a pick inside the window', () => {
        vi.useFakeTimers();
        const { onSearch } = setup({ serverFilter: true });
        open();
        type('Pri');
        fireEvent.click(screen.getByTestId('search-select-option-3'));
        act(() => {
            vi.advanceTimersByTime(300);
        });
        expect(onSearch).not.toHaveBeenCalled();
    });

    describe('the wait before a search', () => {
        const wait = (ms: number): void => {
            act(() => {
                vi.advanceTimersByTime(ms);
            });
        };

        // Fails if: the default moves, or a short term of a slow answer is asked for early.
        it('is a quarter of a second when `debounce` is not given', () => {
            vi.useFakeTimers();
            const { onSearch } = setup({ serverFilter: true });
            open();
            type('an');
            wait(249);
            expect(onSearch).not.toHaveBeenCalled();
            wait(1);
            expect(onSearch.mock.calls).toEqual([['an']]);
        });

        // Fails if: the wait is a constant, or runs from the first key rather than the last one.
        it('is `debounce` milliseconds from the last key', () => {
            vi.useFakeTimers();
            const { onSearch } = setup({ serverFilter: true, debounce: 600 });
            open();
            type('a');
            wait(500);
            type('an');
            wait(599);
            expect(onSearch).not.toHaveBeenCalled();
            wait(1);
            expect(onSearch.mock.calls).toEqual([['an']]);
        });

        // Fails if: 0 searches inside the key's own event, or falls back to the default.
        it('is the next task with 0, as in the SearchField', () => {
            vi.useFakeTimers();
            const { onSearch } = setup({ serverFilter: true, debounce: 0 });
            open();
            type('an');
            expect(onSearch).not.toHaveBeenCalled();
            wait(0);
            expect(onSearch.mock.calls).toEqual([['an']]);
        });

        // Fails if: a changed value is read once, or restarts a search already waiting.
        it('takes a changed value from the next key on', () => {
            vi.useFakeTimers();
            const onSearch = vi.fn();
            const at = (debounce: number) => (
                <SearchSelect
                    value={null}
                    options={options}
                    serverFilter
                    debounce={debounce}
                    onSearch={onSearch}
                />
            );
            const { rerender } = render(at(1000));
            open();
            type('a');
            rerender(at(100));
            wait(100);
            expect(onSearch).not.toHaveBeenCalled();
            wait(900);
            expect(onSearch.mock.calls).toEqual([['a']]);
            type('an');
            wait(100);
            expect(onSearch.mock.calls).toEqual([['a'], ['an']]);
        });

        // Fails if: opening waits too, or a longer wait lets the search of an earlier opening
        // through because the new term is the same text, the empty one included.
        it.each(['ab', ''])('drops the search for "%s" of an earlier opening', (term) => {
            vi.useFakeTimers();
            const { onSearch } = setup({ serverFilter: true, searchOnOpen: true, debounce: 1000 });
            open();
            expect(onSearch.mock.calls).toEqual([['']]);
            type('abc');
            type(term);
            key('Escape');
            wait(100);
            open();
            if (term !== '') {
                wait(700);
                type(term);
            }
            wait(950);
            expect(onSearch.mock.calls).toEqual([[''], ['']]);
            wait(1000);
            expect(onSearch.mock.calls).toEqual(term === '' ? [[''], ['']] : [[''], [''], [term]]);
        });

        // Fails if: a long wait lets Enter take a row of the old term's list, or ends the wait.
        it('chooses nothing on Enter while the search waits, and still searches once', () => {
            vi.useFakeTimers();
            const { onSearch, onValueChange } = setup({ serverFilter: true, debounce: 1000 });
            open();
            key('ArrowDown');
            type('an');
            key('Enter');
            expect(onValueChange).not.toHaveBeenCalled();
            expect(hasSearch()).toBe(true);
            wait(1000);
            expect(onSearch.mock.calls).toEqual([['an']]);
        });

        // Fails if: a key typed on the closed trigger waits by another clock than the field's.
        it('holds for a key typed on the closed trigger', () => {
            vi.useFakeTimers();
            const { onSearch } = setup({ serverFilter: true, debounce: 600 });
            fireEvent.keyDown(trigger(), { key: 'a' });
            wait(599);
            expect(onSearch).not.toHaveBeenCalled();
            wait(1);
            expect(onSearch.mock.calls).toEqual([['a']]);
        });

        // Fails if: the timer outlives the component.
        it('reports nothing after the select is gone', () => {
            vi.useFakeTimers();
            const { onSearch, unmount } = setup({ serverFilter: true, debounce: 600 });
            open();
            type('an');
            unmount();
            wait(1000);
            expect(onSearch).not.toHaveBeenCalled();
        });
    });

    it('reports no search when it filters locally', () => {
        vi.useFakeTimers();
        const { onSearch } = setup();
        open();
        type('an');
        act(() => {
            vi.advanceTimersByTime(300);
        });
        expect(onSearch).not.toHaveBeenCalled();
    });

    describe('with the keyboard', () => {
        it('opens from the trigger with ArrowDown and ArrowUp, and puts focus in the search field', () => {
            for (const name of ['ArrowDown', 'ArrowUp']) {
                const { unmount } = setup();
                trigger().focus();
                fireEvent.keyDown(trigger(), { key: name });

                expect(trigger().getAttribute('aria-expanded')).toBe('true');
                expect(document.activeElement).toBe(search());
                unmount();
            }
        });

        it('opens on a click, which is what Enter and Space on a button become', () => {
            setup();
            open();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(document.activeElement).toBe(search());
        });

        it('closes again on a second click on the trigger, and keeps focus there', () => {
            setup();
            open();
            fireEvent.click(trigger());
            expect(hasSearch()).toBe(false);
            expect(document.activeElement).toBe(trigger());
        });

        it('moves down and up, and chooses with Enter', () => {
            const { onValueChange } = setup();
            open();

            key('ArrowDown');
            key('ArrowDown');
            key('Enter');
            expect(onValueChange).toHaveBeenLastCalledWith(2);
        });

        /**
         * The clamp is deliberate, not an oversight: CLAUDE.md's control-state recipe has a
         * listbox-shaped control stop at the ends, `Combobox` stops, and a user moves between
         * the two interchangeably. This control used to wrap.
         */
        it('stops at the last row rather than wrapping round to the first', () => {
            const { onValueChange } = setup();
            open();

            for (let i = 0; i < 5; i += 1) {
                key('ArrowDown');
            }
            key('Enter');

            expect(onValueChange).toHaveBeenLastCalledWith(3);
        });

        it('stops at the first row rather than wrapping round to the last', () => {
            const { onValueChange } = setup();
            open();

            key('ArrowDown');
            key('ArrowUp');
            key('ArrowUp');
            key('Enter');

            expect(onValueChange).toHaveBeenLastCalledWith(1);
        });

        // Arriving from no highlight at all is not an end, and `Combobox` does the same.
        it('enters the list at the last row when ArrowUp comes with nothing highlighted', () => {
            const { onValueChange } = setup();
            open();

            key('ArrowUp');
            key('Enter');

            expect(onValueChange).toHaveBeenLastCalledWith(3);
        });

        it('jumps to the first and last option with Home and End', () => {
            const { onValueChange } = setup();
            open();

            key('End');
            key('Enter');
            expect(onValueChange).toHaveBeenLastCalledWith(3);

            open();
            key('End');
            key('Home');
            key('Enter');
            expect(onValueChange).toHaveBeenLastCalledWith(1);
        });

        // A key that leaves the highlight where it is must not arm the scroll: the next move
        // is the pointer's, and a row the pointer is over is already where the pointer is.
        it('does not scroll a pointer-highlighted row into view after a key that moved nothing', () => {
            const scrollIntoView = vi.fn();
            const original = Element.prototype.scrollIntoView;
            Element.prototype.scrollIntoView = scrollIntoView;
            try {
                setup();
                open();
                key('Home');
                expect(scrollIntoView).toHaveBeenCalledTimes(1);
                scrollIntoView.mockClear();

                key('Home');
                fireEvent.mouseMove(option(2));
                expect(scrollIntoView).not.toHaveBeenCalled();
            } finally {
                Element.prototype.scrollIntoView = original;
            }
        });

        it('keeps a consumer aria-expanded, role and aria-haspopup off the trigger', () => {
            // aria-expanded, role and aria-haspopup are the shell's, so a consumer cannot lie.
            setup({
                'aria-expanded': true,
                role: 'button',
                'aria-haspopup': 'dialog',
            } as Partial<Props>);
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().getAttribute('role')).toBe('combobox');
            expect(trigger().getAttribute('aria-haspopup')).toBe('listbox');
            open();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
        });

        it('chooses nothing on Enter while no option is highlighted', () => {
            const { onValueChange } = setup();
            open();
            key('Enter');
            expect(onValueChange).not.toHaveBeenCalled();
        });

        it('does not let Enter submit the form around an open list', () => {
            setup();
            open();
            expect(key('Enter')).toBe(false);
        });

        it('closes on Escape without choosing, and gives focus back to the trigger', () => {
            const { onValueChange } = setup();
            open();
            key('Escape');

            expect(hasSearch()).toBe(false);
            expect(onValueChange).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(trigger());
        });

        it('consumes Escape while open, so an enclosing dismissable stays', () => {
            setup();
            const outer = vi.fn();
            document.body.addEventListener('keydown', outer);
            try {
                open();
                key('Escape');
                expect(outer).not.toHaveBeenCalled();
                expect(hasSearch()).toBe(false);

                // Closed again, an Escape on the control belongs to whatever is outside.
                fireEvent.keyDown(trigger(), { key: 'Escape' });
                expect(outer).toHaveBeenCalledTimes(1);
            } finally {
                document.body.removeEventListener('keydown', outer);
            }
        });

        it('does not highlight a disabled option under the pointer', () => {
            setup({
                options: [
                    { value: 1, label: 'Ines Kowalski' },
                    { value: 2, label: 'Tomas Rivera', disabled: true },
                ],
            });
            open();
            fireEvent.mouseMove(option(2));
            expect(document.querySelector('[data-active]')).toBeNull();
            fireEvent.mouseMove(option(1));
            expect(document.querySelector('[data-active]')).not.toBeNull();
        });

        it('does not choose a disabled option on a click', () => {
            const { onValueChange } = setup({
                options: [{ value: 1, label: 'Ines Kowalski', disabled: true }],
            });
            open();
            fireEvent.click(option(1));
            expect(onValueChange).not.toHaveBeenCalled();
            expect(hasSearch()).toBe(true);
        });

        it('points aria-activedescendant at nothing while the rows are not rendered', () => {
            const { rerender } = setup();
            open();
            key('ArrowDown');
            expect(search().hasAttribute('aria-activedescendant')).toBe(true);

            rerender(<SearchSelect value={null} options={options} loading />);

            expect(search().hasAttribute('aria-activedescendant')).toBe(false);
        });

        it('does not confirm a highlight set before a load while no row is rendered', () => {
            const { rerender, onValueChange } = setup();
            open();
            key('ArrowDown');
            rerender(
                <SearchSelect
                    value={null}
                    options={options}
                    loading
                    onValueChange={onValueChange}
                />,
            );

            key('Enter');

            expect(onValueChange).not.toHaveBeenCalled();
        });

        /**
         * The row is ink on a wash, and `--primary-on-wash` is the role that means exactly
         * that; `text-primary` is the role for ink on the page. Measured over a 5% wash of
         * `--primary` on `--popover` the washed ink is 5.40-10.94 across the six theme/mode
         * pairs. The panel's own instrument cannot check this: the row is `v-if`-gated, so it
         * is outside the walk and a clean panel says nothing about it.
         */
        it('inks the create row with the role that means ink on a wash', () => {
            setup({ creatable: true });
            open();
            type('Sam Brooks');

            expect(create().classList.contains('text-primary-on-wash')).toBe(true);
            expect(create().classList.contains('text-primary')).toBe(false);
        });

        it('keeps the quick-create row halved and dashed, the documented deviation', () => {
            setup({ creatable: true });
            open();
            type('Sam Brooks');

            expect(create().classList.contains('border-dashed')).toBe(true);
            expect(create().classList.contains('border-primary/35')).toBe(true);
        });

        it('keeps the plus sign out of the accessible name of the create row', () => {
            setup({ creatable: true });
            open();
            type('Sam Brooks');
            const plus = create().querySelector('span')!;
            expect(plus.textContent).toBe('＋');
            expect(plus.getAttribute('aria-hidden')).toBe('true');
        });

        it('gives focus back to the trigger after choosing', () => {
            setup();
            open();
            key('ArrowDown');
            key('Enter');

            expect(document.activeElement).toBe(trigger());
        });

        it('gives focus back to the trigger after a click on an option', () => {
            setup();
            open();
            fireEvent.click(option(2));

            expect(document.activeElement).toBe(trigger());
        });

        it('closes on Tab and leaves focus on the trigger, so Tab moves on from there', () => {
            setup();
            open();
            key('Tab');

            expect(hasSearch()).toBe(false);
            expect(document.activeElement).toBe(trigger());
        });

        it('closes on a click outside, without taking focus back', () => {
            setup();
            open();
            fireEvent.pointerDown(document.body);
            expect(hasSearch()).toBe(true);
            fireEvent.click(document.body, { detail: 1 });

            expect(hasSearch()).toBe(false);
            expect(document.activeElement).not.toBe(trigger());
        });

        it('stays open on a click inside the panel', () => {
            setup();
            open();
            fireEvent.pointerDown(panel());
            fireEvent.click(panel(), { detail: 1 });

            expect(hasSearch()).toBe(true);
        });

        it('keeps a mousedown on the list from moving focus off the search field', () => {
            setup();
            open();
            const list = screen.getByRole('listbox');
            expect(list.getAttribute('tabindex')).toBe('-1');
            expect(fireEvent.mouseDown(list)).toBe(false);
        });

        it('starts the highlight on the chosen option when opened over a value', () => {
            setup({ value: 2 });
            open();

            expect(search().getAttribute('aria-activedescendant')).toBe(option(2).id);
        });

        it('starts with no highlight when it is opened over nothing, and again after a close', () => {
            setup();
            open();
            key('ArrowDown');
            key('Escape');
            open();

            expect(search().hasAttribute('aria-activedescendant')).toBe(false);
            expect(search().value).toBe('');
        });

        it('skips disabled options when moving', () => {
            const { onValueChange } = setup({
                options: [
                    { value: 1, label: 'Ines Kowalski' },
                    { value: 2, label: 'Tomas Rivera', disabled: true },
                    { value: 3, label: 'Priya Nair' },
                ],
            });
            open();
            key('ArrowDown');
            key('ArrowDown');
            key('Enter');

            expect(onValueChange).toHaveBeenLastCalledWith(3);
        });

        it('keeps the highlight on the same entry when new results arrive, and drops it if it is gone', () => {
            const { rerender } = setup({ serverFilter: true });
            open();
            key('ArrowDown');
            key('ArrowDown');
            expect(option(2).hasAttribute('data-active')).toBe(true);

            rerender(
                <SearchSelect value={null} options={[options[1]!, options[2]!]} serverFilter />,
            );
            expect(option(2).hasAttribute('data-active')).toBe(true);

            rerender(<SearchSelect value={null} options={[options[0]!]} serverFilter />);
            expect(document.querySelector('[data-active]')).toBeNull();
        });

        /**
         * The create row sits one past the last option, so its index moves when the list
         * does. Under `serverFilter` with `creatable` the list arrives late, and a highlight
         * left where it was became a highlight on whichever option had taken that index —
         * Enter then chose an option the user never highlighted instead of creating.
         */
        it('keeps the highlight on the create row when a late result list arrives', () => {
            const { rerender, onValueChange, onCreate } = setup({
                options: [],
                creatable: true,
                serverFilter: true,
            });
            open();
            type('Sam Brooks');
            key('ArrowDown');
            expect(create().hasAttribute('data-active')).toBe(true);

            // The parent answers the search, and the three options push the create row down.
            rerender(
                <SearchSelect
                    value={null}
                    options={options}
                    creatable
                    serverFilter
                    onValueChange={onValueChange}
                    onCreate={onCreate}
                />,
            );

            expect(create().hasAttribute('data-active')).toBe(true);
            expect(option(1).hasAttribute('data-active')).toBe(false);

            key('Enter');

            expect(onCreate).toHaveBeenLastCalledWith('Sam Brooks');
            expect(onValueChange).not.toHaveBeenCalled();
        });

        it('reaches the quick-create row with the arrow keys and chooses it with Enter', () => {
            const { onCreate } = setup({ creatable: true });
            open();
            type('Sam Brooks');
            key('ArrowDown');
            key('Enter');

            expect(onCreate).toHaveBeenLastCalledWith('Sam Brooks');
        });

        it('highlights the quick-create row under the pointer', () => {
            setup({ creatable: true });
            open();
            type('Sam Brooks');
            fireEvent.mouseMove(create());

            expect(create().hasAttribute('data-active')).toBe(true);
            expect(create().classList.contains('ring-ring')).toBe(true);
        });

        it('can be cleared from the keyboard: the clear button is a real button in the tab order', () => {
            const { onValueChange } = setup({ value: 2 });
            const clear = screen.getByLabelText('Clear selection');
            expect(clear.tagName).toBe('BUTTON');
            expect(clear.getAttribute('type')).toBe('button');
            expect(clear.hasAttribute('tabindex')).toBe(false);

            fireEvent.click(clear);

            expect(onValueChange).toHaveBeenLastCalledWith(null);
            expect(document.activeElement).toBe(trigger());
        });

        it('keeps the clear button out of the trigger, which may not contain a button', () => {
            setup({ value: 2 });
            expect(trigger().querySelector('button')).toBeNull();
            expect(trigger().querySelector('[role="button"]')).toBeNull();
        });
    });

    describe('for a screen reader', () => {
        it('is a combobox over a listbox of options', () => {
            setup();
            expect(trigger().getAttribute('role')).toBe('combobox');
            expect(trigger().getAttribute('aria-haspopup')).toBe('listbox');
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            // The list is rendered only while open, so naming it while it is closed is a
            // dangling IDREF.
            expect(trigger().hasAttribute('aria-controls')).toBe(false);

            open();

            const listbox = screen.getByRole('listbox');
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('aria-controls')).toBe(listbox.id);
            expect(search().getAttribute('aria-controls')).toBe(listbox.id);
            expect(
                [...listbox.querySelectorAll('[role="option"]')].map((o) => o.textContent),
            ).toEqual(options.map((o) => o.label));
        });

        it('names the search field, since it has no visible label', () => {
            setup({ searchPlaceholder: 'Search the bench…' });
            open();
            expect(search().getAttribute('aria-label')).toBe('Search the bench…');
        });

        it('announces the highlighted option through aria-activedescendant', () => {
            setup();
            open();
            expect(search().hasAttribute('aria-activedescendant')).toBe(false);

            key('ArrowDown');

            expect(search().getAttribute('aria-activedescendant')).toBe(option(1).id);
            expect(option(1).hasAttribute('data-active')).toBe(true);
            // The wash behind it is too faint to say where the keyboard is on its own.
            expect(option(1).classList.contains('ring-ring')).toBe(true);
            expect(option(2).classList.contains('ring-ring')).toBe(false);
        });

        it('marks the chosen option as selected and only that one', () => {
            setup({ value: 3 });
            open();

            expect(
                screen
                    .getAllByRole('option')
                    .filter((o) => o.getAttribute('aria-selected') === 'true')
                    .map((o) => o.textContent),
            ).toEqual(['Priya Nair']);
        });

        it('marks a disabled option as disabled', () => {
            setup({ options: [{ value: 1, label: 'Ines Kowalski', disabled: true }] });
            open();
            expect(screen.getByRole('option').getAttribute('aria-disabled')).toBe('true');
        });

        /**
         * The trigger is the bordered element and the one a `FormField` names, so the invalid
         * edge belongs there. Without it the playground's own page printed a red message
         * beside a control that still looked valid, next door to an `Input` that drew an edge.
         * The edge is at full strength: `border-destructive/50` measured 2.34-2.72 against
         * the page, under the 3:1 an edge needs, against 4.90-7.50 for the full one.
         */
        it('draws an invalid edge on the trigger, at full strength', () => {
            setup({ 'aria-invalid': 'true' });
            const edge = trigger();
            const classes = [...edge.classList];

            expect(edge.getAttribute('aria-invalid')).toBe('true');
            expect(classes).toContain('aria-invalid:border-destructive');
            expect(classes).toContain('aria-invalid:ring-3');
            expect(classes.filter((c) => c.includes('border-destructive/'))).toEqual([]);
        });

        it('takes the id and the description a form field hands it, on the trigger', () => {
            setup({ id: 'assignee', 'aria-describedby': 'assignee-error' });
            expect(trigger().getAttribute('id')).toBe('assignee');
            expect(trigger().getAttribute('aria-describedby')).toBe('assignee-error');
        });
    });

    describe('its three glyphs', () => {
        it('draws its own chevron, search glyph and cross', () => {
            setup({ value: 2 });
            open();

            expect(trigger().querySelector('svg')).not.toBeNull();
            expect(screen.getByLabelText('Clear selection').querySelector('svg')).not.toBeNull();
            expect(panel().querySelector('svg')).not.toBeNull();
        });

        it('lets a consumer replace the chevron, and only the chevron', () => {
            const { container: before } = setup({ value: 2 });
            const count = before.querySelectorAll('svg').length;
            cleanup();

            const { container } = setup({ value: 2, chevronIcon: <b data-testid="mine">v</b> });
            expect(screen.queryByTestId('mine')).not.toBeNull();
            expect(trigger().querySelector('svg')).toBeNull();
            // The cross is still the package's own.
            expect(container.querySelectorAll('svg')).toHaveLength(count - 1);
        });

        it('lets a consumer replace the cross, and only the cross', () => {
            setup({ value: 2, clearIcon: <b data-testid="mine">x</b> });
            const button = screen.getByLabelText('Clear selection');
            expect(button.querySelector('[data-testid="mine"]')).not.toBeNull();
            expect(button.querySelector('svg')).toBeNull();
            expect(trigger().querySelector('svg')).not.toBeNull();
        });

        it('lets a consumer replace the search glyph, and only that', () => {
            setup({ searchIcon: <b data-testid="mine">?</b> });
            open();
            expect(panel().querySelector('[data-testid="mine"]')).not.toBeNull();
            expect(panel().querySelector('svg')).toBeNull();
            expect(trigger().querySelector('svg')).not.toBeNull();
        });

        it.each(NOTHING)('draws its own three glyphs for icons of %s', (_name, empty) => {
            setup({ value: 2, chevronIcon: empty, clearIcon: empty, searchIcon: empty });
            open();
            expect(trigger().querySelector('svg')).not.toBeNull();
            expect(screen.getByLabelText('Clear selection').querySelector('svg')).not.toBeNull();
            expect(panel().querySelector('svg')).not.toBeNull();
        });

        it('draws an icon of 0, because React draws it', () => {
            setup({ value: 2, clearIcon: 0 });
            const button = screen.getByLabelText('Clear selection');
            expect(button.querySelector('svg')).toBeNull();
            expect(button.textContent).toBe('0');
        });
    });

    describe('the label contract', () => {
        const german = {
            clearSelection: 'Auswahl entfernen',
            loadingResults: 'Lädt…',
            noMatches: 'Keine Treffer',
            createOption: '„{term}“ anlegen',
            search: 'Suchen…',
        };

        it('takes the resting text from the contract, and a placeholder still beats it', () => {
            const { unmount } = render(
                <UiLabelsProvider labels={{ selectPlaceholder: 'Auswählen…' }}>
                    <SearchSelect value={null} options={options} />
                </UiLabelsProvider>,
            );
            expect(trigger().textContent).toContain('Auswählen…');
            expect(trigger().textContent).not.toContain('Select…');
            unmount();

            render(
                <UiLabelsProvider labels={{ selectPlaceholder: 'Auswählen…' }}>
                    <SearchSelect value={null} options={options} placeholder="Mechaniker wählen" />
                </UiLabelsProvider>,
            );
            expect(trigger().textContent).toContain('Mechaniker wählen');
            expect(trigger().textContent).not.toContain('Auswählen…');
        });

        it('names the clear button and the search field from the contract', () => {
            render(
                <UiLabelsProvider labels={german}>
                    <SearchSelect value={2} options={options} />
                </UiLabelsProvider>,
            );

            expect(screen.queryByLabelText('Auswahl entfernen')).not.toBeNull();

            open();
            expect(search().placeholder).toBe('Suchen…');
            expect(search().getAttribute('aria-label')).toBe('Suchen…');
        });

        it('names the loading row and the empty row from the contract', () => {
            const { unmount } = render(
                <UiLabelsProvider labels={german}>
                    <SearchSelect value={null} options={options} loading />
                </UiLabelsProvider>,
            );
            open();
            expect(panel().textContent).toContain('Lädt…');
            expect(panel().textContent).not.toContain('Loading…');
            unmount();

            render(
                <UiLabelsProvider labels={german}>
                    <SearchSelect value={null} options={[]} />
                </UiLabelsProvider>,
            );
            open();
            expect(panel().textContent).toContain('Keine Treffer');
            expect(panel().textContent).not.toContain('No matches');
        });

        /**
         * The create row is a template and not a prefix the component glues the query onto:
         * the quotation marks and the word order are the catalogue's, and the German wording
         * puts the query first, where a prefix could not.
         */
        it('builds the create row from the contract template, query and all', () => {
            render(
                <UiLabelsProvider labels={german}>
                    <SearchSelect value={null} options={options} creatable />
                </UiLabelsProvider>,
            );
            open();
            type('Sam Brooks');

            expect(create().textContent).toContain('„Sam Brooks“ anlegen');
        });

        it('lets the two props beat the contract, and says a word with nothing filled', () => {
            const { unmount } = render(
                <UiLabelsProvider labels={german}>
                    <SearchSelect
                        value={null}
                        options={[]}
                        searchPlaceholder="Search the bench…"
                        emptyText="Nothing on the bench"
                    />
                </UiLabelsProvider>,
            );
            open();
            expect(search().placeholder).toBe('Search the bench…');
            expect(panel().textContent).toContain('Nothing on the bench');
            unmount();

            setup({ options: [], creatable: true });
            open();
            expect(search().placeholder).toBe('Search…');
            expect(panel().textContent).toContain('No matches');
            type('Sam Brooks');
            expect(create().textContent).toContain('Create “Sam Brooks”');
        });
    });

    it('keeps its focus ring apart from its own edge, and names a role once', () => {
        const { container } = setup({ creatable: true });
        open();
        type('Sam Brooks');
        const html = container.innerHTML;

        // The trigger's own ring, as class tokens: `toContain` over the markup accepts
        // `ring-ring/50` as a hit for `ring-ring`, and a halved ring is the defect this is
        // meant to rule out — 1.79-3.92 against the page, under the 3:1 a non-text indicator
        // needs. The rest stays over the markup on purpose, because it covers four elements
        // at once: the trigger, the clear button, the option rows and the create row.
        const classes = [...trigger().classList];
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

    describe('as a React component', () => {
        it('shows the parent’s value when the parent ignores the change', () => {
            const onValueChange = vi.fn();
            render(<SearchSelect value={2} options={options} onValueChange={onValueChange} />);
            open();
            fireEvent.click(option(1));

            expect(onValueChange).toHaveBeenLastCalledWith(1);
            expect(trigger().textContent).toContain('Tomas Rivera');
        });

        it('follows the value a parent hands it', () => {
            render(<Host />);
            open();
            fireEvent.click(option(3));
            expect(trigger().textContent).toContain('Priya Nair');

            fireEvent.click(screen.getByLabelText('Clear selection'));
            expect(trigger().textContent).toContain('Select…');
        });

        it('keeps its own value when uncontrolled, from defaultValue', () => {
            render(<SearchSelect defaultValue={2} options={options} />);
            expect(trigger().textContent).toContain('Tomas Rivera');

            open();
            fireEvent.click(option(1));
            expect(trigger().textContent).toContain('Ines Kowalski');

            fireEvent.click(screen.getByLabelText('Clear selection'));
            expect(trigger().textContent).toContain('Select…');
        });

        it('merges a consumer className onto the outer box, and wins over its own', () => {
            const { container } = setup({ className: 'w-64 mt-2' });
            expect(root(container).classList.contains('w-64')).toBe(true);
            expect(root(container).classList.contains('w-full')).toBe(false);
            expect(root(container).classList.contains('relative')).toBe(true);
            expect(trigger().classList.contains('w-64')).toBe(false);
        });

        it('hands the ref to the trigger, and the other attributes with it', () => {
            const ref = createRef<HTMLButtonElement>();
            render(
                <SearchSelect
                    ref={ref}
                    value={null}
                    options={options}
                    name="customer"
                    title="Customer"
                />,
            );
            expect(ref.current).toBe(trigger());
            expect(trigger().getAttribute('name')).toBe('customer');
            expect(trigger().getAttribute('title')).toBe('Customer');
        });

        it('runs a consumer’s click and key handlers beside its own', () => {
            const onClick = vi.fn();
            const onKeyDown = vi.fn();
            render(
                <SearchSelect
                    value={null}
                    options={options}
                    onClick={onClick}
                    onKeyDown={onKeyDown}
                />,
            );
            fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
            expect(onKeyDown).toHaveBeenCalledTimes(1);
            expect(hasSearch()).toBe(true);

            fireEvent.click(trigger());
            expect(onClick).toHaveBeenCalledTimes(1);
            expect(hasSearch()).toBe(false);
        });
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
        ] satisfies readonly SearchSelectOption[];
        const places = [
            { value: 'w', label: 'Workshop', depth: 0, path: 'Workshop' },
            { value: 'b1', label: 'Bench 1', depth: 1, path: 'Workshop / Bench 1' },
            { value: 'b2', label: 'Bench 2', depth: 1, path: 'Workshop / Bench 2' },
            { value: 'da', label: 'Drawer A', depth: 2, path: 'Workshop / Bench 2 / Drawer A' },
        ] satisfies readonly SearchSelectOption[];

        const row = (value: string): HTMLElement =>
            screen.getByTestId(`search-select-option-${value}`);
        const drawnValues = (): (string | undefined)[] =>
            screen
                .getAllByRole('option')
                .map((el) => el.getAttribute('data-testid')?.replace('search-select-option-', ''));
        const active = (): string | undefined =>
            document
                .querySelector('[data-active]')
                ?.getAttribute('data-testid')
                ?.replace('search-select-option-', '');

        it("keeps today's output without the new props", () => {
            setup({ value: 2 });
            expect(trigger().textContent).toBe('Tomas Rivera');
            open();
            expect(document.querySelector('[data-slot="search-select-group"]')).toBeNull();
            const list = screen.getByRole('listbox');
            const html = list.outerHTML.replaceAll(list.id, 'LIST');
            expect(html).toBe(
                '<ul id="LIST" role="listbox" tabindex="-1" class="max-h-56 overflow-auto p-1">' +
                    '<li id="LIST-row-0" data-testid="search-select-option-1" role="option" aria-selected="false" class="cursor-pointer rounded px-2 py-1.5 text-sm hover:bg-muted">Ines Kowalski</li>' +
                    '<li id="LIST-row-1" data-testid="search-select-option-2" data-active="" role="option" aria-selected="true" class="cursor-pointer rounded px-2 py-1.5 text-sm hover:bg-muted font-semibold bg-accent text-accent-foreground ring-2 ring-ring ring-inset">Tomas Rivera</li>' +
                    '<li id="LIST-row-2" data-testid="search-select-option-3" role="option" aria-selected="false" class="cursor-pointer rounded px-2 py-1.5 text-sm hover:bg-muted">Priya Nair</li>' +
                    '</ul>',
            );
        });

        it('draws a description under the label and describes the row with it', () => {
            setup({
                options: [
                    {
                        value: 'p1',
                        label: 'Brake pads, disc',
                        description: 'Fits two-piston hydraulic calipers',
                    },
                ],
            });
            open();
            const option = row('p1');
            const description = option.querySelector('[data-slot="search-select-description"]')!;
            expect(description.textContent).toBe('Fits two-piston hydraulic calipers');
            expect(option.getAttribute('aria-describedby')).toBe(description.id);
            expect(description.classList).toContain('truncate');
            expect(description.classList).toContain('text-muted-foreground');
            expect(screen.getByRole('option', { name: 'Brake pads, disc' })).toBe(option);
        });

        it("draws a hint at the row's end and describes the row with both", () => {
            setup({ options: shelf });
            open();
            const option = row('p1');
            const descId = option.querySelector('[data-slot="search-select-description"]')!.id;
            const hint = option.querySelector('[data-slot="search-select-hint"]')!;
            expect(hint.textContent).toBe('BP-204');
            expect(option.getAttribute('aria-describedby')).toBe(`${descId} ${hint.id}`);
            expect(option.classList).toContain('justify-between');
            expect(option.classList).toContain('group/option');
            expect(row('p4').hasAttribute('aria-describedby')).toBe(false);
            expect(row('p4').classList).not.toContain('group/option');
        });

        it('matches the description, the hint and the path when filtering locally', () => {
            setup({ options: [...shelf, ...places] });
            open();
            type('hydraulic');
            expect(drawnValues()).toEqual(['p1']);
            type('ch-110');
            expect(drawnValues()).toEqual(['p3']);
            type('bench 2 /');
            expect(drawnValues()).toEqual(['da']);
        });

        it('groups rows under headings named by role="group"', () => {
            setup({ options: shelf });
            open();
            const group = document.querySelector('[data-slot="search-select-group"]')!;
            expect(group.tagName).toBe('LI');
            expect(group.getAttribute('role')).toBe('group');
            const heading = group.querySelector('[data-slot="search-select-group-heading"]')!;
            expect(group.getAttribute('aria-labelledby')).toBe(heading.id);
            expect(heading.textContent).toBe('Brakes');
            expect(heading.className).toBe(
                'px-2 pt-2 pb-1 text-xs font-semibold text-muted-foreground',
            );
            expect(group.querySelector('ul')!.getAttribute('role')).toBe('none');
            expect(screen.getByRole('group', { name: 'Brakes' })).toBe(group);
        });

        it('orders groups by their first option and keeps ungrouped options in place', () => {
            setup({ options: shelf });
            open();
            expect(
                [...document.querySelectorAll('[data-slot="search-select-group-heading"]')].map(
                    (h) => h.textContent,
                ),
            ).toEqual(['Brakes', 'Drivetrain', 'Wheels']);
            expect(drawnValues()).toEqual(['p1', 'p2', 'p5', 'p3', 'p4', 'p6']);
            expect(row('p4').parentElement?.getAttribute('role')).toBe('listbox');
        });

        it('drops the heading of a group with no match', () => {
            setup({ options: shelf });
            open();
            type('chain');
            expect(
                [...document.querySelectorAll('[data-slot="search-select-group-heading"]')].map(
                    (h) => h.textContent,
                ),
            ).toEqual(['Drivetrain']);
        });

        it('walks grouped rows in drawn order', () => {
            const { onValueChange } = setup({ options: shelf });
            open();
            key('ArrowDown');
            expect(active()).toBe('p1');
            key('ArrowDown');
            expect(active()).toBe('p5');
            key('ArrowDown');
            expect(active()).toBe('p3');
            expect(search().getAttribute('aria-activedescendant')).toBe(
                document.querySelector('[data-active]')!.id,
            );
            key('ArrowUp');
            key('ArrowUp');
            key('ArrowUp');
            expect(active()).toBe('p1');
            key('End');
            expect(active()).toBe('p6');
            key('Enter');
            expect(onValueChange).toHaveBeenLastCalledWith('p6');
        });

        it('starts the highlight on the chosen option in drawn order', () => {
            setup({ options: shelf, value: 'p4' });
            open();
            expect(active()).toBe('p4');
            key('ArrowDown');
            expect(active()).toBe('p6');
        });

        it('indents a tree row by its depth', () => {
            setup({
                options: [
                    ...places,
                    { value: 'neg', label: 'Below', depth: -1 },
                    { value: 'frac', label: 'Between', depth: 1.7 },
                ],
            });
            open();
            expect(row('da').getAttribute('style')).toContain('padding-inline-start: 2.5rem');
            expect(row('w').getAttribute('style')).toContain('padding-inline-start: 0.5rem');
            expect(row('neg').getAttribute('style')).toContain('padding-inline-start: 0.5rem');
            expect(row('frac').getAttribute('style')).toContain('padding-inline-start: 1.5rem');
            expect(row('da').textContent).toBe('Drawer A');
        });

        it('names a tree row by its path', () => {
            setup({ options: places });
            open();
            expect(screen.getByRole('option', { name: 'Workshop / Bench 2 / Drawer A' })).toBe(
                row('da'),
            );
        });

        it('shows matches flat with their path while searching', () => {
            setup({ options: places });
            open();
            type('drawer');
            expect(row('da').textContent).toBe('Workshop / Bench 2 / Drawer A');
            expect(row('da').getAttribute('style') ?? '').not.toContain('padding-inline-start');
        });

        it('keeps a chosen value the options do not hold', () => {
            const { onValueChange } = setup({ value: 99, selectedLabel: 'Former customer' });
            const text = trigger().querySelector('span')!;
            expect(text.textContent).toBe('Former customer');
            expect(text.classList).not.toContain('text-muted-foreground');
            expect(screen.getByLabelText('Clear selection')).toBeTruthy();
            open();
            expect(document.querySelector('[data-active]')).toBeNull();
            expect(onValueChange).not.toHaveBeenCalled();
        });

        it('lets an option that holds the value win over selectedLabel', () => {
            setup({ value: 2, selectedLabel: 'Former customer' });
            expect(trigger().textContent).toBe('Tomas Rivera');
        });

        it('shows the placeholder for a value the options do not hold without selectedLabel', () => {
            setup({ value: 99 });
            const text = trigger().querySelector('span')!;
            expect(text.textContent).toBe('Select…');
            expect(text.classList).toContain('text-muted-foreground');
        });

        it('keeps the literal placeholder whatever the label contract provides', () => {
            render(
                <UiLabelsProvider labels={{ search: 'Suchen' }}>
                    <SearchSelect value={null} options={options} />
                </UiLabelsProvider>,
            );
            expect(trigger().textContent).toBe('Select…');
        });

        it('asks for the first page on open when searchOnOpen and serverFilter', () => {
            const { onSearch } = setup({ serverFilter: true, searchOnOpen: true });
            open();
            expect(onSearch.mock.calls).toEqual([['']]);
        });

        it('does not search on open without serverFilter', () => {
            const { onSearch } = setup({ searchOnOpen: true });
            open();
            expect(onSearch).not.toHaveBeenCalled();
            cleanup();
            const plain = setup({ serverFilter: true });
            open();
            expect(plain.onSearch).not.toHaveBeenCalled();
        });

        it('lets no stale search overtake searchOnOpen after a quick close and reopen', () => {
            vi.useFakeTimers();
            const { onSearch } = setup({ serverFilter: true, searchOnOpen: true });
            open();
            type('ab');
            key('Escape');
            act(() => {
                vi.advanceTimersByTime(100);
            });
            open();
            act(() => {
                vi.advanceTimersByTime(300);
            });
            expect(onSearch.mock.calls).toEqual([[''], ['']]);
        });

        it('shows a tree row without a path flat while searching', () => {
            setup({
                options: [
                    { value: 'w', label: 'Workshop', depth: 0 },
                    { value: 'sk', label: 'Spoke key', depth: 2 },
                ],
            });
            open();
            expect(row('sk').getAttribute('style')).toContain('padding-inline-start: 2.5rem');
            type('spoke');
            expect(row('sk').getAttribute('style') ?? '').not.toContain('padding-inline-start');
        });

        it('accepts a readonly options array', () => {
            const frozen: readonly SearchSelectOption[] = Object.freeze([...options]);
            setup({ value: 1, options: frozen });
            expect(trigger().textContent).toBe('Ines Kowalski');
        });
    });

    describe('a mark, an unavailable value and the trigger hint', () => {
        const statuses: SearchSelectOption[] = [
            { value: 'bench', label: 'On the bench', colour: 'var(--primary)' },
            { value: 'parts', label: 'Waiting for parts', colour: '#d97706' },
            { value: 'ready', label: 'Ready for pick-up' },
        ];
        const optionRow = (value: string): HTMLElement =>
            screen.getByTestId(`search-select-option-${value}`);
        const markIn = (el: Element): HTMLElement | null =>
            el.querySelector<HTMLElement>('[data-slot="search-select-mark"]');

        it('draws a colour dot before the label in the row and in the trigger, hidden', () => {
            setup({ value: 'parts', options: statuses });
            const inTrigger = markIn(trigger())!;
            expect(inTrigger.style.backgroundColor).toBe('rgb(217, 119, 6)');
            expect(inTrigger.getAttribute('aria-hidden')).toBe('true');
            expect([...inTrigger.classList]).toEqual(
                expect.arrayContaining([
                    'size-2.5',
                    'rounded-full',
                    'ring-1',
                    'ring-foreground/15',
                ]),
            );
            expect(inTrigger.nextElementSibling?.textContent).toBe('Waiting for parts');
            open();
            const dot = markIn(optionRow('parts'))!;
            expect(dot.getAttribute('style')).toContain('background-color');
            expect(dot.getAttribute('aria-hidden')).toBe('true');
            expect([...optionRow('parts').classList]).toEqual(
                expect.arrayContaining(['flex', 'items-start', 'gap-[9px]']),
            );
            expect(optionRow('parts').textContent).toBe('Waiting for parts');
            expect(markIn(optionRow('ready'))).toBeNull();
            expect(optionRow('ready').classList).not.toContain('gap-[9px]');
        });

        it('draws renderMark for the rows and the trigger, and it wins', () => {
            const places: string[] = [];
            setup({
                value: 'parts',
                options: statuses,
                renderMark: (option, place) => {
                    places.push(`${option.value}:${place}`);
                    return option.value === 'ready' ? null : (
                        <svg data-testid={`glyph-${option.value}`} />
                    );
                },
            });
            const inTrigger = markIn(trigger())!;
            expect(inTrigger.querySelector('[data-testid="glyph-parts"]')).not.toBeNull();
            expect(inTrigger.getAttribute('style')).toBeNull();
            expect([...inTrigger.classList]).toEqual(
                expect.arrayContaining(['shrink-0', 'text-muted-foreground']),
            );
            expect(places).toContain('parts:trigger');
            open();
            expect(places).toContain('bench:row');
            const marks = optionRow('parts').querySelectorAll('[data-slot="search-select-mark"]');
            expect(marks).toHaveLength(1);
            expect(marks[0]!.getAttribute('aria-hidden')).toBe('true');
            expect(marks[0]!.getAttribute('style')).toBeNull();
            expect([...marks[0]!.classList]).toEqual(
                expect.arrayContaining([
                    'text-muted-foreground',
                    'group-hover/option:text-foreground',
                    'group-aria-selected/option:text-foreground',
                    'group-data-active/option:text-accent-foreground',
                ]),
            );
            expect(markIn(optionRow('ready'))).toBeNull();
        });

        it('marks a kept value as unavailable, in italic with a neutral tag before the clear button', () => {
            setup({
                value: 'jonas',
                selectedLabel: 'Jonas Brandt',
                selectedUnavailable: true,
            });
            const value = trigger().querySelector('span')!;
            expect(value.textContent).toBe('Jonas Brandt');
            expect([...value.classList]).toEqual(expect.arrayContaining(['italic', 'truncate']));
            expect(value.classList).not.toContain('pr-6');
            const tag = trigger().querySelector('[data-slot="search-select-unavailable"]')!;
            expect(tag.textContent).toBe('Unavailable');
            expect([...tag.classList]).toEqual(
                expect.arrayContaining(['bg-muted', 'text-foreground', 'shrink-0', 'me-6']),
            );
            expect(tag.classList).not.toContain('truncate');
            expect(trigger().textContent).toBe('Jonas BrandtUnavailable');
        });

        it('names the tag from unavailableLabel or the contract, and leaves a held value alone', () => {
            const own = setup({
                value: 'jonas',
                selectedLabel: 'Jonas Brandt',
                selectedUnavailable: true,
                unavailableLabel: 'Left the workshop',
            });
            expect(
                own.container.querySelector('[data-slot="search-select-unavailable"]')!.textContent,
            ).toBe('Left the workshop');
            cleanup();
            const german = render(
                <UiLabelsProvider labels={{ selectUnavailable: 'Nicht verfügbar' }}>
                    <SearchSelect
                        value="jonas"
                        options={options}
                        selectedLabel="Jonas Brandt"
                        selectedUnavailable
                    />
                </UiLabelsProvider>,
            );
            expect(
                german.container.querySelector('[data-slot="search-select-unavailable"]')!
                    .textContent,
            ).toBe('Nicht verfügbar');
            cleanup();
            const held = setup({ value: 2, selectedUnavailable: true });
            expect(
                held.container.querySelector('[data-slot="search-select-unavailable"]'),
            ).toBeNull();
            expect(trigger().querySelector('span')!.classList).not.toContain('italic');
        });

        it('switches the description and the hint to --foreground on a hovered row', () => {
            setup({
                options: [
                    { value: 'p', label: 'Disc rotor', description: 'Six-bolt', hint: 'DR-160' },
                ],
            });
            open();
            for (const slot of ['search-select-description', 'search-select-hint']) {
                expect(document.querySelector(`[data-slot="${slot}"]`)!.classList).toContain(
                    'group-hover/option:text-foreground',
                );
            }
            expect(optionRow('p').classList).toContain('group/option');
        });

        it("draws a match's ancestors in the description's ink and its last segment in the row's", () => {
            setup({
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
            open();
            type('drawer');
            const ancestors = optionRow('db').querySelector('[data-slot="search-select-path"]')!;
            expect(ancestors.textContent).toBe('Workshop / Bench 2 / ');
            expect([...ancestors.classList]).toEqual(
                expect.arrayContaining([
                    'text-muted-foreground',
                    'group-hover/option:text-foreground',
                    'group-aria-selected/option:text-foreground',
                    'group-data-active/option:text-accent-foreground',
                ]),
            );
            expect(optionRow('db').classList).toContain('group/option');
            expect(optionRow('db').textContent).toBe('Workshop / Bench 2 / Drawer B');
            expect(optionRow('db').getAttribute('aria-label')).toBe(
                'Workshop / Bench 2 / Drawer B',
            );
            expect(optionRow('sr').querySelector('[data-slot="search-select-path"]')).toBeNull();
            expect(optionRow('sr').textContent).toBe('Drawer room');
        });

        it('stops the indent at four steps and starts a deeper row with a hidden marker', () => {
            const deep = 'Workshop / Bench 2 / Drawer A / Box / Tray / Bag';
            setup({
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
            open();
            expect(optionRow('d6').getAttribute('style')).toContain('padding-inline-start: 4.5rem');
            expect(optionRow('d4').getAttribute('style')).toContain('padding-inline-start: 4.5rem');
            const marker = optionRow('d6').querySelector('[data-slot="search-select-deeper"]')!;
            expect(marker.getAttribute('aria-hidden')).toBe('true');
            expect(marker.textContent).toBe('… / ');
            expect(marker.classList).toContain('text-muted-foreground');
            expect(optionRow('d6').getAttribute('aria-label')).toBe(deep);
            expect(optionRow('d4').querySelector('[data-slot="search-select-deeper"]')).toBeNull();
            type('bag');
            expect(optionRow('d6').querySelector('[data-slot="search-select-deeper"]')).toBeNull();
        });

        it("describes a row by hintLabel in the hint's place, while the row shows the hint", () => {
            setup({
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
            open();
            const row = screen.getByRole('option');
            expect(row.querySelector('[data-slot="search-select-hint"]')!.textContent).toBe(
                'UTC+01:00',
            );
            const described = row
                .getAttribute('aria-describedby')!
                .split(' ')
                .map((id) => document.getElementById(id)!.textContent!.trim());
            expect(described).toEqual(['Central European Time', 'currently UTC+01:00']);
        });

        it("draws the chosen option's hint in the trigger with hintInTrigger, before the clear button", () => {
            const zones: SearchSelectOption[] = [
                { value: 'b', label: 'Berlin', hint: 'UTC+01:00' },
            ];
            const on = setup({ value: 'b', options: zones, hintInTrigger: true });
            const hint = trigger().querySelector('[data-slot="search-select-trigger-hint"]')!;
            expect(hint.textContent).toBe('UTC+01:00');
            expect([...hint.classList]).toEqual(
                expect.arrayContaining([
                    'shrink-0',
                    'text-[11px]',
                    'text-muted-foreground',
                    'tabular-nums',
                    'me-6',
                ]),
            );
            expect(trigger().querySelector('span')!.classList).not.toContain('pr-6');
            on.unmount();
            const off = setup({ value: 'b', options: zones });
            expect(
                off.container.querySelector('[data-slot="search-select-trigger-hint"]'),
            ).toBeNull();
            off.unmount();
            const empty = setup({ value: null, options: zones, hintInTrigger: true });
            expect(
                empty.container.querySelector('[data-slot="search-select-trigger-hint"]'),
            ).toBeNull();
        });

        it("keeps a consumer's ref: an object, a function, and one that returns a cleanup", () => {
            const object = createRef<HTMLButtonElement>();
            const fn = vi.fn();
            const view = setup({ ref: object });
            expect(object.current).toBe(trigger());
            view.unmount();
            expect(object.current).toBeNull();
            const second = setup({ ref: fn });
            expect(fn).toHaveBeenLastCalledWith(trigger());
            second.unmount();
            expect(fn).toHaveBeenLastCalledWith(null);
            const cleanupFn = vi.fn();
            const withCleanup = vi.fn(() => cleanupFn);
            const third = setup({ ref: withCleanup });
            expect(withCleanup).toHaveBeenCalledWith(trigger());
            third.unmount();
            expect(cleanupFn).toHaveBeenCalledTimes(1);
            expect(withCleanup).not.toHaveBeenCalledWith(null);
        });
    });

    describe('a held key and a composition', () => {
        it('chooses and moves nothing while an input method composes', () => {
            const { onValueChange } = setup();
            open();
            key('ArrowDown');
            fireEvent.keyDown(search(), { key: 'ArrowDown', isComposing: true });
            fireEvent.keyDown(search(), { key: 'ArrowDown', keyCode: 229 });
            expect(document.querySelector('[data-active]')!.textContent).toBe('Ines Kowalski');
            fireEvent.keyDown(search(), { key: 'Enter', isComposing: true });
            fireEvent.keyDown(search(), { key: 'Enter', keyCode: 229 });
            fireEvent.keyDown(search(), { key: 'Escape', isComposing: true });
            expect(onValueChange).not.toHaveBeenCalled();
            expect(hasSearch()).toBe(true);
        });

        it('closes on the first Escape only, and swallows the ones a held key repeats', () => {
            setup();
            open();
            const repeated = new KeyboardEvent('keydown', {
                key: 'Escape',
                repeat: true,
                bubbles: true,
                cancelable: true,
            });
            act(() => {
                search().dispatchEvent(repeated);
            });
            expect(repeated.defaultPrevented).toBe(true);
            expect(hasSearch()).toBe(true);
            key('Escape');
            expect(hasSearch()).toBe(false);
        });

        it('does not open again from an arrow key a held key repeats', () => {
            setup();
            fireEvent.keyDown(trigger(), { key: 'ArrowDown', repeat: true });
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
        });
    });

    describe('the fix wave', () => {
        it('calls renderMark once per row and render', () => {
            const calls: string[] = [];
            setup({
                renderMark: (o, place) => {
                    calls.push(`${o.value}:${place}`);
                    return <svg />;
                },
            });
            open();
            calls.length = 0;
            fireEvent.mouseMove(option(2));
            const rows = screen.getAllByRole('option').length;
            expect(calls.filter((c) => c.endsWith(':row'))).toHaveLength(rows);
        });

        it('reports the list opening and closing once each', () => {
            const onOpenChange = vi.fn();
            setup({ onOpenChange });
            open();
            key('Escape');
            expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
        });

        it('sends nothing when it is unmounted while open', () => {
            const onOpenChange = vi.fn();
            const { unmount } = setup({ onOpenChange });
            open();
            unmount();
            expect(onOpenChange.mock.calls).toEqual([[true]]);
        });
    });
});

describe('SearchSelect search without accents', () => {
    // A customer of the demo workshop whose name is written with an umlaut.
    const customers = [
        { value: 1, label: 'Jana Müller' },
        { value: 2, label: 'Tomas Rivera' },
    ];

    it('lists the accented option for a plain term and offers no create row for its spelling', () => {
        setup({ creatable: true, options: customers });
        open();
        type('jana muller');
        const rows = screen.queryAllByTestId(/^search-select-option-/);
        expect(rows).toHaveLength(1);
        expect(rows[0]!.textContent).toContain('Jana Müller');
        // The existence check folds as the search does, so the plain spelling names the option.
        expect(screen.queryByTestId('search-select-create')).toBeNull();
    });

    it('still offers the plain spelling with hideCreateOnExactMatch off', () => {
        setup({ creatable: true, options: customers, hideCreateOnExactMatch: false });
        open();
        type('jana muller');
        expect(screen.getByTestId('search-select-create').textContent).toContain('jana muller');
    });
});

describe('SearchSelect size', () => {
    const geometry = (props: Partial<Props> = {}) => {
        const { container } = render(
            <SearchSelect value={1} options={options} clearable {...props} />,
        );
        const clear = container.querySelector<HTMLElement>('[data-slot="search-select-clear"]')!;
        const button = trigger();
        return {
            trigger: button,
            label: button.querySelector('span')!,
            chevron: button.querySelector('span:last-child > svg')!,
            clear,
            clearGlyph: clear.querySelector('svg')!,
        };
    };
    const classes = (element: Element): string[] => Array.from(element.classList);

    it('keeps the default trigger and writes no data-size when no size is given', () => {
        const parts = geometry();
        expect(parts.trigger.getAttribute('data-size')).toBeNull();
        expect(classes(parts.trigger)).toEqual(
            expect.arrayContaining(['h-8', 'gap-1.5', 'rounded-lg', 'px-2.5', 'py-1']),
        );
        expect(classes(parts.label)).toContain('pr-6');
        expect(classes(parts.chevron)).toContain('size-4');
        expect(classes(parts.clear)).toContain('right-8');
        expect(classes(parts.clearGlyph)).toContain('size-4');
    });

    it('draws the same markup for size="default" as for no size', () => {
        const plain = render(<SearchSelect value={1} options={options} clearable />).container
            .innerHTML;
        cleanup();
        const given = render(<SearchSelect value={1} options={options} clearable size="default" />)
            .container.innerHTML;
        expect(given).toBe(plain);
    });

    it('draws the compact trigger for size="sm": 28px, the sm corner, 14px glyphs', () => {
        const parts = geometry({ size: 'sm' });
        expect(parts.trigger.getAttribute('data-size')).toBe('sm');
        const drawn = classes(parts.trigger);
        expect(drawn).toEqual(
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
            expect(drawn).not.toContain(replaced);
        }
        expect(classes(parts.label)).toContain('pr-5');
        expect(classes(parts.label)).not.toContain('pr-6');
        expect(classes(parts.chevron)).toContain('size-3.5');
        expect(classes(parts.chevron)).not.toContain('size-4');
        expect(classes(parts.clear)).toContain('right-[26px]');
        expect(classes(parts.clear)).not.toContain('right-8');
        expect(classes(parts.clearGlyph)).toContain('size-3.5');
        expect(classes(parts.clearGlyph)).not.toContain('size-4');
    });

    it("shrinks a mark's package icon to 14px at sm, its size-4 included", () => {
        render(
            <SearchSelect
                value={1}
                options={options}
                size="sm"
                renderMark={() => <ChevronDownIcon />}
            />,
        );
        // An arbitrary variant with a descendant step outranks the icon's own `size-4` class.
        expect(classes(trigger())).toContain('[&_[data-slot=search-select-mark]_svg]:size-3.5');
        const glyph = trigger().querySelector('[data-slot="search-select-mark"] > svg')!;
        expect(classes(glyph)).toContain('size-4');
        cleanup();
        render(<SearchSelect value={1} options={options} renderMark={() => <ChevronDownIcon />} />);
        expect(classes(trigger())).not.toContain('[&_[data-slot=search-select-mark]_svg]:size-3.5');
    });

    it('keeps the clear room after a trailing hint at the sm size', () => {
        const { container } = render(
            <SearchSelect
                value={1}
                options={[{ value: 1, label: 'Ines Kowalski', hint: '12' }]}
                clearable
                hintInTrigger
                size="sm"
            />,
        );
        const hint = container.querySelector('[data-slot="search-select-trigger-hint"]')!;
        expect(classes(hint)).toContain('me-5');
        expect(classes(hint)).not.toContain('me-6');
    });
});
