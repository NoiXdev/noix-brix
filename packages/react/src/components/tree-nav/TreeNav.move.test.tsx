import { moveTreeNavRow, type TreeNavMoveEvent } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { RowMenuAction } from '../row-actions/rowAction';
import { TreeNav, type TreeNavProps } from './TreeNav';
import type { TreeNavRow } from './types';

// The front desk's folders, as the approved page draws them.
const FRONT_DESK: TreeNavRow[] = [
    { key: 'inbox', label: 'Inbox', to: '/mail/inbox' },
    { key: 'suppliers', label: 'Suppliers', to: '/mail/suppliers' },
    { key: 'tyres', parentKey: 'suppliers', label: 'Tyres', to: '/mail/tyres' },
    { key: 'brakes', parentKey: 'suppliers', label: 'Brakes and cables', to: '/mail/brakes' },
    { key: 'frames', parentKey: 'suppliers', label: 'Frame builders', to: '/mail/frames' },
    { key: 'lugs', parentKey: 'frames', label: 'Lugs', to: '/mail/lugs' },
    { key: 'customers', label: 'Customers', to: '/mail/customers' },
    { key: 'warranty', parentKey: 'customers', label: 'Warranty', to: '/mail/warranty' },
    { key: 'trash', label: 'Trash', disabled: true },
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

const moves: TreeNavMoveEvent[] = [];
/** Whether the caller refuses every move (answers `false` and writes nothing). */
let refuse = false;
afterEach(() => {
    refuse = false;
});

/** A caller that owns the rows and the open folders, and writes every move. */
function draw(props: Partial<TreeNavProps> = {}, start = FRONT_DESK, opened = ['suppliers']) {
    moves.length = 0;
    const open = { value: opened };
    let setRows: (next: TreeNavRow[]) => void = () => undefined;
    let latest = start;
    function Host() {
        const [rows, set] = useState(start);
        const [value, setOpen] = useState<string[]>(opened);
        open.value = value;
        latest = rows;
        setRows = set;
        return (
            <TreeNav
                rows={rows}
                aria-label="Front desk"
                movable
                {...props}
                open={value}
                onOpenChange={setOpen}
                onMove={(move) => {
                    // The tree's own part of the move; the row and `from` are held in the answer suite.
                    moves.push({ key: move.key, parentKey: move.parentKey, index: move.index });
                    if (refuse) return false;
                    set(moveTreeNavRow(latest, move));
                    return undefined;
                }}
            />
        );
    }
    render(<Host />);
    return {
        open,
        removeRow: (key: string) => act(() => setRows(latest.filter((each) => each.key !== key))),
        redraw: (next: (rows: TreeNavRow[]) => TreeNavRow[]) => act(() => setRows(next(latest))),
    };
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
/** A drag event jsdom can carry: an Event with a `dataTransfer` defined on it. */
function drag(type: string, el: Element): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', {
        value: { dropEffect: 'move', types: ['text/plain'], getData: () => 'Rim tape' },
    });
    Object.defineProperty(event, 'relatedTarget', { value: null });
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
}
const live = () => document.querySelector('[data-slot="tree-nav-live"]')!.textContent!.trim();
const menuRows = () =>
    [...document.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent!.trim());
const settle = async (): Promise<void> => {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
    });
};

/** Opens a row's menu with Shift+F10 and chooses "Move" with Enter: the keyboard's way in. */
async function liftByKeyboard(name: string): Promise<KeyboardEvent> {
    act(() => row(name).focus());
    press(row(name), 'F10', { shiftKey: true });
    await settle();
    const move = document.querySelector<HTMLElement>('[data-testid="tree-nav-move"]')!;
    act(() => move.focus());
    const chosen = press(move, 'Enter');
    await settle();
    return chosen;
}

