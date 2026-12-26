import { createRef, useState, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { Combobox } from './Combobox';
import type { ComboboxProps } from './Combobox';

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
    { id: 1, label: 'Ines Kowalski' },
    { id: 2, label: 'Tomas Rivera' },
    { id: 3, label: 'Priya Nair' },
];

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const input = (): HTMLInputElement => screen.getByRole<HTMLInputElement>('combobox');
const key = (name: string): boolean => fireEvent.keyDown(input(), { key: name });
const option = (id: number): HTMLElement => screen.getByTestId(`combobox-option-${id}`);
const bordered = (): HTMLElement => input().parentElement!;

/** A parent that takes every choice, the way a form does. */
function Host(props: Partial<ComboboxProps>) {
    const [value, setValue] = useState<number | null>(null);
    return <Combobox value={value} onValueChange={setValue} options={options} {...props} />;
}

describe('Combobox', () => {
    it('reports search on typing (debounced) and selects an option', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        const onValueChange = vi.fn();
        render(
            <Combobox
                value={null}
                options={options}
                label="Assigned to"
                onSearch={onSearch}
                onValueChange={onValueChange}
            />,
        );
        fireEvent.change(input(), { target: { value: 'Ines' } });
        expect(onSearch).not.toHaveBeenCalled();
        act(() => {
            vi.advanceTimersByTime(300);
        });
        expect(onSearch).toHaveBeenCalledTimes(1);
        expect(onSearch).toHaveBeenLastCalledWith('Ines');

        fireEvent.click(option(1));
        expect(onValueChange).toHaveBeenLastCalledWith(1);
    });

    it('shows the selected label when a value is set', () => {
        render(<Combobox value={2} options={options} />);
        expect(input().value).toBe('Tomas Rivera');
    });

    it('shows the clear button when a value is set and not disabled', () => {
        render(<Combobox value={2} options={options} />);
        expect(screen.queryByLabelText('Clear selection')).not.toBeNull();
    });

    it('does not open the dropdown on focus, click or a key when disabled', () => {
        render(<Combobox value={null} options={options} disabled />);

        expect(input().disabled).toBe(true);
        fireEvent.focus(input());
        fireEvent.click(input());
        key('ArrowDown');

        expect(screen.queryByTestId('combobox-option-1')).toBeNull();
        expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('does not show the clear button when disabled, even with a value selected', () => {
        render(<Combobox value={2} options={options} disabled />);

        expect(input().value).toBe('Tomas Rivera');
        expect(screen.queryByLabelText('Clear selection')).toBeNull();
    });

    describe('with the keyboard', () => {
        it('moves through the options with the keyboard and chooses with Enter', () => {
            const onValueChange = vi.fn();
            render(<Combobox value={null} options={options} onValueChange={onValueChange} />);
            key('ArrowDown');
            key('Enter');
            expect(onValueChange).toHaveBeenCalledTimes(1);
            expect(onValueChange).toHaveBeenCalledWith(1);
        });

        it('opens on ArrowDown and puts the highlight on the first option', () => {
            render(<Combobox value={null} options={options} />);
            expect(input().getAttribute('aria-expanded')).toBe('false');

            key('ArrowDown');

            expect(input().getAttribute('aria-expanded')).toBe('true');
            expect(input().getAttribute('aria-activedescendant')).toBe(option(1).id);
            expect(option(1).hasAttribute('data-active')).toBe(true);
            // The wash behind it is too faint to say where the keyboard is on its own.
            expect(option(1).classList.contains('ring-ring')).toBe(true);
            expect(option(2).classList.contains('ring-ring')).toBe(false);
            expect(option(2).hasAttribute('data-active')).toBe(false);
        });

        it('moves down and up, and stops at either end', () => {
            const onValueChange = vi.fn();
            render(<Combobox value={null} options={options} onValueChange={onValueChange} />);

            // Four presses over three rows: the fourth stays on the last row.
            key('ArrowDown');
            key('ArrowDown');
            key('ArrowDown');
            key('ArrowDown');
            expect(input().getAttribute('aria-activedescendant')).toBe(option(3).id);
            key('Enter');
            expect(onValueChange).toHaveBeenLastCalledWith(3);

            // Reopened on the last row (the parent keeps the value null, so it starts at the
            // first); three presses up from the third row stop on the first.
            key('ArrowDown');
            key('ArrowDown');
            key('ArrowDown');
            key('ArrowUp');
            key('ArrowUp');
            key('ArrowUp');
            key('ArrowUp');
            expect(input().getAttribute('aria-activedescendant')).toBe(option(1).id);
            key('Enter');
            expect(onValueChange).toHaveBeenLastCalledWith(1);
        });

        it('goes to the last row on ArrowUp with nothing highlighted, open or closed', () => {
            render(<Combobox value={null} options={options} />);

            // Closed: ArrowUp opens on the last row.
            key('ArrowUp');
            expect(input().getAttribute('aria-expanded')).toBe('true');
            expect(input().getAttribute('aria-activedescendant')).toBe(option(3).id);

            // Open with the highlight dropped by typing: the same.
            fireEvent.change(input(), { target: { value: 'a' } });
            expect(input().getAttribute('aria-activedescendant')).toBeNull();
            key('ArrowUp');
            expect(input().getAttribute('aria-activedescendant')).toBe(option(3).id);
        });

        // A scroll under a stationary cursor dispatches mouseenter on the row that slides under it but
        // no mousemove, so a mouseenter handler would pull the highlight away from the keyboard on
        // every arrow press; the row must listen to mousemove only.
        it('moves the highlight on a mouse move over a row, not on a mouseenter', () => {
            render(<Combobox value={null} options={options} />);
            key('ArrowDown');
            expect(input().getAttribute('aria-activedescendant')).toBe(option(1).id);

            fireEvent.mouseEnter(option(3));
            fireEvent.pointerOver(option(3));
            fireEvent.mouseOver(option(3));
            expect(input().getAttribute('aria-activedescendant')).toBe(option(1).id);

            fireEvent.mouseMove(option(3));
            expect(input().getAttribute('aria-activedescendant')).toBe(option(3).id);
            expect(option(3).hasAttribute('data-active')).toBe(true);
            expect(option(1).hasAttribute('data-active')).toBe(false);
        });

        it('jumps to the first and last option with Home and End', () => {
            const onValueChange = vi.fn();
            render(<Combobox value={null} options={options} onValueChange={onValueChange} />);

            key('ArrowDown');
            key('End');
            key('Enter');
            expect(onValueChange).toHaveBeenLastCalledWith(3);

            key('ArrowDown');
            key('Home');
            key('Enter');
            expect(onValueChange).toHaveBeenLastCalledWith(1);
        });

        it('leaves Home and End to the text field while the list is closed', () => {
            render(<Combobox value={null} options={options} />);

            expect(key('Home')).toBe(true);
            expect(key('End')).toBe(true);
            expect(input().getAttribute('aria-expanded')).toBe('false');
        });

        it('closes after choosing and keeps focus on the input', () => {
            render(<Host />);
            input().focus();

            key('ArrowDown');
            key('Enter');

            expect(input().getAttribute('aria-expanded')).toBe('false');
            expect(screen.queryByRole('listbox')).toBeNull();
            expect(document.activeElement).toBe(input());
            expect(input().value).toBe('Ines Kowalski');
        });

        it('chooses nothing on Enter while no option is highlighted, and keeps Enter from submitting', () => {
            const onValueChange = vi.fn();
            const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
            render(
                <form onSubmit={onSubmit}>
                    <Combobox value={null} options={options} onValueChange={onValueChange} />
                </form>,
            );

            // Closed: Enter is the browser's.
            expect(key('Enter')).toBe(true);

            fireEvent.change(input(), { target: { value: 'Pri' } });
            // Open: the list owns Enter, whether or not a row is highlighted.
            expect(key('Enter')).toBe(false);
            expect(onValueChange).not.toHaveBeenCalled();
        });

        it('closes on Escape without choosing, and opens again on ArrowDown', () => {
            const onValueChange = vi.fn();
            render(<Combobox value={null} options={options} onValueChange={onValueChange} />);

            key('ArrowDown');
            key('Escape');
            expect(input().getAttribute('aria-expanded')).toBe('false');
            expect(onValueChange).not.toHaveBeenCalled();

            key('ArrowDown');
            expect(input().getAttribute('aria-expanded')).toBe('true');
        });

        it('shows the chosen label again once Escape closes it over a typed term', () => {
            render(<Combobox value={2} options={options} />);
            fireEvent.change(input(), { target: { value: 'Tomas Riveraq' } });
            expect(input().value).toBe('q');

            key('Escape');

            expect(input().value).toBe('Tomas Rivera');
        });

        it('closes when focus leaves it, so a Tab does not leave the list hanging open', () => {
            render(<Combobox value={null} options={options} />);
            key('ArrowDown');
            expect(input().getAttribute('aria-expanded')).toBe('true');

            fireEvent.focusOut(input(), { relatedTarget: document.body });

            expect(input().getAttribute('aria-expanded')).toBe('false');
        });

        it('stays open when focus moves to its own clear button', () => {
            render(<Combobox value={2} options={options} />);
            key('ArrowDown');

            fireEvent.focusOut(input(), {
                relatedTarget: screen.getByLabelText('Clear selection'),
            });

            expect(input().getAttribute('aria-expanded')).toBe('true');
        });

        // A pointer click is a press and then a click with a click count; a bare click with no
        // count is a keyboard activation.
        it('closes on a click outside, and not on one inside', () => {
            render(
                <div>
                    <Combobox value={null} options={options} />
                    <button type="button">elsewhere</button>
                </div>,
            );
            key('ArrowDown');

            // The list is inside; its own click chooses and closes, so the field is clicked.
            fireEvent.pointerDown(input());
            fireEvent.click(input(), { detail: 1 });
            expect(input().getAttribute('aria-expanded')).toBe('true');

            fireEvent.pointerDown(screen.getByText('elsewhere'));
            expect(input().getAttribute('aria-expanded')).toBe('true');
            fireEvent.click(screen.getByText('elsewhere'), { detail: 1 });
            expect(input().getAttribute('aria-expanded')).toBe('false');
            expect(screen.queryByRole('listbox')).toBeNull();
        });

        it('opens on focus and on click, and keeps a mousedown on the list from moving focus', () => {
            render(<Combobox value={null} options={options} />);

            fireEvent.focus(input());
            expect(input().getAttribute('aria-expanded')).toBe('true');
            key('Escape');
            expect(input().getAttribute('aria-expanded')).toBe('false');
            fireEvent.click(input());
            expect(input().getAttribute('aria-expanded')).toBe('true');

            // preventDefault on mousedown is what keeps focus where it is: fireEvent returns false.
            expect(fireEvent.mouseDown(screen.getByRole('listbox'))).toBe(false);
        });

        it('starts the highlight on the chosen option when opened over a value', () => {
            render(<Combobox value={2} options={options} />);

            key('ArrowDown');

            expect(input().getAttribute('aria-activedescendant')).toBe(option(2).id);
        });

        it('can be reopened and changed while a value is set, without clearing it first', () => {
            const onValueChange = vi.fn();
            render(<Combobox value={1} options={options} onValueChange={onValueChange} />);

            key('ArrowDown');
            key('ArrowDown');
            key('Enter');

            expect(onValueChange).toHaveBeenLastCalledWith(2);
        });

        it('replaces the chosen label with what is typed, rather than extending it', () => {
            vi.useFakeTimers();
            const onSearch = vi.fn();
            render(<Combobox value={2} options={options} onSearch={onSearch} />);
            expect(input().value).toBe('Tomas Rivera');

            // Closed over a value, the browser puts the typed letter after the label.
            fireEvent.change(input(), { target: { value: 'Tomas Riveraq' } });
            act(() => {
                vi.advanceTimersByTime(300);
            });

            expect(onSearch).toHaveBeenLastCalledWith('q');
            expect(input().value).toBe('q');
            expect(input().getAttribute('aria-expanded')).toBe('true');
        });

        it('shows what is typed while open, and the chosen label as the placeholder', () => {
            render(<Combobox value={2} options={options} />);

            fireEvent.change(input(), { target: { value: 'Pri' } });

            expect(input().value).toBe('Pri');
            expect(input().placeholder).toBe('Tomas Rivera');
        });

        it('keeps the highlight on the same entry when new results arrive, and drops it if gone', () => {
            const { rerender } = render(<Combobox value={null} options={options} />);
            key('ArrowDown');
            key('ArrowDown');
            expect(input().getAttribute('aria-activedescendant')).toBe(option(2).id);

            rerender(<Combobox value={null} options={[options[2]!, options[1]!]} />);
            expect(input().getAttribute('aria-activedescendant')).toBe(option(2).id);

            rerender(<Combobox value={null} options={[options[0]!]} />);
            expect(input().getAttribute('aria-activedescendant')).toBeNull();
        });

        it('keeps the highlight when the list is handed over again with the same entries', () => {
            const { rerender } = render(<Combobox value={null} options={[...options]} />);
            key('ArrowDown');
            key('ArrowDown');

            rerender(<Combobox value={null} options={[...options]} />);

            expect(input().getAttribute('aria-activedescendant')).toBe(option(2).id);
        });

        it('returns focus to the input after the selection is cleared', () => {
            const onValueChange = vi.fn();
            render(<Combobox value={2} options={options} onValueChange={onValueChange} />);

            fireEvent.click(screen.getByLabelText('Clear selection'));

            expect(onValueChange).toHaveBeenLastCalledWith(null);
            expect(document.activeElement).toBe(input());
        });

        it('lets a consumer handler run beside its own', () => {
            const onKeyDown = vi.fn();
            const onFocus = vi.fn();
            const onChange = vi.fn();
            render(
                <Combobox
                    value={null}
                    options={options}
                    onKeyDown={onKeyDown}
                    onFocus={onFocus}
                    onChange={onChange}
                />,
            );

            fireEvent.focus(input());
            key('ArrowDown');
            fireEvent.change(input(), { target: { value: 'x' } });

            expect(onFocus).toHaveBeenCalledTimes(1);
            expect(onKeyDown).toHaveBeenCalledTimes(1);
            expect(onChange).toHaveBeenCalledTimes(1);
            expect(input().getAttribute('aria-expanded')).toBe('true');
        });
    });

    describe('the rows of the list', () => {
        it('draws the loading row in place of the options', () => {
            render(<Combobox value={null} options={options} loading />);
            fireEvent.focus(input());

            expect(screen.getByRole('listbox').textContent).toBe('Loading…');
            expect(screen.queryAllByRole('option')).toHaveLength(0);
        });

        it('draws the empty row when there is nothing to show', () => {
            render(<Combobox value={null} options={[]} />);
            fireEvent.focus(input());

            expect(screen.getByRole('listbox').textContent).toBe('No matches');
        });

        it('lets emptyText replace the empty row', () => {
            render(<Combobox value={null} options={[]} emptyText="Nobody on the bench" />);
            fireEvent.focus(input());

            expect(screen.getByRole('listbox').textContent).toBe('Nobody on the bench');
        });

        it('has no highlight to move in an empty list', () => {
            render(<Combobox value={null} options={[]} />);

            key('ArrowDown');
            key('End');
            key('ArrowUp');

            expect(input().getAttribute('aria-expanded')).toBe('true');
            expect(input().getAttribute('aria-activedescendant')).toBeNull();
        });

        it('weights the chosen row and gives the highlighted one its ring', () => {
            render(<Combobox value={3} options={options} />);
            key('ArrowDown');
            // Opened over a value, the highlight starts on it, and the highlight's wash wins.
            expect(option(3).classList.contains('ring-inset')).toBe(true);
            fireEvent.mouseMove(option(1));

            expect(option(3).classList.contains('bg-muted')).toBe(true);
            expect(option(3).classList.contains('font-semibold')).toBe(true);
            expect(option(3).classList.contains('ring-inset')).toBe(false);
            expect(option(1).classList.contains('ring-inset')).toBe(true);
            expect(option(1).classList.contains('bg-muted')).toBe(false);
        });
    });

    describe('for a screen reader', () => {
        it('is a combobox over a listbox of options', () => {
            render(<Combobox value={null} options={options} />);
            // The list is gated, so naming it while it is closed is a dangling IDREF.
            expect(input().getAttribute('aria-controls')).toBeNull();

            key('ArrowDown');

            const listbox = screen.getByRole('listbox');
            expect(input().getAttribute('aria-controls')).toBe(listbox.id);
            expect(input().getAttribute('aria-autocomplete')).toBe('list');
            expect(input().getAttribute('autocomplete')).toBe('off');
            expect(input().type).toBe('text');
            expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(
                options.map((o) => o.label),
            );
        });

        it('keeps its scrolling list out of the tab order, so Tab leaves the control', () => {
            render(<Combobox value={null} options={options} />);
            key('ArrowDown');

            expect(screen.getByRole('listbox').getAttribute('tabindex')).toBe('-1');
        });

        it('marks the chosen option as selected and only that one', () => {
            render(<Combobox value={3} options={options} />);
            key('ArrowDown');

            expect(
                screen
                    .getAllByRole('option')
                    .filter((o) => o.getAttribute('aria-selected') === 'true')
                    .map((o) => o.textContent),
            ).toEqual(['Priya Nair']);
            expect(option(1).getAttribute('aria-selected')).toBe('false');
        });

        it("gives every row an id of its own, built from the list id and the row's place", () => {
            render(<Combobox value={null} options={options} />);
            key('ArrowDown');

            const listId = screen.getByRole('listbox').id;
            expect(option(2).id).toBe(`${listId}-option-1`);
        });

        it('takes the id and the description a form field hands it', () => {
            render(<Combobox value={null} options={options} id="assignee" aria-describedby="e" />);
            expect(input().id).toBe('assignee');
            expect(input().getAttribute('aria-describedby')).toBe('e');
        });

        it('keeps an aria-label a consumer passes without a label', () => {
            render(<Combobox value={null} options={options} aria-label="Assigned mechanic" />);
            expect(input().getAttribute('aria-label')).toBe('Assigned mechanic');
        });

        it('names itself with its visible label when it has one, and a consumer aria-label wins', () => {
            const { rerender } = render(
                <Combobox value={null} options={options} label="Assigned to" />,
            );
            expect(input().getAttribute('aria-label')).toBe('Assigned to');
            // The visible caption itself is hidden from assistive technology.
            expect(screen.getByText('Assigned to').getAttribute('aria-hidden')).toBe('true');

            rerender(
                <Combobox value={null} options={options} label="Assigned to" aria-label="Mine" />,
            );
            expect(input().getAttribute('aria-label')).toBe('Mine');
        });

        it('keeps its own role, type and test hook against a consumer that passes others', () => {
            // The type takes neither key (below), so the two arrive untyped, as from JavaScript.
            const foreign: Record<string, string> = { role: 'textbox', type: 'number' };
            render(<Combobox value={null} options={options} {...foreign} data-testid="mine" />);
            expect(input().type).toBe('text');
            expect(input().getAttribute('data-testid')).toBe('combobox-input');
        });
    });

    it('draws its own cross on the clear button, and lets a consumer replace it', () => {
        const { container, unmount } = render(<Combobox value={2} options={options} />);
        expect(container.querySelector('[aria-label="Clear selection"] svg')).not.toBeNull();
        unmount();

        const custom = render(
            <Combobox value={2} options={options} clearIcon={<b data-testid="mine">x</b>} />,
        );
        const button = custom.container.querySelector('[aria-label="Clear selection"]')!;
        expect(button.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(button.querySelector('svg')).toBeNull();
    });

    it.each(NOTHING)('draws its own cross for a clearIcon of %s', (_name, clearIcon) => {
        const { container } = render(
            <Combobox value={2} options={options} clearIcon={clearIcon} />,
        );
        expect(container.querySelector('[aria-label="Clear selection"] svg')).not.toBeNull();
    });

    it('draws a clearIcon of 0, because React draws it', () => {
        const { container } = render(<Combobox value={2} options={options} clearIcon={0} />);
        const button = container.querySelector('[aria-label="Clear selection"]')!;
        expect(button.querySelector('svg')).toBeNull();
        expect(button.textContent).toBe('0');
    });

    it('keeps its focus ring apart from its own edge, and names a role once', () => {
        const { container } = render(<Combobox value={null} options={options} />);
        const html = container.innerHTML;
        // Matched as class tokens: a substring test accepts `focus-within:ring-ring/50` as a
        // hit for `focus-within:ring-ring`, and a halved ring is the defect this rules out.
        const classes = [...bordered().classList];
        expect(classes).toContain('focus-within:ring-ring');
        expect(classes).toContain('focus-within:ring-2');
        expect(classes).toContain('focus-within:ring-offset-2');
        expect(classes).toContain('focus-within:ring-offset-background');
        expect(classes).toContain('border-muted-foreground');
        expect(html).not.toMatch(/ring-ring\/\d/);
        expect(html).not.toMatch(/-teal/);
        // The one `dark:` here changes an alpha and nothing else (the invalid halo).
        expect(html.match(/dark:[\w\-[\]./:]+/g)).toEqual([
            'dark:aria-invalid:ring-destructive/40',
        ]);
    });

    it('marks both the input and the bordered wrapper invalid', () => {
        render(<Combobox value={null} options={options} aria-invalid="true" />);

        expect(input().getAttribute('aria-invalid')).toBe('true');
        expect(bordered().getAttribute('aria-invalid')).toBe('true');
        expect(bordered().className).toContain('border-muted-foreground');
        expect(bordered().className).toContain('aria-invalid:border-destructive');
    });

    it('leaves the wrapper unmarked when the field is valid', () => {
        render(<Combobox value={null} options={options} />);

        expect(bordered().hasAttribute('aria-invalid')).toBe(false);
        expect(input().hasAttribute('aria-invalid')).toBe(false);
    });

    // The recipe's shared disabled fade.
    it('fades to the shared disabled opacity', () => {
        render(<Combobox value={null} options={options} disabled />);
        const classes = [...bordered().classList];

        expect(classes).toContain('opacity-50');
        expect(classes.filter((c) => c.startsWith('opacity-'))).toEqual(['opacity-50']);
        expect(input().classList.contains('disabled:cursor-not-allowed')).toBe(true);
    });

    it('puts className and style on the outer box and a consumer class wins over its own', () => {
        const { container } = render(
            <Combobox
                value={null}
                options={options}
                className="max-w-xs static"
                style={{ width: 120 }}
            />,
        );
        const root = container.firstElementChild as HTMLElement;

        expect(root.classList.contains('max-w-xs')).toBe(true);
        expect(root.classList.contains('static')).toBe(true);
        expect(root.classList.contains('relative')).toBe(false);
        expect(root.style.width).toBe('120px');
        expect(input().classList.contains('max-w-xs')).toBe(false);
    });

    it('hands a ref to the input', () => {
        const ref = createRef<HTMLInputElement>();
        render(<Combobox value={null} options={options} ref={ref} />);

        expect(ref.current).toBe(input());
    });

    describe('as a controlled field', () => {
        it('keeps showing the parent value when the parent refuses the choice', () => {
            const onValueChange = vi.fn();
            render(<Combobox value={2} options={options} onValueChange={onValueChange} />);

            key('ArrowDown');
            key('ArrowDown');
            key('Enter');

            expect(onValueChange).toHaveBeenLastCalledWith(3);
            expect(input().getAttribute('aria-expanded')).toBe('false');
            expect(input().value).toBe('Tomas Rivera');
            expect(screen.queryByLabelText('Clear selection')).not.toBeNull();
        });

        it('keeps the value when the parent refuses a clear', () => {
            const onValueChange = vi.fn();
            render(<Combobox value={2} options={options} onValueChange={onValueChange} />);

            fireEvent.click(screen.getByLabelText('Clear selection'));

            expect(onValueChange).toHaveBeenLastCalledWith(null);
            // Focus returns to the field, which opens it for a new search; closed again it
            // shows the parent's value, not the one that was asked for.
            expect(input().value).toBe('');
            key('Escape');
            expect(input().value).toBe('Tomas Rivera');
            expect(screen.queryByLabelText('Clear selection')).not.toBeNull();
        });

        it('follows the parent when it changes the value', () => {
            const { rerender } = render(<Combobox value={1} options={options} />);
            expect(input().value).toBe('Ines Kowalski');

            rerender(<Combobox value={3} options={options} />);

            expect(input().value).toBe('Priya Nair');
        });

        it('shows nothing for a value no option carries', () => {
            render(<Combobox value={99} options={options} />);

            expect(input().value).toBe('');
            expect(input().placeholder).toBe('Search…');
        });

        it('treats null as a controlled, empty field', () => {
            const onValueChange = vi.fn();
            render(
                <Combobox
                    value={null}
                    defaultValue={2}
                    options={options}
                    onValueChange={onValueChange}
                />,
            );

            expect(input().value).toBe('');
            key('ArrowDown');
            key('Enter');
            expect(onValueChange).toHaveBeenLastCalledWith(1);
            expect(input().value).toBe('');
        });
    });

    describe('as an uncontrolled field', () => {
        it('starts from defaultValue and keeps what is chosen', () => {
            const onValueChange = vi.fn();
            render(<Combobox defaultValue={2} options={options} onValueChange={onValueChange} />);
            expect(input().value).toBe('Tomas Rivera');

            key('ArrowDown');
            key('ArrowDown');
            key('Enter');

            expect(onValueChange).toHaveBeenLastCalledWith(3);
            expect(input().value).toBe('Priya Nair');
        });

        it('starts empty without a defaultValue', () => {
            render(<Combobox options={options} />);
            expect(input().value).toBe('');
            expect(screen.queryByLabelText('Clear selection')).toBeNull();
        });

        it('clears back to empty', () => {
            render(<Combobox defaultValue={2} options={options} />);

            fireEvent.click(screen.getByLabelText('Clear selection'));

            expect(input().value).toBe('');
            expect(screen.queryByLabelText('Clear selection')).toBeNull();
        });
    });

    describe('the label contract', () => {
        const german = {
            clearSelection: 'Auswahl entfernen',
            loadingResults: 'Lädt…',
            noMatches: 'Keine Treffer',
            search: 'Suchen…',
        };

        it('names the clear button, the loading row and the placeholder from the contract', () => {
            render(
                <UiLabelsProvider labels={german}>
                    <Combobox value={1} options={options} loading />
                    <Combobox value={null} options={options} />
                </UiLabelsProvider>,
            );
            expect(screen.queryByLabelText('Auswahl entfernen')).not.toBeNull();
            const [first, second] = screen.getAllByRole<HTMLInputElement>('combobox');
            fireEvent.focus(first!);
            expect(screen.getByRole('listbox').textContent).toBe('Lädt…');
            expect(second!.placeholder).toBe('Suchen…');
        });

        it('names the empty row from the contract', () => {
            render(
                <UiLabelsProvider labels={german}>
                    <Combobox value={null} options={[]} />
                </UiLabelsProvider>,
            );
            fireEvent.focus(input());

            expect(screen.getByRole('listbox').textContent).toBe('Keine Treffer');
        });

        it('lets emptyText beat the contract, the way SearchSelect does', () => {
            render(
                <UiLabelsProvider labels={german}>
                    <Combobox value={null} options={[]} emptyText="Leer" />
                </UiLabelsProvider>,
            );
            fireEvent.focus(input());

            expect(screen.getByRole('listbox').textContent).toBe('Leer');
        });

        it('keeps the placeholder prop as an override of the contract', () => {
            render(<Combobox value={null} options={options} placeholder="Pick a mechanic" />);
            expect(input().placeholder).toBe('Pick a mechanic');
        });

        it('says a word everywhere with no labels filled', () => {
            render(<Combobox value={1} options={options} loading />);
            expect(screen.getByLabelText('Clear selection').tagName).toBe('BUTTON');
            expect(input().placeholder).toBe('Search…');
        });
    });

    describe('string ids', () => {
        const people = [
            { id: 'cus_7f3a', label: 'Ines Kowalski' },
            { id: 'cus 9b21', label: 'Tomas Rivera' },
            { id: 'cus_c04d', label: 'Priya Nair' },
        ];

        it("keeps today's output without the new props", () => {
            const onValueChange = vi.fn();
            render(<Combobox value={2} options={options} onValueChange={onValueChange} />);
            expect(input().value).toBe('Tomas Rivera');
            key('ArrowDown');
            const rows = screen.getAllByRole('option');
            expect(rows.map((r) => r.getAttribute('data-testid'))).toEqual([
                'combobox-option-1',
                'combobox-option-2',
                'combobox-option-3',
            ]);
            expect(rows.map((r) => r.getAttribute('aria-selected'))).toEqual([
                'false',
                'true',
                'false',
            ]);
            expect(rows[1]!.classList).toContain('font-semibold');
            expect(rows[1]!.classList).toContain('bg-accent');
            key('ArrowDown');
            key('Enter');
            expect(onValueChange.mock.calls).toEqual([[3]]);
        });

        it('takes string ids', () => {
            const onValueChange = vi.fn();
            render(<Combobox value="cus_7f3a" options={people} onValueChange={onValueChange} />);
            expect(input().value).toBe('Ines Kowalski');
            key('ArrowDown');
            key('ArrowDown');
            const active = input().getAttribute('aria-activedescendant')!;
            // An IDREF may not hold whitespace, so the row's id is built from its place in the
            // list, never from an id with a space in it; it still names exactly one element.
            expect(active).not.toMatch(/\s/);
            expect(document.getElementById(active)?.textContent).toBe('Tomas Rivera');
            expect(screen.getByTestId('combobox-option-cus 9b21').id).toBe(active);
            key('Enter');
            expect(onValueChange.mock.calls).toEqual([['cus 9b21']]);
        });

        it("tells 1 and '1' apart", () => {
            render(
                <Combobox<string | number>
                    value="1"
                    options={[
                        { id: 1, label: 'Bench 1' },
                        { id: '1', label: 'Locker 1' },
                    ]}
                />,
            );
            expect(input().value).toBe('Locker 1');
        });

        it("keys the rows of 1 and '1' apart in the open list", () => {
            const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
            try {
                render(
                    <Combobox<string | number>
                        value={null}
                        options={[
                            { id: 1, label: 'Bench 1' },
                            { id: '1', label: 'Locker 1' },
                        ]}
                    />,
                );
                fireEvent.focus(input());
                key('ArrowDown');
                expect(screen.getAllByRole('option').map((row) => row.textContent)).toEqual([
                    'Bench 1',
                    'Locker 1',
                ]);
                expect(errors.mock.calls.flat().join(' ')).not.toMatch(/same key/);
            } finally {
                errors.mockRestore();
            }
        });

        it('types its callback by the ids it is given', () => {
            // Checked by `pnpm typecheck`; at run time this only renders.
            render(
                <>
                    <Combobox
                        value={null}
                        options={options}
                        onValueChange={(id) => {
                            expectTypeOf(id).toEqualTypeOf<number | null>();
                        }}
                    />
                    <Combobox
                        value={null}
                        options={people}
                        onValueChange={(id) => {
                            expectTypeOf(id).toEqualTypeOf<string | null>();
                        }}
                    />
                </>,
            );
            expect(screen.getAllByRole('combobox')).toHaveLength(2);
        });
    });
    describe('the quick-create row', () => {
        const createRow = (): HTMLElement | null => screen.queryByTestId('combobox-create');
        const type = (term: string): void => {
            fireEvent.change(input(), { target: { value: term } });
        };

        it("offers the trimmed term as the last row, in the label contract's wording", () => {
            render(<Combobox value={null} options={options} creatable />);
            type('  Jonas Berg  ');
            const rows = screen.getAllByRole('option');
            expect(rows).toHaveLength(4);
            expect(rows.at(-1)!.getAttribute('data-testid')).toBe('combobox-create');
            expect(createRow()!.textContent).toContain('Create “Jonas Berg”');
            expect(createRow()!.getAttribute('aria-selected')).toBe('false');
        });

        it("draws the search select's create row", () => {
            render(<Combobox value={null} options={options} creatable />);
            type('Jonas Berg');
            expect(createRow()!.className).toContain('border-dashed');
            expect(createRow()!.className).toContain('border-primary/35');
            expect(createRow()!.className).toContain('bg-primary/5');
            expect(createRow()!.className).toContain('text-primary-on-wash');
        });

        it('takes the wording from the label contract', () => {
            render(
                <UiLabelsProvider labels={{ createOption: 'Add {term}' }}>
                    <Combobox value={null} options={options} creatable />
                </UiLabelsProvider>,
            );
            type('Jonas Berg');
            expect(createRow()!.textContent).toContain('Add Jonas Berg');
        });

        it('is not offered for a term that names an option, whatever its case and spaces', () => {
            render(<Combobox value={null} options={options} creatable />);
            type('  ines KOWALSKI ');
            expect(createRow()).toBeNull();
        });

        it('is not offered for a term that names an option without its accents or sharp s', () => {
            const withUmlaut = [...options, { id: 4, label: 'Jörg Weißmann' }];
            render(<Combobox value={null} options={withUmlaut} creatable />);
            for (const term of ['jorg weissmann', 'JÖRG WEISSMANN']) {
                type(term);
                expect(createRow(), term).toBeNull();
            }
            // `oe` is no fold of `ö`, so a near name is still offered.
            type('joerg weissmann');
            expect(createRow()).not.toBeNull();
        });

        it('is not offered for an empty or a blank term', () => {
            render(<Combobox value={null} options={options} creatable />);
            type('   ');
            expect(createRow()).toBeNull();
        });

        it('is not offered without creatable', () => {
            render(<Combobox value={null} options={options} />);
            type('Jonas Berg');
            expect(createRow()).toBeNull();
        });

        it('is not offered while loading', () => {
            render(<Combobox value={null} options={options} creatable loading />);
            type('Jonas Berg');
            expect(createRow()).toBeNull();
            expect(screen.getByRole('listbox').textContent).toContain('Loading');
        });

        it('stands in for the empty line when nothing matches', () => {
            render(<Combobox value={null} options={[]} creatable />);
            type('Jonas Berg');
            expect(screen.getByRole('listbox').textContent).not.toContain('No matches');
            expect(screen.getAllByRole('option')).toHaveLength(1);
            expect(createRow()).not.toBeNull();
        });

        it('is reached by the arrows after the options, and the list clamps there', () => {
            render(<Combobox value={null} options={options} creatable />);
            type('Jonas Berg');
            for (let i = 0; i < 6; i += 1) key('ArrowDown');
            expect(createRow()!.getAttribute('data-active')).toBe('');
            expect(input().getAttribute('aria-activedescendant')).toBe(createRow()!.id);
            expect(createRow()!.className).toContain('bg-primary/10');
            expect(createRow()!.className).toContain('ring-ring');
            key('ArrowUp');
            expect(option(3).getAttribute('data-active')).toBe('');
            key('End');
            expect(createRow()!.getAttribute('data-active')).toBe('');
        });

        it('goes to the create row on ArrowUp from no highlight', () => {
            render(<Combobox value={null} options={options} creatable />);
            type('Jonas Berg');
            key('ArrowUp');
            expect(createRow()!.getAttribute('data-active')).toBe('');
        });

        it('reports the trimmed term on Enter, and closes without choosing', () => {
            const onCreate = vi.fn();
            const onValueChange = vi.fn();
            render(
                <Combobox
                    value={null}
                    options={options}
                    creatable
                    onCreate={onCreate}
                    onValueChange={onValueChange}
                />,
            );
            type(' Jonas Berg ');
            key('End');
            key('Enter');
            expect(onCreate).toHaveBeenCalledTimes(1);
            expect(onCreate).toHaveBeenCalledWith('Jonas Berg');
            expect(onValueChange).not.toHaveBeenCalled();
            expect(screen.queryByRole('listbox')).toBeNull();
            expect(input().value).toBe('');
        });

        it('reports the trimmed term on a click', () => {
            const onCreate = vi.fn();
            const onValueChange = vi.fn();
            render(
                <Combobox
                    value={null}
                    options={options}
                    creatable
                    onCreate={onCreate}
                    onValueChange={onValueChange}
                />,
            );
            type('Jonas Berg');
            fireEvent.mouseMove(createRow()!);
            expect(createRow()!.getAttribute('data-active')).toBe('');
            fireEvent.click(createRow()!);
            expect(onCreate).toHaveBeenCalledWith('Jonas Berg');
            expect(onValueChange).not.toHaveBeenCalled();
            expect(screen.queryByRole('listbox')).toBeNull();
        });

        it('keeps the highlight on the create row when new results arrive', () => {
            const onCreate = vi.fn();
            const onValueChange = vi.fn();
            const { rerender } = render(
                <Combobox
                    value={null}
                    options={options}
                    creatable
                    onCreate={onCreate}
                    onValueChange={onValueChange}
                />,
            );
            type('Jonas');
            key('End');
            rerender(
                <Combobox
                    value={null}
                    options={[{ id: 9, label: 'Jonas Bergström' }]}
                    creatable
                    onCreate={onCreate}
                    onValueChange={onValueChange}
                />,
            );
            expect(createRow()!.getAttribute('data-active')).toBe('');
            key('Enter');
            expect(onCreate).toHaveBeenCalledWith('Jonas');
            expect(onValueChange).not.toHaveBeenCalled();
        });
    });

    /*
     * The markup a combobox given no `creatable` draws, recorded from the code before the
     * quick-create row arrived and held byte for byte. Ids are renamed in order of appearance,
     * because they are not what a reader or a style sees.
     */
    describe('without creatable', () => {
        function normalised(html: string): string {
            let out = html;
            const ids = [...out.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
            [...new Set(ids)]
                .sort((a, b) => b.length - a.length)
                .forEach((id) => {
                    out = out.replaceAll(id, `ID${ids.indexOf(id)}`);
                });
            return out;
        }

        it('draws the closed field as before', () => {
            const { container } = render(<Combobox value={2} options={options} />);
            expect(normalised(container.innerHTML)).toMatchInlineSnapshot(
                `"<div data-slot="combobox" class="relative"><div data-slot="combobox-field" class="border-muted-foreground bg-background focus-within:ring-ring focus-within:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3"><input data-testid="combobox-input" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="false" placeholder="Search…" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed truncate" type="text" value="Tomas Rivera"><button data-slot="combobox-clear" type="button" aria-label="Clear selection" class="text-muted-foreground hover:text-foreground"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button></div></div>"`,
            );
        });

        it('draws an open list for a typed term as before', () => {
            const { container } = render(<Combobox value={null} options={options} />);
            fireEvent.change(input(), { target: { value: 'Ines' } });
            key('ArrowDown');
            expect(normalised(container.innerHTML)).toMatchInlineSnapshot(
                `"<div data-slot="combobox" class="relative"><div data-slot="combobox-field" class="border-muted-foreground bg-background focus-within:ring-ring focus-within:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3"><input data-testid="combobox-input" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="true" placeholder="Search…" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" type="text" value="Ines" aria-controls="ID0" aria-activedescendant="ID1"></div><ul id="ID0" role="listbox" tabindex="-1" class="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-border bg-popover p-1 shadow-lg"><li id="ID1" data-slot="combobox-option" role="option" aria-selected="false" data-testid="combobox-option-1" class="cursor-pointer rounded px-2 py-1.5 text-sm bg-accent text-accent-foreground ring-2 ring-inset ring-ring" data-active="">Ines Kowalski</li><li id="ID2" data-slot="combobox-option" role="option" aria-selected="false" data-testid="combobox-option-2" class="cursor-pointer rounded px-2 py-1.5 text-sm">Tomas Rivera</li><li id="ID3" data-slot="combobox-option" role="option" aria-selected="false" data-testid="combobox-option-3" class="cursor-pointer rounded px-2 py-1.5 text-sm">Priya Nair</li></ul></div>"`,
            );
        });

        it('draws the empty line for a term that matches nothing as before', () => {
            const { container } = render(<Combobox value={null} options={[]} />);
            fireEvent.change(input(), { target: { value: 'Marta Lindqvist' } });
            expect(normalised(container.innerHTML)).toMatchInlineSnapshot(
                `"<div data-slot="combobox" class="relative"><div data-slot="combobox-field" class="border-muted-foreground bg-background focus-within:ring-ring focus-within:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3"><input data-testid="combobox-input" role="combobox" autocomplete="off" aria-autocomplete="list" aria-expanded="true" placeholder="Search…" class="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed" type="text" value="Marta Lindqvist" aria-controls="ID0"></div><ul id="ID0" role="listbox" tabindex="-1" class="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-md border border-border bg-popover p-1 shadow-lg"><li class="px-2 py-1.5 text-xs text-muted-foreground">No matches</li></ul></div>"`,
            );
        });
    });
});

describe('Combobox types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, role or autoComplete, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof Combobox>[0]>[] = [
            // @ts-expect-error — the input writes its own `type`
            { type: 'submit' },
            // @ts-expect-error — the input writes its own `role`
            { role: 'textbox' },
            // @ts-expect-error — the input writes its own `autoComplete`
            { autoComplete: 'on' },
        ];
        expect(written).toHaveLength(3);
    });
});

