import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEscapeGuard } from './useEscapeGuard';

afterEach(cleanup);

function Probe({
    active,
    close = () => undefined,
}: {
    active: boolean;
    close?: (event: KeyboardEvent) => void;
}) {
    const ref = useRef<HTMLDivElement>(null);
    useEscapeGuard(ref, active, close);
    return (
        <div>
            <div ref={ref}>
                <input data-testid="inside" />
            </div>
            <input data-testid="outside" />
        </div>
    );
}

function press(el: Element, key = 'Escape', init: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    el.dispatchEvent(event);
    return event;
}

describe('useEscapeGuard', () => {
    it('cancels an Escape inside the element before a capture listener on the document', () => {
        const { getByTestId } = render(<Probe active />);
        const seen: boolean[] = [];
        const listen = (event: KeyboardEvent): void => {
            seen.push(event.defaultPrevented);
        };
        document.addEventListener('keydown', listen, { capture: true });
        try {
            press(getByTestId('inside'));
            press(getByTestId('outside'));
            press(getByTestId('inside'), 'Enter');
        } finally {
            document.removeEventListener('keydown', listen, { capture: true });
        }
        expect(seen).toEqual([true, false, false]);
    });

    it('leaves every key alone while it is not active', () => {
        const close = vi.fn();
        const { getByTestId } = render(<Probe active={false} close={close} />);
        expect(press(getByTestId('inside')).defaultPrevented).toBe(false);
        expect(close).not.toHaveBeenCalled();
    });

    it('closes the list itself on the Escape it cancels, whatever the target inside', () => {
        const close = vi.fn();
        const { getByTestId } = render(<Probe active close={close} />);
        press(getByTestId('outside'));
        press(getByTestId('inside'), 'Enter');
        expect(close).not.toHaveBeenCalled();
        expect(press(getByTestId('inside')).defaultPrevented).toBe(true);
        expect(close).toHaveBeenCalledTimes(1);
    });
    it('hands the action the event it cancelled', () => {
        const close = vi.fn();
        const { getByTestId } = render(<Probe active close={close} />);
        const event = press(getByTestId('inside'));
        expect(close).toHaveBeenCalledWith(event);
    });

    it('cancels the repeats of an Escape it took until the key goes up, after it stops being active', () => {
        const close = vi.fn();
        const { getByTestId, rerender } = render(<Probe active close={close} />);
        press(getByTestId('inside'));
        rerender(<Probe active={false} close={close} />);
        expect(press(getByTestId('inside'), 'Escape', { repeat: true }).defaultPrevented).toBe(
            true,
        );
        getByTestId('inside').dispatchEvent(
            new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }),
        );
        expect(press(getByTestId('inside'), 'Escape', { repeat: true }).defaultPrevented).toBe(
            false,
        );
        expect(press(getByTestId('inside')).defaultPrevented).toBe(false);
        expect(close).toHaveBeenCalledTimes(1);
    });

    it('leaves an Escape alone while an input method composes', () => {
        const close = vi.fn();
        const { getByTestId } = render(<Probe active close={close} />);
        expect(press(getByTestId('inside'), 'Escape', { isComposing: true }).defaultPrevented).toBe(
            false,
        );
        expect(close).not.toHaveBeenCalled();
    });
});

/*
 * The window-level hold this branch adds on top: the press the guard takes arms `holdEscape()`,
 * which swallows the repeats of that key wherever focus has gone, until the key comes up.
 */
