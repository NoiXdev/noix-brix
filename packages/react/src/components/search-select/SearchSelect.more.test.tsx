import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchSelect } from './SearchSelect';

const options = [
    { value: 1, label: 'Brake pads, resin' },
    { value: 2, label: 'Brake pads, sintered' },
    { value: 3, label: 'Brake cable, inner' },
];
const MORE = 'More match than are listed. Type on to narrow the search.';

type Props = React.ComponentProps<typeof SearchSelect>;
let given: Partial<Props> = {};
let view: ReturnType<typeof render>;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const search = () => screen.getByTestId<HTMLInputElement>('search-select-search');
const box = () => screen.getByRole('listbox');
const more = () => document.querySelector('[data-slot="search-select-more"]');
const live = () => document.querySelector('[role="status"]');
const active = () => {
    const id = search().getAttribute('aria-activedescendant');
    return id === null ? undefined : document.getElementById(id)?.textContent?.trim();
};
const key = (name: string) => fireEvent.keyDown(search(), { key: name });

const element = () => <SearchSelect value={null} options={options} serverFilter {...given} />;
function open(props: Partial<Props> = {}) {
    given = props;
    view = render(element());
    fireEvent.click(screen.getByTestId('search-select-trigger'));
}
function set(props: Partial<Props>) {
    given = { ...given, ...props };
    view.rerender(element());
}
const rest = () => act(() => void vi.advanceTimersByTime(500));
const typeText = (text: string) => fireEvent.change(search(), { target: { value: text } });

describe('SearchSelect moreText', () => {
    it('draws nothing without it, and the listbox stays the one scrolling list', () => {
        open();
        expect(box().tagName).toBe('UL');
        expect(more()).toBeNull();
        expect(live()).toBeNull();
    });

    it('draws the line under the options and above the actions, inside one listbox', () => {
        const onSelect = vi.fn();
        open({ moreText: MORE, actions: [{ id: 'new', label: 'New part…', onSelect }] });
        const [list, line, actions] = Array.from(box().children) as HTMLElement[];
        expect(list!.getAttribute('role')).toBe('presentation');
        expect(list!.className).toContain('overflow-auto');
        expect(list!.querySelectorAll('[role="option"]')).toHaveLength(3);
        expect(line!.dataset.slot).toBe('search-select-more');
        expect(line!.textContent).toBe(MORE);
        // No option, and nothing a listbox may not hold.
        expect(line!.getAttribute('role')).toBeNull();
        expect(line!.getAttribute('aria-hidden')).toBe('true');
        expect(line!.className.split(' ')).toEqual(
            expect.arrayContaining(['border-t', 'text-xs', 'text-muted-foreground']),
        );
        expect(actions!.getAttribute('role')).toBe('presentation');
        expect(actions!.querySelectorAll('[role="option"]')).toHaveLength(1);
        expect(box().querySelector('[data-slot="search-select-action-rule"]')).toBeNull();
        expect(box().id).toBe(search().getAttribute('aria-controls'));
    });

    it('is passed by the arrow keys and never chosen', () => {
        const onSelect = vi.fn();
        open({ moreText: MORE, actions: [{ id: 'new', label: 'New part…', onSelect }] });
        key('End');
        expect(active()).toBe('New part…');
        key('ArrowUp');
        expect(active()).toBe('Brake cable, inner');
        key('ArrowDown');
        key('Enter');
        expect(onSelect).toHaveBeenCalledTimes(1);
    });

    it('is not drawn while loading, with nothing listed, or over a create row alone', () => {
        open({ moreText: MORE, loading: true });
        expect(more()).toBeNull();
        set({ loading: false });
        expect(more()).not.toBeNull();
        set({ options: [] });
        expect(more()).toBeNull();
        set({ creatable: true });
        typeText('Brake lever');
        expect(more()).toBeNull();
        // With an option above it, the create row ends the scrolling list and the line follows.
        set({ options });
        const [list, line] = Array.from(box().children) as HTMLElement[];
        expect(list!.lastElementChild!.getAttribute('data-testid')).toBe('search-select-create');
        expect(line!.dataset.slot).toBe('search-select-more');
    });

    it('says the count and the line once per answer, not on a keystroke', () => {
        open({ moreText: MORE });
        expect(live()!.textContent).toBe('');
        rest();
        expect(live()!.textContent).toBe(`Results: 3. ${MORE}`);

        // Typing asks for a new answer; until it is there nothing is said again.
        const said = live()!.firstChild;
        typeText('b');
        rest();
        expect(live()!.firstChild).toBe(said);
        expect(live()!.textContent).toBe(`Results: 3. ${MORE}`);

        // The same options in a new array are no new answer.
        set({ options: options.map((option) => ({ ...option })) });
        expect(live()!.textContent).toBe(`Results: 3. ${MORE}`);

        // Other options of the same number are: the region empties and speaks again.
        set({ options: options.map((option) => ({ ...option, value: option.value + 10 })) });
        expect(live()!.textContent).toBe('');
        rest();
        expect(live()!.textContent).toBe(`Results: 3. ${MORE}`);

        set({ options: options.slice(0, 1), moreText: undefined });
        expect(live()).toBeNull();
    });

    it('waits for the typing to rest when the list filters itself', () => {
        open({ moreText: MORE, serverFilter: false });
        typeText('b');
        typeText('brake p');
        vi.advanceTimersByTime(499);
        typeText('brake pads, r');
        vi.advanceTimersByTime(499);
        expect(live()!.textContent).toBe('');
        rest();
        expect(live()!.textContent).toBe(`Results: 1. ${MORE}`);
    });

    it('keeps the highlight on its option when the line comes and goes', () => {
        open();
        key('ArrowDown');
        key('ArrowDown');
        set({ moreText: MORE });
        expect(active()).toBe('Brake pads, sintered');
        set({ moreText: undefined });
        expect(active()).toBe('Brake pads, sintered');
    });
});
