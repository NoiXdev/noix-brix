import type { DashboardItem } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useEffect, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '../dialog';
import { DashboardGrid, type DashboardGridProps } from './DashboardGrid';

const BASE: DashboardItem[] = [
    { id: 'A', label: 'On the bench', x: 0, y: 0, w: 3, h: 2, minW: 2, maxW: 4, minH: 2, maxH: 3 },
    { id: 'B', label: 'Ready for pick-up', x: 3, y: 0, w: 3, h: 2 },
    { id: 'C', label: 'Parts below reorder level', x: 6, y: 0, w: 3, h: 2 },
    { id: 'D', label: 'Average turnaround', x: 9, y: 0, w: 3, h: 2 },
    { id: 'E', label: 'Jobs in, last 8 weeks', x: 0, y: 2, w: 8, h: 4 },
    { id: 'F', label: 'Due today', x: 8, y: 2, w: 4, h: 4 },
];

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

/** The grid's width from here on, as a ResizeObserver reports it; the last observer is the grid's. */
function stubObserver() {
    const observers: ResizeObserverCallback[] = [];
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(callback: ResizeObserverCallback) {
                observers.push(callback);
            }
            observe() {}
            disconnect() {}
        },
    );
    return async (width: number) => {
        await act(async () =>
            observers.at(-1)!([{ contentRect: { width } } as ResizeObserverEntry], {} as never),
        );
        await settle();
    };
}
const live = () => document.querySelector('[data-slot="dashboard-grid-live"]');

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));

const written: DashboardItem[][] = [];
const moves: unknown[] = [];
const resizes: unknown[] = [];

/** A caller that owns the layout and takes every new one, as the grid expects. */
function Host({
    start = BASE,
    ...gridProps
}: { start?: DashboardItem[] } & Partial<DashboardGridProps<DashboardItem>>) {
    const [layout, setLayout] = useState(start);
    return (
        <DashboardGrid
            value={layout}
            label="Workshop overview"
            editing
            onMove={(move) => moves.push(move)}
            onResize={(resize) => resizes.push(resize)}
            {...gridProps}
            onValueChange={(next) => {
                written.push(next);
                setLayout(next);
            }}
        />
    );
}

async function make(node: ReactNode = <Host />) {
    written.length = 0;
    moves.length = 0;
    resizes.length = 0;
    const view = render(node);
    await settle();
    return view;
}

const itemOf = (id: string) =>
    document.querySelector<HTMLElement>(`[data-slot="dashboard-grid-item"][data-item="${id}"]`)!;
const moveOf = (id: string) =>
    itemOf(id).querySelector<HTMLElement>('[data-slot="dashboard-grid-move"]')!;
const resizeOf = (id: string) =>
    itemOf(id).querySelector<HTMLElement>('[data-slot="dashboard-grid-resize"]')!;
const order = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="dashboard-grid-item"]')].map(
        (item) => item.dataset.item,
    );
const rowOf = (id: string) => itemOf(id).style.getPropertyValue('--dashboard-grid-row');
const liveText = () =>
    document
        .querySelector('[data-slot="dashboard-grid-live"]')!
        .textContent!.replaceAll(String.fromCharCode(0xa0), '')
        .trim();
const hint = () => document.querySelector('[data-slot="dashboard-grid-hint"]');
const readout = () => document.querySelector('[data-slot="dashboard-grid-readout"]');

async function press(target: Element, key: string): Promise<KeyboardEvent> {
    const down = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    await act(async () => {
        target.dispatchEvent(down);
        target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    });
    await settle();
    return down;
}

/** Holds a key down past the repeat delay: a keydown, a repeated one, then the keyup. */
async function hold(target: Element, key: string): Promise<void> {
    await act(async () => {
        target.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
        );
    });
    await settle();
    const again = document.activeElement ?? target;
    await act(async () => {
        again.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, repeat: true }),
        );
        again.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    });
    await settle();
}

/** Presses each key on whatever holds the focus, as a person would. */
async function keys(...pressed: string[]): Promise<void> {
    for (const key of pressed) await press(document.activeElement ?? document.body, key);
}

async function focus(element: HTMLElement): Promise<void> {
    await act(async () => element.focus());
}

