import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useLayoutEffect, useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePointerDrag, type FamilyPointerDrag } from './usePointerDrag';

const pointer = (type: string, x: number, y: number) =>
    new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
    });

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

/** The hook's last return, filled from the harness's effect. */
const seen: { drag: FamilyPointerDrag | null } = { drag: null };
const onChange = vi.fn();

function Harness() {
    const root = useRef<HTMLDivElement | null>(null);
    const list = useRef<HTMLUListElement | null>(null);
    const drag = usePointerDrag(root, {
        containers: () =>
            list.current === null
                ? []
                : [
                      {
                          id: 'list',
                          element: list.current,
                          items: [...list.current.children].map((element) => ({
                              id: (element as HTMLElement).dataset.id!,
                              element,
                          })),
                      },
                  ],
        onChange,
    });
    useLayoutEffect(() => {
        seen.drag = drag;
    });
    return (
        <div ref={root}>
            <ul ref={list}>
                <li data-id="a">
                    <button type="button" onPointerDown={(event) => drag.press(event, 'a')} />
                </li>
                <li data-id="b" />
            </ul>
        </div>
    );
}

/** The listeners on the window and the document still registered, by type, function and phase. */
function listenerLedger() {
    const live = new Set<string>();
    const ids = new WeakMap<object, number>();
    let next = 0;
    const idOf = (fn: unknown) => {
        if (typeof fn !== 'function' && (typeof fn !== 'object' || fn === null)) return 0;
        if (!ids.has(fn)) ids.set(fn, (next += 1));
        return ids.get(fn)!;
    };
    const keyOf = (name: string, args: unknown[]) => {
        const options = args[2];
        const capture =
            typeof options === 'boolean'
                ? options
                : Boolean((options as AddEventListenerOptions | undefined)?.capture);
        return `${name}:${String(args[0])}:${idOf(args[1])}:${capture}`;
    };
    const spies = (
        [
            [window, 'window'],
            [document, 'document'],
        ] as const
    ).flatMap(([target, name]) => {
        const add = target.addEventListener.bind(target);
        const remove = target.removeEventListener.bind(target);
        return [
            vi.spyOn(target, 'addEventListener').mockImplementation((...args: unknown[]) => {
                live.add(keyOf(name, args));
                (add as (...rest: unknown[]) => void)(...args);
            }),
            vi.spyOn(target, 'removeEventListener').mockImplementation((...args: unknown[]) => {
                live.delete(keyOf(name, args));
                (remove as (...rest: unknown[]) => void)(...args);
            }),
        ];
    });
    return {
        open: () => live.size,
        restore: () => spies.forEach((spy) => spy.mockRestore()),
    };
}

describe('usePointerDrag', () => {
    it('holds the engine’s state and tells every change with the state before it', () => {
        const view = render(<Harness />);
        expect(seen.drag!.state.phase).toBe('idle');
        act(() => {
            view.container.querySelector('button')!.dispatchEvent(pointer('pointerdown', 5, 5));
        });
        expect(seen.drag!.state.phase).toBe('pressing');
        expect(onChange).toHaveBeenLastCalledWith(
            expect.objectContaining({ phase: 'pressing', id: 'a' }),
            expect.objectContaining({ phase: 'idle' }),
        );
        act(() => {
            window.dispatchEvent(pointer('pointermove', 5, 40));
        });
        expect(seen.drag!.state.phase).toBe('dragging');
        act(() => seen.drag!.cancel());
        expect(seen.drag!.state.phase).toBe('idle');
    });

    it('leaves one engine under StrictMode, and takes every listener with it on unmount', () => {
        onChange.mockClear();
        const ledger = listenerLedger();
        const view = render(
            <StrictMode>
                <Harness />
            </StrictMode>,
        );
        act(() => {
            view.container.querySelector('button')!.dispatchEvent(pointer('pointerdown', 5, 5));
        });
        act(() => {
            window.dispatchEvent(pointer('pointermove', 5, 40));
        });
        expect(seen.drag!.state.phase).toBe('dragging');
        // One engine answered: one drag began, not two.
        expect(
            onChange.mock.calls.filter(
                ([next, previous]) => next.phase === 'dragging' && previous.phase !== 'dragging',
            ),
        ).toHaveLength(1);
        expect(document.documentElement.style.userSelect).toBe('none');
        view.unmount();
        expect(ledger.open()).toBe(0);
        ledger.restore();
        expect(document.documentElement.style.userSelect).toBe('');
    });
});
