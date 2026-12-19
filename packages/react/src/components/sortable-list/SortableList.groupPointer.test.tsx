import { act, cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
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

let layout: MockInstance | null = null;
afterEach(() => {
    cleanup();
    layout?.mockRestore();
    layout = null;
    document.body.innerHTML = '';
});

const wait = (ms = 5) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

function rect(left: number, top: number, width: number, height: number): DOMRect {
    const box = { left, top, width, height, right: left + width, bottom: top + height };
    return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
}

/**
 * jsdom lays nothing out. The outermost lists sit side by side, 400px apart from x = 0, from
 * y = 100; each row is 40px tall, and a row that holds a list is its 40px line with that list
 * under it.
 */
function layOut() {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const boxes = new Map<Element, DOMRect>();
        const place = (ul: Element, left: number, top: number): number => {
            let y = top;
            for (const row of ul.querySelectorAll(':scope > [data-slot="sortable-list-item"]')) {
                const nested = row.querySelector(':scope > [data-slot="sortable-list-nested"] ul');
                const height = 40 + (nested === null ? 0 : place(nested, left, y + 40));
                boxes.set(row, rect(left, y, 300, height));
                y += height;
            }
            const height = Math.max(y - top, 40);
            boxes.set(ul, rect(left, top, 300, height));
            return height;
        };
        [...document.querySelectorAll('ul')]
            .filter((ul) => ul.parentElement?.closest('[data-slot="sortable-list-item"]') == null)
            .forEach((ul, at) => place(ul, at * 400, 100));
        if (this.matches('[data-slot="sortable-group"]')) return rect(0, 0, 800, 600);
        return boxes.get(this) ?? rect(0, 0, 0, 0);
    });
}