const log = { open: true };
function InDialog() {
    const [open, setOpen] = useState(true);
    useEffect(() => {
        log.open = open;
    });
    return (
        <Dialog open={open} onOpenChange={setOpen} title="Overview">
            <Host />
        </Dialog>
    );
}

describe('DashboardGrid by keyboard', () => {
    it('moves by keyboard, pushes what is in the way and emits on drop only', async () => {
        await make();
        await focus(moveOf('D'));
        await keys(' ');
        expect(liveText()).toBe('Average turnaround picked up, column 10 of 12, row 1.');
        expect(itemOf('D').className).toContain('ring-primary');
        expect(hint()).not.toBeNull();
        await keys('ArrowDown');
        expect(liveText()).toBe('Column 10 of 12, row 2. Pushed down: 1.');
        await keys('ArrowDown');
        expect(liveText()).toBe('Column 10 of 12, row 3. Pushed down: 1.');
        expect(rowOf('F')).toBe('5 / span 4');
        expect(order()).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
        expect(written).toHaveLength(0);

        await keys(' ');
        expect(written).toHaveLength(1);
        expect(written[0]!.map((item) => item.id)).toEqual(['A', 'B', 'C', 'D', 'E', 'F']);
        expect(written[0]!.find((item) => item.id === 'D')).toMatchObject({ x: 9, y: 2 });
        expect(written[0]!.find((item) => item.id === 'F')).toMatchObject({ x: 8, y: 4 });
        expect(moves).toEqual([{ id: 'D', from: { x: 9, y: 0 }, to: { x: 9, y: 2 } }]);
        expect(liveText()).toBe('Average turnaround dropped at column 10 of 12, row 3.');
        expect(document.activeElement).toBe(moveOf('D'));
        expect(order()).toEqual(['A', 'B', 'C', 'E', 'D', 'F']);
        expect(hint()).toBeNull();
    });

    it('picks up and drops with Enter, and goes to either end with Home and End', async () => {
        await make();
        await focus(moveOf('B'));
        await keys('Enter', 'End');
        expect(liveText()).toBe('Column 10 of 12, row 1. Pushed down: 2.');
        await keys('Home');
        expect(liveText()).toBe('Column 1 of 12, row 1. Pushed down: 2.');
        await keys('Enter');
        expect(moves).toEqual([{ id: 'B', from: { x: 3, y: 0 }, to: { x: 0, y: 0 } }]);
    });

    it('clamps at an end and says the place again', async () => {
        await make();
        await focus(moveOf('D'));
        await keys(' ', 'ArrowRight');
        expect(liveText()).toBe('Column 10 of 12, row 1.');
        await keys('ArrowUp');
        expect(liveText()).toBe('Column 10 of 12, row 1.');
        await keys(' ');
        expect(written).toHaveLength(0);
        expect(moves).toHaveLength(0);
    });

    it('moves in the reading direction under rtl', async () => {
        await make(
            <div dir="rtl">
                <Host />
            </div>,
        );
        await focus(moveOf('B'));
        await keys(' ', 'ArrowLeft');
        expect(liveText()).toBe('Column 5 of 12, row 1. Pushed down: 3.');
        await keys('ArrowRight', 'ArrowRight');
        expect(liveText()).toBe('Column 3 of 12, row 1. Pushed down: 2.');
    });

    it('puts everything back on Escape, emits nothing and says where it is', async () => {
        await make();
        await focus(moveOf('D'));
        const reached: string[] = [];
        document.body.addEventListener('keydown', (event) => reached.push(event.key));
        await keys(' ', 'ArrowDown', 'ArrowDown');
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(reached).not.toContain('Escape');
        expect(rowOf('F')).toBe('3 / span 4');
        expect(written).toHaveLength(0);
        expect(liveText()).toBe('Cancelled. Average turnaround is back at column 10 of 12, row 1.');
        expect(document.activeElement).toBe(moveOf('D'));
    });

    it('lets Escape pass at rest', async () => {
        await make();
        await focus(moveOf('D'));
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(false);
    });

    it('consumes Escape inside a dialog, and the next one is the dialog’s', async () => {
        await make(<InDialog />);
        await settle();
        await focus(moveOf('D'));
        await keys(' ', 'ArrowDown', 'Escape');
        expect(log.open).toBe(true);
        expect(written).toHaveLength(0);
        await keys('Escape');
        expect(log.open).toBe(false);
    });

    it('keeps a dialog open under a held Escape', async () => {
        await make(<InDialog />);
        await settle();
        await focus(moveOf('D'));
        await keys(' ', 'ArrowDown');
        await hold(document.activeElement!, 'Escape');
        expect(log.open).toBe(true);
        expect(rowOf('F')).toBe('3 / span 4');
    });

    it('drops on Tab and lets the focus move on', async () => {
        await make();
        await focus(moveOf('D'));
        await keys(' ', 'ArrowDown');
        const down = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        await act(async () => {
            moveOf('D').dispatchEvent(down);
        });
        expect(down.defaultPrevented).toBe(false);
        expect(moves).toEqual([{ id: 'D', from: { x: 9, y: 0 }, to: { x: 9, y: 1 } }]);
        expect(hint()).toBeNull();
    });

    it('puts everything back when the focus leaves by anything but Tab', async () => {
        await make();
        const outside = document.createElement('button');
        document.body.append(outside);
        await focus(moveOf('D'));
        await keys(' ', 'ArrowDown');
        await focus(outside);
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        expect(rowOf('F')).toBe('3 / span 4');
        expect(written).toHaveLength(0);
        expect(liveText()).toBe('Cancelled. Average turnaround is back at column 10 of 12, row 1.');
        expect(hint()).toBeNull();
    });

    it('resizes by keyboard within the limits, with a readout', async () => {
        await make();
        await focus(resizeOf('A'));
        await keys(' ');
        expect(liveText()).toBe('Resizing On the bench, 3 wide, 2 tall.');
        expect(readout()?.textContent).toBe('3 × 2');
        expect(readout()?.getAttribute('aria-hidden')).toBe('true');
        await keys('ArrowDown');
        expect(liveText()).toBe('3 wide, 3 tall. Pushed down: 1.');
        expect(rowOf('E')).toBe('4 / span 4');
        await keys('ArrowDown');
        expect(liveText()).toBe('On the bench is at most 3 tall.');
        expect(readout()?.textContent).toBe('3 × 3 · at most');
        expect(rowOf('E')).toBe('4 / span 4');
        await keys('ArrowLeft');
        expect(liveText()).toBe('2 wide, 3 tall. Pushed down: 1.');
        expect(readout()?.textContent).toBe('2 × 3');
        await keys('ArrowLeft');
        expect(liveText()).toBe('On the bench is at least 2 wide.');
        expect(readout()?.textContent).toBe('2 × 3 · at least');
        await keys('Enter');
        expect(written).toHaveLength(1);
        expect(written[0]!.find((item) => item.id === 'A')).toMatchObject({ w: 2, h: 3 });
        expect(resizes).toEqual([{ id: 'A', from: { w: 3, h: 2 }, to: { w: 2, h: 3 } }]);
        expect(liveText()).toBe('On the bench is 2 wide, 3 tall.');
        expect(readout()).toBeNull();
        expect(document.activeElement).toBe(resizeOf('A'));
    });

    it('puts the size back on Escape', async () => {
        await make();
        await focus(resizeOf('A'));
        await keys(' ', 'ArrowDown', 'Escape');
        expect(written).toHaveLength(0);
        expect(liveText()).toBe('Cancelled. On the bench is back to 3 wide, 2 tall.');
        expect(rowOf('E')).toBe('3 / span 4');
    });

    it('ignores a held Space and a held Enter', async () => {
        await make();
        await focus(moveOf('D'));
        await hold(document.activeElement!, ' ');
        expect(hint()).not.toBeNull();
        await keys('ArrowDown');
        await hold(document.activeElement!, 'Enter');
        expect(hint()).toBeNull();
        expect(written).toHaveLength(1);
    });

    it('does nothing on a pointer’s click, and picks up on a click with no pointer', async () => {
        await make();
        await act(async () => {
            moveOf('D').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
        });
        expect(hint()).toBeNull();
        await act(async () => {
            moveOf('D').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
        });
        expect(hint()).not.toBeNull();
        expect(document.activeElement).toBe(moveOf('D'));
        expect(liveText()).toBe('Average turnaround picked up, column 10 of 12, row 1.');
        await act(async () => {
            moveOf('D').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
        });
        expect(hint()).toBeNull();
    });

    it('keeps a carry through a parent that hands over a new array on every render', async () => {
        const caller = { tick: () => {} };
        const expose = (tick: () => void) => {
            caller.tick = tick;
        };
        function Deriving() {
            const [layout, setLayout] = useState(BASE);
            const [tick, setTick] = useState(0);
            useEffect(() => expose(() => setTick((was) => was + 1)), []);
            return (
                <div data-tick={tick}>
                    <DashboardGrid
                        value={layout.map((item) => ({ ...item }))}
                        label="Workshop overview"
                        editing
                        onValueChange={(next) => {
                            written.push(next);
                            setLayout(next);
                        }}
                    />
                </div>
            );
        }
        await make(<Deriving />);
        await focus(moveOf('D'));
        await keys(' ', 'ArrowDown');
        await act(async () => caller.tick());
        await settle();
        expect(hint()).not.toBeNull();
        expect(rowOf('D')).toBe('2 / span 2');
        await keys('ArrowDown', ' ');
        expect(written.at(-1)!.find((item) => item.id === 'D')).toMatchObject({ y: 2 });
    });

    it('ends a carry when the widget is removed, says so and moves the focus on', async () => {
        const caller: { remove: (id: string) => void } = { remove: () => {} };
        const expose = (remove: (id: string) => void) => {
            caller.remove = remove;
        };
        function Removing() {
            const [layout, setLayout] = useState(BASE);
            useEffect(
                () => expose((id) => setLayout((was) => was.filter((item) => item.id !== id))),
                [],
            );
            return <DashboardGrid value={layout} label="Workshop overview" editing />;
        }
        await make(<Removing />);
        await focus(moveOf('D'));
        await keys(' ', 'ArrowDown');
        await act(async () => caller.remove('D'));
        await settle();
        expect(hint()).toBeNull();
        expect(liveText()).toBe('Average turnaround was removed.');
        expect(document.activeElement).toBe(moveOf('E'));
    });

    it('cancels, and says so, when edit mode ends during a carry', async () => {
        const view = await make();
        await focus(moveOf('D'));
        await keys(' ', 'ArrowDown');
        view.rerender(<Host editing={false} />);
        await settle();
        expect(hint()).toBeNull();
        expect(liveText()).toBe('Cancelled. Average turnaround is back at column 10 of 12, row 1.');
        expect(written).toHaveLength(0);
    });

    it('submits no form around it', async () => {
        const submitted: unknown[] = [];
        await make(
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    submitted.push(event);
                }}
            >
                <Host />
            </form>,
        );
        await focus(moveOf('D'));
        await keys('Enter', 'ArrowDown', 'Enter');
        for (const button of document.querySelectorAll<HTMLButtonElement>('form button')) {
            expect(button.type).toBe('button');
        }
        expect(submitted).toHaveLength(0);
    });

    it('takes its window listeners away when it unmounts mid-carry', async () => {
        const view = await make();
        await focus(moveOf('D'));
        await keys(' ');
        view.unmount();
        const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        document.body.dispatchEvent(escape);
        expect(escape.defaultPrevented).toBe(false);
    });

    it('carries and guards Escape under StrictMode', async () => {
        await make(
            <StrictMode>
                <Host />
            </StrictMode>,
        );
        await focus(moveOf('D'));
        await keys(' ', 'ArrowDown');
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(rowOf('F')).toBe('3 / span 4');
        await keys(' ', 'ArrowDown', ' ');
        expect(written).toHaveLength(1);
    });

    it('cancels, and says so, when the grid turns narrow during a carry', async () => {
        const report = stubObserver();
        await make();
        await report(1188);
        await focus(moveOf('D'));
        await keys(' ', 'ArrowDown');
        await report(700);
        expect(hint()).toBeNull();
        expect(liveText()).toBe('Cancelled. Average turnaround is back at column 10 of 12, row 1.');
        expect(written).toHaveLength(0);
        expect(moves).toHaveLength(0);
        const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        document.body.dispatchEvent(escape);
        expect(escape.defaultPrevented).toBe(false);
    });

    it('takes the click a modified Space or Enter makes as nothing', async () => {
        await make();
        for (const key of [' ', 'Enter']) {
            for (const modifier of ['ctrlKey', 'altKey', 'metaKey']) {
                const handle = moveOf('D');
                await act(async () => {
                    handle.dispatchEvent(
                        new KeyboardEvent('keydown', {
                            key,
                            [modifier]: true,
                            bubbles: true,
                            cancelable: true,
                        }),
                    );
                    handle.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
                });
                expect(hint()).toBeNull();
            }
        }
        // The next activation with no key behind it still picks up.
        await act(async () => {
            moveOf('D').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
        });
        expect(hint()).not.toBeNull();
    });

    it('resizes in the reading direction under rtl: ArrowLeft widens', async () => {
        await make(
            <div dir="rtl">
                <Host />
            </div>,
        );
        await focus(resizeOf('A'));
        await keys(' ', 'ArrowLeft');
        expect(readout()?.textContent).toBe('4 × 2');
        await keys('ArrowRight', 'ArrowRight');
        expect(readout()?.textContent).toBe('2 × 2');
        await keys('Enter');
        expect(resizes).toEqual([{ id: 'A', from: { w: 3, h: 2 }, to: { w: 2, h: 2 } }]);
    });

    it('takes the last line away when edit mode ends, also on a narrow grid', async () => {
        const report = stubObserver();
        const view = await make();
        await report(1188);
        await focus(moveOf('D'));
        await keys(' ', 'ArrowDown', 'Enter');
        expect(live()).not.toBeNull();
        await report(700);
        view.rerender(<Host editing={false} />);
        await settle();
        expect(live()).toBeNull();
    });

    it('takes the last line away when edit mode ends as the carried widget is removed', async () => {
        const caller: { end: (id: string) => void } = { end: () => {} };
        const expose = (end: (id: string) => void) => {
            caller.end = end;
        };
        function Ending() {
            const [layout, setLayout] = useState(BASE);
            const [editing, setEditing] = useState(true);
            useEffect(
                () =>
                    expose((id) => {
                        setLayout((was) => was.filter((item) => item.id !== id));
                        setEditing(false);
                    }),
                [],
            );
            return <DashboardGrid value={layout} label="Workshop overview" editing={editing} />;
        }
        await make(<Ending />);
        await focus(moveOf('D'));
        await keys(' ', 'ArrowDown');
        await act(async () => caller.end('D'));
        await settle();
        expect(live()).toBeNull();
    });

    it('finds its own widgets, never those of a grid a widget holds', async () => {
        const inner = [{ id: 'D', label: 'Spokes in stock', x: 0, y: 0, w: 2, h: 1 }];
        await make(
            <Host
                item={(item) =>
                    item.id === 'A' ? (
                        <DashboardGrid value={inner} label="Spoke shelf" editing />
                    ) : (
                        item.label
                    )
                }
            />,
        );
        const outer = document.querySelector<HTMLElement>(
            '[data-slot="dashboard-grid-item"][data-item="D"]:not([data-slot="dashboard-grid-item"] *)',
        )!;
        const handle = outer.querySelector<HTMLElement>('[data-slot="dashboard-grid-move"]')!;
        expect(itemOf('D')).not.toBe(outer);
        await focus(handle);
        await keys(' ', 'ArrowDown');
        expect(document.activeElement).toBe(handle);
        expect(hint()).not.toBeNull();
        await keys('Enter');
        expect(moves).toEqual([{ id: 'D', from: { x: 9, y: 0 }, to: { x: 9, y: 1 } }]);
        expect(document.activeElement).toBe(handle);
    });
});

