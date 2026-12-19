import { act, cleanup, render } from '@testing-library/react';
import { useLayoutEffect, useState, type ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SortableGroup } from './SortableGroup';
import { SortableList } from './SortableList';
import type { SortableItem, SortableMove, SortableMoveAnswer } from './sortableItem';

const BENCH_1: SortableItem[] = [
    { id: '1040', label: '#1040 Gear tune' },
    { id: '1042', label: '#1042 Brake bleed' },
];
const BENCH_2: SortableItem[] = [
    { id: '1044', label: '#1044 Headset service' },
    { id: '1046', label: '#1046 Wheel true' },
];
const NAMES: Record<string, string> = { 'bench-1': 'Bench 1 · Mara', 'bench-2': 'Bench 2 · Tomás' };

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
});

const wait = (ms = 5) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

const moves: SortableMove[] = [];
const reorders: SortableItem[][] = [];
/** What the test reaches inside the rendered caller, filled from its effects. */
const seen: { lists: Record<string, SortableItem[]>; apply: (move: SortableMove) => void } = {
    lists: {},
    apply: () => undefined,
};

/** Moves a job in a caller's lists as a `move` asks. */
function applied(lists: Record<string, SortableItem[]>, move: SortableMove) {
    const from = lists[move.from]!.filter((item) => item.id !== move.item.id);
    const next = { ...lists, [move.from]: from };
    const to = (move.from === move.to ? from : next[move.to]!).slice();
    to.splice(move.toIndex, 0, move.item);
    return { ...next, [move.to]: to };
}

/** A caller that owns two benches and moves a job as each `onMove` asks. */
function Host({
    answer,
    accepts,
    benches = { 'bench-1': BENCH_1, 'bench-2': BENCH_2 },
    groupProps = {},
    listProps = {},
    noMove = false,
    hidden = [],
}: {
    answer?: (move: SortableMove) => SortableMoveAnswer;
    accepts?: (item: SortableItem, to: string) => boolean;
    benches?: Record<string, SortableItem[]>;
    groupProps?: Partial<ComponentProps<typeof SortableGroup>>;
    listProps?: Partial<ComponentProps<typeof SortableList>>;
    /** No `onMove` at all: nothing moves an item between the lists. */
    noMove?: boolean;
    /** The lists the caller no longer draws. */
    hidden?: string[];
}) {
    const [lists, setLists] = useState(benches);
    useLayoutEffect(() => {
        seen.lists = lists;
        seen.apply = (move) => setLists((all) => applied(all, move));
    });
    return (
        <SortableGroup
            label="Workshop benches"
            accepts={accepts}
            onMove={
                noMove
                    ? undefined
                    : (move) => {
                          moves.push(move);
                          const given = answer?.(move);
                          if (given === undefined) setLists((all) => applied(all, move));
                          return given;
                      }
            }
            {...groupProps}
        >
            <div>
                {Object.keys(lists)
                    .filter((id) => !hidden.includes(id))
                    .map((id) => (
                        <SortableList
                            key={id}
                            listId={id}
                            label={NAMES[id] ?? id}
                            items={lists[id]!}
                            onReorder={(next) => reorders.push(next)}
                            {...listProps}
                        />
                    ))}
            </div>
        </SortableGroup>
    );
}

async function make(props: ComponentProps<typeof Host> = {}) {
    moves.length = 0;
    reorders.length = 0;
    render(<Host {...props} />);
    await wait();
}

const handle = (label: string) => {
    const found = [
        ...document.querySelectorAll<HTMLElement>('[data-slot="sortable-list-handle"]'),
    ].find((el) => el.getAttribute('aria-label')?.startsWith(`Reorder ${label},`));
    if (!found) throw new Error(`no handle for ${label}`);
    return found;
};
const listOf = (name: string) => document.querySelector<HTMLElement>(`ul[aria-label="${name}"]`)!;
const orderOf = (name: string) =>
    [
        ...listOf(name).querySelectorAll<HTMLElement>(':scope > [data-slot="sortable-list-item"]'),
    ].map((row) => row.dataset.item);
