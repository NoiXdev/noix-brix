import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { Dialog } from '../dialog';
import { TimelineRows } from './TimelineRows';
import type { TimelineBlock, TimelineRow, TimelineRowsAnswer, TimelineRowsChange } from './types';

const ROWS: TimelineRow[] = [
    { id: 'bench-1', label: 'Bench 1', window: { start: '09:00', end: '15:00' } },
    { id: 'bench-2', label: 'Bench 2', window: { start: '13:00', end: '17:00' } },
];

const BLOCKS: TimelineBlock[] = [
    { id: 'truing', rowId: 'bench-1', start: '09:00', end: '10:30', title: 'Wheel truing' },
    {
        id: 'brakes',
        rowId: 'bench-1',
        start: '10:00',
        end: '11:00',
        title: 'Brake bleed',
        tone: 'warning',
    },
    { id: 'chain', rowId: 'bench-1', start: '12:00', end: '13:00', title: 'Chain swap' },
    {
        id: 'fork',
        rowId: 'bench-2',
        start: '14:00',
        end: '15:00',
        title: 'Fork service',
        locked: true,
    },
];

let layout: MockInstance | null = null;
afterEach(() => {
    cleanup();
    layout?.mockRestore();
    layout = null;
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));

const changes: TimelineRowsChange[] = [];
const opened: string[] = [];

/** The caller: writes a change it keeps into its blocks, unless `answer` answers for it. */
function Host({
    answer,
    readonly = false,
    rows = ROWS,
    initial = BLOCKS,
    hide = '',
}: {
    answer?: (change: TimelineRowsChange) => TimelineRowsAnswer;
    readonly?: boolean;
    rows?: TimelineRow[];
    initial?: TimelineBlock[];
    hide?: string;
}) {
    const [blocks, setBlocks] = useState(initial);
    const keep = (change: TimelineRowsChange) => (value: boolean | string | void) => {
        if (value === false || typeof value === 'string') return;
        setBlocks((all) =>
            all.map((block) =>
                block.id === change.id
                    ? { ...block, rowId: change.rowId, start: change.start, end: change.end }
                    : block,
            ),
        );
    };
    return (
        <TimelineRows
            rows={rows}
            blocks={blocks.filter((one) => one.id !== hide)}
            readonly={readonly}
            onOpen={(block) => opened.push(block.id)}
            onChange={(change) => {
                changes.push(change);
                const given = answer?.(change);
                if (given instanceof Promise) void given.then(keep(change), () => undefined);
                else keep(change)(given);
                return given;
            }}
        />
    );
}

function mount(props: Parameters<typeof Host>[0] = {}) {
    changes.length = 0;
    opened.length = 0;
    return render(<Host {...props} />);
}

const block = (id: string) =>
    document.querySelector<HTMLButtonElement>(
        `[data-slot="timeline-rows-block"][data-block="${id}"]`,
    )!;
const live = () => document.querySelector('[data-slot="timeline-rows-live"]')!.textContent;

async function key(id: string, name: string, init: KeyboardEventInit = {}) {
    act(() => block(id).focus());
    fireEvent.keyDown(block(id), { key: name, ...init });
    await settle();
}

/** A key on whatever holds the focus, which the test does not move first. */
async function press(name: string, init: KeyboardEventInit = {}) {
    fireEvent.keyDown(document.activeElement ?? document.body, { key: name, ...init });
    await settle();
}

/** A control outside the rows, for the focus to move to. */
function elsewhere(): HTMLButtonElement {
    const button = document.createElement('button');
    button.textContent = 'Elsewhere';
    document.body.append(button);
    return button;
}

