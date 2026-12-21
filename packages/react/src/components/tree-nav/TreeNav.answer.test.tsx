import { moveTreeNavRow } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { NAV_COLLAPSED } from '../nav/navRegistry';
import { TreeNav } from './TreeNav';
import type {
    TreeNavMoveAnswer,
    TreeNavMoveRequest,
    TreeNavRow,
    TreeNavRowEndProps,
} from './types';

// The workshop's shelves: the locked one takes nothing.
const SHELVES: TreeNavRow[] = [
    { key: 'inbox', label: 'Inbox', to: '/parts/inbox' },
    { key: 'wheels', label: 'Wheels', to: '/parts/wheels', count: 3 },
    { key: 'tyres', parentKey: 'wheels', label: 'Tyres', to: '/parts/tyres' },
    { key: 'spokes', parentKey: 'wheels', label: 'Spokes', to: '/parts/spokes' },
    { key: 'locked', label: 'Locked shelf', to: '/parts/locked' },
    { key: 'seals', parentKey: 'locked', label: 'Seals', to: '/parts/seals' },
];

// jsdom has no navigation; a press it is left to follow prints an error.
const swallow = (event: Event) => event.preventDefault();
beforeEach(() => window.addEventListener('click', swallow));

let layout: MockInstance | null = null;
afterEach(() => {
    cleanup();
    window.removeEventListener('click', swallow);
    document.dispatchEvent(new Event('pointerdown'));
    layout?.mockRestore();
    layout = null;
    document.body.innerHTML = '';
});

const asked: TreeNavMoveRequest[] = [];

/** Whether an answer keeps the move. */
const keeps = (value: boolean | string | void) => value !== false && typeof value !== 'string';

/**
 * A caller that owns the rows and the open folders, answers every move with `answer`, and writes
 * the move once its answer keeps it.
 */
function draw(
    answer: (move: TreeNavMoveRequest) => TreeNavMoveAnswer = () => undefined,
    options: {
        opened?: string[];
        rowEnd?: (props: TreeNavRowEndProps) => ReactNode;
        rail?: boolean;
    } = {},
) {
    asked.length = 0;
    const open = { value: options.opened ?? ['wheels'] };
    let latest = SHELVES;
    function Host() {
        const [rows, setRows] = useState(SHELVES);
        const [value, setOpen] = useState<string[]>(options.opened ?? ['wheels']);
        open.value = value;
        latest = rows;
        return (
            <TreeNav
                rows={rows}
                aria-label="Parts"
                movable
                open={value}
                onOpenChange={setOpen}
                rowEnd={options.rowEnd}
                onMove={(move) => {
                    asked.push(move);
                    const reply = answer(move);
                    const write = (kept: boolean | string | void) => {
                        if (keeps(kept)) setRows(moveTreeNavRow(latest, move));
                    };
                    if (reply instanceof Promise) {
                        return reply.then((kept) => {
                            write(kept);
                            return kept;
                        });
                    }
                    write(reply);
                    return reply;
                }}
            />
        );
    }
    render(
        options.rail === true ? (
            <NAV_COLLAPSED value={true}>
                <Host />
            </NAV_COLLAPSED>
        ) : (
            <Host />
        ),
    );
    return { open };
}

const row = (name: string): HTMLElement => {
    const found = [...document.querySelectorAll<HTMLElement>('[data-slot="tree-nav-row"]')].find(
        (el) => el.querySelector('[data-slot="tree-nav-label"]')?.textContent === name,
    );
    if (found === undefined) throw new Error(`no row named ${name}`);
    return found;
};
const names = (): string[] =>
    [...document.querySelectorAll('[data-slot="tree-nav-row"]')].map(
        (el) =>
            `${el.getAttribute('aria-level')}:${el.querySelector('[data-slot="tree-nav-label"]')?.textContent}`,
    );
const press = (el: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
};
const live = () => document.querySelector('[data-slot="tree-nav-live"]')!.textContent!.trim();
const alert = () => document.querySelector('[data-slot="tree-nav-alert"]')!.textContent!.trim();
const settle = async (): Promise<void> => {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
    });
};

/** Opens a row's menu with Shift+F10 and chooses "Move" with Enter. */
async function liftByKeyboard(name: string): Promise<void> {
    act(() => row(name).focus());
    press(row(name), 'F10', { shiftKey: true });
    await settle();
    const move = document.querySelector<HTMLElement>('[data-testid="tree-nav-move"]')!;
    act(() => move.focus());
    press(move, 'Enter');
    await settle();
}