describe('compact="vertical"', () => {
    /** One column of three, with two gaps in it. */
    const GAPPED: DashboardItem[] = [
        { id: 'P', label: 'On the bench', x: 0, y: 0, w: 4, h: 2 },
        { id: 'Q', label: 'Due today', x: 0, y: 3, w: 4, h: 2 },
        { id: 'R', label: 'Ready for pick-up', x: 0, y: 8, w: 4, h: 1 },
    ];
    const rows = () => ['P', 'Q', 'R'].map(rowOf);

    it('draws a layout with gaps without them, and writes nothing for it', async () => {
        await make(<Host start={GAPPED} />);
        expect(rows()).toEqual(['1 / span 2', '4 / span 2', '9 / span 1']);
        cleanup();
        await make(<Host compact="vertical" start={GAPPED} />);
        expect(rows()).toEqual(['1 / span 2', '3 / span 2', '5 / span 1']);
        expect(written).toEqual([]);
        // Picked up and put down where it is: still nothing.
        moveOf('Q').focus();
        await keys(' ', ' ');
        expect(liveText()).toBe('Due today dropped at column 1 of 12, row 3.');
        resizeOf('Q').focus();
        await keys(' ', ' ');
        expect(written).toEqual([]);
        expect(moves).toEqual([]);
        expect(resizes).toEqual([]);
    });

    it('goes from place to place, draws, says and drops the row the widget ends in', async () => {
        await make(<Host compact="vertical" start={GAPPED} />);
        moveOf('P').focus();
        await keys(' ', 'ArrowDown');
        expect(rows()).toEqual(['3 / span 2', '1 / span 2', '5 / span 1']);
        expect(liveText()).toBe('Column 1 of 12, row 3.');
        await keys('ArrowDown');
        expect(rows()).toEqual(['4 / span 2', '1 / span 2', '3 / span 1']);
        expect(liveText()).toBe('Column 1 of 12, row 4.');
        // The last place: it stays, and says so.
        await keys('ArrowDown');
        expect(liveText()).toBe('Column 1 of 12, row 4.');
        await keys(' ');
        expect(liveText()).toBe('On the bench dropped at column 1 of 12, row 4.');
        expect(written).toHaveLength(1);
        expect(written[0]!.map((item) => [item.id, item.y])).toEqual([
            ['P', 3],
            ['Q', 0],
            ['R', 2],
        ]);
        expect(moves).toEqual([{ id: 'P', from: { x: 0, y: 0 }, to: { x: 0, y: 3 } }]);
    });

    it('says what it pushed down on the way up, and Escape puts everything back', async () => {
        await make(<Host compact="vertical" start={GAPPED} />);
        moveOf('R').focus();
        await keys(' ', 'ArrowUp');
        expect(liveText()).toBe('Column 1 of 12, row 3. Pushed down: 1.');
        await keys('Escape');
        expect(rows()).toEqual(['1 / span 2', '3 / span 2', '5 / span 1']);
        expect(liveText()).toBe('Cancelled. Ready for pick-up is back at column 1 of 12, row 5.');
        expect(written).toEqual([]);
    });

    it('raises a widget made narrower than what held it, and says its new place', async () => {
        const start: DashboardItem[] = [
            { id: 'P', label: 'On the bench', x: 2, y: 0, w: 2, h: 2 },
            { id: 'Q', label: 'Due today', x: 0, y: 2, w: 3, h: 1 },
        ];
        await make(<Host compact="vertical" start={start} />);
        resizeOf('Q').focus();
        await keys(' ', 'ArrowLeft');
        expect(rowOf('Q')).toBe('1 / span 1');
        expect(liveText()).toBe('2 wide, 1 tall. Column 1 of 12, row 1.');
        await keys(' ');
        expect(liveText()).toBe('Due today is 2 wide, 1 tall. Column 1 of 12, row 1.');
        expect(written[0]!.map((item) => item.y)).toEqual([0, 0]);
    });

    it('orders the widgets by the layout as it is drawn', async () => {
        const start: DashboardItem[] = [
            { id: 'P', label: 'On the bench', x: 0, y: 0, w: 4, h: 3 },
            { id: 'Q', label: 'Due today', x: 0, y: 3, w: 4, h: 1 },
            { id: 'R', label: 'Ready for pick-up', x: 4, y: 4, w: 4, h: 1 },
        ];
        await make(<Host compact="vertical" start={start} />);
        expect(order()).toEqual(['P', 'R', 'Q']);
    });
});
