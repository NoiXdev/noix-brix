import { cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, test } from 'vitest';
import { pointerHighlight } from './pointerHighlight';

/**
 * A synthetic event is only worth something if a **real React listener** hears it: React does
 * not listen to `mouseenter` at all (it derives `onMouseEnter` from `mouseover`), and it batches
 * the state an handler sets. Each row below is a React row of one of the four kinds the Vue
 * helper drives, with its mark written from state, so the cases prove the highlight reaches the
 * DOM through React's own path and not through a bare native listener.
 */
afterEach(cleanup);

// The instrument is not inside a test's `act`, so the case is not either: with the act
// environment on, React would warn about every update this helper provokes, which is noise about
// the harness and not about the helper.
beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;
});

function Row({ on, mark }: { on: 'pointermove' | 'mousemove' | 'mouseenter'; mark: string }) {
    const [lit, setLit] = useState(false);
    const handlers =
        on === 'pointermove'
            ? { onPointerMove: () => setLit(true) }
            : on === 'mousemove'
              ? { onMouseMove: () => setLit(true) }
              : { onMouseEnter: () => setLit(true) };
    const marker = lit ? { [mark]: '' } : {};

    return (
        <ul>
            <li data-testid="row" {...handlers} {...marker}>
                row
            </li>
        </ul>
    );
}

describe('the React pointer highlight', () => {
    test.each([
        ['onPointerMove', 'pointermove', 'data-highlighted'],
        ['onMouseMove', 'mousemove', 'data-active'],
        ['onMouseEnter', 'mouseenter', 'data-active'],
    ] as const)('lights a row that uses %s', async (_name, on, mark) => {
        const { getByTestId } = render(<Row on={on} mark={mark} />);
        const el = getByTestId('row');
        await pointerHighlight(el, mark, 'the row');
        expect(el.hasAttribute(mark)).toBe(true);
    });

    test('throws, naming the row, when React never lit it', async () => {
        const { getByTestId } = render(
            <ul>
                <li data-testid="dark">row</li>
            </ul>,
        );
        await expect(
            pointerHighlight(getByTestId('dark'), 'data-highlighted', 'the dark row'),
        ).rejects.toThrow(/the pointer over the dark row left no data-highlighted/);
    });
});
