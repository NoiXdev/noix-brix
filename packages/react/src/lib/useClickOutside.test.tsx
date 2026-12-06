import { useRef } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useClickOutside } from './useClickOutside';

afterEach(cleanup);

function Probe({ onOutside, enabled }: { onOutside: () => void; enabled?: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    useClickOutside(ref, onOutside, enabled);
    return (
        <div>
            <div ref={ref} data-testid="inside">
                <button type="button">in</button>
            </div>
            <button type="button" data-testid="outside">
                out
            </button>
        </div>
    );
}

describe('useClickOutside', () => {
    it('reports a press outside the element and not one inside it', () => {
        const onOutside = vi.fn();
        const { getByTestId, getByText } = render(<Probe onOutside={onOutside} />);

        fireEvent.pointerDown(getByText('in'));
        fireEvent.pointerDown(getByTestId('inside'));
        expect(onOutside).not.toHaveBeenCalled();

        fireEvent.pointerDown(getByTestId('outside'));
        expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it('listens only while enabled', () => {
        const onOutside = vi.fn();
        const { getByTestId, rerender } = render(<Probe onOutside={onOutside} enabled={false} />);

        fireEvent.pointerDown(getByTestId('outside'));
        expect(onOutside).not.toHaveBeenCalled();

        rerender(<Probe onOutside={onOutside} enabled />);
        fireEvent.pointerDown(getByTestId('outside'));
        expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it('calls the handler of the latest render and stops listening on unmount', () => {
        const first = vi.fn();
        const second = vi.fn();
        const { getByTestId, rerender, unmount } = render(<Probe onOutside={first} />);
        rerender(<Probe onOutside={second} />);

        fireEvent.pointerDown(getByTestId('outside'));
        expect(first).not.toHaveBeenCalled();
        expect(second).toHaveBeenCalledTimes(1);

        unmount();
        fireEvent.pointerDown(document.body);
        expect(second).toHaveBeenCalledTimes(1);
    });
});
