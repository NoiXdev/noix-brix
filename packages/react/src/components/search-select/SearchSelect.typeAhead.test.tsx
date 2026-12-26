/**
 * Typing on the closed trigger: a printable key opens the list and starts the search with it
 * (the select-only combobox's type-ahead), and every other key, state and veto leaves it shut.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SearchSelect } from './SearchSelect';

const options = [
    { value: 1, label: 'Jana Müller' },
    { value: 2, label: 'Tomas Rivera' },
    { value: 3, label: 'Priya Nair' },
    { value: 4, label: 'Mara Linden' },
];

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

type Props = React.ComponentProps<typeof SearchSelect>;

function setup(props: Partial<Props> = {}) {
    const onOpenChange = vi.fn();
    const onSearch = vi.fn();
    const view = render(
        <SearchSelect
            value={null}
            options={options}
            onOpenChange={onOpenChange}
            onSearch={onSearch}
            {...props}
        />,
    );
    return { ...view, onOpenChange, onSearch };
}

const trigger = (): HTMLButtonElement =>
    screen.getByTestId<HTMLButtonElement>('search-select-trigger');
const search = (): HTMLInputElement | null =>
    screen.queryByTestId<HTMLInputElement>('search-select-search');
const labels = (): string[] =>
    screen.queryAllByTestId(/^search-select-option-/).map((row) => row.textContent ?? '');

/** Dispatches a keydown on an element and returns it, so its `defaultPrevented` can be read. */
function press(el: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
}

/** Dispatches a key as AltGr sends it: Ctrl and Alt set, and the AltGraph modifier on. */
function altGr(el: Element, key: string): KeyboardEvent {
    const original = KeyboardEvent.prototype.getModifierState;
    KeyboardEvent.prototype.getModifierState = function (this: KeyboardEvent, name: string) {
        return name === 'AltGraph' || original.call(this, name);
    };
    try {
        return press(el, key, { ctrlKey: true, altKey: true });
    } finally {
        KeyboardEvent.prototype.getModifierState = original;
    }
}

