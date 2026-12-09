import { cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { useEscapeGuard } from './useEscapeGuard';

afterEach(cleanup);

function Probe({ active }: { active: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    useEscapeGuard(ref, active);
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
        const { getByTestId } = render(<Probe active={false} />);
        expect(press(getByTestId('inside')).defaultPrevented).toBe(false);
    });
});