describe('TimelineRows', () => {
    it('draws a named group per row, with its window as its second line', () => {
        mount();
        const groups = [...document.querySelectorAll('[role="group"]')];
        expect(groups).toHaveLength(2);
        // Two references, which a name joins with a space: "Bench 1 09:00–15:00".
        const names = groups[0]!
            .getAttribute('aria-labelledby')!
            .split(' ')
            .map((id) => document.getElementById(id)!.textContent);
        expect(names).toEqual(['Bench 1', '09:00–15:00']);
        expect(groups[1]!.textContent).toContain('13:00–17:00');
    });

    it('names each block by its title, its row and its times', () => {
        mount();
        expect(block('brakes').getAttribute('aria-label')).toBe(
            'Brake bleed, Bench 1, 10:00 to 11:00',
        );
        expect(block('brakes').textContent).toContain('10:00–11:00');
    });

    it('stacks overlapping blocks into lanes, and the row grows', () => {
        mount();
        const axes = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="timeline-rows-axis"]'),
        ];
        expect(axes[0]!.style.height).toBe('84px');
        expect(axes[1]!.style.height).toBe('44px');
        expect(block('truing').style.top).toBe('4px');
        expect(block('brakes').style.top).toBe('44px');
        expect(block('chain').style.top).toBe('4px');
    });

    it('draws the closed time outside a window, hidden', () => {
        mount();
        const closed = [...document.querySelectorAll('[data-slot="timeline-rows-closed"]')];
        expect(closed).toHaveLength(2);
        expect(closed[0]!.classList).toContain('border-s');
        expect(closed[1]!.classList).toContain('border-e');
        expect(closed.every((part) => part.getAttribute('aria-hidden') === 'true')).toBe(true);
    });

    it('is one tab stop with a roving tabindex, the arrows moving it', async () => {
        mount();
        const stops = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="timeline-rows-block"]'),
        ].filter((part) => part.tabIndex === 0);
        expect(stops.map((part) => part.dataset.block)).toEqual(['truing']);
        await key('truing', 'ArrowRight');
        expect(document.activeElement).toBe(block('brakes'));
        expect(block('brakes').tabIndex).toBe(0);
        await key('brakes', 'End');
        expect(document.activeElement).toBe(block('chain'));
        await key('chain', 'ArrowDown');
        expect(document.activeElement).toBe(block('fork'));
        await key('fork', 'ArrowDown');
        expect(document.activeElement).toBe(block('fork'));
    });

    it('selects the focused block and draws its edge handles', async () => {
        mount();
        expect(document.querySelectorAll('[data-slot="timeline-rows-handle"]')).toHaveLength(0);
        act(() => block('chain').focus());
        await settle();
        expect(block('chain').hasAttribute('data-selected')).toBe(true);
        expect(block('chain').querySelectorAll('[data-slot="timeline-rows-handle"]')).toHaveLength(
            2,
        );
        act(() => block('fork').focus());
        await settle();
        expect(document.querySelectorAll('[data-slot="timeline-rows-handle"]')).toHaveLength(0);
    });

    it('opens a block at rest on Enter and on a double click', async () => {
        mount();
        await key('fork', 'Enter');
        fireEvent.doubleClick(block('chain'));
        expect(opened).toEqual(['fork', 'chain']);
    });

    it('draws a block with the content a function gives', () => {
        render(
            <TimelineRows
                rows={ROWS}
                blocks={BLOCKS}
                block={({ block: given, start }) => `${given.title} from ${start}`}
            />,
        );
        expect(block('chain').textContent).toBe('Chain swap from 12:00');
        expect(block('chain').getAttribute('aria-label')).toBe(
            'Chain swap, Bench 1, 12:00 to 13:00',
        );
    });

    describe('the keyboard carry', () => {
        it('lifts on Space, moves a step, changes the end, and drops with one change', async () => {
            mount();
            await key('chain', ' ');
            expect(live()).toBe('Chain swap picked up, Bench 1, 12:00 to 13:00.');
            expect(block('chain').hasAttribute('data-carried')).toBe(true);
            expect(document.querySelector('[data-slot="timeline-rows-hint"]')).not.toBeNull();
            await key('chain', 'ArrowRight');
            expect(live()).toBe('Bench 1, 12:15 to 13:15.');
            await key('chain', 'ArrowRight', { shiftKey: true });
            expect(live()).toBe('Bench 1, 12:15 to 13:30.');
            await key('chain', ' ');
            expect(changes).toEqual([
                expect.objectContaining({
                    id: 'chain',
                    rowId: 'bench-1',
                    start: '12:15',
                    end: '13:30',
                    by: 'key',
                    from: { rowId: 'bench-1', start: '12:00', end: '13:00' },
                }),
            ]);
            expect(live()).toBe('Chain swap dropped in Bench 1, 12:15 to 13:30.');
            expect(block('chain').getAttribute('aria-label')).toBe(
                'Chain swap, Bench 1, 12:15 to 13:30',
            );
        });

        it('clamps to the window and moves to a row that holds the block', async () => {
            mount();
            await key('chain', ' ');
            for (let i = 0; i < 12; i += 1) await key('chain', 'ArrowRight');
            expect(live()).toBe('Bench 1, 14:00 to 15:00.');
            await key('chain', 'ArrowDown');
            expect(live()).toBe('Bench 2, 14:00 to 15:00.');
            expect(document.activeElement).toBe(block('chain'));
            await key('chain', 'Enter');
            expect(changes[0]).toMatchObject({ rowId: 'bench-2', start: '14:00', end: '15:00' });
        });

        it('puts the block back on Escape, and asks nothing', async () => {
            mount();
            await key('chain', ' ');
            await key('chain', 'ArrowLeft');
            await key('chain', 'Escape');
            expect(live()).toBe('Cancelled. Chain swap is back in Bench 1, 12:00 to 13:00.');
            expect(changes).toEqual([]);
            expect(block('chain').hasAttribute('data-carried')).toBe(false);
        });

        it('acts once on a held Space, and never lifts a locked block or in readonly', async () => {
            mount();
            await key('chain', ' ', { repeat: true });
            expect(block('chain').hasAttribute('data-carried')).toBe(false);
            await key('fork', ' ');
            expect(block('fork').hasAttribute('data-carried')).toBe(false);
            cleanup();
            mount({ readonly: true });
            await key('chain', ' ');
            expect(block('chain').hasAttribute('data-carried')).toBe(false);
        });

        it('drops on Tab', async () => {
            mount();
            await key('chain', ' ');
            await key('chain', 'ArrowLeft');
            await key('chain', 'Tab');
            expect(changes[0]).toMatchObject({ start: '11:45', end: '12:45', by: 'key' });
        });
    });

    describe('the answer', () => {
        it('puts the block back on false', async () => {
            mount({ answer: () => false });
            await key('chain', ' ');
            await key('chain', 'ArrowRight');
            await key('chain', ' ');
            expect(block('chain').getAttribute('aria-label')).toContain('12:00 to 13:00');
            expect(live()).toBe('Cancelled. Chain swap is back in Bench 1, 12:00 to 13:00.');
        });

        it('says a refusal with its reason, assertively', async () => {
            mount({ answer: () => 'Bench 2 is not open then' });
            await key('chain', ' ');
            await key('chain', 'ArrowRight');
            await key('chain', ' ');
            expect(document.querySelector('[data-slot="timeline-rows-alert"]')!.textContent).toBe(
                'Chain swap was not moved: Bench 2 is not open then',
            );
            expect(block('chain').getAttribute('aria-label')).toContain('12:00 to 13:00');
        });

        it('waits for a promise, drawn where it was dropped, and lifts nothing meanwhile', async () => {
            let resolve: (value: boolean) => void = () => undefined;
            mount({ answer: () => new Promise<boolean>((done) => (resolve = done)) });
            await key('chain', ' ');
            await key('chain', 'ArrowRight');
            await key('chain', ' ');
            expect(block('chain').getAttribute('aria-busy')).toBe('true');
            expect(block('chain').getAttribute('aria-label')).toContain('12:15 to 13:15');
            await key('truing', ' ');
            expect(block('truing').hasAttribute('data-carried')).toBe(false);
            await act(async () => resolve(false));
            await settle();
            expect(block('chain').hasAttribute('aria-busy')).toBe(false);
            expect(block('chain').getAttribute('aria-label')).toContain('12:00 to 13:00');
        });

        it('puts the block back when the answer throws', async () => {
            mount({
                answer: () => {
                    throw new Error('no');
                },
            });
            await key('chain', ' ');
            await key('chain', 'ArrowRight');
            await key('chain', ' ');
            expect(block('chain').getAttribute('aria-label')).toContain('12:00 to 13:00');
        });
    });

    describe('the pointer', () => {
        function rect(left: number, top: number, width: number, height: number): DOMRect {
            const box = { left, top, width, height, right: left + width, bottom: top + height };
            return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
        }
        /** Each row's axis is 480px from x = 160, one pixel a minute of 09:00 to 17:00. */
        function layOut() {
            layout = vi
                .spyOn(Element.prototype, 'getBoundingClientRect')
                .mockImplementation(function (this: Element) {
                    const axes = [...document.querySelectorAll('[data-slot="timeline-rows-axis"]')];
                    const at = axes.indexOf(this);
                    if (at >= 0) return rect(160, at * 100, 480, 84);
                    return rect(0, 0, 0, 0);
                });
        }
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
        async function dragFrom(target: Element, from: [number, number], to: [number, number]) {
            await settle();
            act(() => void target.dispatchEvent(pointer('pointerdown', ...from)));
            act(() => void window.dispatchEvent(pointer('pointermove', from[0] + 10, from[1])));
            act(() => void window.dispatchEvent(pointer('pointermove', ...to)));
            await settle();
        }
        async function release(at: [number, number]) {
            act(() => void window.dispatchEvent(pointer('pointerup', ...at)));
            await settle();
        }

        it('moves a block along the axis, snapped, and onto a row that holds it', async () => {
            mount();
            layOut();
            await dragFrom(block('chain'), [370, 20], [407, 120]);
            expect(document.querySelector('[data-slot="timeline-rows-copy"]')).not.toBeNull();
            expect(block('chain').classList).toContain('opacity-40');
            await release([407, 120]);
            expect(changes).toEqual([
                expect.objectContaining({
                    id: 'chain',
                    rowId: 'bench-2',
                    start: '13:00',
                    end: '14:00',
                    by: 'pointer',
                }),
            ]);
        });

        it('is clamped to its window, and a drop where it was asks nothing', async () => {
            mount();
            layOut();
            await dragFrom(block('truing'), [200, 20], [100, 20]);
            await release([100, 20]);
            expect(changes).toEqual([]);
            await dragFrom(block('truing'), [200, 20], [560, 20]);
            await release([560, 20]);
            expect(changes[0]).toMatchObject({ rowId: 'bench-1', start: '13:30', end: '15:00' });
        });

        it("resizes from a selected block's end handle", async () => {
            mount();
            layOut();
            act(() => block('chain').focus());
            await settle();
            const end = block('chain').querySelector('[data-edge="end"]')!;
            await dragFrom(end, [400, 20], [430, 20]);
            await release([430, 20]);
            expect(changes[0]).toMatchObject({ start: '12:00', end: '13:30', by: 'pointer' });
        });

        it('keeps a block in its own row over a row that cannot hold it, clamped', async () => {
            mount({
                rows: [
                    ...ROWS,
                    { id: 'bench-3', label: 'Bench 3', window: { start: '16:00', end: '16:30' } },
                ],
            });
            layOut();
            await dragFrom(block('chain'), [370, 20], [407, 220]);
            await release([407, 220]);
            expect(changes).toEqual([
                expect.objectContaining({
                    id: 'chain',
                    rowId: 'bench-1',
                    start: '12:30',
                    end: '13:30',
                }),
            ]);
        });

        it('never drags a locked block', async () => {
            mount();
            layOut();
            await dragFrom(block('fork'), [500, 120], [560, 120]);
            await release([560, 120]);
            expect(document.querySelector('[data-slot="timeline-rows-copy"]')).toBeNull();
            expect(changes).toEqual([]);
        });
    });

    describe('fix wave', () => {
        it('names a row whose id holds a space', () => {
            mount({
                rows: [
                    { id: 'bench one', label: 'Bench 1', window: { start: '09:00', end: '15:00' } },
                ],
                initial: [],
            });
            const names = document
                .querySelector('[role="group"]')!
                .getAttribute('aria-labelledby')!
                .split(' ')
                .map((id) => document.getElementById(id)?.textContent);
            expect(names).toEqual(['Bench 1', '09:00–15:00']);
        });

        it('selects the block under a press with no pointer down, as a screen reader clicks', async () => {
            mount();
            act(() => block('chain').click());
            await settle();
            expect(block('chain').hasAttribute('data-selected')).toBe(true);
        });

        it('opens once on a held Enter', async () => {
            mount();
            await key('chain', 'Enter');
            await key('chain', 'Enter', { repeat: true });
            expect(opened).toEqual(['chain']);
        });

        it('opens the selected movable block, so its touch handles reach past it', async () => {
            mount();
            expect(block('chain').classList).not.toContain('overflow-visible');
            act(() => block('chain').focus());
            await settle();
            expect(block('chain').classList).toContain('overflow-visible');
            expect(block('chain').classList).not.toContain('overflow-hidden');
            act(() => block('fork').focus());
            await settle();
            expect(block('fork').classList).toContain('overflow-hidden');
        });

        it('keeps the other blocks in their lanes while one is carried', async () => {
            mount({
                initial: [
                    { id: 'a', rowId: 'bench-1', start: '09:00', end: '10:00', title: 'Truing' },
                    { id: 'b', rowId: 'bench-1', start: '09:30', end: '11:00', title: 'Brakes' },
                    { id: 'c', rowId: 'bench-1', start: '10:00', end: '12:00', title: 'Chain' },
                ],
            });
            const tops = () => ['a', 'b', 'c'].map((id) => block(id).style.top);
            expect(tops()).toEqual(['4px', '44px', '4px']);
            await key('a', ' ');
            await press('ArrowRight');
            // c keeps lane 0; the carried block takes a third lane of its own.
            expect(tops()).toEqual(['84px', '44px', '4px']);
            await press('ArrowLeft');
            expect(tops()).toEqual(['4px', '44px', '4px']);
            await press('Escape');
        });

        it('keeps the focus on the block after a drop and after a refusal', async () => {
            mount({ answer: (change) => (change.start === '12:30' ? 'No' : undefined) });
            await key('chain', ' ');
            await press('ArrowRight');
            await press(' ');
            expect(changes).toHaveLength(1);
            expect(document.activeElement).toBe(block('chain'));
            await press(' ');
            await press('ArrowRight');
            await press('Enter');
            expect(
                document.querySelector('[data-slot="timeline-rows-alert"]')!.textContent,
            ).toContain('No');
            expect(document.activeElement).toBe(block('chain'));
        });

        it('never takes the focus back on a late answer after a Tab drop', async () => {
            let resolve: (value: boolean) => void = () => undefined;
            mount({ answer: () => new Promise<boolean>((done) => (resolve = done)) });
            const other = elsewhere();
            await key('chain', ' ');
            await press('ArrowRight');
            await press('Tab');
            // The browser moves the focus on.
            act(() => other.focus());
            await act(async () => resolve(true));
            await settle();
            expect(document.activeElement).toBe(other);
        });

        it('never takes the focus back from where the reader moved while an answer waits', async () => {
            let resolve: (value: boolean | string) => void = () => undefined;
            mount({ answer: () => new Promise<boolean | string>((done) => (resolve = done)) });
            const other = elsewhere();
            await key('chain', ' ');
            await press('ArrowRight');
            await press(' ');
            act(() => other.focus());
            await act(async () => resolve('Bench 1 is busy'));
            await settle();
            expect(document.activeElement).toBe(other);
            expect(document.querySelector('[data-slot="timeline-rows-alert"]')!.textContent).toBe(
                'Chain swap was not moved: Bench 1 is busy',
            );
            expect(block('chain').getAttribute('aria-label')).toContain('12:00 to 13:00');
        });

        it('puts the block back when the promise rejects', async () => {
            mount({ answer: () => Promise.reject(new Error('no')) });
            await key('chain', ' ');
            await press('ArrowRight');
            await press(' ');
            await settle();
            expect(block('chain').getAttribute('aria-label')).toContain('12:00 to 13:00');
            expect(block('chain').hasAttribute('aria-busy')).toBe(false);
            expect(document.activeElement).toBe(block('chain'));
        });

        it('ends the carry when the carried block leaves the data', async () => {
            const { rerender } = mount();
            await key('chain', ' ');
            await press('ArrowRight');
            rerender(<Host hide="chain" />);
            await settle();
            expect(live()).toContain('Chain swap');
            expect(document.querySelector('[data-carried]')).toBeNull();
            expect(document.querySelector('[data-slot="timeline-rows-hint"]')).toBeNull();
            expect(changes).toEqual([]);
        });

        it('cancels the carry when the focus leaves the block', async () => {
            mount();
            const other = elsewhere();
            await key('chain', ' ');
            await press('ArrowRight');
            act(() => other.focus());
            await settle();
            expect(live()).toBe('Cancelled. Chain swap is back in Bench 1, 12:00 to 13:00.');
            expect(block('chain').hasAttribute('data-carried')).toBe(false);
            expect(changes).toEqual([]);
        });

        it('turns the arrows in a right-to-left page', async () => {
            const host = document.createElement('div');
            host.setAttribute('dir', 'rtl');
            document.body.append(host);
            changes.length = 0;
            render(<Host />, { container: host });
            await key('chain', ' ');
            await press('ArrowLeft');
            expect(live()).toBe('Bench 1, 12:15 to 13:15.');
            await press('ArrowRight', { shiftKey: true });
            expect(live()).toBe('Bench 1, 12:15 to 13:00.');
            await press('Escape');
        });

        it('keeps a dialog around it open on Escape while carrying', async () => {
            const log = { open: true };
            function InDialog() {
                const [open, setOpen] = useState(true);
                useEffect(() => {
                    log.open = open;
                });
                return (
                    <Dialog
                        open={open}
                        onOpenChange={setOpen}
                        title="Benches"
                        description="Move the jobs."
                    >
                        <Host />
                    </Dialog>
                );
            }
            changes.length = 0;
            render(<InDialog />);
            await settle();
            act(() => block('chain').focus());
            await press(' ');
            expect(block('chain').hasAttribute('data-carried')).toBe(true);
            await press('Escape');
            expect(log.open).toBe(true);
            expect(block('chain').hasAttribute('data-carried')).toBe(false);
            await press('Escape');
            expect(log.open).toBe(false);
        });
    });
});
