import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { afterEach, describe, expect, expectTypeOf, it, vi, type MockInstance } from 'vitest';
import { Dialog } from '../dialog';
import { TimelineRows } from './TimelineRows';
import { TIMELINE_ROWS_BLOCK_HIT } from './timelineRowsClasses';
import type { TimelineTime } from '@noix-dev/brix-core';
import type {
    TimelineBlock,
    TimelineBlockScope,
    TimelineRow,
    TimelineRowsAnswer,
    TimelineRowsChange,
} from './types';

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
    openOn,
    rows = ROWS,
    initial = BLOCKS,
    hide = '',
}: {
    answer?: (change: TimelineRowsChange) => TimelineRowsAnswer;
    readonly?: boolean;
    openOn?: 'double' | 'press';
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
            openOn={openOn}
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

        describe('open on press', () => {
            const click = (target: Element, detail: number) =>
                act(() => void fireEvent.click(target, { detail }));
            const hits = () => [
                ...document.querySelectorAll<HTMLElement>('[data-slot="timeline-rows-hit"]'),
            ];

            it('opens on one press, and selects as before', async () => {
                mount({ openOn: 'press' });
                click(block('chain'), 1);
                await settle();
                expect(opened).toEqual(['chain']);
                expect(block('chain').hasAttribute('data-selected')).toBe(true);
            });

            const keyup = async (id: string, name: string) => {
                fireEvent.keyUp(block(id), { key: name });
                await settle();
            };

            it('never opens on the focus, and once on Enter with the click it makes', async () => {
                mount({ openOn: 'press' });
                act(() => block('brakes').focus());
                await settle();
                expect(block('brakes').hasAttribute('data-selected')).toBe(true);
                expect(opened).toEqual([]);
                await key('brakes', 'Enter');
                click(block('brakes'), 0);
                await keyup('brakes', 'Enter');
                expect(opened).toEqual(['brakes']);
            });

            it('opens on a later press when the Enter that opened it lifts elsewhere', async () => {
                mount({ openOn: 'press' });
                act(() => block('brakes').focus());
                await key('brakes', 'Enter');
                // A dialog the open showed takes the focus, and the keyup and any click land there.
                fireEvent.keyUp(document.body, { key: 'Enter' });
                await settle();
                expect(opened).toEqual(['brakes']);
                act(() => {
                    block('brakes').dispatchEvent(pointer('pointerdown', 250, 20));
                    window.dispatchEvent(pointer('pointerup', 250, 20));
                });
                click(block('brakes'), 0);
                await settle();
                expect(opened).toEqual(['brakes', 'brakes']);
            });

            it("opens on an assistive technology's click once the focus left after an Enter", async () => {
                mount({ openOn: 'press' });
                act(() => block('brakes').focus());
                await key('brakes', 'Enter');
                act(() => block('chain').focus());
                await settle();
                act(() => block('brakes').click());
                await settle();
                expect(opened).toEqual(['brakes', 'brakes']);
            });

            it("opens on an assistive technology's click, which has no press count", async () => {
                mount({ openOn: 'press' });
                act(() => block('chain').click());
                await settle();
                expect(opened).toEqual(['chain']);
            });

            it('does not open on the click of the Space that lifts it, nor while carried', async () => {
                mount({ openOn: 'press' });
                await key('chain', ' ');
                click(block('chain'), 0);
                await keyup('chain', ' ');
                expect(block('chain').hasAttribute('data-carried')).toBe(true);
                click(block('chain'), 1);
                await settle();
                expect(opened).toEqual([]);
                await press('Escape');
            });

            it('opens once on a double click', async () => {
                mount({ openOn: 'press' });
                click(block('chain'), 1);
                click(block('chain'), 2);
                act(() => void fireEvent.doubleClick(block('chain')));
                expect(opened).toEqual(['chain']);
            });

            it('keeps a press to the double click by default', async () => {
                mount();
                click(block('chain'), 1);
                await settle();
                expect(opened).toEqual([]);
                expect(block('chain').hasAttribute('data-selected')).toBe(true);
            });

            it('does not open on a press that became a drag', async () => {
                mount({ openOn: 'press' });
                layOut();
                await dragFrom(block('chain'), [370, 20], [407, 20]);
                // The release's click, which the pointer engine swallows.
                act(() => {
                    window.dispatchEvent(pointer('pointerup', 407, 20));
                    fireEvent.click(block('chain'), { detail: 1 });
                });
                await settle();
                expect(changes).toHaveLength(1);
                expect(opened).toEqual([]);
            });

            /**
             * A press that travels through `path` and is released at its last point; `clicks` is
             * its click count, which a browser gives the `mousedown` after the `pointerdown`.
             */
            async function wobble(target: Element, path: [number, number][], clicks = 1) {
                await settle();
                act(() => {
                    target.dispatchEvent(pointer('pointerdown', ...path[0]!));
                    fireEvent.mouseDown(target, { detail: clicks });
                });
                for (const at of path.slice(1)) {
                    act(() => void window.dispatchEvent(pointer('pointermove', ...at)));
                }
                await settle();
                const last = path[path.length - 1]!;
                // The release's click, which the pointer engine swallows after a drag.
                act(() => {
                    window.dispatchEvent(pointer('pointerup', ...last));
                    fireEvent.click(target, { detail: clicks });
                });
                await settle();
            }

            it('opens on a press that wobbled 5px and came back', async () => {
                mount({ openOn: 'press' });
                layOut();
                await wobble(block('chain'), [
                    [370, 20],
                    [375, 20],
                    [370, 20],
                ]);
                expect(changes).toEqual([]);
                expect(opened).toEqual(['chain']);
                expect(block('chain').hasAttribute('data-selected')).toBe(true);
            });

            it('opens on a press that dragged past the threshold and ended at the same time', async () => {
                mount({ openOn: 'press' });
                layOut();
                // 6 minutes on: under half the 15-minute step, so the block snaps back where it was.
                await wobble(block('chain'), [
                    [370, 20],
                    [380, 20],
                    [376, 20],
                ]);
                expect(changes).toEqual([]);
                expect(opened).toEqual(['chain']);
            });

            it('opens nothing on a drag that changed the time', async () => {
                mount({ openOn: 'press' });
                layOut();
                await wobble(block('chain'), [
                    [370, 20],
                    [380, 20],
                    [400, 20],
                ]);
                expect(changes).toEqual([expect.objectContaining({ id: 'chain', start: '12:30' })]);
                expect(opened).toEqual([]);
            });

            it('opens nothing on the release of a drag Escape put back, and on the next press', async () => {
                mount({ openOn: 'press' });
                layOut();
                await dragFrom(block('chain'), [370, 20], [370, 20]);
                // The drag started: its copy is drawn and the block is faded behind it.
                expect(document.querySelector('[data-slot="timeline-rows-copy"]')).not.toBeNull();
                expect(block('chain').classList).toContain('opacity-40');
                await press('Escape');
                // Escape put it back: no copy, the block unfaded at its own time.
                expect(document.querySelector('[data-slot="timeline-rows-copy"]')).toBeNull();
                expect(block('chain').classList).not.toContain('opacity-40');
                expect(block('chain').getAttribute('aria-label')).toContain('12:00 to 13:00');
                act(() => {
                    window.dispatchEvent(pointer('pointerup', 370, 20));
                    fireEvent.click(block('chain'), { detail: 1 });
                });
                await settle();
                expect(changes).toEqual([]);
                expect(opened).toEqual([]);
                // The same drag, coming back without Escape, is a press and opens.
                await wobble(block('chain'), [
                    [370, 20],
                    [380, 20],
                    [370, 20],
                ]);
                expect(opened).toEqual(['chain']);
            });

            it('opens on an edge resize that ended where the edge was', async () => {
                mount({ openOn: 'press' });
                layOut();
                act(() => block('chain').focus());
                await settle();
                // The end edge is at 13:00 (x = 400); a minute off snaps back to it.
                await wobble(block('chain').querySelector('[data-edge="end"]')!, [
                    [400, 20],
                    [410, 20],
                    [401, 20],
                ]);
                expect(changes).toEqual([]);
                expect(opened).toEqual(['chain']);
            });

            it('opens on a drag to another row and back to the same place', async () => {
                mount({ openOn: 'press' });
                layOut();
                await dragFrom(block('chain'), [370, 20], [370, 120]);
                // The copy is drawn on the second row while the pointer is over it.
                const axes = () => [
                    ...document.querySelectorAll('[data-slot="timeline-rows-axis"]'),
                ];
                expect(axes()[1]!.querySelector('[data-slot="timeline-rows-copy"]')).not.toBeNull();
                act(() => void window.dispatchEvent(pointer('pointermove', 370, 20)));
                await settle();
                expect(axes()[0]!.querySelector('[data-slot="timeline-rows-copy"]')).not.toBeNull();
                act(() => {
                    window.dispatchEvent(pointer('pointerup', 370, 20));
                    fireEvent.click(block('chain'), { detail: 1 });
                });
                await settle();
                expect(changes).toEqual([]);
                expect(opened).toEqual(['chain']);
            });

            it('opens once on a double click whose second press drags and comes back', async () => {
                mount({ openOn: 'press' });
                layOut();
                await wobble(block('chain'), [[370, 20]], 1);
                expect(opened).toEqual(['chain']);
                await wobble(
                    block('chain'),
                    [
                        [370, 20],
                        [380, 20],
                        [370, 20],
                    ],
                    2,
                );
                act(() => void fireEvent.doubleClick(block('chain')));
                expect(changes).toEqual([]);
                expect(opened).toEqual(['chain']);
            });

            it('keeps a drag that came back to the double click by default, and selects', async () => {
                mount();
                layOut();
                await wobble(block('chain'), [
                    [370, 20],
                    [375, 20],
                    [370, 20],
                ]);
                // The drop took it as a press: it selects, and leaves the opening to the double click.
                expect(block('chain').hasAttribute('data-selected')).toBe(true);
                expect(opened).toEqual([]);
                act(() => void fireEvent.doubleClick(block('chain')));
                expect(opened).toEqual(['chain']);
            });

            it("opens on a press on a selected block's edge handle that did not drag", async () => {
                mount({ openOn: 'press' });
                act(() => block('chain').focus());
                await settle();
                click(block('chain').querySelector('[data-edge="end"]')!, 1);
                await settle();
                expect(opened).toEqual(['chain']);
            });

            it('takes a press on a hit area as a press on its block', async () => {
                mount({ openOn: 'press' });
                // The hit areas are in the blocks' order: truing, brakes, chain.
                act(() => {
                    hits()[2]!.dispatchEvent(pointer('pointerdown', 370, 20));
                    window.dispatchEvent(pointer('pointerup', 370, 20));
                });
                click(hits()[2]!, 1);
                await settle();
                expect(opened).toEqual(['chain']);
                expect(document.activeElement).toBe(block('chain'));
                expect(block('chain').hasAttribute('data-selected')).toBe(true);
            });

            it("keeps the block's focus from a mouse press on a hit area", () => {
                mount({ openOn: 'press' });
                const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
                act(() => void hits()[2]!.dispatchEvent(down));
                expect(down.defaultPrevented).toBe(true);
            });

            it('drags a block from its hit area', async () => {
                mount({ openOn: 'press' });
                layOut();
                const hit = hits()[2]!;
                await dragFrom(hit, [370, 20], [407, 120]);
                act(() => {
                    window.dispatchEvent(pointer('pointerup', 407, 120));
                    fireEvent.click(hit, { detail: 1 });
                });
                await settle();
                expect(changes).toEqual([
                    expect.objectContaining({ id: 'chain', rowId: 'bench-2', start: '13:00' }),
                ]);
                expect(opened).toEqual([]);
                expect(document.activeElement).toBe(block('chain'));
                expect(block('chain').hasAttribute('data-selected')).toBe(true);
            });
        });

        describe('a hold that moves nothing', () => {
            /** Ends half an hour past the bench's 15:00, and starts off the 15-minute step. */
            const LATE: TimelineBlock[] = [
                { id: 'late', rowId: 'bench-1', start: '14:00', end: '15:30', title: 'Late job' },
                { id: 'odd', rowId: 'bench-1', start: '10:07', end: '11:07', title: 'Odd job' },
            ];
            const touch = (type: string, x: number, y: number) =>
                new PointerEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    pointerId: 1,
                    pointerType: 'touch',
                    isPrimary: true,
                    button: 0,
                    buttons: type === 'pointerup' ? 0 : 1,
                    clientX: x,
                    clientY: y,
                });
            const copied = () =>
                document.querySelector<HTMLElement>('[data-slot="timeline-rows-copy"]');
            const alerted = () =>
                document.querySelector('[data-slot="timeline-rows-alert"]')!.textContent;
            /** Presses `target` with a finger for 300ms, past the engine's hold, then moves by `by`. */
            async function hold(target: Element, x: number, by: number[]) {
                await settle();
                act(() => void target.dispatchEvent(touch('pointerdown', x, 20)));
                await act(() => new Promise<void>((resolve) => setTimeout(resolve, 300)));
                for (const step of by) {
                    act(() => void window.dispatchEvent(touch('pointermove', x + step, 20)));
                }
                await settle();
                expect(copied()).not.toBeNull();
            }
            async function letGo(target: Element, x: number) {
                act(() => {
                    window.dispatchEvent(touch('pointerup', x, 20));
                    fireEvent.click(target, { detail: 1 });
                });
                await settle();
            }
            /** The press changed nothing, opened once and said nothing. */
            function untouched(id: string, name: string) {
                expect(changes).toEqual([]);
                expect(opened).toEqual([id]);
                expect(block(id).getAttribute('aria-label')).toBe(name);
                expect(live()).toBe('');
                expect(alerted()).toBe('');
            }
            const late = 'Late job, Bench 1, 14:00 to 15:30';
            const odd = 'Odd job, Bench 1, 10:07 to 11:07';

            it('leaves a block past its window where it is, and its copy too', async () => {
                mount({ openOn: 'press', initial: LATE });
                layOut();
                await hold(block('late'), 470, []);
                expect(copied()!.style.insetInlineStart).toBe(block('late').style.insetInlineStart);
                expect(copied()!.style.width).toBe(block('late').style.width);
                await letGo(block('late'), 470);
                untouched('late', late);
            });

            it('takes a trembling finger as the same hold', async () => {
                mount({ openOn: 'press', initial: LATE });
                layOut();
                await hold(block('late'), 470, [3, -4, 2]);
                await letGo(block('late'), 472);
                untouched('late', late);
            });

            it('takes a mouse that wobbled by less than half a step as a press', async () => {
                mount({ openOn: 'press', initial: LATE });
                layOut();
                await dragFrom(block('late'), [470, 20], [477, 20]);
                expect(copied()).not.toBeNull();
                act(() => {
                    window.dispatchEvent(pointer('pointerup', 477, 20));
                    fireEvent.click(block('late'), { detail: 1 });
                });
                await settle();
                untouched('late', late);
            });

            it('snaps no block that starts off the step', async () => {
                mount({ openOn: 'press', initial: LATE });
                layOut();
                await hold(block('odd'), 230, [2]);
                await letGo(block('odd'), 232);
                untouched('odd', odd);
            });

            it.each(['start', 'end'])('leaves the %s edge where it is', async (edge) => {
                mount({ openOn: 'press', initial: LATE });
                layOut();
                const id = edge === 'start' ? 'odd' : 'late';
                act(() => block(id).focus());
                await settle();
                const handle = block(id).querySelector(`[data-edge="${edge}"]`)!;
                await hold(handle, 500, [1]);
                await letGo(handle, 501);
                untouched(id, edge === 'start' ? odd : late);
            });

            it('takes a drag out and back as a press, over other rows too', async () => {
                mount({ openOn: 'press', initial: LATE });
                layOut();
                await dragFrom(block('late'), [470, 20], [380, 120]);
                act(() => void window.dispatchEvent(pointer('pointermove', 471, 20)));
                await settle();
                act(() => {
                    window.dispatchEvent(pointer('pointerup', 471, 20));
                    fireEvent.click(block('late'), { detail: 1 });
                });
                await settle();
                untouched('late', late);
            });

            it('leaves it where it is over a row that cannot hold it', async () => {
                mount({
                    initial: LATE,
                    rows: [
                        ROWS[0]!,
                        {
                            id: 'bench-3',
                            label: 'Bench 3',
                            window: { start: '16:00', end: '17:00' },
                        },
                    ],
                });
                layOut();
                await dragFrom(block('late'), [470, 20], [471, 120]);
                await release([471, 120]);
                expect(changes).toEqual([]);
            });

            it('asks for the clamped times once it was dragged to the edge', async () => {
                mount({ openOn: 'press', initial: LATE });
                layOut();
                await dragFrom(block('late'), [470, 20], [490, 20]);
                await release([490, 20]);
                expect(changes).toEqual([
                    expect.objectContaining({ id: 'late', start: '13:30', end: '15:00' }),
                ]);
                expect(opened).toEqual([]);
            });

            it('asks for the clamped end once its edge was dragged by half a step', async () => {
                mount({ initial: LATE });
                layOut();
                act(() => block('late').focus());
                await settle();
                const end = block('late').querySelector('[data-edge="end"]')!;
                await dragFrom(end, [550, 20], [542, 20]);
                await release([542, 20]);
                expect(changes).toEqual([
                    expect.objectContaining({ id: 'late', start: '14:00', end: '15:00' }),
                ]);
            });

            it('moves a block to another row with its own time, off the step or not', async () => {
                mount({
                    initial: [{ ...LATE[1]!, start: '13:07', end: '14:07' }],
                });
                layOut();
                await dragFrom(block('odd'), [420, 20], [421, 120]);
                await release([421, 120]);
                expect(changes).toEqual([
                    expect.objectContaining({ rowId: 'bench-2', start: '13:07', end: '14:07' }),
                ]);
            });

            it.each(['late', 'odd'])('asks nothing when Space lifts and drops %s', async (id) => {
                mount({ openOn: 'press', initial: LATE });
                await key(id, ' ');
                await key(id, ' ');
                expect(changes).toEqual([]);
                expect(opened).toEqual([]);
                expect(block(id).getAttribute('aria-label')).toBe(id === 'late' ? late : odd);
            });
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

describe('TimelineRows, the hit area', () => {
    const vars = (element: HTMLElement) =>
        [
            '--brix-timeline-hit-start',
            '--brix-timeline-hit-width',
            '--brix-timeline-hit-from',
            '--brix-timeline-hit-to',
        ].map((name) => element.style.getPropertyValue(name));
    const hits = () => [
        ...document.querySelectorAll<HTMLElement>('[data-slot="timeline-rows-hit"]'),
    ];

    it('gives every block a hit area at least 44px wide, centred and clamped in its stretch', () => {
        expect(TIMELINE_ROWS_BLOCK_HIT).toContain(
            '[--brix-timeline-hit-size:min(max(var(--brix-timeline-hit,44px),var(--brix-timeline-hit-width,0px)),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-from,0px)))]',
        );
        expect(TIMELINE_ROWS_BLOCK_HIT).toContain('w-(--brix-timeline-hit-size)');
        expect(TIMELINE_ROWS_BLOCK_HIT).toContain(
            'start-[clamp(var(--brix-timeline-hit-from,0px),calc(var(--brix-timeline-hit-start,0px)_+_var(--brix-timeline-hit-width,0px)/2_-_var(--brix-timeline-hit-size,0px)/2),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-size,0px)))]',
        );
        expect(TIMELINE_ROWS_BLOCK_HIT).not.toMatch(/\b(bg|border|ring|shadow|opacity)-/);
    });

    it("cuts each stretch at the window's ends and halfway to a neighbour in the lane", () => {
        mount();
        // The axis is 09:00 to 17:00: 480 minutes. Wheel truing (09:00 to 10:30) and Chain swap
        // (12:00 to 13:00) share the first lane and meet at 11:15; Brake bleed is alone in its
        // lane; Fork service is alone in Bench 2, open from 13:00 to 17:00.
        expect(hits().map(vars)).toEqual([
            ['0%', '18.75%', '0%', '28.125%'],
            ['12.5%', '12.5%', '0%', '75%'],
            ['37.5%', '12.5%', '28.125%', '75%'],
            ['62.5%', '12.5%', '50%', '100%'],
        ]);
        // Each hit area has its block's own top and height.
        expect(hits()[1]!.style.top).toBe(block('brakes').style.top);
        expect(hits()[1]!.style.height).toBe('36px');
    });

    it('draws every hit area under every block, so a drawn block takes a press first', () => {
        mount();
        for (const axis of document.querySelectorAll('[data-slot="timeline-rows-axis"]')) {
            const slots = [...axis.children].map((child) => child.getAttribute('data-slot'));
            const lastHit = slots.lastIndexOf('timeline-rows-hit');
            const firstBlock = slots.indexOf('timeline-rows-block');
            expect(lastHit).toBeGreaterThanOrEqual(0);
            expect(lastHit).toBeLessThan(firstBlock);
        }
        expect(hits()[0]!.getAttribute('aria-hidden')).toBe('true');
    });
});

describe("TimelineRows in today's form", () => {
    it('types its times as strings unless a caller says otherwise', () => {
        expectTypeOf<TimelineBlock['start']>().toEqualTypeOf<string>();
        expectTypeOf<TimelineRow['window']['end']>().toEqualTypeOf<string>();
        expectTypeOf<TimelineRowsChange['block']['start']>().toEqualTypeOf<string>();
        expectTypeOf<TimelineBlockScope['row']['window']['start']>().toEqualTypeOf<string>();
        expectTypeOf<TimelineBlock<number>['start']>().toEqualTypeOf<number>();
        expectTypeOf<TimelineBlock<TimelineTime>['end']>().toEqualTypeOf<string | number>();
    });

    it('draws the markup it drew before the days', () => {
        const { container } = render(
            <TimelineRows rows={ROWS} blocks={BLOCKS.slice(0, 2)} readonly />,
        );
        expect(
            container.innerHTML.replace(/_r_[0-9a-z]+_/g, 'id').replace(/«r[0-9a-z]+»/g, 'id'),
        ).toMatchInlineSnapshot(
            `"<div data-slot="timeline-rows" class="flex flex-col"><div class="overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10 text-xs"><div class="overflow-x-auto"><div class="min-w-[640px]"><div aria-hidden="true" data-slot="timeline-rows-head" class="flex h-7 border-b border-border"><div class="w-40 shrink-0 border-e border-border"></div><div class="relative flex-1"><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 0%;">09:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 12.5%;">10:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 25%;">11:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 37.5%;">12:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 50%;">13:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 62.5%;">14:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 75%;">15:00</span><span class="pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums" style="inset-inline-start: 87.5%;">16:00</span></div></div><div role="group" aria-labelledby="id-row-0 id-window-0" data-slot="timeline-rows-row" data-row="bench-1" class="flex border-b border-border last:border-b-0"><div data-slot="timeline-rows-label" class="grid w-40 shrink-0 content-center border-e border-border px-3 py-2"><span id="id-row-0" tabindex="-1" class="truncate text-[13px] font-semibold text-foreground" data-state="closed">Bench 1</span><span id="id-window-0" class="truncate text-[11.5px] text-muted-foreground tabular-nums">09:00–15:00</span></div><div data-slot="timeline-rows-axis" class="relative flex-1" style="height: 84px;"><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 0%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 12.5%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 25%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 37.5%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 50%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 62.5%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 75%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 87.5%;"></span><span aria-hidden="true" data-slot="timeline-rows-closed" class="pointer-events-none absolute inset-y-0 bg-muted border-s border-muted-foreground" style="inset-inline-start: 75%; inset-inline-end: 0;"></span><span aria-hidden="true" data-slot="timeline-rows-hit" class="absolute [--brix-timeline-hit-size:min(max(var(--brix-timeline-hit,44px),var(--brix-timeline-hit-width,0px)),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-from,0px)))] w-(--brix-timeline-hit-size) start-[clamp(var(--brix-timeline-hit-from,0px),calc(var(--brix-timeline-hit-start,0px)_+_var(--brix-timeline-hit-width,0px)/2_-_var(--brix-timeline-hit-size,0px)/2),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-size,0px)))]" style="top: 4px; height: 36px; --brix-timeline-hit-start: 0%; --brix-timeline-hit-width: 18.75%; --brix-timeline-hit-from: 0%; --brix-timeline-hit-to: 75%;"></span><span aria-hidden="true" data-slot="timeline-rows-hit" class="absolute [--brix-timeline-hit-size:min(max(var(--brix-timeline-hit,44px),var(--brix-timeline-hit-width,0px)),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-from,0px)))] w-(--brix-timeline-hit-size) start-[clamp(var(--brix-timeline-hit-from,0px),calc(var(--brix-timeline-hit-start,0px)_+_var(--brix-timeline-hit-width,0px)/2_-_var(--brix-timeline-hit-size,0px)/2),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-size,0px)))]" style="top: 44px; height: 36px; --brix-timeline-hit-start: 12.5%; --brix-timeline-hit-width: 12.5%; --brix-timeline-hit-from: 0%; --brix-timeline-hit-to: 75%;"></span><button type="button" data-slot="timeline-rows-block" data-block="truing" tabindex="0" aria-label="Wheel truing, Bench 1, 09:00 to 10:30" class="absolute grid content-start gap-px overflow-hidden rounded-[5px] px-1.5 py-[3px] text-start text-[11.5px] leading-[15px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring bg-muted text-foreground border-s-3 border-s-(color:--brix-tone-edge) dark:border-s-(color:--brix-tone-edge-dark) ps-[3px]" style="--brix-tone-edge: var(--muted-foreground); --brix-tone-edge-dark: var(--muted-foreground); inset-inline-start: 0%; width: 18.75%; top: 4px; height: 36px;"><span class="truncate font-bold">Wheel truing</span><span class="truncate tabular-nums">09:00–10:30</span></button><button type="button" data-slot="timeline-rows-block" data-block="brakes" tabindex="-1" aria-label="Brake bleed, Bench 1, 10:00 to 11:00" class="absolute grid content-start gap-px overflow-hidden rounded-[5px] px-1.5 py-[3px] text-start text-[11.5px] leading-[15px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring bg-warning/10 text-warning-on-wash border-s-3 border-s-(color:--brix-tone-edge) dark:border-s-(color:--brix-tone-edge-dark) ps-[3px]" style="--brix-tone-edge: var(--warning); --brix-tone-edge-dark: var(--warning); inset-inline-start: 12.5%; width: 12.5%; top: 44px; height: 36px;"><span class="truncate font-bold">Brake bleed</span><span class="truncate tabular-nums">10:00–11:00</span></button></div></div><div role="group" aria-labelledby="id-row-1 id-window-1" data-slot="timeline-rows-row" data-row="bench-2" class="flex border-b border-border last:border-b-0"><div data-slot="timeline-rows-label" class="grid w-40 shrink-0 content-center border-e border-border px-3 py-2"><span id="id-row-1" tabindex="-1" class="truncate text-[13px] font-semibold text-foreground" data-state="closed">Bench 2</span><span id="id-window-1" class="truncate text-[11.5px] text-muted-foreground tabular-nums">13:00–17:00</span></div><div data-slot="timeline-rows-axis" class="relative flex-1" style="height: 44px;"><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 0%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 12.5%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 25%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 37.5%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 50%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 62.5%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 75%;"></span><span aria-hidden="true" class="pointer-events-none absolute inset-y-0 w-px bg-border" style="inset-inline-start: 87.5%;"></span><span aria-hidden="true" data-slot="timeline-rows-closed" class="pointer-events-none absolute inset-y-0 bg-muted border-e border-muted-foreground" style="inset-inline-start: 0; width: 50%;"></span></div></div></div></div></div><span id="id-instructions" hidden="">Press Space to pick up. Left and Right move, Up and Down change the row, Shift with Left or Right changes the end. Space drops. Escape cancels. Enter opens.</span><span data-slot="timeline-rows-live" role="status" aria-live="polite" aria-atomic="true" class="sr-only"></span><span data-slot="timeline-rows-alert" role="alert" aria-atomic="true" class="sr-only"></span></div>"`,
        );
    });
});

describe('TimelineRows over several days', () => {
    const ZONE = 'Europe/Berlin';
    /** Friday 22 October 18:00 to Saturday 10:00, the night the page draws. */
    const NIGHT_ROWS: TimelineRow[] = [
        {
            id: 'rig',
            label: 'Test rig',
            window: { start: '2027-10-22T18:00:00+02:00', end: '2027-10-23T08:00:00+02:00' },
        },
        {
            id: 'bay',
            label: 'Front bay',
            window: { start: '2027-10-22T18:00:00+02:00', end: '2027-10-22T22:00:00+02:00' },
        },
        {
            id: 'desk',
            label: 'Night desk',
            window: { start: '2027-10-22T22:00:00+02:00', end: '2027-10-23T06:00:00+02:00' },
        },
    ];
    const NIGHT_BLOCKS: TimelineBlock[] = [
        {
            id: 'test',
            rowId: 'rig',
            title: 'Brake endurance test',
            start: '2027-10-22T20:00:00+02:00',
            end: '2027-10-23T06:00:00+02:00',
            tone: 'info',
        },
        {
            id: 'check',
            rowId: 'desk',
            title: 'Night check',
            start: '2027-10-22T23:30:00+02:00',
            end: '2027-10-23T00:30:00+02:00',
            tone: 'warning',
        },
    ];
    const NIGHT_AXIS = { start: '2027-10-22T18:00:00+02:00', end: '2027-10-23T10:00:00+02:00' };
    /** Saturday 30 October 20:00 to Sunday 06:00, the night the clocks go back. */
    const BACK_ROWS: TimelineRow[] = [
        {
            id: 'desk',
            label: 'Night desk',
            window: { start: '2027-10-30T20:00:00+02:00', end: '2027-10-31T06:00:00+01:00' },
        },
    ];
    const ALARM: TimelineBlock = {
        id: 'alarm',
        rowId: 'desk',
        title: 'Alarm check',
        start: '2027-10-31T02:30:00+02:00',
        end: '2027-10-31T02:30:00+01:00',
        tone: 'warning',
    };

    function days(rows: TimelineRow[], blocks: TimelineBlock[], props = {}) {
        changes.length = 0;
        render(
            <TimelineRows
                rows={rows}
                blocks={blocks}
                timeZone={ZONE}
                locale="en-GB"
                onChange={(change) => {
                    changes.push(change);
                }}
                {...props}
            />,
        );
        return document.querySelector<HTMLElement>('[data-slot="timeline-rows"]')!;
    }
    const all = (slot: string) => [
        ...document.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
    ];
    const one = (slot: string) => document.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    const root = () => one('timeline-rows')!;
    const texts = (slot: string) => all(slot).map((part) => part.textContent);
    const style = (element: Element | null) => element?.getAttribute('style') ?? '';

    it.each([
        [80, 1280],
        [10, 384],
        [NaN, 640],
    ])('gives an hour at least hourWidth, %s', (hourWidth, width) => {
        days(NIGHT_ROWS, NIGHT_BLOCKS, { axis: NIGHT_AXIS, hourWidth });
        expect(one('timeline-rows-axis')!.getAttribute('style')).toContain(`min-width: ${width}px`);
    });

    it("draws a night across midnight in the grid's box, with each day's name and rule", () => {
        days(NIGHT_ROWS, NIGHT_BLOCKS, { axis: NIGHT_AXIS });
        expect(root().getAttribute('data-days')).toBe('several');
        expect(one('timeline-rows-zone')!.textContent).toBe('Times in Central European Time');
        const head = one('timeline-rows-head')!;
        expect(head.getAttribute('data-days')).toBe('several');
        const names = all('timeline-rows-day');
        expect(names.map((name) => [...name.children].map((form) => form.textContent))).toEqual([
            ['Friday 22 October', expect.stringMatching(/^Fri,? 22 Oct$/)],
            ['Saturday 23 October', expect.stringMatching(/^Sat,? 23 Oct$/)],
        ]);
        // Each name is as wide as its day, six hours and ten, and cut there.
        expect(names.map((name) => (name as HTMLElement).style.width)).toEqual(['37.5%', '62.5%']);
        expect(names[0]!.classList.contains('truncate')).toBe(true);
        const hours = all('timeline-rows-hour');
        expect(hours).toHaveLength(16);
        expect(hours[6]!.textContent).toBe('00:00');
        expect(hours[6]!.classList).toContain('top-[18px]');
        const axis = style(one('timeline-rows-axis'));
        // Sixteen hours at 40px, an hour line every 60 of the 960 minutes.
        expect(axis).toContain('min-width: 640px');
        // The cell grows, so a run shorter than the box fills it.
        expect(one('timeline-rows-axis')!.parentElement!.classList.contains('grow')).toBe(true);
        expect(axis).toContain('--brix-availability-hour: calc(100% * 60 / 960)');
        expect(axis).toContain('height: 48px');
        const rules = all('timeline-rows-day-rule');
        expect(rules).toHaveLength(3);
        expect(style(rules[0]!)).toContain('inset-inline-start: 37.5%');
        expect(one('timeline-rows-label')!.classList).toContain('sticky');
    });

    it('draws a block over midnight once, on its plate, its name saying both days', () => {
        days(NIGHT_ROWS, NIGHT_BLOCKS, { axis: NIGHT_AXIS });
        const test = block('test');
        expect(document.querySelectorAll('[data-block="test"]')).toHaveLength(1);
        expect(test.getAttribute('aria-label')).toBe(
            'Brake endurance test, Test rig, Friday 22 October 20:00 to Saturday 23 October 06:00',
        );
        expect(test.textContent).toContain('20:00–06:00');
        expect(style(test)).toContain('inset-inline-start: calc(12.5% + 1px)');
        expect(style(test)).toContain('width: calc(62.5% - 2px)');
        expect(style(test)).toContain('top: 6px');
        const plates = all('timeline-rows-plate');
        expect(plates).toHaveLength(2);
        expect(style(test)).toContain(style(plates[0]!));
        expect(plates[0]!.getAttribute('aria-hidden')).toBe('true');
    });

    it("says a row's window with its weekdays", () => {
        days(NIGHT_ROWS, NIGHT_BLOCKS);
        const second = all('timeline-rows-label').map(
            (label) => label.querySelectorAll('span')[1]!.textContent,
        );
        expect(second).toEqual([
            'Fri 18:00 – Sat 08:00',
            'Fri 18:00–22:00',
            'Fri 22:00 – Sat 06:00',
        ]);
    });

    it('carries a block across midnight and writes the instants back', async () => {
        days(NIGHT_ROWS, NIGHT_BLOCKS);
        await key('check', ' ');
        expect(live()).toBe(
            'Night check picked up, Night desk, Friday 22 October 23:30 to Saturday 23 October 00:30.',
        );
        await key('check', 'ArrowRight');
        expect(live()).toBe('Night desk, Friday 22 October 23:45 to Saturday 23 October 00:45.');
        await key('check', ' ');
        expect(changes).toEqual([
            expect.objectContaining({
                id: 'check',
                rowId: 'desk',
                start: '2027-10-22T23:45:00+02:00',
                end: '2027-10-23T00:45:00+02:00',
                by: 'key',
                from: {
                    rowId: 'desk',
                    start: '2027-10-22T23:30:00+02:00',
                    end: '2027-10-23T00:30:00+02:00',
                },
            }),
        ]);
    });

    it('draws the night the clocks go back eleven hours long, 02:00 twice', () => {
        days(BACK_ROWS, [ALARM]);
        const hours = all('timeline-rows-hour');
        expect(hours.map((hour) => hour.textContent)).toEqual([
            '20:00',
            '21:00',
            '22:00',
            '23:00',
            '00:00',
            '01:00',
            '02:00CEST',
            '02:00CET',
            '03:00',
            '04:00',
            '05:00',
        ]);
        expect(hours[6]!.querySelector('br')).not.toBe(null);
        expect(style(one('timeline-rows-axis'))).toContain('width: 440px');
        const alarm = block('alarm');
        expect(alarm.textContent).toContain('02:30 CEST–02:30 CET');
        expect(alarm.getAttribute('aria-label')).toBe(
            'Alarm check, Night desk, Sunday 31 October 02:30 CEST to Sunday 31 October 02:30 CET',
        );
    });

    it('moves a carried block through the hour that comes twice, a step at a time', async () => {
        days(BACK_ROWS, [ALARM]);
        await key('alarm', ' ');
        for (let i = 0; i < 4; i += 1) await key('alarm', 'ArrowRight');
        await key('alarm', 'Enter');
        expect(changes[0]).toEqual(
            expect.objectContaining({
                start: '2027-10-31T02:30:00+01:00',
                end: '2027-10-31T03:30:00+01:00',
            }),
        );
    });

    it("draws one day in the grid's one-day head, the hour the clocks skip left out", () => {
        days(
            [
                {
                    id: 'rig',
                    label: 'Test rig',
                    window: {
                        start: '2027-03-28T00:00:00+01:00',
                        end: '2027-03-28T06:00:00+02:00',
                    },
                },
            ],
            [
                {
                    id: 'soak',
                    rowId: 'rig',
                    title: 'Battery soak',
                    start: '2027-03-28T01:00:00+01:00',
                    end: '2027-03-28T04:00:00+02:00',
                    tone: 'success',
                },
            ],
        );
        expect(root().getAttribute('data-days')).toBe('one');
        expect(one('timeline-rows-head')!.getAttribute('data-days')).toBe(null);
        expect(texts('timeline-rows-day')).toEqual([]);
        expect(texts('timeline-rows-hour')).toEqual(['00:00', '01:00', '03:00', '04:00', '05:00']);
        expect(style(one('timeline-rows-axis'))).toContain('width: 280px');
        expect(all('timeline-rows-day-rule')).toHaveLength(0);
        // One day: the names keep today's words, and the second line its plain times.
        expect(block('soak').getAttribute('aria-label')).toBe(
            'Battery soak, Test rig, 01:00 to 04:00',
        );
        expect(one('timeline-rows-label')!.textContent).toContain('00:00–06:00');
    });

    it('takes the axis it is given, and epoch ms', () => {
        const start = new Date('2027-10-22T20:00:00+02:00').getTime();
        days(NIGHT_ROWS, NIGHT_BLOCKS, {
            axis: { start, end: start + 10 * 3_600_000 },
        });
        expect(all('timeline-rows-hour')).toHaveLength(10);
        expect(style(block('test'))).toContain('inset-inline-start: calc(0% + 1px)');
    });

    it('keeps a time left to right in a right-to-left page, in the days only', () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        document.body.append(host);
        render(<TimelineRows rows={BACK_ROWS} blocks={[ALARM]} timeZone={ZONE} locale="en-GB" />, {
            container: host,
        });
        const time = block('alarm').querySelector('.tabular-nums')!;
        expect(time.textContent).toBe('02:30 CEST–02:30 CET');
        expect(time.getAttribute('dir')).toBe('ltr');
        cleanup();
        mount();
        expect(block('truing').querySelector('.tabular-nums')!.getAttribute('dir')).toBe(null);
    });

    it('warns once, in development, of a time in the other form', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const odd = (start: string) => [...NIGHT_BLOCKS, { ...ALARM, start, end: '03:00' }];
        const { rerender } = render(
            <TimelineRows rows={NIGHT_ROWS} blocks={odd('02:30')} timeZone={ZONE} locale="en-GB" />,
        );
        rerender(
            <TimelineRows rows={NIGHT_ROWS} blocks={odd('02:00')} timeZone={ZONE} locale="en-GB" />,
        );
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0]![0]).toContain('TimelineRows');
        warn.mockRestore();
        cleanup();
        const quiet = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        days(NIGHT_ROWS, NIGHT_BLOCKS);
        expect(quiet).not.toHaveBeenCalled();
        quiet.mockRestore();
    });

    it("draws a pointer drag's copy at the block's height and place", async () => {
        days(NIGHT_ROWS, NIGHT_BLOCKS, { axis: NIGHT_AXIS });
        // Each timeline is 640px from x = 160: 960 minutes, a minute in two thirds of a pixel.
        layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
            this: Element,
        ) {
            const axes = [...document.querySelectorAll('[data-slot="timeline-rows-axis"]')];
            const at = axes.indexOf(this);
            const box = { left: 160, top: at * 100, width: 640, height: 48 };
            const rect = at >= 0 ? box : { left: 0, top: 0, width: 0, height: 0 };
            return {
                ...rect,
                x: rect.left,
                y: rect.top,
                right: rect.left + rect.width,
                bottom: rect.top + rect.height,
                toJSON: () => rect,
            } as DOMRect;
        });
        const pointer = (type: string, x: number) =>
            new PointerEvent(type, {
                bubbles: true,
                cancelable: true,
                pointerId: 1,
                pointerType: 'mouse',
                isPrimary: true,
                button: 0,
                buttons: type === 'pointerup' ? 0 : 1,
                clientX: x,
                clientY: 220,
            });
        await settle();
        // The night check, 23:30 to 00:30, is pressed at 00:00 (360 minutes, x = 400), and moved
        // an hour on (40px).
        act(() => void block('check').dispatchEvent(pointer('pointerdown', 400)));
        act(() => void window.dispatchEvent(pointer('pointermove', 410)));
        act(() => void window.dispatchEvent(pointer('pointermove', 440)));
        await settle();
        const copy = style(one('timeline-rows-copy'));
        expect(copy).toContain('top: 6px');
        expect(copy).toContain('height: 36px');
        expect(copy).toContain('inset-inline-start: calc(40.625% + 1px)');
        act(() => void window.dispatchEvent(pointer('pointerup', 440)));
        await settle();
        expect(changes).toEqual([
            expect.objectContaining({
                id: 'check',
                start: '2027-10-23T00:30:00+02:00',
                end: '2027-10-23T01:30:00+02:00',
                by: 'pointer',
            }),
        ]);
    });

    it("draws today's form with no zone line, no plate and no day rule", () => {
        mount();
        expect(root().getAttribute('data-days')).toBe(null);
        expect(one('timeline-rows-zone')).toBe(null);
        expect(one('timeline-rows-plate')).toBe(null);
        expect(one('timeline-rows-day-rule')).toBe(null);
    });
});