describe('Combobox: a pick, a clear or a create cancels the search on its way', () => {
    function wait(): void {
        act(() => {
            vi.advanceTimersByTime(300);
        });
    }

    it('reports no search for the old term after a pick inside the window', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        const onValueChange = vi.fn();
        render(<Host onSearch={onSearch} onValueChange={onValueChange} />);
        fireEvent.change(input(), { target: { value: 'Pri' } });
        fireEvent.click(option(3));
        wait();

        expect(onValueChange).toHaveBeenLastCalledWith(3);
        expect(onSearch).not.toHaveBeenCalled();
    });

    it('reports no search for the old term after a clear inside the window', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        const onValueChange = vi.fn();
        render(
            <Combobox
                defaultValue={2}
                options={options}
                onSearch={onSearch}
                onValueChange={onValueChange}
            />,
        );
        fireEvent.change(input(), { target: { value: 'Tomas Riveraq' } });
        fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
        wait();

        expect(onValueChange).toHaveBeenLastCalledWith(null);
        expect(onSearch).not.toHaveBeenCalled();
    });

    it('reports no search for the old term after a create inside the window', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        const onCreate = vi.fn();
        render(<Host creatable onSearch={onSearch} onCreate={onCreate} />);
        fireEvent.change(input(), { target: { value: 'Wheel truing' } });
        fireEvent.click(screen.getByTestId('combobox-create'));
        wait();

        expect(onCreate).toHaveBeenLastCalledWith('Wheel truing');
        expect(onSearch).not.toHaveBeenCalled();
    });

    it('reports no search after a clear inside the window, also for text emptied to nothing', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        render(<Combobox defaultValue={2} options={options} onSearch={onSearch} />);
        fireEvent.change(input(), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
        wait();

        expect(onSearch).not.toHaveBeenCalled();
    });

    it('still reports the term a closed list keeps, after Escape', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        render(<Host onSearch={onSearch} />);
        fireEvent.change(input(), { target: { value: 'Pri' } });
        key('Escape');
        wait();

        expect(onSearch).toHaveBeenCalledTimes(1);
        expect(onSearch).toHaveBeenLastCalledWith('Pri');
    });
});

