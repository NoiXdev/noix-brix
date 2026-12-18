import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useLayoutEffect, useState, type ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BlockingScreen } from '../blocking-screen';
import { Dialog } from '../dialog';
import { Input } from '../input';
import { NumericKeypad } from './NumericKeypad';

// The bench screen takes a repair job's number from the workshop's USB number pad as well as from
// the pad on the screen.

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

type Props = Partial<ComponentProps<typeof NumericKeypad>>;

interface Seen {
    value: string;
    submits: string[];
}

/** What a pad was given: the value it shows and the submits. */
function recorder(start = ''): Seen & { change(value: string): void; submit(value: string): void } {
    const seen = {
        value: start,
        submits: [] as string[],
        change(value: string) {
            seen.value = value;
        },
        submit(value: string) {
            seen.submits.push(value);
        },
    };
    return seen;
}

/** A pad whose value follows its own changes, reporting them to `seen`. */
function Pad({ seen, value: start = '', ...props }: Props & { seen: ReturnType<typeof recorder> }) {
    const [value, setValue] = useState(start);
    const { change, submit } = seen;
    return (
        <NumericKeypad
            {...props}
            value={value}
            onValueChange={(next) => {
                change(next);
                setValue(next);
            }}
            onSubmit={submit}
        />
    );
}

function pad(props: Props = {}) {
    const seen = recorder(props.value);
    const view = render(<Pad {...props} seen={seen} />);
    return { ...view, seen };
}

function type(key: string, init: KeyboardEventInit = {}, target: EventTarget = document.body) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    act(() => {
        target.dispatchEvent(event);
    });
    return event;
}

const keyOf = (root: ParentNode, name: string): HTMLElement =>
    root.querySelector(`[data-slot="numeric-keypad-key"][data-key="${name}"]`) as HTMLElement;