const clean = (text: string | null | undefined) =>
    (text ?? '').replaceAll(String.fromCharCode(0xa0), '').trim();
const liveText = () =>
    clean(document.querySelector('[data-slot="sortable-group-live"]')?.textContent);
const alertText = () =>
    clean(document.querySelector('[data-slot="sortable-group-alert"]')?.textContent);

async function press(target: Element, key: string) {
    await act(async () => {
        target.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
        );
        target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    });
    await wait();
}
/** Presses each key on whatever holds the focus, as a person would. */
async function keys(...pressed: string[]) {
    for (const key of pressed) await press(document.activeElement ?? document.body, key);
}
const focus = (element: HTMLElement) => act(() => element.focus());

describe('SortableList in a SortableGroup', () => {
    it('a list with a listId and no group behaves as today', async () => {
        const changed: SortableItem[][] = [];
        function Alone() {
            const [items, setItems] = useState(BENCH_1);
            return (
                <div>
                    <SortableList
                        listId="bench-1"
                        label="Bench 1 · Mara"
                        items={items}
                        onReorder={(next) => {
                            changed.push(next);
                            setItems(next);
                        }}
                    />
                    <SortableList listId="bench-2" label="Bench 2 · Tomás" items={[]} />
                </div>
            );
        }
        render(<Alone />);
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowDown', ' ');
        expect(changed).toEqual([[BENCH_1[1], BENCH_1[0]]]);
        expect(document.querySelector('[data-slot="sortable-list-empty"]')).toBeNull();
        expect(document.querySelector('[data-slot="sortable-list-live"]')).not.toBeNull();
    });

    it("ArrowDown at a list's end crosses, keeps the carry and focuses the handle in the target list", async () => {
        await make();
        const brake = handle('#1042 Brake bleed');
        await focus(brake);
        await keys(' ');
        expect(liveText()).toBe('#1042 Brake bleed picked up, Bench 1 · Mara, position 2 of 2.');
        // jsdom fires no blur when the focused element is removed; Chrome does, in the same task
        // as the key, before the refocus: the blur's check has to come after that refocus.
        await act(async () => {
            brake.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
            );
            brake.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
        });
        await wait(10);
        const moved = handle('#1042 Brake bleed');
        expect(listOf('Bench 2 · Tomás').contains(moved)).toBe(true);
        expect(document.activeElement).toBe(moved);
        expect(moved.getAttribute('aria-pressed')).toBe('true');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1042', '1044', '1046']);
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040']);
        expect(liveText()).toBe('Bench 2 · Tomás, position 1 of 3.');
    });

    it('ArrowRight goes to the next list at the nearest index; ArrowLeft returns', async () => {
        await make();
        await focus(handle('#1042 Brake bleed'));
        await keys(' ', 'ArrowRight');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1044', '1042', '1046']);
        expect(liveText()).toBe('Bench 2 · Tomás, position 2 of 3.');
        await keys('ArrowLeft');
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        expect(document.activeElement).toBe(handle('#1042 Brake bleed'));
    });

    it('rtl swaps ArrowLeft and ArrowRight', async () => {
        await make({ groupProps: { dir: 'rtl' } });
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowRight');
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        await keys('ArrowLeft');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1040', '1044', '1046']);
    });

    it('a drop in another list asks onMove once with item, from, to and toIndex, and emits no reorder', async () => {
        await make();
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowRight', 'ArrowDown', ' ');
        expect(moves).toEqual([{ item: BENCH_1[0], from: 'bench-1', to: 'bench-2', toIndex: 1 }]);
        expect(reorders).toHaveLength(0);
        expect(seen.lists['bench-2']!.map((item) => item.id)).toEqual(['1044', '1040', '1046']);
        expect(liveText()).toBe('#1040 Gear tune dropped in Bench 2 · Tomás, position 2 of 3.');
        await wait();
        expect(document.activeElement).toBe(handle('#1040 Gear tune'));
    });

    it('a drop where it started asks nothing', async () => {
        await make();
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowDown', 'ArrowUp', ' ');
        expect(moves).toHaveLength(0);
        expect(liveText()).toBe('#1040 Gear tune dropped in Bench 1 · Mara, position 1 of 2.');
    });

    it('a refusal draws the line under the refusing list, says it assertively and clears after 6 s', async () => {
        await make({ answer: () => 'Bench 2 has no truing stand.' });
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowRight');
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        await act(async () => {
            document.activeElement!.dispatchEvent(
                new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }),
            );
        });
        const line = document.querySelector<HTMLElement>('[data-slot="sortable-list-refusal"]')!;
        expect(line.textContent?.trim()).toBe(
            '#1040 Gear tune cannot go here: Bench 2 has no truing stand.',
        );
        expect(line.className).toBe('mt-1 px-1 text-[12.5px] text-destructive');
        expect(listOf('Bench 2 · Tomás').nextElementSibling).toBe(line);
        expect(alertText()).toBe('#1040 Gear tune was not moved: Bench 2 has no truing stand.');
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        expect(document.activeElement).toBe(handle('#1040 Gear tune'));
        act(() => {
            vi.advanceTimersByTime(6000);
        });
        expect(document.querySelector('[data-slot="sortable-list-refusal"]')).toBeNull();
    });

    it('the next lift clears the refusal line', async () => {
        await make({ answer: () => 'Bench 2 has no truing stand.' });
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowRight', ' ');
        expect(document.querySelector('[data-slot="sortable-list-refusal"]')).not.toBeNull();
        await keys(' ');
        expect(document.querySelector('[data-slot="sortable-list-refusal"]')).toBeNull();
    });

    it('a rejected answer is a cancel', async () => {
        await make({ answer: () => Promise.reject(new Error('offline')) });
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowRight', ' ');
        await wait();
        expect(liveText()).toBe(
            'Cancelled. #1040 Gear tune is back in Bench 1 · Mara, position 1 of 2.',
        );
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        expect(document.querySelector('[data-slot="sortable-list-refusal"]')).toBeNull();
    });

    it('while an answer is pending no carry starts', async () => {
        let settle: (value: string | void) => void = () => undefined;
        await make({ answer: () => new Promise<string | void>((resolve) => (settle = resolve)) });
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowRight', ' ');
        // Shown where it was dropped while the answer is out.
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1040', '1044', '1046']);
        await press(handle('#1044 Headset service'), ' ');
        expect(handle('#1044 Headset service').getAttribute('aria-pressed')).toBe('false');
        await act(async () => handle('#1044 Headset service').click());
        expect(handle('#1044 Headset service').getAttribute('aria-pressed')).toBe('false');
        await act(async () => settle());
        await wait();
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
    });

    it('accepts: a refusing list is skipped by the keys and asked with the caller’s item', async () => {
        const asked: [string, string][] = [];
        await make({
            accepts: (item, to) => {
                asked.push([item.id, to]);
                return to !== 'bench-2';
            },
        });
        await focus(handle('#1042 Brake bleed'));
        await keys(' ', 'ArrowRight');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1044', '1046']);
        expect(handle('#1042 Brake bleed').getAttribute('aria-pressed')).toBe('true');
        await keys('ArrowDown');
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        expect(asked).toContainEqual(['1042', 'bench-2']);
        // Never asked for the list the item came from.
        expect(asked.some(([, to]) => to === 'bench-1')).toBe(false);
    });

    it('the carried item moved by the caller during the answer is not announced as removed', async () => {
        let settle: (value: string | void) => void = () => undefined;
        await make({
            answer: (move) =>
                new Promise<string | void>((resolve) => {
                    settle = (value) => {
                        seen.apply(move);
                        resolve(value);
                    };
                }),
        });
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowRight', ' ');
        await act(async () => settle());
        await wait();
        expect(liveText()).toBe('#1040 Gear tune dropped in Bench 2 · Tomás, position 1 of 3.');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1040', '1044', '1046']);
    });

    it('an empty grouped list draws its line, with emptyText or the label contract’s', async () => {
        await make({ benches: { 'bench-1': BENCH_1, 'bench-2': [] } });
        const empty = document.querySelector<HTMLElement>('[data-slot="sortable-list-empty"]')!;
        expect(empty.tagName).toBe('LI');
        expect(empty.textContent?.trim()).toBe('Nothing here yet.');
        expect(empty.className).toBe(
            'grid min-h-10 place-items-center rounded-lg border border-dashed border-border px-3 py-2 text-[12.5px] text-muted-foreground',
        );
        cleanup();
        await make({
            benches: { 'bench-1': BENCH_1, 'bench-2': [] },
            listProps: { emptyText: 'No jobs yet.' },
        });
        expect(
            document.querySelector('[data-slot="sortable-list-empty"]')?.textContent?.trim(),
        ).toBe('No jobs yet.');
    });

    it('the target bar follows the carry, including in its own list', async () => {
        await make();
        const bar = 'before:bg-primary';
        await focus(handle('#1042 Brake bleed'));
        expect(listOf('Bench 1 · Mara').className).not.toContain(bar);
        await keys(' ');
        expect(listOf('Bench 1 · Mara').className).toContain(bar);
        expect(listOf('Bench 1 · Mara').className).toContain('relative');
        await keys('ArrowRight');
        expect(listOf('Bench 1 · Mara').className).not.toContain(bar);
        expect(listOf('Bench 2 · Tomás').className).toContain(bar);
        await keys('Escape');
        expect(listOf('Bench 2 · Tomás').className).not.toContain(bar);
    });

    it('move buttons in a group ask onMove with from equal to to', async () => {
        await make({ listProps: { moveButtons: true } });
        const down = document.querySelector<HTMLButtonElement>(
            '[aria-label="Move #1040 Gear tune down"]',
        )!;
        await act(async () => down.click());
        await wait();
        expect(moves).toEqual([{ item: BENCH_1[0], from: 'bench-1', to: 'bench-1', toIndex: 1 }]);
        expect(reorders).toHaveLength(0);
        expect(orderOf('Bench 1 · Mara')).toEqual(['1042', '1040']);
        expect(liveText()).toBe('Bench 1 · Mara, position 2 of 2.');
    });

    it('the group’s hint bar has the other-list group; the lists draw none', async () => {
        await make();
        await focus(handle('#1040 Gear tune'));
        await keys(' ');
        const group = document.querySelector('[data-slot="sortable-group"]')!;
        const hint = document.querySelector<HTMLElement>('[data-slot="sortable-group-hint"]')!;
        expect(group.lastElementChild).toBe(hint);
        expect(hint.textContent).toContain('other list');
        expect(hint.textContent).toContain('←');
        expect(document.querySelector('[data-slot="sortable-list-hint"]')).toBeNull();
        expect(document.querySelector('[data-slot="sortable-list-live"]')).toBeNull();
        await keys('Escape');
        expect(document.querySelector('[data-slot="sortable-group-hint"]')).toBeNull();
    });

    it('a grouped handle is described by both instruction sentences', async () => {
        await make();
        const id = handle('#1044 Headset service').getAttribute('aria-describedby')!;
        expect(handle('#1040 Gear tune').getAttribute('aria-describedby')).toBe(id);
        expect(clean(document.getElementById(id)?.textContent)).toBe(
            'Press Space or Enter to pick up. Arrow keys move. Space or Enter drops. Escape cancels. Left and right arrows move to another list.',
        );
    });

    it('the carried item removed from the data ends the carry, says so and focuses a neighbour', async () => {
        // A caller that drops the job from its data.
        function Dropping() {
            const [items, setItems] = useState(BENCH_1);
            useLayoutEffect(() => {
                seen.apply = () => setItems((all) => all.filter((item) => item.id !== '1042'));
            });
            return (
                <SortableGroup label="Workshop benches" onMove={() => undefined}>
                    <div>
                        <SortableList listId="bench-1" label="Bench 1 · Mara" items={items} />
                        <SortableList listId="bench-2" label="Bench 2 · Tomás" items={BENCH_2} />
                    </div>
                </SortableGroup>
            );
        }
        render(<Dropping />);
        await wait();
        await focus(handle('#1042 Brake bleed'));
        await keys(' ');
        await act(async () =>
            seen.apply({ item: BENCH_1[1]!, from: 'bench-1', to: 'bench-1', toIndex: 0 }),
        );
        await wait();
        expect(liveText()).toBe('#1042 Brake bleed was removed.');
        expect(document.querySelector('[data-slot="sortable-group-hint"]')).toBeNull();
        expect(document.activeElement).toBe(handle('#1040 Gear tune'));
    });

    it('the list holding the carried item leaving ends the carry, disarms the guard and keeps the focus in the group', async () => {
        moves.length = 0;
        const { rerender } = render(<Host />);
        await wait();
        await focus(handle('#1044 Headset service'));
        await keys(' ');
        expect(document.querySelector('[data-slot="sortable-group-hint"]')).not.toBeNull();
        rerender(<Host hidden={['bench-2']} />);
        await wait();
        expect(liveText()).toBe('#1044 Headset service was removed.');
        expect(document.querySelector('[data-slot="sortable-group-hint"]')).toBeNull();
        expect(document.activeElement).toBe(handle('#1040 Gear tune'));
        // The guard is off: a later Escape reaches a listener outside the group.
        const outside = vi.fn();
        document.addEventListener('keydown', outside);
        await keys('Escape');
        document.removeEventListener('keydown', outside);
        expect(outside).toHaveBeenCalledTimes(1);
    });

    it('the whole group leaving mid-carry ends quietly: no announcement, no throw, no console error', async () => {
        const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const said: string[] = [];
        const { unmount } = render(<Host />);
        await wait();
        await focus(handle('#1044 Headset service'));
        await keys(' ');
        const live = document.querySelector('[data-slot="sortable-group-live"]')!;
        const watcher = new MutationObserver(() => said.push(clean(live.textContent)));
        watcher.observe(live, { childList: true, characterData: true, subtree: true });
        expect(() => unmount()).not.toThrow();
        await act(async () => {
            await Promise.resolve();
            await Promise.resolve();
        });
        await wait();
        watcher.disconnect();
        expect(said).toEqual([]);
        expect(errors).not.toHaveBeenCalled();
        errors.mockRestore();
    });

    it('the caller moving the carried item to another list mid-carry does not say it was removed', async () => {
        await make();
        await focus(handle('#1040 Gear tune'));
        await keys(' ');
        await act(async () =>
            seen.apply({ item: BENCH_1[0]!, from: 'bench-1', to: 'bench-2', toIndex: 0 }),
        );
        await wait();
        expect(liveText()).not.toContain('removed');
        expect(handle('#1040 Gear tune').getAttribute('aria-pressed')).toBe('true');
    });

    it('Escape after a crossing puts the item back home, says the home list, focuses its handle and is consumed', async () => {
        await make();
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowRight');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1040', '1044', '1046']);
        const outside = vi.fn();
        document.addEventListener('keydown', outside);
        await keys('Escape');
        document.removeEventListener('keydown', outside);
        expect(outside).not.toHaveBeenCalled();
        expect(liveText()).toBe(
            'Cancelled. #1040 Gear tune is back in Bench 1 · Mara, position 1 of 2.',
        );
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1044', '1046']);
        expect(document.activeElement).toBe(handle('#1040 Gear tune'));
        expect(listOf('Bench 1 · Mara').contains(document.activeElement)).toBe(true);
        expect(moves).toHaveLength(0);
    });

    it('Tab drops a crossing and leaves the focus to the browser', async () => {
        await make();
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowRight');
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        await act(async () => {
            document.activeElement!.dispatchEvent(tab);
        });
        await wait();
        expect(tab.defaultPrevented).toBe(false);
        expect(moves).toEqual([{ item: BENCH_1[0], from: 'bench-1', to: 'bench-2', toIndex: 0 }]);
        expect(liveText()).toBe('#1040 Gear tune dropped in Bench 2 · Tomás, position 1 of 3.');
        expect(document.querySelector('[data-slot="sortable-group-hint"]')).toBeNull();
    });

    it('Home and End stay within the list the carry is in', async () => {
        await make();
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowRight', 'End');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1044', '1046', '1040']);
        expect(liveText()).toBe('Bench 2 · Tomás, position 3 of 3.');
        await keys('Home');
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1040', '1044', '1046']);
        expect(liveText()).toBe('Bench 2 · Tomás, position 1 of 3.');
        expect(orderOf('Bench 1 · Mara')).toEqual(['1042']);
    });

    it('a crossing dropped with no onMove goes back home and is said as a cancel, not a drop', async () => {
        await make({ noMove: true });
        await focus(handle('#1040 Gear tune'));
        await keys(' ', 'ArrowRight', ' ');
        expect(liveText()).toBe(
            'Cancelled. #1040 Gear tune is back in Bench 1 · Mara, position 1 of 2.',
        );
        expect(orderOf('Bench 1 · Mara')).toEqual(['1040', '1042']);
        expect(orderOf('Bench 2 · Tomás')).toEqual(['1044', '1046']);
        expect(alertText()).toBe('');
    });
});