describe('Combobox: clearable', () => {
    const chevron = (): HTMLElement | null =>
        document.querySelector<HTMLElement>('[data-slot="combobox-chevron"]');

    it('draws the clear button and no chevron by default', () => {
        render(<Combobox value={2} options={options} />);
        expect(screen.getByRole('button', { name: 'Clear selection' })).toBeTruthy();
        expect(chevron()).toBeNull();
    });

    it('with clearable off draws no clear button, no Tab stop for one, and reports no null', () => {
        const onValueChange = vi.fn();
        render(
            <Combobox
                defaultValue={2}
                options={options}
                clearable={false}
                onValueChange={onValueChange}
            />,
        );
        expect(screen.queryAllByRole('button')).toHaveLength(0);
        expect(input().getAttribute('clearable')).toBeNull();
        key('ArrowDown');
        fireEvent.click(option(1));
        expect(onValueChange.mock.calls).toEqual([[1]]);
    });

    it('with clearable off draws the search select chevron, hidden, with or without a value', () => {
        const { rerender } = render(<Combobox value={null} options={options} clearable={false} />);
        expect(chevron()!.getAttribute('aria-hidden')).toBe('true');
        expect(chevron()!.className).toBe('shrink-0 text-muted-foreground');
        expect(chevron()!.querySelector('svg')).not.toBeNull();
        rerender(<Combobox value={2} options={options} clearable={false} />);
        expect(chevron()).not.toBeNull();
    });

    it('opens the list on a press on the chevron and keeps the focus in the input', () => {
        render(<Host clearable={false} defaultValue={2} />);
        input().focus();
        key('Escape');
        expect(input().getAttribute('aria-expanded')).toBe('false');

        const allowed = fireEvent.mouseDown(chevron()!);
        expect(allowed).toBe(false);
        expect(input().getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement).toBe(input());
    });

    it('shuts the open list on a second press on the chevron, the focus kept', () => {
        render(<Host clearable={false} defaultValue={2} />);
        fireEvent.mouseDown(chevron()!);
        expect(input().getAttribute('aria-expanded')).toBe('true');
        fireEvent.mouseDown(chevron()!);
        expect(input().getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(input());
    });

    it('opens the list from a field that does not hold the focus, and moves the focus there', () => {
        render(<Host clearable={false} />);
        expect(document.activeElement).not.toBe(input());
        fireEvent.mouseDown(chevron()!);
        expect(input().getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement).toBe(input());
    });

    it('with clearable off keeps the value when text typed over it is left behind', () => {
        const onValueChange = vi.fn();
        render(
            <Combobox
                defaultValue={2}
                options={options}
                clearable={false}
                onValueChange={onValueChange}
            />,
        );
        input().focus();
        fireEvent.change(input(), { target: { value: 'Tomas Riveraxyz' } });
        fireEvent.blur(input(), { relatedTarget: null });
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('picks through the chevron with defaultValue and no onValueChange', () => {
        render(<Combobox defaultValue={2} options={options} clearable={false} />);
        fireEvent.mouseDown(chevron()!);
        fireEvent.click(option(3));
        expect(input().value).toBe('Priya Nair');
    });

    it('opens nothing on a press on the chevron while disabled', () => {
        render(<Combobox value={2} options={options} clearable={false} disabled />);
        fireEvent.mouseDown(chevron()!);
        expect(input().getAttribute('aria-expanded')).toBe('false');
    });

    it('takes a glyph of its own for the chevron', () => {
        render(
            <Combobox
                value={null}
                options={options}
                clearable={false}
                chevronIcon={<i data-testid="own-chevron" />}
            />,
        );
        expect(screen.getByTestId('own-chevron')).toBeTruthy();
        expect(chevron()!.querySelector('svg')).toBeNull();
    });
});