const wait = (ms = 5) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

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
async function dragRow(name: string, to: number[]) {
    const from = [...document.querySelectorAll('[data-slot="tree-nav-row"]')].indexOf(row(name));
    act(() => {
        row(name).dispatchEvent(pointer('pointerdown', 40, from * 30 + 15));
    });
    for (const y of to) {
        act(() => {
            window.dispatchEvent(pointer('pointermove', 40, y));
        });
    }
}
async function release(y: number) {
    act(() => {
        window.dispatchEvent(pointer('pointerup', 40, y));
    });
    await wait();
}
/** The y of a drawn row's top, by its name. */
const top = (name: string) =>
    [...document.querySelectorAll('[data-slot="tree-nav-row"]')].indexOf(row(name)) * 30;

describe('TreeNav, moving rows', () => {
    // Fails if: "Move" is not the tree's own first menu row, or is offered where nothing moves.
    it('adds "Move" first to the menu of a movable row, with or without actions', async () => {
        const rename = vi.fn();
        const actions = (each: TreeNavRow): RowMenuAction[] => [
            { label: `Rename ${each.label}`, handler: rename },
        ];
        draw({ actions, movable: (each: TreeNavRow) => each.key !== 'inbox' });
        row('Tyres').focus();
        press(row('Tyres'), 'F10', { shiftKey: true });
        await settle();
        expect(menuRows()).toEqual(['Move', 'Rename Tyres']);
        press(document.querySelector('[role="menuitem"]')!, 'Escape');
        await settle();
        row('Inbox').focus();
        press(row('Inbox'), 'F10', { shiftKey: true });
        await settle();
        expect(menuRows()).toEqual(['Rename Inbox']);
        press(document.querySelector('[role="menuitem"]')!, 'Escape');
        await settle();
        cleanup();

        // Without actions a movable row still has a menu, and its kebab; a disabled row has none.
        draw();
        expect(row('Tyres').querySelector('[data-slot="tree-nav-more"]')).not.toBeNull();
        expect(row('Trash').querySelector('[data-slot="tree-nav-more"]')).toBeNull();
        expect(document.querySelector('[data-slot="tree-nav-live"]')).not.toBeNull();
    });

    // Fails if: the menu's Enter follows the row's link, or the carry does not start in place.
    it('lifts the row in place from the menu, keeping the focus, and says where it is', async () => {
        draw();
        const chosen = await liftByKeyboard('Tyres');
        expect(chosen.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(row('Tyres'));
        expect(row('Tyres').className).toContain('shadow-[inset_0_0_0_2px_var(--primary)');
        expect(live()).toBe('Tyres picked up, in Suppliers, 1 of 3.');
        const hint = document.querySelector('[data-slot="tree-nav-hint"]')!;
        expect(hint.textContent!.replace(/\s+/g, ' ')).toContain('into the folder above');
        // The hint sits outside the tree, whose children are items only.
        expect(hint.closest('[role="tree"]')).toBeNull();
    });

    // Fails if: the arrows do not walk the places, or the focus is lost when the row moves level.
    it('moves through the places, into a shut folder it opens, and drops with Enter', async () => {
        const { open } = draw();
        await liftByKeyboard('Tyres');
        expect(press(row('Tyres'), 'ArrowDown').defaultPrevented).toBe(true);
        await settle();
        expect(live()).toBe('In Suppliers, 2 of 3.');
        expect(names().slice(1, 5)).toEqual([
            '1:Suppliers',
            '2:Brakes and cables',
            '2:Tyres',
            '2:Frame builders',
        ]);
        press(row('Tyres'), 'ArrowDown');
        await settle();
        press(row('Tyres'), 'ArrowRight');
        await settle();
        expect(open.value).toContain('frames');
        expect(live()).toBe('In Frame builders, 2 of 2.');
        expect(names().slice(3, 6)).toEqual(['2:Frame builders', '3:Lugs', '3:Tyres']);
        expect(document.activeElement).toBe(row('Tyres'));

        expect(press(row('Tyres'), 'Enter').defaultPrevented).toBe(true);
        await settle();
        expect(moves).toEqual([{ key: 'tyres', parentKey: 'frames', index: 1 }]);
        expect(live()).toBe('Tyres dropped in Frame builders, 2 of 2.');
        expect(document.activeElement).toBe(row('Tyres'));
        expect(document.querySelector('[data-slot="tree-nav-hint"]')).toBeNull();
        // The row keeps its menu after it was drawn anew in another level.
        press(row('Tyres'), 'F10', { shiftKey: true });
        await settle();
        expect(menuRows()).toEqual(['Move']);
    });

    // Fails if: Escape is not taken, the opened folder stays open, or a move is emitted.
    it('puts the row back on Escape and shuts what the carry opened', async () => {
        const { open } = draw();
        await liftByKeyboard('Tyres');
        press(row('Tyres'), 'ArrowDown');
        await settle();
        press(row('Tyres'), 'ArrowDown');
        await settle();
        press(row('Tyres'), 'ArrowRight');
        await settle();
        expect(open.value).toContain('frames');
        expect(press(row('Tyres'), 'Escape').defaultPrevented).toBe(true);
        await settle();
        expect(open.value).not.toContain('frames');
        expect(moves).toEqual([]);
        expect(live()).toBe('Cancelled. Tyres is back in Suppliers, 1 of 3.');
        expect(names().slice(1, 3)).toEqual(['1:Suppliers', '2:Tyres']);
        expect(document.activeElement).toBe(row('Tyres'));
    });

    // Fails if: ArrowLeft does not take the row out, or a drop in place emits a move.
    it('takes the row a level out, and emits nothing for a drop where it was', async () => {
        draw();
        await liftByKeyboard('Frame builders');
        press(row('Frame builders'), 'ArrowLeft');
        await settle();
        expect(live()).toBe('At the top, 3 of 5.');
        press(row('Frame builders'), 'ArrowRight');
        await settle();
        press(row('Frame builders'), ' ');
        await settle();
        expect(moves).toEqual([]);
        expect(live()).toBe('Frame builders dropped in Suppliers, 3 of 3.');
    });

    // Fails if: Tab does not drop, or a press elsewhere does not cancel.
    it('drops on Tab, and puts back when the focus leaves', async () => {
        draw();
        await liftByKeyboard('Brakes and cables');
        press(row('Brakes and cables'), 'ArrowUp');
        await settle();
        expect(press(row('Brakes and cables'), 'Tab').defaultPrevented).toBe(false);
        await settle();
        expect(moves).toEqual([{ key: 'brakes', parentKey: 'suppliers', index: 0 }]);

        await liftByKeyboard('Inbox');
        press(row('Inbox'), 'ArrowDown');
        await settle();
        act(() => row('Customers').focus());
        await settle();
        expect(live()).toBe('Cancelled. Inbox is back at the top, 1 of 4.');
        expect(moves).toHaveLength(1);
    });

    // Fails if: a carried row that leaves the rows keeps a carry that drops nothing.
    it('ends the carry, said as removed, when the row leaves the rows', async () => {
        const { removeRow } = draw();
        await liftByKeyboard('Tyres');
        removeRow('tyres');
        await settle();
        expect(live()).toBe('Tyres was removed.');
        expect(document.querySelector('[data-slot="tree-nav-hint"]')).toBeNull();
    });

    // Fails if: a row redrawn earlier in the document loses its element to the old one's unmount.
    it('keeps the row, its focus and its menu after a move up into an earlier folder', async () => {
        draw({}, FRONT_DESK, ['suppliers', 'customers']);
        await liftByKeyboard('Warranty');
        press(row('Warranty'), 'ArrowUp');
        await settle();
        expect(names().slice(4, 7)).toEqual(['2:Frame builders', '2:Warranty', '1:Customers']);
        expect(document.activeElement).toBe(row('Warranty'));
        press(row('Warranty'), 'Enter');
        await settle();
        expect(moves).toEqual([{ key: 'warranty', parentKey: 'suppliers', index: 3 }]);
        expect(document.activeElement).toBe(row('Warranty'));
        press(row('Warranty'), 'F10', { shiftKey: true });
        await settle();
        expect(menuRows()).toEqual(['Move']);
    });

    // Fails if: the tree's own blur or capture-phase click replaces a consumer's handler.
    it('keeps a consumer’s blur and capture-phase click on the root', async () => {
        const blur = vi.fn();
        const clickCapture = vi.fn();
        draw({ onBlur: blur, onClickCapture: clickCapture });
        act(() => row('Tyres').focus());
        act(() => row('Inbox').focus());
        act(() => {
            row('Inbox').dispatchEvent(
                new MouseEvent('click', { bubbles: true, cancelable: true }),
            );
        });
        expect(blur).toHaveBeenCalled();
        expect(clickCapture).toHaveBeenCalledTimes(1);
    });

    // Fails if: the menu key or a right press opens a row's menu, and so ends the carry.
    it('opens no menu from the menu key or a right press while a row is carried', async () => {
        draw();
        await liftByKeyboard('Tyres');
        expect(press(row('Tyres'), 'ContextMenu').defaultPrevented).toBe(true);
        const after = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        act(() => {
            row('Tyres').dispatchEvent(after);
        });
        expect(after.defaultPrevented).toBe(true);
        const right = new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            button: 2,
            clientX: 20,
            clientY: 20,
        });
        act(() => {
            row('Inbox').dispatchEvent(right);
        });
        expect(right.defaultPrevented).toBe(true);
        await settle();
        expect(menuRows()).toEqual([]);
        expect(document.activeElement).toBe(row('Tyres'));
        expect(document.querySelector('[data-slot="tree-nav-hint"]')).not.toBeNull();
        press(row('Tyres'), 'ArrowDown');
        await settle();
        press(row('Tyres'), 'Enter');
        await settle();
        expect(moves).toEqual([{ key: 'tyres', parentKey: 'suppliers', index: 1 }]);
    });

    // Fails if: type-ahead or `*` moves the focus or opens a folder while a row is carried.
    it('takes printable keys and `*` while a row is carried, and does nothing with them', async () => {
        const { open } = draw();
        await liftByKeyboard('Tyres');
        expect(press(row('Tyres'), 'c').defaultPrevented).toBe(true);
        expect(press(row('Tyres'), '*').defaultPrevented).toBe(true);
        await settle();
        expect(document.activeElement).toBe(row('Tyres'));
        expect(open.value).toEqual(['suppliers']);
        expect(moves).toEqual([]);
        expect(document.querySelector('[data-slot="tree-nav-hint"]')).not.toBeNull();
    });

    // Fails if: a held ArrowRight opens the shut folders it passes, which a held key never does.
    it('opens no shut folder on a held ArrowRight', async () => {
        const { open } = draw();
        await liftByKeyboard('Tyres');
        press(row('Tyres'), 'ArrowDown');
        await settle();
        press(row('Tyres'), 'ArrowDown');
        await settle();
        expect(press(row('Tyres'), 'ArrowRight', { repeat: true }).defaultPrevented).toBe(true);
        await settle();
        expect(open.value).not.toContain('frames');
        press(row('Tyres'), 'ArrowRight');
        await settle();
        expect(open.value).toContain('frames');
    });

    // Fails if: ArrowRight into a shut leaf leaves it shut, so the row is drawn nowhere, the focus
    // is lost and Enter cannot drop it (#221).
    it('opens a shut leaf the row goes into, and drops it there', async () => {
        const { open } = draw();
        await liftByKeyboard('Brakes and cables');
        expect(press(row('Brakes and cables'), 'ArrowRight').defaultPrevented).toBe(true);
        await settle();
        expect(open.value).toContain('tyres');
        expect(live()).toBe('In Tyres, 1 of 1.');
        expect(names().slice(2, 4)).toEqual(['2:Tyres', '3:Brakes and cables']);
        expect(document.activeElement).toBe(row('Brakes and cables'));
        press(row('Brakes and cables'), 'Enter');
        await settle();
        expect(moves).toEqual([{ key: 'brakes', parentKey: 'tyres', index: 0 }]);
        expect(open.value).toContain('tyres');
        expect(document.activeElement).toBe(row('Brakes and cables'));
    });

    // Fails if: a leaf the carry opened stays open after Escape or a refused drop.
    it('shuts the leaf it opened again on Escape and on a refused drop', async () => {
        const { open } = draw();
        await liftByKeyboard('Brakes and cables');
        press(row('Brakes and cables'), 'ArrowRight');
        await settle();
        expect(open.value).toContain('tyres');
        press(row('Brakes and cables'), 'Escape');
        await settle();
        expect(open.value).toEqual(['suppliers']);
        expect(moves).toEqual([]);

        refuse = true;
        await liftByKeyboard('Brakes and cables');
        press(row('Brakes and cables'), 'ArrowRight');
        await settle();
        expect(open.value).toContain('tyres');
        press(row('Brakes and cables'), 'Enter');
        await settle();
        expect(moves).toEqual([{ key: 'brakes', parentKey: 'tyres', index: 0 }]);
        expect(open.value).toEqual(['suppliers']);
        expect(document.activeElement).toBe(row('Brakes and cables'));
    });

    // Fails if: a held ArrowRight opens a shut leaf, which a held key never does.
    it('opens no shut leaf on a held ArrowRight', async () => {
        const { open } = draw();
        await liftByKeyboard('Brakes and cables');
        expect(
            press(row('Brakes and cables'), 'ArrowRight', { repeat: true }).defaultPrevented,
        ).toBe(true);
        await settle();
        expect(open.value).toEqual(['suppliers']);
        expect(live()).toBe('Brakes and cables picked up, in Suppliers, 2 of 3.');
        press(row('Brakes and cables'), 'ArrowRight');
        await settle();
        expect(open.value).toContain('tyres');
    });

    // Fails if: a row the carry only passed through stays open after a drop that kept the row
    // elsewhere, or after a drop where it was.
    it('shuts what the carry opened on a drop that does not end there', async () => {
        const { open } = draw();
        await liftByKeyboard('Brakes and cables');
        press(row('Brakes and cables'), 'ArrowRight');
        await settle();
        press(row('Brakes and cables'), 'ArrowLeft');
        await settle();
        press(row('Brakes and cables'), 'Enter');
        await settle();
        expect(moves).toEqual([]);
        expect(open.value).toEqual(['suppliers']);

        await liftByKeyboard('Brakes and cables');
        press(row('Brakes and cables'), 'ArrowRight');
        await settle();
        press(row('Brakes and cables'), 'ArrowLeft');
        await settle();
        press(row('Brakes and cables'), 'ArrowUp');
        await settle();
        press(row('Brakes and cables'), 'Enter');
        await settle();
        expect(moves).toEqual([{ key: 'brakes', parentKey: 'suppliers', index: 0 }]);
        expect(open.value).toEqual(['suppliers']);
    });

    // Fails if: a new rows array mid-carry loses the carry or the place its neighbours hold.
    it('keeps the carry and its place when the caller draws new rows', async () => {
        const { redraw } = draw();
        await liftByKeyboard('Tyres');
        press(row('Tyres'), 'ArrowDown');
        await settle();
        redraw((rows) => [
            ...rows.slice(0, 2),
            { key: 'tubes', parentKey: 'suppliers', label: 'Inner tubes', to: '/mail/tubes' },
            ...rows.slice(2),
        ]);
        await settle();
        expect(document.querySelector('[data-slot="tree-nav-hint"]')).not.toBeNull();
        press(row('Tyres'), 'Enter');
        await settle();
        // After Brakes and cables, which now has Inner tubes before it.
        expect(moves).toEqual([{ key: 'tyres', parentKey: 'suppliers', index: 2 }]);
    });

    // Fails if: `movable` takes a row's native drop away from a caller that gives `canDrop`.
    it('still marks a row and calls onDrop for a native drop with movable and canDrop', async () => {
        const onDrop = vi.fn();
        draw({ canDrop: () => true, onDrop });
        const over = drag('dragover', row('Customers'));
        expect(over.defaultPrevented).toBe(true);
        await settle();
        expect(row('Customers').className).toContain('outline-dashed');
        const dropped = drag('drop', row('Customers'));
        expect(dropped.defaultPrevented).toBe(true);
        await settle();
        expect(onDrop.mock.calls[0]![0]).toMatchObject({ key: 'customers', event: dropped });
        expect(moves).toEqual([]);
    });

    // Fails if: an Escape inside the tree but off the row leaves the carry, or reaches the window.
    it('ends the carry on an Escape from a control in the tree, hidden from the window', async () => {
        draw();
        await liftByKeyboard('Tyres');
        const outer = vi.fn();
        window.addEventListener('keydown', outer);
        try {
            const kebab = row('Inbox').querySelector('[data-slot="tree-nav-more"]')!;
            expect(press(kebab, 'Escape').defaultPrevented).toBe(true);
            await settle();
            expect(outer).not.toHaveBeenCalled();
            expect(live()).toBe('Cancelled. Tyres is back in Suppliers, 1 of 3.');
            expect(document.querySelector('[data-slot="tree-nav-hint"]')).toBeNull();
        } finally {
            window.removeEventListener('keydown', outer);
        }
    });

    // Fails if: a disabled row, or a tree with no `movable`, can be lifted.
    it('moves nothing without movable', async () => {
        draw({ movable: false });
        expect(document.querySelector('[data-slot="tree-nav-live"]')).toBeNull();
        expect(row('Tyres').querySelector('[data-slot="tree-nav-more"]')).toBeNull();
    });
});

