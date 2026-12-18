import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef, useState, type ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cn } from '../../lib/cn';
import { Button, buttonVariants } from '../button';
import { reasonButtonClass } from '../button/busy';
import { NumericKeypad } from './NumericKeypad';
import {
    NUMERIC_KEYPAD,
    NUMERIC_KEYPAD_KEY,
    NUMERIC_KEYPAD_PRESSED,
    NUMERIC_KEYPAD_SUBMIT,
} from './numericKeypadClasses';

// A mechanic signs in at the workshop bench with a four-digit PIN; the bench screen opens repair
// job #1042.

const ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'backspace', '0', 'submit'];

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

type Props = ComponentProps<typeof NumericKeypad>;

/** A pad whose value follows its own changes, recording each one. */
function make(props: Partial<Props> = {}) {
    const changes: string[] = [];
    const submits: string[] = [];
    function Host() {
        const [value, setValue] = useState(props.value ?? '');
        return (
            <NumericKeypad
                {...props}
                value={value}
                onValueChange={(next) => {
                    changes.push(next);
                    setValue(next);
                }}
                onSubmit={(next) => submits.push(next)}
            />
        );
    }
    const view = render(<Host />);
    return { ...view, changes, submits };
}

const key = (container: HTMLElement, name: string): HTMLButtonElement =>
    container.querySelector(
        `[data-slot="numeric-keypad-key"][data-key="${name}"]`,
    ) as HTMLButtonElement;

const tokens = (classes: string): string[] => classes.split(/\s+/).filter(Boolean);
const classesOf = (el: Element): string[] => [...el.classList];

function keydown(el: HTMLElement, init: KeyboardEventInit): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
}

describe('NumericKeypad, the grid', () => {
    it('renders twelve keys in the drawn order, in a named group read left to right', () => {
        const { container } = make();
        const group = container.querySelector('[data-slot="numeric-keypad"]') as HTMLElement;
        expect(group.getAttribute('role')).toBe('group');
        expect(group.getAttribute('aria-label')).toBe('Number pad');
        expect(group.getAttribute('dir')).toBe('ltr');
        const keys = [...container.querySelectorAll('[data-slot="numeric-keypad-key"]')];
        expect(keys.map((k) => k.getAttribute('data-key'))).toEqual(ORDER);
        for (const k of keys) {
            expect(k.tagName).toBe('BUTTON');
            expect(k.getAttribute('type')).toBe('button');
        }
        expect(keys.slice(0, 9).map((k) => k.textContent)).toEqual(ORDER.slice(0, 9));
        expect(key(container, '0').textContent).toBe('0');
    });

    it("is named by the caller's aria-labelledby, or the caller's aria-label wins", () => {
        const labelled = render(<NumericKeypad aria-labelledby="job-number-label" />);
        const group = labelled.container.querySelector('[data-slot="numeric-keypad"]')!;
        expect(group.getAttribute('aria-labelledby')).toBe('job-number-label');
        expect(group.getAttribute('aria-label')).toBeNull();
        const named = render(<NumericKeypad aria-label="Job number pad" />);
        expect(
            named.container
                .querySelector('[data-slot="numeric-keypad"]')!
                .getAttribute('aria-label'),
        ).toBe('Job number pad');
    });

    it("puts the caller's className on the group, merged over its own width", () => {
        const wide = render(<NumericKeypad className="w-80" />);
        const classes = classesOf(wide.container.querySelector('[data-slot="numeric-keypad"]')!);
        expect(classes).toContain('w-80');
        expect(classes).not.toContain('w-fit');
        const plain = render(<NumericKeypad />);
        expect(classesOf(plain.container.querySelector('[data-slot="numeric-keypad"]')!)).toEqual(
            tokens(NUMERIC_KEYPAD),
        );
    });

    it("draws a digit as the outline button and OK as the default one, under the pad's own classes", () => {
        const { container } = make({ value: '1' });
        expect(classesOf(key(container, '7'))).toEqual(
            tokens(
                cn(
                    buttonVariants({ variant: 'outline' }),
                    NUMERIC_KEYPAD_KEY,
                    NUMERIC_KEYPAD_PRESSED,
                ),
            ),
        );
        expect(classesOf(key(container, 'submit'))).toEqual(
            tokens(
                cn(
                    buttonVariants({ variant: 'default' }),
                    NUMERIC_KEYPAD_KEY,
                    NUMERIC_KEYPAD_SUBMIT,
                    NUMERIC_KEYPAD_PRESSED,
                ),
            ),
        );
    });
});