describe('SortableList in a SortableGroup, nested', () => {
    const SECTIONS: SortableItem[] = [
        { id: 'drivetrain', label: 'Drivetrain' },
        { id: 'brakes', label: 'Brakes' },
    ];
    function Sections() {
        const [sections, setSections] = useState(SECTIONS);
        const [steps, setSteps] = useState<Record<string, SortableItem[]>>({
            drivetrain: [
                { id: 'chain', label: 'Lube chain' },
                { id: 'gears', label: 'Index gears' },
            ],
            brakes: [],
        });
        return (
            <SortableGroup
                label="Service steps"
                onMove={(move) => {
                    moves.push(move);
                    setSteps((all) => applied(all, move));
                }}
            >
                <SortableList
                    label="Service sections"
                    items={sections}
                    onReorder={setSections}
                    renderList={(item) => (
                        <SortableList
                            listId={item.id}
                            label={`${item.label} steps`}
                            items={steps[item.id] ?? []}
                        />
                    )}
                />
            </SortableGroup>
        );
    }

    it('a step crosses from Drivetrain into the empty Brakes section; a section lifted by the keys says the shipped words and ArrowLeft does nothing', async () => {
        moves.length = 0;
        render(<Sections />);
        await wait();
        expect(document.querySelectorAll('[data-slot="sortable-list-empty"]')).toHaveLength(1);
        await focus(handle('Index gears'));
        await keys(' ', 'ArrowDown');
        expect(orderOf('Brakes steps')).toEqual(['gears']);
        expect(liveText()).toBe('Brakes steps, position 1 of 1.');
        await keys(' ');
        expect(moves).toEqual([
            {
                item: { id: 'gears', label: 'Index gears' },
                from: 'drivetrain',
                to: 'brakes',
                toIndex: 0,
            },
        ]);
        expect(document.querySelector('[data-slot="sortable-list-empty"]')).toBeNull();

        const section = handle('Drivetrain');
        await focus(section);
        await keys(' ');
        const own = document.querySelector('ul[aria-label="Service sections"]')!.parentElement!;
        const sectionLive = own.querySelector(':scope > [data-slot="sortable-list-live"]')!;
        expect(clean(sectionLive.textContent)).toBe('Drivetrain picked up, position 1 of 2.');
        const left = new KeyboardEvent('keydown', {
            key: 'ArrowLeft',
            bubbles: true,
            cancelable: true,
        });
        await act(async () => section.dispatchEvent(left));
        expect(left.defaultPrevented).toBe(false);
        expect(handle('Drivetrain').getAttribute('aria-pressed')).toBe('true');
        await keys('Escape');
    });
});