describe('TreeNav, moving rows by pointer', () => {
    // Fails if: the quarters do not place the line, or the drop is not emitted where it showed.
    it('draws a drop line between rows and drops there', async () => {
        draw();
        layOut();
        await wait();
        await dragRow('Inbox', [30, top('Brakes and cables') + 3]);
        const line = document.querySelector('[data-slot="tree-nav-drop"]')!;
        expect(line).not.toBeNull();
        expect(line.className).toContain('-top-px');
        expect(line.parentElement!.contains(row('Brakes and cables'))).toBe(true);
        expect(row('Inbox').closest('li')!.className).toContain('opacity-40');
        expect(document.querySelector('[data-slot="tree-nav-copy"]')).not.toBeNull();
        await release(top('Brakes and cables') + 3);
        expect(moves).toEqual([{ key: 'inbox', parentKey: 'suppliers', index: 1 }]);
        expect(document.querySelector('[data-slot="tree-nav-drop"]')).toBeNull();
        expect(document.querySelector('[data-slot="tree-nav-copy"]')).toBeNull();
    });

    // Fails if: the middle of a row is not "into", marked as a drop target is.
    it('marks a row as the folder it goes into over its middle half', async () => {
        draw();
        layOut();
        await wait();
        await dragRow('Inbox', [30, top('Customers') + 15]);
        expect(row('Customers').className).toContain('outline-dashed');
        expect(document.querySelector('[data-slot="tree-nav-drop"]')).toBeNull();
        await release(top('Customers') + 15);
        expect(moves).toEqual([{ key: 'inbox', parentKey: 'customers', index: 1 }]);
    });

    // Fails if: a row can be dropped into itself or below itself.
    it('refuses the row itself and its sub-rows, and puts it back', async () => {
        draw();
        layOut();
        await wait();
        await dragRow('Suppliers', [top('Tyres') + 15]);
        expect(document.querySelector('[data-slot="tree-nav-drop"]')).toBeNull();
        expect(row('Tyres').className).not.toContain('outline-dashed');
        await release(top('Tyres') + 15);
        expect(moves).toEqual([]);
        expect(live()).toBe('Cancelled. Suppliers is back at the top, 2 of 4.');
    });

    // Fails if: a press on the chevron starts a drag.
    it('does not drag from the chevron', async () => {
        draw();
        layOut();
        await wait();
        const toggle = row('Suppliers').querySelector('[data-slot="tree-nav-toggle"]')!;
        act(() => {
            toggle.dispatchEvent(pointer('pointerdown', 10, top('Suppliers') + 15));
        });
        act(() => {
            window.dispatchEvent(pointer('pointermove', 10, 200));
        });
        expect(document.querySelector('[data-slot="tree-nav-copy"]')).toBeNull();
        act(() => {
            window.dispatchEvent(pointer('pointerup', 10, 200));
        });
    });
});