describe('NumericKeypad, hardware keys', () => {
    it('takes digits typed with nothing focused, flashing each key and preventing it', () => {
        const { container, seen } = pad();
        for (const digit of ['1', '0', '4', '2']) {
            expect(type(digit).defaultPrevented).toBe(true);
            expect(keyOf(container, digit).dataset.pressed).toBe('');
        }
        expect(seen.value).toBe('1042');
        act(() => vi.advanceTimersByTime(120));
        expect(keyOf(container, '2').dataset.pressed).toBeUndefined();
    });

    it('takes a number pad digit and leaves its End alone', () => {
        const { seen } = pad();
        type('4', { code: 'Numpad4' });
        const end = type('End', { code: 'Numpad1' });
        expect(seen.value).toBe('4');
        expect(end.defaultPrevented).toBe(false);
    });

    it('takes the last digit with Backspace and clears with Delete, which flashes nothing', () => {
        const { container, seen } = pad({ value: '1042' });
        type('Backspace');
        expect(seen.value).toBe('104');
        expect(keyOf(container, 'backspace').dataset.pressed).toBe('');
        act(() => vi.advanceTimersByTime(120));
        expect(type('Delete').defaultPrevented).toBe(true);
        expect(seen.value).toBe('');
        expect(container.querySelector('[data-pressed]')).toBeNull();
    });

    it('presses OK on Enter at the minimum, and leaves Enter alone below it', () => {
        const below = pad({ value: '24', minLength: 4 });
        expect(type('Enter').defaultPrevented).toBe(false);
        expect(below.seen.submits).toEqual([]);
        cleanup();
        const at = pad({ value: '2468', minLength: 4 });
        expect(type('Enter').defaultPrevented).toBe(true);
        expect(at.seen.submits).toEqual(['2468']);
        expect(keyOf(at.container, 'submit').dataset.pressed).toBe('');
        type('Enter', { repeat: true });
        expect(at.seen.submits).toEqual(['2468']);
    });

    it('submits nothing on Enter with the action slot', () => {
        const { seen } = pad({ value: '2468', action: <span>Start</span> });
        expect(type('Enter').defaultPrevented).toBe(false);
        expect(seen.submits).toEqual([]);
    });

    it('refuses a digit at maxLength, still flashing its key and preventing it', () => {
        const { container, seen } = pad({ value: '2468', maxLength: 4 });
        expect(type('5').defaultPrevented).toBe(true);
        expect(seen.value).toBe('2468');
        expect(keyOf(container, '5').dataset.pressed).toBe('');
    });

    it('leaves a key alone with a modifier held, or already prevented', () => {
        const { seen } = pad();
        for (const init of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }])
            expect(type('7', init).defaultPrevented).toBe(false);
        const first = (event: KeyboardEvent) => event.preventDefault();
        document.body.addEventListener('keydown', first);
        type('7');
        document.body.removeEventListener('keydown', first);
        expect(seen.value).toBe('');
    });

    it('leaves a field beside the pad to type its own digit, once', () => {
        const seen = recorder();
        const { container } = render(
            <>
                <Input aria-label="Job number" />
                <Pad seen={seen} />
            </>,
        );
        const input = container.querySelector('input') as HTMLInputElement;
        expect(type('7', {}, input).defaultPrevented).toBe(false);
        expect(seen.value).toBe('');
    });

    it('leaves Enter on a button elsewhere to that button', () => {
        const { seen } = pad({ value: '2468' });
        const button = document.body.appendChild(document.createElement('button'));
        expect(type('Enter', {}, button).defaultPrevented).toBe(false);
        expect(seen.submits).toEqual([]);
        button.remove();
    });

    it('takes nothing while busy, disabled, or with hardwareKeys off', () => {
        for (const props of [{ busy: true }, { disabled: true }, { hardwareKeys: false }]) {
            const { seen } = pad(props);
            expect(type('7').defaultPrevented).toBe(false);
            expect(seen.value).toBe('');
            cleanup();
        }
    });

    it('leaves no listener behind when it unmounts, and one claim under StrictMode', () => {
        const removed = vi.spyOn(window, 'removeEventListener');
        const seen = recorder();
        const view = render(
            <StrictMode>
                <Pad seen={seen} />
            </StrictMode>,
        );
        type('7');
        expect(seen.value).toBe('7');
        view.unmount();
        expect(removed.mock.calls.some(([name]) => name === 'keydown')).toBe(true);
        expect(type('8').defaultPrevented).toBe(false);
        // A second pad mounted after StrictMode's double effect takes the keys alone.
        const after = pad();
        type('9');
        expect(after.seen.value).toBe('9');
    });

    it('takes a digit typed on a focused key, and leaves Enter there to that key', () => {
        const { container, seen } = pad();
        const five = keyOf(container, '5');
        act(() => five.focus());
        expect(type('3', {}, five).defaultPrevented).toBe(true);
        expect(seen.value).toBe('3');
        expect(type('Enter', {}, five).defaultPrevented).toBe(false);
        fireEvent.click(five);
        expect(seen.value).toBe('35');
        expect(seen.submits).toEqual([]);
    });

    it('gives the keys to the pad mounted last, and back when it leaves or turns them off', () => {
        const first = recorder();
        const second = recorder();
        const view = render(
            <>
                <Pad seen={first} />
                <Pad seen={second} />
            </>,
        );
        type('1');
        expect([first.value, second.value]).toEqual(['', '1']);
        view.rerender(
            <>
                <Pad seen={first} />
                <Pad seen={second} hardwareKeys={false} />
            </>,
        );
        type('2');
        expect([first.value, second.value]).toEqual(['2', '1']);
        view.rerender(
            <>
                <Pad seen={first} />
                <Pad seen={second} />
            </>,
        );
        type('3');
        expect([first.value, second.value]).toEqual(['2', '13']);
        view.rerender(
            <>
                <Pad seen={first} />
            </>,
        );
        type('4');
        expect(first.value).toBe('24');
    });

    it('takes nothing behind an open dialog, and takes keys inside one', () => {
        const outside = recorder();
        const inside = recorder();
        const view = render(
            <>
                <Pad seen={outside} />
                <Dialog open title="Open a job">
                    <Pad seen={inside} />
                </Dialog>
            </>,
        );
        type('7');
        expect([outside.value, inside.value]).toEqual(['', '7']);
        view.rerender(
            <>
                <Pad seen={outside} />
            </>,
        );
        act(() => vi.runAllTimers());
        type('8');
        expect(outside.value).toBe('8');
    });

    it('takes nothing behind a dialog opened over it', () => {
        const outside = recorder();
        const view = render(<Pad seen={outside} />);
        view.rerender(
            <>
                <Pad seen={outside} />
                <Dialog open title="Job summary">
                    <p>Body</p>
                </Dialog>
            </>,
        );
        const event = type('7');
        expect(event.defaultPrevented).toBe(false);
        expect(outside.value).toBe('');
    });

    it('takes nothing while an overlay blocking screen is open elsewhere', () => {
        const { seen } = pad();
        render(<BlockingScreen title="Back shortly" mode="overlay" open />);
        expect(document.querySelector('[aria-modal="true"]')).not.toBeNull();
        type('7');
        expect(seen.value).toBe('');
    });

    it('never handles Escape', () => {
        pad();
        expect(type('Escape').defaultPrevented).toBe(false);
    });
});