function pointer(type: string, x: number, y: number) {
    return new PointerEvent(type, {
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
}
async function pressAt(target: Element, x: number, y: number) {
    await act(async () => void target.dispatchEvent(pointer('pointerdown', x, y)));
}
async function moveTo(x: number, y: number) {
    await act(async () => void window.dispatchEvent(pointer('pointermove', x, y)));
}
async function releaseAt(x: number, y: number) {
    await act(async () => void window.dispatchEvent(pointer('pointerup', x, y)));
    await wait();
}
/** Presses a handle and drags it past the 4px threshold, to (x, y). */
async function dragTo(target: Element, x: number, y: number) {
    await pressAt(target, 10, 110);
    await moveTo(20, 110);
    await moveTo(x, y);
}

const moves: SortableMove[] = [];

/** Moves a job in a caller's lists as a `move` asks. */
function applied(lists: Record<string, SortableItem[]>, move: SortableMove) {
    const from = lists[move.from]!.filter((item) => item.id !== move.item.id);
    const next = { ...lists, [move.from]: from };
    const to = (move.from === move.to ? from : next[move.to]!).slice();
    to.splice(move.toIndex, 0, move.item);
    return { ...next, [move.to]: to };
}

function Host({
    answer,
    accepts,
    benches = { 'bench-1': BENCH_1, 'bench-2': BENCH_2 },
}: {
    answer?: (move: SortableMove) => SortableMoveAnswer;
    accepts?: (item: SortableItem, to: string) => boolean;
    benches?: Record<string, SortableItem[]>;
}) {
    const [lists, setLists] = useState(benches);
    return (
        <SortableGroup
            label="Workshop benches"
            accepts={accepts}
            onMove={(move) => {
                moves.push(move);
                const given = answer?.(move);
                if (given === undefined) setLists((all) => applied(all, move));
                return given;
            }}
        >
            <div>
                {Object.keys(lists).map((id) => (
                    <SortableList key={id} listId={id} label={NAMES[id] ?? id} items={lists[id]!} />
                ))}
            </div>
        </SortableGroup>
    );
}

async function make(props: Parameters<typeof Host>[0] = {}) {
    moves.length = 0;
    layOut();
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
const row = (id: string) => document.querySelector<HTMLElement>(`[data-item="${id}"]`)!;
const copy = () => document.querySelector<HTMLElement>('[data-slot="sortable-list-copy"]');
const groupRoot = () => document.querySelector<HTMLElement>('[data-slot="sortable-group"]')!;
const liveText = () =>
    (document.querySelector('[data-slot="sortable-group-live"]')?.textContent ?? '')
        .replaceAll(String.fromCharCode(0xa0), '')
        .trim();
const BAR = 'before:bg-primary';

describe('SortableList in a SortableGroup, by pointer', () => {
    it('a drag from Bench 1 into Bench 2 draws the line in Bench 2, the bar on Bench 2’s list, and the ghost in Bench 1', async () => {
        await make();
        await dragTo(handle('#1040 Gear tune'), 410, 125);
        const line = document.querySelector('[data-slot="sortable-list-drop"]');
        expect(line).not.toBeNull();
        expect(listOf('Bench 2 · Tomás').contains(line)).toBe(true);
        expect(row('1044').contains(line)).toBe(true);
        expect(listOf('Bench 2 · Tomás').className).toContain(BAR);
        expect(listOf('Bench 1 · Mara').className).not.toContain(BAR);
        expect(row('1040').className).toContain('opacity-40');
        expect(listOf('Bench 1 · Mara').contains(row('1040'))).toBe(true);
        expect(liveText()).toBe('#1040 Gear tune picked up, Bench 1 · Mara, position 1 of 2.');
        await wait(320);
        expect(liveText()).toBe('Bench 2 · Tomás, position 2 of 3.');
        await releaseAt(410, 125);
    });

    it('the copy follows the pointer sideways', async () => {
        await make();
        await dragTo(handle('#1040 Gear tune'), 110, 115);
        const before = parseFloat(copy()!.style.left);
        await moveTo(410, 115);
        expect(parseFloat(copy()!.style.left) - before).toBe(300);
        await releaseAt(410, 115);
    });

    it('the copy is the group root’s first child, positioned against the group root, and precedes the line in tree order', async () => {
        await make();
        await dragTo(handle('#1040 Gear tune'), 410, 125);
        const drawn = copy()!;
        expect(groupRoot().firstElementChild).toBe(drawn);
        expect(groupRoot().className).toContain('relative');
        expect(drawn.style.left).toBe('400px');
        expect(drawn.style.width).toBe('300px');
        expect(drawn.getAttribute('aria-hidden')).toBe('true');
        expect(drawn.hasAttribute('inert')).toBe(true);
        const line = document.querySelector('[data-slot="sortable-list-drop"]')!;
        expect(drawn.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(drawn.textContent).toContain('#1040 Gear tune');
        await releaseAt(410, 125);
        expect(copy()).toBeNull();
        expect(groupRoot().className).not.toContain('relative');
    });

    it('the copy is placed inside a bordered root’s border, from its padding box', async () => {
        await make();
        Object.defineProperty(groupRoot(), 'clientLeft', { value: 3, configurable: true });
        Object.defineProperty(groupRoot(), 'clientTop', { value: 2, configurable: true });
        await dragTo(handle('#1040 Gear tune'), 410, 125);
        expect(copy()!.style.left).toBe('397px');
        expect(copy()!.style.top).toBe('113px');
        await releaseAt(410, 125);
    });

    it('a release over Bench 2 asks onMove with to "bench-2" and the line’s index', async () => {
        await make();
        await dragTo(handle('#1040 Gear tune'), 410, 125);
        await releaseAt(410, 125);
        expect(moves).toEqual([{ item: BENCH_1[0], from: 'bench-1', to: 'bench-2', toIndex: 1 }]);
        expect(liveText()).toBe('#1040 Gear tune dropped in Bench 2 · Tomás, position 2 of 3.');
        expect(document.activeElement).toBe(handle('#1040 Gear tune'));
    });

    it('over a list that does not accept, the target is the home place, no line is drawn there and a release asks nothing', async () => {
        await make({ accepts: (_item, to) => to !== 'bench-2' });
        await dragTo(handle('#1040 Gear tune'), 410, 125);
        const line = document.querySelector('[data-slot="sortable-list-drop"]');
        expect(listOf('Bench 2 · Tomás').contains(line)).toBe(false);
        expect(listOf('Bench 2 · Tomás').className).not.toContain(BAR);
        expect(listOf('Bench 1 · Mara').className).toContain(BAR);
        await releaseAt(410, 125);
        expect(moves).toHaveLength(0);
        // A home drop, not a refusal: said as a drop where it started.
        expect(liveText()).toBe('#1040 Gear tune dropped in Bench 1 · Mara, position 1 of 2.');
    });

    it('an empty list under the pointer draws the dashed slot instead of its line', async () => {
        await make({ benches: { 'bench-1': BENCH_1, 'bench-2': [] } });
        expect(document.querySelector('[data-slot="sortable-list-empty"]')).not.toBeNull();
        await dragTo(handle('#1040 Gear tune'), 410, 110);
        const slot = document.querySelector<HTMLElement>('[data-slot="sortable-list-slot"]')!;
        expect(listOf('Bench 2 · Tomás').contains(slot)).toBe(true);
        expect(slot.getAttribute('aria-hidden')).toBe('true');
        expect(slot.className).toBe('min-h-10 rounded-lg border-2 border-dashed border-primary');
        expect(document.querySelector('[data-slot="sortable-list-empty"]')).toBeNull();
        await releaseAt(410, 110);
        expect(moves).toEqual([{ item: BENCH_1[0], from: 'bench-1', to: 'bench-2', toIndex: 0 }]);
    });

    it('a refused pointer drop puts the focus on the handle and draws the refusal line', async () => {
        await make({ answer: () => 'Bench 2 has no truing stand.' });
        await dragTo(handle('#1040 Gear tune'), 410, 125);
        await releaseAt(410, 125);
        const refusal = document.querySelector<HTMLElement>('[data-slot="sortable-list-refusal"]')!;
        expect(refusal.textContent?.trim()).toBe(
            '#1040 Gear tune cannot go here: Bench 2 has no truing stand.',
        );
        expect(listOf('Bench 2 · Tomás').nextElementSibling).toBe(refusal);
        expect(document.activeElement).toBe(handle('#1040 Gear tune'));
        expect(listOf('Bench 1 · Mara').contains(row('1040'))).toBe(true);
    });

    it('Escape cancels a pointer drag, said with the list’s name', async () => {
        await make();
        await dragTo(handle('#1040 Gear tune'), 410, 125);
        await act(async () => {
            document.activeElement!.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
        });
        await wait();
        expect(copy()).toBeNull();
        expect(moves).toHaveLength(0);
        expect(liveText()).toBe(
            'Cancelled. #1040 Gear tune is back in Bench 1 · Mara, position 1 of 2.',
        );
        await act(async () => void window.dispatchEvent(pointer('pointerup', 410, 125)));
    });

    it('no press starts a drag while an answer is pending', async () => {
        let settle: (value: string | void) => void = () => undefined;
        await make({ answer: () => new Promise<string | void>((resolve) => (settle = resolve)) });
        await dragTo(handle('#1040 Gear tune'), 410, 125);
        await releaseAt(410, 125);
        await dragTo(handle('#1044 Headset service'), 10, 150);
        expect(copy()).toBeNull();
        await releaseAt(10, 150);
        await act(async () => settle());
    });
});

describe('SortableList in a SortableGroup, nested, by pointer', () => {
    const SECTIONS: SortableItem[] = [
        { id: 'drivetrain', label: 'Drivetrain' },
        { id: 'brakes', label: 'Brakes' },
    ];
    function Sections() {
        const [sections, setSections] = useState(SECTIONS);
        const steps: Record<string, SortableItem[]> = {
            drivetrain: [
                { id: 'chain', label: 'Lube chain' },
                { id: 'gears', label: 'Index gears' },
            ],
            brakes: [
                { id: 'pads', label: 'Check pads' },
                { id: 'cable', label: 'Tension cable' },
            ],
        };
        return (
            <SortableGroup label="Service steps" onMove={(move) => void moves.push(move)}>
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
    async function makeSections() {
        moves.length = 0;
        layOut();
        render(<Sections />);
        await wait();
    }

    it('the pointer over a section’s heading targets the first place of that section’s list', async () => {
        await makeSections();
        // Drivetrain is 100..220, its steps 140..220; Brakes is 220..340, its heading 220..260.
        // y = 225 is the heading's top half, 5px under Drivetrain's last step.
        await dragTo(handle('Lube chain'), 10, 225);
        const line = document.querySelector('[data-slot="sortable-list-drop"]')!;
        expect(row('pads').contains(line)).toBe(true);
        expect(line.className).toContain('-top-');
        expect(listOf('Brakes steps').className).toContain(BAR);
        await releaseAt(10, 225);
        expect(moves).toEqual([
            {
                item: { id: 'chain', label: 'Lube chain' },
                from: 'drivetrain',
                to: 'brakes',
                toIndex: 0,
            },
        ]);
    });

    it('an inner drag leaves the outer list’s engine idle, and an outer section drag leaves the group idle', async () => {
        await makeSections();
        const outer = listOf('Service sections');
        await dragTo(handle('Lube chain'), 10, 300);
        expect(document.querySelectorAll('[data-slot="sortable-list-copy"]')).toHaveLength(1);
        expect(groupRoot().firstElementChild).toBe(copy());
        expect(row('drivetrain').className).not.toContain('opacity-40');
        expect(outer.className).not.toContain('relative');
        await releaseAt(10, 300);
        moves.length = 0;

        await dragTo(handle('Drivetrain'), 10, 330);
        expect(document.querySelectorAll('[data-slot="sortable-list-copy"]')).toHaveLength(1);
        expect(groupRoot().firstElementChild).not.toBe(copy());
        expect(outer.parentElement!.contains(copy())).toBe(true);
        expect(groupRoot().className).not.toContain('relative');
        expect(row('drivetrain').className).toContain('opacity-40');
        await releaseAt(10, 330);
        expect(moves).toHaveLength(0);
    });
});

describe('SortableList in a SortableGroup, two lists in one row, by pointer', () => {
    /** One outer row, Wheels, 100..240, holds Front at x = 0 and Rear at x = 400, from y = 140. */
    function layOutPair() {
        layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
            this: Element,
        ) {
            const boxes = new Map<Element, DOMRect>();
            const outer = document.querySelector('ul[aria-label="Wheels"]');
            [...document.querySelectorAll('ul')]
                .filter((ul) => ul !== outer)
                .forEach((ul, at) => {
                    let y = 140;
                    for (const each of ul.querySelectorAll(
                        ':scope > [data-slot="sortable-list-item"]',
                    )) {
                        boxes.set(each, rect(at * 400, y, 300, 40));
                        y += 40;
                    }
                    boxes.set(ul, rect(at * 400, 140, 300, Math.max(y - 140, 40)));
                });
            const wheels = outer?.querySelector(':scope > [data-slot="sortable-list-item"]');
            if (wheels != null) boxes.set(wheels, rect(0, 100, 800, 140));
            if (outer !== null) boxes.set(outer, rect(0, 100, 800, 140));
            if (this.matches('[data-slot="sortable-group"]')) return rect(0, 0, 800, 600);
            return boxes.get(this) ?? rect(0, 0, 0, 0);
        });
    }
    const WHEELS: Record<string, SortableItem[]> = {
        front: [
            { id: 'spokes', label: 'True spokes' },
            { id: 'hub', label: 'Service hub' },
        ],
        rear: [
            { id: 'tyre', label: 'Seat tyre' },
            { id: 'cassette', label: 'Clean cassette' },
        ],
    };
    function Pair() {
        return (
            <SortableGroup label="Wheel jobs" onMove={(move) => void moves.push(move)}>
                <SortableList
                    label="Wheels"
                    items={[{ id: 'wheels', label: 'Wheels' }]}
                    renderList={() => (
                        <div>
                            {['front', 'rear'].map((id) => (
                                <SortableList
                                    key={id}
                                    listId={id}
                                    label={`${id} wheel`}
                                    items={WHEELS[id]!}
                                />
                            ))}
                        </div>
                    )}
                />
            </SortableGroup>
        );
    }

    it('each list is reached by its own box, not by the row they share', async () => {
        moves.length = 0;
        layOutPair();
        render(<Pair />);
        await wait();
        await pressAt(handle('True spokes'), 10, 150);
        await moveTo(20, 150);
        await moveTo(410, 150);
        const line = document.querySelector('[data-slot="sortable-list-drop"]')!;
        expect(listOf('rear wheel').contains(line)).toBe(true);
        expect(listOf('rear wheel').className).toContain(BAR);
        expect(listOf('front wheel').className).not.toContain(BAR);
        await releaseAt(410, 150);
        expect(moves).toEqual([
            { item: { id: 'spokes', label: 'True spokes' }, from: 'front', to: 'rear', toIndex: 0 },
        ]);
    });
});