describe('NumericKeypad, the value', () => {
    it('appends each digit pressed', () => {
        const { container, changes } = make();
        for (const name of ['1', '0', '4', '2']) fireEvent.click(key(container, name));
        expect(changes).toEqual(['1', '10', '104', '1042']);
    });

    it('keeps its own value with no value given, from defaultValue', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <NumericKeypad defaultValue="10" onValueChange={onValueChange} />,
        );
        fireEvent.click(key(container, '4'));
        fireEvent.click(key(container, '2'));
        expect(onValueChange.mock.calls).toEqual([['104'], ['1042']]);
    });

    it('takes the last digit with backspace, and does nothing on an empty value', () => {
        const { container, changes } = make({ value: '1042' });
        fireEvent.click(key(container, 'backspace'));
        expect(changes).toEqual(['104']);
        cleanup();
        const empty = make();
        fireEvent.click(key(empty.container, 'backspace'));
        expect(empty.changes).toEqual([]);
        const back = key(empty.container, 'backspace');
        expect(back.getAttribute('aria-label')).toBe('Delete last digit');
        expect(back.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    });

    it('refuses a digit past maxLength, and the key still flashes', () => {
        const { container, changes } = make({ value: '2468', maxLength: 4 });
        const five = key(container, '5');
        fireEvent.pointerDown(five, { button: 0 });
        expect(five.getAttribute('data-pressed')).toBe('');
        fireEvent.click(five);
        expect(changes).toEqual([]);
    });

    it('leaves a longer value from outside alone, and backspace shortens it', () => {
        const { container, changes } = make({ value: '12345', maxLength: 4 });
        fireEvent.click(key(container, '6'));
        expect(changes).toEqual([]);
        fireEvent.click(key(container, 'backspace'));
        expect(changes).toEqual(['1234']);
    });
});

describe('NumericKeypad, OK', () => {
    it('is unavailable below minLength: described by the minimum, faded, focusable, refusing', () => {
        const { container, submits } = make({ value: '24', minLength: 4 });
        const ok = key(container, 'submit');
        expect(ok.getAttribute('aria-disabled')).toBe('true');
        expect(ok.getAttribute('data-disabled-reason')).toBe('');
        expect(ok.hasAttribute('disabled')).toBe(false);
        const reason = container.querySelector('[data-slot="numeric-keypad-reason"]')!;
        expect(ok.getAttribute('aria-describedby')).toBe(reason.id);
        expect(reason.hasAttribute('hidden')).toBe(true);
        expect(reason.textContent).toBe('Minimum number of digits: 4');
        for (const token of tokens(reasonButtonClass('default')))
            expect(classesOf(ok)).toContain(token);
        fireEvent.click(ok);
        fireEvent.keyDown(ok, { key: 'Enter' });
        expect(submits).toEqual([]);
        act(() => ok.focus());
        expect(document.activeElement).toBe(ok);
        keydown(ok, { key: 'ArrowUp' });
        expect(document.activeElement).toBe(key(container, '9'));
    });

    it('calls onSubmit with the value at the minimum, under its own word or the caller’s', () => {
        const { container, submits } = make({ value: '2468', minLength: 4 });
        const ok = key(container, 'submit');
        expect(ok.getAttribute('aria-disabled')).toBeNull();
        expect(ok.textContent).toBe('OK');
        fireEvent.click(ok);
        expect(submits).toEqual(['2468']);
        cleanup();
        const named = make({ value: '2468', labels: { numericKeypadSubmit: 'Sign in' } });
        expect(key(named.container, 'submit').textContent).toBe('Sign in');
    });

    it('is available at one digit by default', () => {
        const { container, submits } = make({ value: '3' });
        fireEvent.click(key(container, 'submit'));
        expect(submits).toEqual(['3']);
        cleanup();
        expect(key(make().container, 'submit').getAttribute('aria-disabled')).toBe('true');
    });
});