describe('NumericKeypad, the claim follows what the pad can do', () => {
    it.each(['disabled', 'busy'] as const)(
        'holds no claim while %s, so the pad before it takes the keys, and claims them after',
        (state) => {
            const first = recorder();
            const later = recorder();
            const view = render(
                <>
                    <Pad seen={first} />
                    <Pad seen={later} {...{ [state]: true }} />
                </>,
            );
            type('1');
            expect([first.value, later.value]).toEqual(['1', '']);
            view.rerender(
                <>
                    <Pad seen={first} />
                    <Pad seen={later} />
                </>,
            );
            type('2');
            expect([first.value, later.value]).toEqual(['1', '2']);
        },
    );

    it('takes nothing while it is drawn hidden', () => {
        const seen = recorder();
        const view = render(
            <div hidden>
                <Pad seen={seen} />
            </div>,
        );
        expect(type('5').defaultPrevented).toBe(false);
        expect(seen.value).toBe('');
        view.rerender(
            <div>
                <Pad seen={seen} />
            </div>,
        );
        expect(type('5').defaultPrevented).toBe(true);
        expect(seen.value).toBe('5');
    });

    it('leaves the keys to the pad before it while it is drawn hidden', () => {
        const first = recorder();
        const later = recorder();
        const view = render(
            <>
                <Pad seen={first} />
                <div hidden>
                    <Pad seen={later} />
                </div>
            </>,
        );
        type('1');
        expect([first.value, later.value]).toEqual(['1', '']);
        view.rerender(
            <>
                <Pad seen={first} />
                <div>
                    <Pad seen={later} />
                </div>
            </>,
        );
        type('2');
        expect([first.value, later.value]).toEqual(['1', '2']);
    });

    it('reads the render just committed for a key that lands before the passive effects', () => {
        const changes: string[] = [];
        /** Types a digit from a layout effect, after the pad's own layout effects in one commit. */
        function Typist({ fire }: { fire: boolean }) {
            useLayoutEffect(() => {
                if (!fire) return;
                document.body.dispatchEvent(
                    new KeyboardEvent('keydown', { key: '3', bubbles: true, cancelable: true }),
                );
            }, [fire]);
            return null;
        }
        function Host() {
            const [value, setValue] = useState('');
            const [fire, setFire] = useState(false);
            return (
                <>
                    <NumericKeypad
                        value={value}
                        onValueChange={(next) => {
                            changes.push(next);
                            setValue(next);
                        }}
                    />
                    <Typist fire={fire} />
                    <button
                        type="button"
                        data-testid="restore"
                        tabIndex={-1}
                        onClick={() => {
                            setValue('12');
                            setFire(true);
                        }}
                    />
                </>
            );
        }
        const view = render(<Host />);
        act(() => {
            (view.getByTestId('restore') as HTMLButtonElement).click();
        });
        expect(changes).toEqual(['123']);
    });
});
