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
            render(
                <Combobox
                    value={null}
                    options={options}
                    role="textbox"
                    type="number"
                    data-testid="mine"
                />,
            );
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
});