describe('NumericKeypad, the press', () => {
    it('keeps a tapped key pressed for at least 120ms', () => {
        const { container } = make();
        const seven = key(container, '7');
        fireEvent.pointerDown(seven, { button: 0 });
        expect(seven.getAttribute('data-pressed')).toBe('');
        act(() => vi.advanceTimersByTime(50));
        fireEvent.pointerUp(seven);
        expect(seven.getAttribute('data-pressed')).toBe('');
        act(() => vi.advanceTimersByTime(69));
        expect(seven.getAttribute('data-pressed')).toBe('');
        act(() => vi.advanceTimersByTime(1));
        expect(seven.getAttribute('data-pressed')).toBeNull();
    });

    it('clears on a cancelled pointer the same way, and ignores a secondary button', () => {
        const { container } = make();
        const seven = key(container, '7');
        fireEvent.pointerDown(seven, { button: 0 });
        fireEvent.pointerCancel(seven);
        act(() => vi.advanceTimersByTime(120));
        expect(seven.getAttribute('data-pressed')).toBeNull();
        fireEvent.pointerDown(seven, { button: 2 });
        expect(seven.getAttribute('data-pressed')).toBeNull();
    });

    it('presses the focused key under Enter, and a held Enter presses once', () => {
        const { container } = make();
        const five = key(container, '5');
        fireEvent.keyDown(five, { key: 'Enter' });
        expect(five.getAttribute('data-pressed')).toBe('');
        fireEvent.keyUp(five, { key: 'Enter' });
        act(() => vi.advanceTimersByTime(120));
        expect(five.getAttribute('data-pressed')).toBeNull();
        const held = keydown(five, { key: 'Enter', repeat: true });
        expect(held.defaultPrevented).toBe(true);
    });
});

describe('NumericKeypad, busy', () => {
    it('keeps every key focusable at full strength and refuses every press', () => {
        const { container, changes, submits } = make({ value: '2468', minLength: 4, busy: true });
        expect(
            container.querySelector('[data-slot="numeric-keypad"]')!.getAttribute('aria-busy'),
        ).toBe('true');
        for (const name of ORDER) {
            const k = key(container, name);
            expect(k.getAttribute('aria-disabled')).toBe('true');
            expect(k.hasAttribute('disabled')).toBe(false);
            expect(classesOf(k)).not.toContain('opacity-50');
            fireEvent.pointerDown(k, { button: 0 });
            fireEvent.click(k);
            fireEvent.keyDown(k, { key: 'Enter' });
            fireEvent.keyDown(k, { key: ' ' });
            expect(k.getAttribute('data-pressed')).toBeNull();
        }
        expect(changes).toEqual([]);
        expect(submits).toEqual([]);
        const ok = key(container, 'submit');
        expect(ok.getAttribute('aria-busy')).toBe('true');
        const spinner = ok.querySelector('[data-slot="spinner"]');
        expect(ok.firstElementChild).toBe(spinner);
        expect(ok.textContent).toBe('OK');
    });
});