/** Carries Inbox to the end of the top level and into the locked shelf above, which it opens. */
async function carryIntoLocked(): Promise<void> {
    await liftByKeyboard('Inbox');
    press(row('Inbox'), 'End');
    await settle();
    press(row('Inbox'), 'ArrowRight');
    await settle();
}

describe('TreeNav, the answer to a move', () => {
    // Fails if: `onMove` is not given the caller's row and where it was beside core's move.
    it('asks with the row and where it was, and keeps a move it answers with nothing', async () => {
        draw();
        await liftByKeyboard('Spokes');
        press(row('Spokes'), 'ArrowUp');
        await settle();
        press(row('Spokes'), 'Enter');
        await settle();
        expect(asked).toHaveLength(1);
        expect(asked[0]).toMatchObject({
            key: 'spokes',
            parentKey: 'wheels',
            index: 0,
            row: { key: 'spokes', label: 'Spokes' },
            from: { parentKey: 'wheels', index: 1 },
        });
        expect(names().slice(1, 4)).toEqual(['1:Wheels', '2:Spokes', '2:Tyres']);
        expect(live()).toBe('Spokes dropped in Wheels, 1 of 2.');
        expect(alert()).toBe('');
    });

    // Fails if: a refusal with a reason leaves the row where it was dropped, keeps a folder the
    // carry opened, moves the focus, or is not said assertively in the label contract's words.
    it('puts a row refused with a reason back, shuts what the carry opened, and says why', async () => {
        const { open } = draw(() => 'The locked shelf takes nothing.', { opened: ['wheels'] });
        await carryIntoLocked();
        expect(open.value).toContain('locked');
        press(row('Inbox'), 'Enter');
        await settle();
        expect(asked).toHaveLength(1);
        expect(asked[0]).toMatchObject({ key: 'inbox', parentKey: 'locked' });
        expect(names()[0]).toBe('1:Inbox');
        expect(open.value).not.toContain('locked');
        expect(document.activeElement).toBe(row('Inbox'));
        const region = document.querySelector('[data-slot="tree-nav-alert"]')!;
        expect(region.getAttribute('role')).toBe('alert');
        expect(alert()).toBe('Inbox was not moved: The locked shelf takes nothing.');
        expect(live()).not.toContain('dropped');
    });

    // Fails if: `false` keeps the move, or is said as anything but the row going back.
    it('puts a row answered with false back, and says it is back', async () => {
        draw(() => false);
        await carryIntoLocked();
        press(row('Inbox'), 'Enter');
        await settle();
        expect(names()[0]).toBe('1:Inbox');
        expect(live()).toBe('Cancelled. Inbox is back at the top, 1 of 3.');
        expect(alert()).toBe('');
        expect(document.activeElement).toBe(row('Inbox'));
    });

    // Fails if: a pending answer is not drawn where the row was dropped, a row can be lifted
    // while it waits, or the drop is said before the answer.
    it('draws the row where it was dropped while the answer waits, and lifts nothing', async () => {
        let resolve: (value: boolean) => void = () => undefined;
        draw(() => new Promise<boolean>((done) => (resolve = done)));
        await liftByKeyboard('Spokes');
        press(row('Spokes'), 'ArrowUp');
        await settle();
        press(row('Spokes'), 'Enter');
        await settle();
        expect(names().slice(1, 4)).toEqual(['1:Wheels', '2:Spokes', '2:Tyres']);
        expect(live()).toBe('In Wheels, 1 of 2.');
        // "Move" lifts nothing while the drop waits.
        await liftByKeyboard('Tyres');
        expect(document.querySelector('[data-slot="tree-nav-hint"]')).toBeNull();
        expect(row('Tyres').className).not.toContain('shadow-[inset_0_0_0_2px_var(--primary)');
        await act(async () => resolve(true));
        await settle();
        expect(names().slice(1, 4)).toEqual(['1:Wheels', '2:Spokes', '2:Tyres']);
        expect(live()).toBe('Spokes dropped in Wheels, 1 of 2.');
        // Once answered, a row lifts again.
        await liftByKeyboard('Tyres');
        expect(document.querySelector('[data-slot="tree-nav-hint"]')).not.toBeNull();
    });

    // Fails if: a refusal that arrives later does not put the row back, or a rejection keeps it.
    it('puts the row back when a waited answer refuses or rejects', async () => {
        draw(() => Promise.resolve('Seals stay on the locked shelf.'));
        await carryIntoLocked();
        press(row('Inbox'), 'Enter');
        await settle();
        expect(names()[0]).toBe('1:Inbox');
        expect(alert()).toBe('Inbox was not moved: Seals stay on the locked shelf.');
        expect(document.activeElement).toBe(row('Inbox'));
        cleanup();

        draw(() => Promise.reject(new Error('offline')));
        await carryIntoLocked();
        press(row('Inbox'), 'Enter');
        await settle();
        expect(names()[0]).toBe('1:Inbox');
        expect(live()).toBe('Cancelled. Inbox is back at the top, 1 of 3.');
        expect(alert()).toBe('');
    });
});