describe('SearchSelect typing on the closed trigger', () => {
    it('opens the list with a letter in the search field, the caret after it, filtered at once', () => {
        const { onOpenChange } = setup();
        trigger().focus();
        const event = press(trigger(), 'm');

        expect(event.defaultPrevented).toBe(true);
        expect(onOpenChange).toHaveBeenCalledTimes(1);
        expect(onOpenChange).toHaveBeenCalledWith(true);
        const field = search()!;
        expect(field.value).toBe('m');
        expect(document.activeElement).toBe(field);
        expect([field.selectionStart, field.selectionEnd]).toEqual([1, 1]);
        expect(labels()).toEqual(['Jana Müller', 'Tomas Rivera', 'Mara Linden']);
        // A typed term highlights nothing, as typing in the field does.
        expect(document.querySelector('[data-active]')).toBeNull();
    });

    it('takes a capital and an umlaut, and the search folds the umlaut', () => {
        setup();
        press(trigger(), 'Ü');
        expect(search()!.value).toBe('Ü');
        expect(labels()).toEqual(['Jana Müller']);
    });

    it('opens nothing for a shortcut: Ctrl or Meta with a key, Alt with a letter or digit', () => {
        const { onOpenChange } = setup();
        const shortcuts: [string, KeyboardEventInit][] = [
            ['m', { ctrlKey: true }],
            ['m', { metaKey: true }],
            ['m', { altKey: true }],
            ['f', { altKey: true }],
            ['7', { altKey: true }],
            ['x', { ctrlKey: true, altKey: true }],
        ];
        for (const [key, init] of shortcuts) {
            const event = press(trigger(), key, init);
            expect(event.defaultPrevented, `${key} ${JSON.stringify(init)}`).toBe(false);
        }
        expect(search()).toBeNull();
        expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('opens the list for a character AltGr types, which arrives with Ctrl and Alt', () => {
        setup();
        const event = altGr(trigger(), '@');
        expect(event.defaultPrevented).toBe(true);
        expect(search()!.value).toBe('@');
    });

    it('opens the list for a character Option types, which arrives with Alt', () => {
        setup();
        const event = press(trigger(), 'ß', { altKey: true });
        expect(event.defaultPrevented).toBe(true);
        expect(search()!.value).toBe('ß');
    });

    it('opens the list for a character outside the basic plane', () => {
        setup();
        const event = press(trigger(), '🚲');
        expect(event.defaultPrevented).toBe(true);
        expect(search()!.value).toBe('🚲');
    });

    it('exposes the seeded term in the named search field that controls the list', () => {
        setup({ searchPlaceholder: 'Find a customer' });
        press(trigger(), 'm');
        const field = screen.getByLabelText<HTMLInputElement>('Find a customer');
        expect(field.value).toBe('m');
        const list = document.getElementById(field.getAttribute('aria-controls') ?? '');
        expect(list?.getAttribute('role')).toBe('listbox');
        expect(list?.querySelectorAll('[role="option"]')).toHaveLength(3);
    });

    it('opens nothing for Space, Tab, Escape, a dead key, a repeat or a composing key', () => {
        setup();
        const keys: [string, KeyboardEventInit][] = [
            [' ', {}],
            ['Tab', {}],
            ['Escape', {}],
            ['Enter', {}],
            ['Dead', {}],
            ['m', { repeat: true }],
            ['m', { isComposing: true }],
            ['Process', { keyCode: 229 }],
            ['Unidentified', {}],
            ['Shift', { shiftKey: true }],
            ['F2', {}],
        ];
        for (const [key, init] of keys) {
            const event = press(trigger(), key, init);
            expect(event.defaultPrevented, key).toBe(false);
        }
        expect(search()).toBeNull();
    });

    it('does nothing while disabled or loading', () => {
        for (const props of [{ disabled: true }, { loading: true }]) {
            setup(props);
            const event = press(trigger(), 'm');
            expect(event.defaultPrevented, JSON.stringify(props)).toBe(false);
            expect(search(), JSON.stringify(props)).toBeNull();
            cleanup();
        }
    });

    it("runs the consumer's onKeyDown first, whose preventDefault() keeps the list shut", () => {
        const seen: boolean[] = [];
        setup({
            onKeyDown: (event) => {
                seen.push(event.defaultPrevented);
                if (event.key === 'x') event.preventDefault();
            },
        });
        press(trigger(), 'x');
        expect(search()).toBeNull();

        press(trigger(), 'm');
        // Each time the consumer ran before the part had prevented anything.
        expect(seen).toEqual([false, false]);
        expect(search()!.value).toBe('m');
    });

    it('adds a fast second key to the first, before the render', () => {
        const { onOpenChange } = setup();
        trigger().focus();
        const first = new KeyboardEvent('keydown', { key: 'm', bubbles: true, cancelable: true });
        const second = new KeyboardEvent('keydown', { key: 'ü', bubbles: true, cancelable: true });
        act(() => {
            trigger().dispatchEvent(first);
            trigger().dispatchEvent(second);
        });

        expect(second.defaultPrevented).toBe(true);
        const field = search()!;
        expect(field.value).toBe('mü');
        expect(document.activeElement).toBe(field);
        expect([field.selectionStart, field.selectionEnd]).toEqual([2, 2]);
        expect(labels()).toEqual(['Jana Müller']);
        expect(onOpenChange).toHaveBeenCalledTimes(1);
    });

    it('adds a key typed on the trigger while the list is open to the term', () => {
        setup();
        press(trigger(), 'm');
        act(() => trigger().focus());
        press(trigger(), 'a');
        const field = search()!;
        expect(field.value).toBe('ma');
        expect(document.activeElement).toBe(field);
        expect(labels()).toEqual(['Tomas Rivera', 'Mara Linden']);
    });

    it('asks a server for the typed key, not for the empty term', () => {
        vi.useFakeTimers();
        const { onSearch } = setup({ serverFilter: true, searchOnOpen: true });
        press(trigger(), 'm');
        act(() => {
            vi.advanceTimersByTime(300);
        });
        expect(onSearch.mock.calls).toEqual([['m']]);
    });

    it('asks a server for the whole term when a second key follows on the open list', () => {
        vi.useFakeTimers();
        const { onSearch } = setup({ serverFilter: true });
        press(trigger(), 'm');
        act(() => {
            vi.advanceTimersByTime(300);
        });
        press(trigger(), 'ü');
        act(() => {
            vi.advanceTimersByTime(300);
        });
        expect(onSearch.mock.calls).toEqual([['m'], ['mü']]);
    });

    it('asks a server once, for the whole term, when a second key beats the debounce', () => {
        vi.useFakeTimers();
        const { onSearch } = setup({ serverFilter: true });
        press(trigger(), 'm');
        act(() => {
            vi.advanceTimersByTime(50);
        });
        press(trigger(), 'ü');
        act(() => {
            vi.advanceTimersByTime(300);
        });
        expect(onSearch.mock.calls).toEqual([['mü']]);
    });

    it('still opens on a press after a key with a modifier', () => {
        setup();
        press(trigger(), 'm', { ctrlKey: true });
        fireEvent.click(trigger());
        expect(search()!.value).toBe('');
    });
});