describe('holdEscape', () => {
    /** Listeners live on `window` now, counted by kind, read off the calls that add and remove them. */
    function track() {
        const add = vi.spyOn(window, 'addEventListener');
        const remove = vi.spyOn(window, 'removeEventListener');
        const count = (type: string): number => {
            const live = new Set<unknown>();
            const calls = [
                ...add.mock.calls.map((call, i) => ({
                    on: true,
                    call,
                    at: add.mock.invocationCallOrder[i]!,
                })),
                ...remove.mock.calls.map((call, i) => ({
                    on: false,
                    call,
                    at: remove.mock.invocationCallOrder[i]!,
                })),
            ].sort((a, b) => a.at - b.at);
            for (const { on, call } of calls) {
                if (call[0] !== type) continue;
                if (on) live.add(call[1]);
                else live.delete(call[1]);
            }
            return live.size;
        };
        return {
            count,
            restore: () => {
                add.mockRestore();
                remove.mockRestore();
            },
        };
    }

    function keyup(el: Element, key = 'Escape'): void {
        el.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
    }

    it('swallows the repeats of the Escape it took wherever focus went, until the key is up', () => {
        const { getByTestId, rerender } = render(<Probe active />);
        const seen: string[] = [];
        const listen = (event: KeyboardEvent): void => {
            seen.push(`${event.repeat ? 'repeat' : 'press'}:${event.defaultPrevented}`);
        };
        document.addEventListener('keydown', listen, { capture: true });
        try {
            press(getByTestId('inside'));
            rerender(<Probe active={false} />);
            const repeat = press(getByTestId('outside'), 'Escape', { repeat: true });
            expect(repeat.defaultPrevented).toBe(true);
            keyup(getByTestId('outside'));
            expect(press(getByTestId('outside')).defaultPrevented).toBe(false);
        } finally {
            document.removeEventListener('keydown', listen, { capture: true });
        }
        expect(seen).toEqual(['press:true', 'press:false']);
    });

    it('never swallows a fresh press, though the key never came up', () => {
        const close = vi.fn();
        const { getByTestId, rerender } = render(<Probe active close={close} />);
        press(getByTestId('inside'));
        rerender(<Probe active={false} close={close} />);
        expect(press(getByTestId('outside'), 'Escape', { repeat: true }).defaultPrevented).toBe(
            true,
        );
        // Another key going up leaves the hold armed.
        keyup(getByTestId('outside'), 'Shift');
        expect(press(getByTestId('outside'), 'Escape', { repeat: true }).defaultPrevented).toBe(
            true,
        );
        // No Escape keyup ever arrives: the next fresh press passes, and ends the hold.
        expect(press(getByTestId('outside')).defaultPrevented).toBe(false);
        expect(press(getByTestId('outside'), 'Escape', { repeat: true }).defaultPrevented).toBe(
            false,
        );
        expect(close).toHaveBeenCalledTimes(1);
    });

    it('leaves at most one listener of each kind over 50 cycles, and none after release', () => {
        const t = track();
        try {
            const { getByTestId, rerender, unmount } = render(<Probe active />);
            // The guard's own two, while mounted.
            expect([t.count('keydown'), t.count('keyup'), t.count('blur')]).toEqual([1, 1, 0]);
            for (let i = 0; i < 50; i += 1) {
                rerender(<Probe active />);
                press(getByTestId('inside'));
                press(getByTestId('inside'), 'Escape', { repeat: true });
                // The guard's two and the hold's three.
                expect([t.count('keydown'), t.count('keyup'), t.count('blur')]).toEqual([2, 2, 1]);
                rerender(<Probe active={false} />);
                if (i % 2 === 0) keyup(getByTestId('outside'));
                else window.dispatchEvent(new Event('blur'));
                expect([t.count('keydown'), t.count('keyup'), t.count('blur')]).toEqual([1, 1, 0]);
            }
            // A hold left armed is released by the next fresh press, and the unmount takes the rest.
            rerender(<Probe active />);
            press(getByTestId('inside'));
            unmount();
            expect([t.count('keydown'), t.count('keyup'), t.count('blur')]).toEqual([1, 1, 1]);
            document.body.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            expect([t.count('keydown'), t.count('keyup'), t.count('blur')]).toEqual([0, 0, 0]);
        } finally {
            t.restore();
        }
    });
});