describe('NumericKeypad, disabled', () => {
    it('disables every key natively, out of the tab order, and wins over busy', () => {
        const { container, changes, submits } = make({
            value: '2468',
            disabled: true,
            busy: true,
        });
        expect(
            container.querySelector('[data-slot="numeric-keypad"]')!.getAttribute('aria-busy'),
        ).toBeNull();
        for (const name of ORDER) {
            const k = key(container, name);
            expect(k.hasAttribute('disabled')).toBe(true);
            expect(k.getAttribute('tabindex')).toBe('-1');
            expect(k.getAttribute('aria-disabled')).toBeNull();
            fireEvent.click(k);
        }
        expect(container.querySelector('[data-slot="spinner"]')).toBeNull();
        expect(changes).toEqual([]);
        expect(submits).toEqual([]);
    });
});

describe('NumericKeypad, the tab stop and the arrows', () => {
    const stops = (container: HTMLElement) =>
        [...container.querySelectorAll('[data-slot="numeric-keypad-key"]')]
            .filter((k) => k.getAttribute('tabindex') === '0')
            .map((k) => k.getAttribute('data-key'));

    it('keeps one key in the tab order, the one focused last', () => {
        const { container } = make({ value: '1' });
        expect(stops(container)).toEqual(['1']);
        fireEvent.focus(key(container, '8'));
        expect(stops(container)).toEqual(['8']);
    });

    it('moves in the drawn grid and clamps at its edges', () => {
        const { container } = make({ value: '1' });
        const go = (from: string, init: KeyboardEventInit) => {
            const k = key(container, from);
            act(() => k.focus());
            const event = keydown(k, init);
            return {
                at: (document.activeElement as HTMLElement).dataset.key,
                prevented: event.defaultPrevented,
            };
        };
        expect(go('8', { key: 'ArrowRight' })).toEqual({ at: '9', prevented: true });
        expect(go('9', { key: 'ArrowRight' })).toEqual({ at: '9', prevented: true });
        expect(go('9', { key: 'ArrowDown' })).toEqual({ at: 'submit', prevented: true });
        expect(go('submit', { key: 'ArrowDown' })).toEqual({ at: 'submit', prevented: true });
        expect(go('2', { key: 'ArrowUp' })).toEqual({ at: '2', prevented: true });
        expect(go('backspace', { key: 'ArrowLeft' })).toEqual({ at: 'backspace', prevented: true });
        expect(go('6', { key: 'Home' })).toEqual({ at: '4', prevented: true });
        expect(go('4', { key: 'End' })).toEqual({ at: '6', prevented: true });
        expect(go('5', { key: 'Home', ctrlKey: true })).toEqual({ at: '1', prevented: true });
        expect(go('5', { key: 'End', ctrlKey: true })).toEqual({ at: 'submit', prevented: true });
        expect(go('8', { key: 'ArrowRight', altKey: true })).toEqual({ at: '8', prevented: false });
        expect(stops(container)).toEqual(['8']);
    });
});

describe('NumericKeypad, the action', () => {
    it("draws the caller's control in OK's cell and skips it in the arrows", () => {
        const seen: { value: string; ready: boolean }[] = [];
        const { container, submits } = make({
            value: '1',
            minLength: 2,
            action: (scope) => {
                seen.push({ ...scope });
                return <Button>Start</Button>;
            },
        });
        const cell = container.querySelector('[data-slot="numeric-keypad-action"]')!;
        expect(cell.textContent).toBe('Start');
        expect(container.querySelector('[data-key="submit"]')).toBeNull();
        expect(seen.at(-1)).toEqual({ value: '1', ready: false });
        fireEvent.click(key(container, '0'));
        expect(seen.at(-1)).toEqual({ value: '10', ready: true });
        const go = (from: string, init: KeyboardEventInit) => {
            act(() => key(container, from).focus());
            keydown(key(container, from), init);
            return (document.activeElement as HTMLElement).dataset.key;
        };
        expect(go('0', { key: 'ArrowRight' })).toBe('0');
        expect(go('9', { key: 'ArrowDown' })).toBe('9');
        expect(go('5', { key: 'End', ctrlKey: true })).toBe('0');
        expect(submits).toEqual([]);
    });
});

