import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useEscapeGuard } from './useEscapeGuard';

afterEach(cleanup);

function Probe({ active, close = () => undefined }: { active: boolean; close?: () => void }) {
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

function press(el: Element, key = 'Escape'): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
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
});