function rect(left: number, top: number, width: number, height: number): DOMRect {
    const box = { left, top, width, height, right: left + width, bottom: top + height };
    return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
}
/** jsdom lays nothing out: each row is 30px tall from y = 0, in the order it is drawn. */
function layOut() {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const rows = [...document.querySelectorAll('[data-slot="tree-nav-row"]')];
        const at = rows.indexOf(this);
        if (at >= 0) return rect(0, at * 30, 216, 30);
        if (this.getAttribute('role') === 'tree') return rect(0, 0, 216, rows.length * 30);
        return rect(0, 0, 0, 0);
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
const wait = (ms = 5) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
const top = (name: string) =>
    [...document.querySelectorAll('[data-slot="tree-nav-row"]')].indexOf(row(name)) * 30;
async function dragRow(name: string, to: number[]) {
    const from = top(name) + 15;
    act(() => {
        row(name).dispatchEvent(pointer('pointerdown', 40, from));
    });
    for (const y of to) {
        act(() => {
            window.dispatchEvent(pointer('pointermove', 40, y));
        });
    }
}
const up = (y: number) =>
    act(() => {
        window.dispatchEvent(pointer('pointerup', 40, y));
    });

describe('TreeNav, the answer to a pointer drop', () => {
    // Fails if: a pointer drop does not ask `onMove`, or its refusal does not put the row back.
    it('asks on a pointer drop and puts a refused row back', async () => {
        draw(() => 'The locked shelf takes nothing.');
        layOut();
        await wait();
        await dragRow('Inbox', [30, top('Locked shelf') + 15]);
        up(top('Locked shelf') + 15);
        await settle();
        expect(asked).toHaveLength(1);
        expect(asked[0]).toMatchObject({ key: 'inbox', parentKey: 'locked', from: { index: 0 } });
        expect(names()[0]).toBe('1:Inbox');
        expect(alert()).toBe('Inbox was not moved: The locked shelf takes nothing.');
    });

    // Fails if: a pointer drop that waits snaps back before the answer, or a drag starts meanwhile.
    it('keeps the dropped place while the answer waits, and starts no drag', async () => {
        let resolve: (value: string) => void = () => undefined;
        draw(() => new Promise<string>((done) => (resolve = done)));
        layOut();
        await wait();
        await dragRow('Inbox', [30, top('Locked shelf') + 15]);
        up(top('Locked shelf') + 15);
        await settle();
        // Into the shut locked shelf: the row is drawn there, out of sight, while it waits.
        expect(names()).not.toContain('1:Inbox');
        await dragRow('Tyres', [top('Tyres') + 40, top('Tyres') + 70]);
        expect(document.querySelector('[data-slot="tree-nav-copy"]')).toBeNull();
        up(top('Tyres') + 70);
        await settle();
        await act(async () => resolve('No room on that shelf.'));
        await settle();
        expect(names()[0]).toBe('1:Inbox');
        expect(alert()).toBe('Inbox was not moved: No room on that shelf.');
    });

    // Fails if: a place the pointer rested on is said after the drop, over a refusal or a wait.
    it('says no rested place after a pointer drop, refused or waited for', async () => {
        draw(() => 'The locked shelf takes nothing.');
        layOut();
        await wait();
        await dragRow('Inbox', [30, top('Locked shelf') + 15]);
        up(top('Locked shelf') + 15);
        await settle();
        await wait(350);
        expect(alert()).toBe('Inbox was not moved: The locked shelf takes nothing.');
        expect(live()).not.toContain('Locked shelf');
        cleanup();
        layout?.mockRestore();

        let resolve: (value: boolean) => void = () => undefined;
        draw(() => new Promise<boolean>((done) => (resolve = done)));
        layOut();
        await wait();
        await dragRow('Inbox', [30, top('Locked shelf') + 15]);
        up(top('Locked shelf') + 15);
        await settle();
        await wait(350);
        expect(live()).not.toContain('In Locked shelf');
        await act(async () => resolve(true));
        await settle();
        expect(live()).toBe('Inbox dropped in Locked shelf, 2 of 2.');
    });

    // Fails if: a focused row a waited refusal puts back, out of a shut folder, loses the focus.
    it('gives the focus back to a row a waited pointer refusal puts back', async () => {
        let resolve: (value: string) => void = () => undefined;
        draw(() => new Promise<string>((done) => (resolve = done)));
        layOut();
        await wait();
        act(() => row('Inbox').focus());
        await dragRow('Inbox', [30, top('Locked shelf') + 15]);
        up(top('Locked shelf') + 15);
        await settle();
        expect(names()).not.toContain('1:Inbox');
        await act(async () => resolve('No room on that shelf.'));
        await settle();
        expect(names()[0]).toBe('1:Inbox');
        expect(document.activeElement).toBe(row('Inbox'));
    });
});

describe('TreeNav, the row end', () => {
    const badge = ({ row: each, level, current, open }: TreeNavRowEndProps) =>
        each.key === 'tyres' ? null : <b>{`${each.label} ${level} ${current} ${open}`}</b>;

    // Fails if: the slot is drawn out of order, is not given the row, or squeezes the label out
    // of its truncation (jsdom lays nothing out, so the classes are what is held).
    it('draws after the label and the count, before the kebab, given the row', () => {
        draw(undefined, { rowEnd: badge });
        const wheels = row('Wheels');
        const parts = [...wheels.children].map((el) => el.getAttribute('data-slot'));
        const end = parts.indexOf('tree-nav-row-end');
        expect(end).toBeGreaterThan(parts.indexOf('tree-nav-label'));
        expect(end).toBeGreaterThan(parts.indexOf('tree-nav-count'));
        expect(end).toBeLessThan(parts.indexOf('tree-nav-more'));
        expect(wheels.querySelector('[data-slot="tree-nav-row-end"]')!.textContent).toBe(
            'Wheels 1 false true',
        );
        expect(row('Spokes').querySelector('[data-slot="tree-nav-row-end"]')!.textContent).toBe(
            'Spokes 2 false false',
        );
        const box = wheels.querySelector('[data-slot="tree-nav-row-end"]')!.className.split(' ');
        expect(box).toEqual(expect.arrayContaining(['shrink-0', 'inline-flex']));
        expect(box).not.toContain('flex-1');
        const label = wheels.querySelector('[data-slot="tree-nav-label"]')!.className.split(' ');
        expect(label).toEqual(expect.arrayContaining(['min-w-0', 'flex-1', 'truncate']));
        // A slot that draws nothing leaves no box, so it adds no gap.
        expect(row('Tyres').querySelector('[data-slot="tree-nav-row-end"]')).toBeNull();
    });

    // Fails if: the rail draws the caller's content, which has no room there.
    it('is not drawn in the rail', () => {
        draw(undefined, { rowEnd: badge, rail: true });
        expect(document.querySelector('[data-slot="tree-nav-row-end"]')).toBeNull();
    });

    // Fails if: an empty fragment leaves a box, and so a gap, in every row.
    it('draws no box for an empty fragment', () => {
        draw(undefined, { rowEnd: () => <></> });
        expect(document.querySelector('[data-slot="tree-nav-row-end"]')).toBeNull();
    });

    // Fails if: an empty array leaves a box, and so a gap, in every row.
    it('draws no box for an empty array', () => {
        draw(undefined, { rowEnd: () => [] });
        expect(document.querySelector('[data-slot="tree-nav-row-end"]')).toBeNull();
    });

    // Fails if: a carried row loses its badge, in place or in the copy a pointer drags.
    it('stays on a carried row and in the copy a pointer drags', async () => {
        draw(undefined, { rowEnd: badge });
        await liftByKeyboard('Inbox');
        expect(row('Inbox').querySelector('[data-slot="tree-nav-row-end"]')).not.toBeNull();
        press(row('Inbox'), 'Escape');
        await settle();
        layOut();
        await wait();
        await dragRow('Inbox', [30, top('Locked shelf') + 3]);
        const copy = document.querySelector('[data-slot="tree-nav-copy"]')!;
        expect(copy.querySelector('[data-slot="tree-nav-row-end"]')!.textContent).toBe(
            'Inbox 1 false false',
        );
        up(top('Locked shelf') + 3);
        await settle();
    });
});