describe('NumericKeypad, the announcement', () => {
    it('says nothing at mount and the count after each change, never a digit', () => {
        let clear = () => {};
        function Host() {
            const [value, setValue] = useState('');
            clear = () => setValue('');
            return <NumericKeypad value={value} onValueChange={setValue} />;
        }
        const { container } = render(<Host />);
        const status = container.querySelector('[data-slot="numeric-keypad-status"]')!;
        expect(status.getAttribute('role')).toBe('status');
        expect(status.textContent).toBe('');
        fireEvent.click(key(container, '7'));
        expect(status.textContent).toBe('Digits entered: 1');
        act(() => clear());
        expect(status.textContent).toBe('Digits entered: 0');
    });
});

describe('NumericKeypad, focus()', () => {
    it('focuses the tab stop, and does nothing while disabled', () => {
        const ref = createRef<{ focus(): void }>();
        const { container } = render(<NumericKeypad ref={ref} />);
        act(() => ref.current!.focus());
        expect(document.activeElement).toBe(key(container, '1'));
        cleanup();
        const off = createRef<{ focus(): void }>();
        render(<NumericKeypad ref={off} disabled />);
        act(() => off.current!.focus());
        expect(document.activeElement).toBe(document.body);
    });

    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('does not take a role or a direction, which the group writes itself', () => {
        // @ts-expect-error — the group's role is its own
        const role: Props = { role: 'list' };
        // @ts-expect-error — the grid is never mirrored
        const dir: Props = { dir: 'rtl' };
        expect([role, dir]).toHaveLength(2);
    });

    it('calls onSubmit with the value as a string, and its ref gives focus()', () => {
        const onSubmit: NonNullable<Props['onSubmit']> = (value: string) => void value;
        // @ts-expect-error — onSubmit is given the value, never a form event
        const wrong: Props = { onSubmit: (event: { preventDefault(): void }) => event };
        const ref: NonNullable<Props['ref']> = createRef<{ focus(): void }>();
        expect([onSubmit, wrong, ref]).toHaveLength(3);
    });
});

describe('NumericKeypad, a press whose keyup goes elsewhere', () => {
    it('lets a key go when it loses the focus, as when submit moves the focus on', () => {
        const { container } = make({ value: '1042' });
        const ok = key(container, 'submit');
        act(() => ok.focus());
        fireEvent.keyDown(ok, { key: 'Enter' });
        expect(ok.getAttribute('data-pressed')).toBe('');
        // The caller moves the focus in its submit handler; the keyup lands on the new focus.
        act(() => ok.blur());
        act(() => vi.advanceTimersByTime(120));
        expect(ok.getAttribute('data-pressed')).toBeNull();
    });

    it('lets a key go when it loses its pointer capture', () => {
        const { container } = make();
        const seven = key(container, '7');
        fireEvent.pointerDown(seven, { button: 0 });
        fireEvent.lostPointerCapture(seven);
        act(() => vi.advanceTimersByTime(120));
        expect(seven.getAttribute('data-pressed')).toBeNull();
    });

    it.each(['disabled', 'busy'] as const)(
        'lets every key go at once when the pad turns %s, and keeps it let go after',
        (state) => {
            const view = render(<NumericKeypad value="1042" />);
            const ok = key(view.container, 'submit');
            fireEvent.keyDown(ok, { key: 'Enter' });
            expect(ok.getAttribute('data-pressed')).toBe('');
            view.rerender(<NumericKeypad value="1042" {...{ [state]: true }} />);
            expect(ok.getAttribute('data-pressed')).toBeNull();
            view.rerender(<NumericKeypad value="1042" />);
            act(() => vi.advanceTimersByTime(500));
            expect(ok.getAttribute('data-pressed')).toBeNull();
        },
    );
});
