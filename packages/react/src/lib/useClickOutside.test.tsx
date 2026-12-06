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

// A pointer click carries a click count; a keyboard activation does not (`detail` is 0), which
// is the one click the hook closes on without having seen a press.
const click = (el: Element): boolean => fireEvent.click(el, { detail: 1 });

describe('useClickOutside', () => {
    it('reports a click outside the element and not one inside it', () => {
        const onOutside = vi.fn();
        const { getByTestId, getByText } = render(<Probe onOutside={onOutside} />);

        click(getByText('in'));
        click(getByTestId('inside'));
        expect(onOutside).not.toHaveBeenCalled();

        click(getByTestId('outside'));
        expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it('does not close on a press alone: the click is what closes', () => {
        const onOutside = vi.fn();
        const { getByTestId } = render(<Probe onOutside={onOutside} />);

        fireEvent.pointerDown(getByTestId('outside'));
        expect(onOutside).not.toHaveBeenCalled();
    });

    // A right-button press opens the context menu and never produces a click.
    it('does not close on a right-button press alone', () => {
        const onOutside = vi.fn();
        const { getByTestId } = render(<Probe onOutside={onOutside} />);

        fireEvent.pointerDown(getByTestId('outside'), { button: 2 });
        fireEvent.contextMenu(getByTestId('outside'));
        expect(onOutside).not.toHaveBeenCalled();
    });

    // A drag that starts in a text field and is released outside it clicks the common ancestor.
    it('does not close on a click whose press began inside the element', () => {
        const onOutside = vi.fn();
        const { getByText, getByTestId } = render(<Probe onOutside={onOutside} />);

        fireEvent.pointerDown(getByText('in'));
        click(getByTestId('outside'));
        expect(onOutside).not.toHaveBeenCalled();

        // The press that began inside is spent: the next plain outside click closes.
        fireEvent.pointerDown(getByTestId('outside'));
        click(getByTestId('outside'));
        expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it('closes on a press and a click that both land outside', () => {
        const onOutside = vi.fn();
        const { getByTestId } = render(<Probe onOutside={onOutside} />);

        fireEvent.pointerDown(getByTestId('outside'));
        click(getByTestId('outside'));
        expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it('closes on a click that had no press, as a keyboard activation does', () => {
        const onOutside = vi.fn();
        const { getByTestId } = render(<Probe onOutside={onOutside} />);

        fireEvent.click(getByTestId('outside'), { detail: 0 });
        expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it('listens only while enabled', () => {
        const onOutside = vi.fn();
        const { getByTestId, rerender } = render(<Probe onOutside={onOutside} enabled={false} />);

        click(getByTestId('outside'));
        expect(onOutside).not.toHaveBeenCalled();

        rerender(<Probe onOutside={onOutside} enabled />);
        click(getByTestId('outside'));
        expect(onOutside).toHaveBeenCalledTimes(1);

        rerender(<Probe onOutside={onOutside} enabled={false} />);
        click(getByTestId('outside'));
        expect(onOutside).toHaveBeenCalledTimes(1);
    });

    it('calls the handler of the latest render and stops listening on unmount', () => {
        const first = vi.fn();
        const second = vi.fn();
        const { getByTestId, rerender, unmount } = render(<Probe onOutside={first} />);
        rerender(<Probe onOutside={second} />);

        click(getByTestId('outside'));
        expect(first).not.toHaveBeenCalled();
        expect(second).toHaveBeenCalledTimes(1);

        unmount();
        click(document.body);
        expect(second).toHaveBeenCalledTimes(1);
    });
});
