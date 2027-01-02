import { moveTreeRow } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { PlusIcon, Trash2Icon } from '../icon';
import SortableTree from './SortableTree.vue';
import type {
    SortableTreeAction,
    SortableTreeMoveAnswer,
    SortableTreeMoveRequest,
    SortableTreeNode,
} from './types';

// The catalogue's part categories, as the stage 20 page draws them.
const CATEGORIES: SortableTreeNode[] = [
    { key: 'drivetrain', label: 'Drivetrain', meta: '48 parts' },
    { key: 'chains', parentKey: 'drivetrain', label: 'Chains', meta: '12' },
    { key: 'cassettes', parentKey: 'drivetrain', label: 'Cassettes', meta: '9' },
    { key: 'chainrings', parentKey: 'drivetrain', label: 'Chainrings', meta: '7' },
    { key: 'brakes', label: 'Brakes', meta: '28 parts' },
    { key: 'pads', parentKey: 'brakes', label: 'Pads', meta: '22' },
    { key: 'rotors', parentKey: 'brakes', label: 'Rotors', meta: '6' },
    { key: 'wheels', label: 'Wheels', meta: '31 parts' },
    { key: 'tyres', parentKey: 'wheels', label: 'Tyres' },
    { key: 'tools', label: 'Tools', meta: '15 parts' },
];

const mounted: VueWrapper[] = [];
let layout: MockInstance | null = null;
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.dispatchEvent(new Event('pointerdown'));
    layout?.mockRestore();
    layout = null;
    document.body.innerHTML = '';
    vi.useRealTimers();
});

const requests: SortableTreeMoveRequest[] = [];

/** A caller that owns the rows, the open rows and the selection, and writes every kept move. */
function draw(
    props: Record<string, unknown> = {},
    answer: (request: SortableTreeMoveRequest) => SortableTreeMoveAnswer = () => undefined,
    start = CATEGORIES,
) {
    requests.length = 0;
    const rows = ref(start.slice());
    const open = ref<string[]>(['drivetrain', 'brakes']);
    const selected = ref<string | null>(null);
    const Host = defineComponent({
        setup() {
            return () =>
                h(SortableTree, {
                    rows: rows.value,
                    label: 'Part categories',
                    movable: (row: SortableTreeNode) => row.key !== 'tools',
                    ...props,
                    open: open.value,
                    'onUpdate:open': (next: string[]) => {
                        open.value = next;
                    },
                    selected: selected.value,
                    'onUpdate:selected': (next: string | null) => {
                        selected.value = next;
                    },
                    onMove: (request: SortableTreeMoveRequest) => {
                        requests.push(request);
                        const said = answer(request);
                        const keep = (value: boolean | string | void) => {
                            if (value === undefined || value === true) {
                                rows.value = moveTreeRow(rows.value, request);
                            }
                            return value;
                        };
                        return said instanceof Promise ? said.then(keep) : keep(said);
                    },
                });
        },
    });
    const wrapper = mount(Host, { attachTo: document.body });
    mounted.push(wrapper);
    return { rows, open, selected };
}

const rowEls = () => [...document.querySelectorAll<HTMLElement>('[data-slot="sortable-tree-row"]')];
const row = (name: string): HTMLElement => {
    const found = rowEls().find(
        (el) => el.querySelector('[data-slot="sortable-tree-label"]')?.textContent === name,
    );
    if (found === undefined) throw new Error(`no row named ${name}`);
    return found;
};
const names = (): string[] =>
    rowEls().map(
        (el) =>
            `${el.getAttribute('aria-level')}:${el.querySelector('[data-slot="sortable-tree-label"]')?.textContent}`,
    );
const press = (el: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    el.dispatchEvent(event);
    return event;
};
const live = () => document.querySelector('[data-slot="sortable-tree-live"]')!.textContent!.trim();
const alerted = () =>
    document.querySelector('[data-slot="sortable-tree-alert"]')!.textContent!.trim();
const menuRows = () =>
    [...document.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent!.trim());
const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 10));
    await flushPromises();
};

describe('SortableTree, the tree', () => {
    // Fails if: the roles, the levels or the one tab stop are missing.
    it('is a named tree of treeitems, one tab stop, its parts hidden pointer targets', () => {
        draw({ actions: () => [{ key: 'add', label: 'Add', icon: PlusIcon, onSelect: vi.fn() }] });
        const tree = document.querySelector('[role="tree"]')!;
        expect(tree.getAttribute('aria-label')).toBe('Part categories');
        expect(names()).toEqual([
            '1:Drivetrain',
            '2:Chains',
            '2:Cassettes',
            '2:Chainrings',
            '1:Brakes',
            '2:Pads',
            '2:Rotors',
            '1:Wheels',
            '1:Tools',
        ]);
        expect(row('Drivetrain').getAttribute('aria-expanded')).toBe('true');
        expect(row('Wheels').getAttribute('aria-expanded')).toBe('false');
        expect(row('Chains').hasAttribute('aria-expanded')).toBe(false);
        expect(row('Chains').getAttribute('aria-posinset')).toBe('1');
        expect(row('Chains').getAttribute('aria-setsize')).toBe('3');
        expect(rowEls().every((el) => el.getAttribute('aria-selected') === 'false')).toBe(true);
        expect(
            rowEls()
                .filter((el) => el.tabIndex === 0)
                .map((el) => el.textContent),
        ).toHaveLength(1);
        for (const button of document.querySelectorAll('[data-slot="sortable-tree-action"]')) {
            expect(button.getAttribute('tabindex')).toBe('-1');
            expect(button.closest('[aria-hidden="true"]')).not.toBeNull();
        }
        // A row that cannot be lifted draws a lock in the handle's place.
        expect(row('Tools').querySelector('[data-slot="sortable-tree-handle"]')).toBeNull();
        expect(row('Tools').querySelector('[data-slot="sortable-tree-fixed"]')).not.toBeNull();
        expect(row('Pads').querySelector('[data-slot="sortable-tree-handle"]')).not.toBeNull();
    });

    // Fails if: the indent is not the level less one, capped at `indentLimit`.
    it('indents 20px a level, capped at indentLimit', () => {
        draw({ indentLimit: 1 });
        expect(row('Drivetrain').style.paddingInlineStart).toBe('4px');
        expect(row('Chains').style.paddingInlineStart).toBe('4px');
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        draw();
        expect(row('Chains').style.paddingInlineStart).toBe('24px');
    });

    // Fails if: Enter or a press does not select, or the focus selects by itself.
    it('selects on Enter and on a press, never by walking', async () => {
        const { selected } = draw();
        row('Drivetrain').focus();
        press(row('Drivetrain'), 'ArrowDown');
        await settle();
        expect(document.activeElement).toBe(row('Chains'));
        expect(selected.value).toBeNull();
        press(row('Chains'), 'Enter');
        await settle();
        expect(selected.value).toBe('chains');
        expect(row('Chains').getAttribute('aria-selected')).toBe('true');
        expect(row('Chains').hasAttribute('data-selected')).toBe(true);
        expect(row('Chains').className).toContain('before:bg-primary');
        // The selected row is the tree's tab stop.
        expect(row('Chains').tabIndex).toBe(0);
        row('Pads').click();
        await settle();
        expect(selected.value).toBe('pads');
        // A press on the chevron opens and shuts, and selects nothing.
        row('Wheels').querySelector<HTMLElement>('[data-slot="sortable-tree-toggle"]')!.click();
        await settle();
        expect(selected.value).toBe('pads');
        expect(names()).toContain('2:Tyres');
    });

    // Fails if: a button does not act on its row, or a press on it selects the row.
    it("calls an action's onSelect with its row from its button and from the row's menu", async () => {
        const add = vi.fn();
        const remove = vi.fn();
        const actions = (): SortableTreeAction[] => [
            { key: 'add', label: 'Add a sub-category', icon: PlusIcon, onSelect: add },
            { key: 'remove', label: 'Remove', icon: Trash2Icon, danger: true, onSelect: remove },
        ];
        const { selected } = draw({ actions });
        const button = row('Pads').querySelector<HTMLElement>('[data-action="add"]')!;
        const down = pointer('pointerdown', 380, 200);
        button.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(true);
        button.click();
        expect(add).toHaveBeenCalledWith(CATEGORIES[5]);
        // The row, not the hidden button, holds the focus: it is what a dialog gives it back to.
        expect(document.activeElement).toBe(row('Pads'));
        expect(selected.value).toBeNull();
        expect(row('Pads').querySelector('[data-action="remove"]')!.className).toContain(
            'hover:text-destructive',
        );
        // The menu mirrors the buttons, "Move" first; the lock's row has no "Move".
        row('Pads').focus();
        // A row scrolled out of sight since it took the focus is brought back first (#371).
        const shown = vi.fn();
        row('Pads').scrollIntoView = shown;
        press(row('Pads'), 'F10', { shiftKey: true });
        expect(shown).toHaveBeenCalledWith({ block: 'nearest' });
        await settle();
        expect(menuRows()).toEqual(['Move', 'Add a sub-category', 'Remove']);
        document
            .querySelector<HTMLElement>(
                '[role="menuitem"][data-testid="sortable-tree-action-remove"]',
            )!
            .click();
        await settle();
        expect(remove).toHaveBeenCalledWith(CATEGORIES[5]);
        row('Tools').focus();
        press(row('Tools'), 'ContextMenu');
        await settle();
        expect(menuRows()).toEqual(['Add a sub-category', 'Remove']);
    });

    // Fails if: an empty tree draws nothing, or the slot does not replace the line.
    it('draws one line when it is empty, or the empty slot', () => {
        draw({}, undefined, []);
        const line = document.querySelector('[data-slot="sortable-tree-empty"]')!;
        expect(line.textContent!.trim()).toBe('Nothing here yet.');
        // A tree holds treeitems only: the line is drawn after it.
        expect(line.closest('[role="tree"]')).toBeNull();
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        const wrapper = mount(SortableTree, {
            props: { rows: [], label: 'Storage areas' },
            slots: { empty: () => h('p', 'No storage areas yet.') },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        expect(document.querySelector('[data-slot="sortable-tree-empty"]')!.textContent).toBe(
            'No storage areas yet.',
        );
    });
});

describe('SortableTree, without onMove', () => {
    // Fails if: a tree whose moves nothing can keep still offers a handle, a lock, Space or "Move".
    it('moves nothing: no handle, no lock, no Space and no "Move"', async () => {
        const add = vi.fn();
        const wrapper = mount(SortableTree, {
            props: {
                rows: CATEGORIES,
                label: 'Part categories',
                open: ['drivetrain'],
                actions: () => [{ key: 'add', label: 'Add', icon: PlusIcon, onSelect: add }],
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        expect(document.querySelector('[data-slot="sortable-tree-handle"]')).toBeNull();
        expect(document.querySelector('[data-slot="sortable-tree-fixed"]')).toBeNull();
        row('Chains').focus();
        press(row('Chains'), ' ');
        await settle();
        expect(document.querySelector('[data-slot="sortable-tree-hint"]')).toBeNull();
        press(row('Chains'), 'F10', { shiftKey: true });
        await settle();
        expect(menuRows()).toEqual(['Add']);
    });
});

describe('SortableTree, the keyboard carry', () => {
    // Fails if: Space does not lift, the carry does not walk, or the drop asks nothing.
    it('lifts with Space, walks the places and drops with Space', async () => {
        draw();
        row('Chains').focus();
        press(row('Chains'), ' ');
        await settle();
        expect(live()).toBe('Chains picked up, in Drivetrain, 1 of 3.');
        expect(row('Chains').className).toContain('inset_0_0_0_2px_var(--primary)');
        expect(document.querySelector('[data-slot="sortable-tree-hint"]')!.textContent).toContain(
            'into the row above',
        );
        press(row('Chains'), 'ArrowDown');
        await settle();
        press(row('Chains'), 'ArrowDown');
        await settle();
        expect(names().slice(0, 4)).toEqual([
            '1:Drivetrain',
            '2:Cassettes',
            '2:Chainrings',
            '2:Chains',
        ]);
        expect(live()).toBe('In Drivetrain, 3 of 3.');
        expect(document.activeElement).toBe(row('Chains'));
        press(row('Chains'), ' ');
        await settle();
        expect(requests).toHaveLength(1);
        expect(requests[0]).toMatchObject({
            key: 'chains',
            parentKey: 'drivetrain',
            index: 2,
            from: { parentKey: 'drivetrain', index: 0 },
        });
        expect(requests[0]!.row.label).toBe('Chains');
        expect(live()).toBe('Chains dropped in Drivetrain, 3 of 3.');
        expect(document.querySelector('[data-slot="sortable-tree-hint"]')).toBeNull();
    });

    // Fails if: ArrowRight does not go into a leaf, or the leaf is not opened to show the row.
    it('goes into the leaf above with ArrowRight, and opens it', async () => {
        const { open } = draw();
        row('Chains').focus();
        press(row('Chains'), ' ');
        await settle();
        press(row('Chains'), 'ArrowDown');
        press(row('Chains'), 'ArrowDown');
        await settle();
        press(row('Chains'), 'ArrowRight');
        await settle();
        expect(names().slice(0, 4)).toEqual([
            '1:Drivetrain',
            '2:Cassettes',
            '2:Chainrings',
            '3:Chains',
        ]);
        expect(live()).toBe('In Chainrings, 1 of 1.');
        expect(open.value).toContain('chainrings');
        // Escape puts it back and shuts what the carry opened.
        press(row('Chains'), 'Escape');
        await settle();
        expect(open.value).not.toContain('chainrings');
        expect(names()[1]).toBe('2:Chains');
        expect(requests).toEqual([]);
    });

    // Fails if: Space inside a running type-ahead prefix lifts instead of typing.
    it('types Space inside a running prefix and lifts with a lone Space', async () => {
        draw({}, undefined, [
            { key: 'a', label: 'Rack A' },
            { key: 'b', label: 'Rack B' },
            { key: 'c', label: 'Bench' },
        ]);
        row('Bench').focus();
        for (const key of ['r', 'a', 'c', 'k', ' ', 'b']) press(document.activeElement!, key);
        await settle();
        expect(document.activeElement).toBe(row('Rack B'));
        expect(document.querySelector('[data-slot="sortable-tree-hint"]')).toBeNull();
        await new Promise((resolve) => setTimeout(resolve, 520));
        press(row('Rack B'), ' ');
        await settle();
        expect(live()).toBe('Rack B picked up, at the top, 2 of 3.');
    });
    // Fails if: the menu's "Move" does not lift the row and keep the focus on it.
    it('lifts from the menu\'s "Move" and keeps the focus on the row', async () => {
        draw();
        row('Pads').focus();
        press(row('Pads'), 'F10', { shiftKey: true });
        await settle();
        const move = document.querySelector<HTMLElement>('[data-testid="sortable-tree-move"]')!;
        move.focus();
        press(move, 'Enter');
        await settle();
        expect(live()).toBe('Pads picked up, in Brakes, 1 of 2.');
        expect(document.activeElement).toBe(row('Pads'));
        press(row('Pads'), 'Escape');
        await settle();
        expect(live()).toBe('Cancelled. Pads is back in Brakes, 1 of 2.');
    });

    const hint = () => document.querySelector('[data-slot="sortable-tree-hint"]');
    const lifted = async (name: string) => {
        row(name).focus();
        press(row(name), ' ');
        await settle();
    };

    // Fails if: a held Space or Enter lifts, drops or lifts again on every repeat.
    it('acts once on a held Space or Enter', async () => {
        draw();
        await lifted('Chains');
        press(row('Chains'), ' ', { repeat: true });
        press(row('Chains'), 'Enter', { repeat: true });
        await settle();
        expect(hint()).not.toBeNull();
        expect(requests).toEqual([]);
        press(row('Chains'), 'ArrowDown');
        press(row('Chains'), 'Enter');
        await settle();
        expect(hint()).toBeNull();
        expect(requests).toHaveLength(1);
        // A held Space on a row at rest does not lift it.
        press(row('Pads'), ' ', { repeat: true });
        await settle();
        expect(hint()).toBeNull();
    });

    // Fails if: Tab does not drop, or keeps the browser from moving the focus on.
    it('drops on Tab and lets the focus move on', async () => {
        draw();
        await lifted('Chains');
        press(row('Chains'), 'ArrowDown');
        await settle();
        const tab = press(row('Chains'), 'Tab');
        await settle();
        expect(tab.defaultPrevented).toBe(false);
        expect(hint()).toBeNull();
        expect(requests[0]).toMatchObject({ key: 'chains', parentKey: 'drivetrain', index: 1 });
    });

    // Fails if: a new rows array from the caller ends a carry whose row is still in it.
    it('keeps the carry across a new rows array', async () => {
        const { rows } = draw();
        await lifted('Chains');
        press(row('Chains'), 'ArrowDown');
        await settle();
        rows.value = rows.value.map((each) => ({ ...each }));
        await settle();
        expect(hint()).not.toBeNull();
        expect(document.activeElement).toBe(row('Chains'));
        press(row('Chains'), ' ');
        await settle();
        expect(requests[0]).toMatchObject({ key: 'chains', parentKey: 'drivetrain', index: 1 });
    });

    // Fails if: the carried row leaving the rows leaves a carry behind, or says nothing.
    it('ends the carry when the carried row is removed, and says so', async () => {
        const { rows } = draw();
        await lifted('Chains');
        rows.value = rows.value.filter((each) => each.key !== 'chains');
        await settle();
        expect(hint()).toBeNull();
        expect(live()).toBe('Chains was removed.');
        expect(requests).toEqual([]);
    });

    // Fails if: a refused drop leaves open a row the carry opened.
    it.each([
        ['false', false],
        ['a reason', 'Not there.'],
    ] as const)('shuts a row the carry opened when the answer is %s', async (_name, answer) => {
        const { open } = draw({}, () => answer);
        await lifted('Chains');
        press(row('Chains'), 'ArrowDown');
        press(row('Chains'), 'ArrowDown');
        await settle();
        press(row('Chains'), 'ArrowRight');
        await settle();
        expect(open.value).toContain('chainrings');
        press(row('Chains'), ' ');
        await settle();
        expect(requests[0]).toMatchObject({ parentKey: 'chainrings' });
        expect(open.value).not.toContain('chainrings');
        expect(names()[1]).toBe('2:Chains');
    });

    // Fails if: a kept drop leaves open a row the carry only passed through, or shuts its place.
    it('shuts on a kept drop only the rows the carry opened that the row does not end in', async () => {
        const { open } = draw();
        await lifted('Chains');
        press(row('Chains'), 'ArrowDown');
        press(row('Chains'), 'ArrowDown');
        await settle();
        press(row('Chains'), 'ArrowRight');
        await settle();
        press(row('Chains'), 'ArrowLeft');
        await settle();
        press(row('Chains'), ' ');
        await settle();
        expect(requests[0]).toMatchObject({ key: 'chains', parentKey: 'drivetrain' });
        expect(open.value).not.toContain('chainrings');
        // Dropped in the row it opened, that row stays open.
        await lifted('Cassettes');
        press(row('Cassettes'), 'ArrowDown');
        press(row('Cassettes'), 'ArrowDown');
        await settle();
        press(row('Cassettes'), 'ArrowRight');
        await settle();
        press(row('Cassettes'), ' ');
        await settle();
        expect(requests[1]).toMatchObject({ key: 'cassettes', parentKey: 'chains' });
        expect(open.value).toContain('chains');
    });

    // Fails if: the focus leaving the carried row leaves the carry running.
    it('cancels when the focus leaves the row', async () => {
        draw();
        const outside = document.createElement('button');
        document.body.append(outside);
        await lifted('Pads');
        press(row('Pads'), 'ArrowDown');
        await settle();
        outside.focus();
        await settle();
        expect(hint()).toBeNull();
        expect(live()).toBe('Cancelled. Pads is back in Brakes, 1 of 2.');
        expect(requests).toEqual([]);
    });

    // Fails if: Escape from a control in the row's end leaves the carry, or reaches a dialog.
    it('cancels on an Escape from a control in row-end, and keeps it from an enclosing dialog', async () => {
        draw({});
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        const outer = vi.fn();
        document.body.addEventListener('keydown', outer);
        const wrapper = mount(SortableTree, {
            props: {
                rows: CATEGORIES,
                label: 'Part categories',
                open: ['brakes'],
                onMove: () => undefined,
            },
            slots: {
                'row-end': ({ row: node }: { row: SortableTreeNode }) =>
                    h('span', { tabindex: -1, 'data-testid': `end-${node.key}` }, '·'),
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await lifted('Pads');
        outer.mockClear();
        press(document.querySelector('[data-testid="end-pads"]')!, 'Escape');
        await settle();
        document.body.removeEventListener('keydown', outer);
        expect(hint()).toBeNull();
        expect(live()).toBe('Cancelled. Pads is back in Brakes, 1 of 2.');
        expect(outer).not.toHaveBeenCalled();
    });

    // Fails if: ArrowLeft does not take the row a level out, or Home and End miss the top's ends.
    it("takes the row out with ArrowLeft, and to the top level's ends with Home and End", async () => {
        draw();
        await lifted('Rotors');
        press(row('Rotors'), 'ArrowLeft');
        await settle();
        expect(row('Rotors').getAttribute('aria-level')).toBe('1');
        press(row('Rotors'), 'Home');
        await settle();
        expect(names()[0]).toBe('1:Rotors');
        expect(live()).toBe('At the top, 1 of 5.');
        press(row('Rotors'), 'End');
        await settle();
        expect(names().at(-1)).toBe('1:Rotors');
        expect(live()).toBe('At the top, 5 of 5.');
    });

    // Fails if: a right-to-left page keeps ArrowRight as "into", or the hint's arrows unturned.
    it('follows a right-to-left page: ArrowLeft goes into the row above', async () => {
        draw({ dir: 'rtl' });
        await lifted('Chains');
        press(row('Chains'), 'ArrowDown');
        press(row('Chains'), 'ArrowDown');
        await settle();
        press(row('Chains'), 'ArrowLeft');
        await settle();
        expect(row('Chains').getAttribute('aria-level')).toBe('3');
        expect(hint()!.textContent).toContain('←');
        press(row('Chains'), 'ArrowRight');
        await settle();
        expect(row('Chains').getAttribute('aria-level')).toBe('2');
    });
});

describe('SortableTree, the answer', () => {
    // Fails if: a reason is not drawn under the tree, or the line outlives its 6 seconds.
    it('puts a refused row back, says the reason and draws it for 6 seconds', async () => {
        draw({}, () => 'Brakes holds brake parts only.');
        row('Chains').focus();
        press(row('Chains'), ' ');
        await settle();
        press(row('Chains'), 'End');
        await settle();
        vi.useFakeTimers();
        press(row('Chains'), ' ');
        await flushPromises();
        const line = 'Chains was not moved: Brakes holds brake parts only.';
        expect(alerted()).toBe(line);
        expect(
            document.querySelector('[data-slot="sortable-tree-refusal"]')!.textContent!.trim(),
        ).toBe(line);
        expect(names()[1]).toBe('2:Chains');
        vi.advanceTimersByTime(6000);
        await flushPromises();
        expect(document.querySelector('[data-slot="sortable-tree-refusal"]')).toBeNull();
    });

    // Fails if: a waiting answer does not draw the row busy at its new place, or lets a lift in.
    it('draws a row busy at its new place while a promise waits', async () => {
        let resolve: (value: boolean) => void = () => {};
        draw({}, () => new Promise<boolean>((done) => (resolve = done)));
        row('Chains').focus();
        press(row('Chains'), ' ');
        await settle();
        press(row('Chains'), 'ArrowDown');
        await settle();
        press(row('Chains'), ' ');
        await settle();
        const busy = row('Chains');
        expect(names().slice(0, 3)).toEqual(['1:Drivetrain', '2:Cassettes', '2:Chains']);
        expect(busy.getAttribute('aria-busy')).toBe('true');
        expect(busy.querySelector('[data-slot="sortable-tree-busy"]')).not.toBeNull();
        const described = document.getElementById(busy.getAttribute('aria-describedby')!)!;
        expect(described.textContent).toBe('Moving Chains…');
        // No row can be lifted while it waits.
        row('Pads').focus();
        press(row('Pads'), ' ');
        await settle();
        expect(document.querySelector('[data-slot="sortable-tree-hint"]')).toBeNull();
        resolve(true);
        await settle();
        expect(row('Chains').hasAttribute('aria-busy')).toBe(false);
        expect(names().slice(0, 3)).toEqual(['1:Drivetrain', '2:Cassettes', '2:Chains']);
    });
});

// ---- The pointer -------------------------------------------------------------------------------

const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function rect(left: number, top: number, width: number, height: number): DOMRect {
    const box = { left, top, width, height, right: left + width, bottom: top + height };
    return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
}
/** jsdom lays nothing out: each row is 36px tall from y = 0, in the order it is drawn. */
function layOut() {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const rows = rowEls();
        const at = rows.indexOf(this as HTMLElement);
        if (at >= 0) return rect(0, at * 36, 400, 36);
        const owner = rows.findIndex((el) => el.contains(this));
        if (owner >= 0) return rect(0, owner * 36 + 4, 20, 28);
        if (this.getAttribute('role') === 'tree') return rect(0, 0, 400, rows.length * 36);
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
const top = (name: string) => rowEls().indexOf(row(name)) * 36;
async function dragBy(el: Element, from: number, to: number[]) {
    el.dispatchEvent(pointer('pointerdown', 10, from));
    await flushPromises();
    for (const y of to) {
        window.dispatchEvent(pointer('pointermove', 10, y));
        await flushPromises();
    }
}
async function release(y: number) {
    window.dispatchEvent(pointer('pointerup', 10, y));
    await flushPromises();
    await wait();
}

describe('SortableTree, the pointer', () => {
    // Fails if: the middle half of a leaf is not "into", marked with the drop mark.
    it('drags by the handle and takes a row into a leaf over its middle half', async () => {
        draw();
        layOut();
        await wait();
        const handle = row('Chains').querySelector('[data-slot="sortable-tree-handle"]')!;
        await dragBy(handle, top('Chains') + 18, [60, top('Rotors') + 18]);
        expect(row('Rotors').hasAttribute('data-drop')).toBe(true);
        expect(row('Rotors').className).toContain('outline-dashed');
        expect(row('Chains').className).toContain('opacity-40');
        expect(document.querySelector('[data-slot="sortable-tree-copy"]')).not.toBeNull();
        await release(top('Rotors') + 18);
        expect(requests.map(({ key, parentKey, index }) => ({ key, parentKey, index }))).toEqual([
            { key: 'chains', parentKey: 'rotors', index: 0 },
        ]);
        expect(document.querySelector('[data-slot="sortable-tree-copy"]')).toBeNull();
    });

    // Fails if: the line is not drawn between rows at the place's depth.
    it('draws the drop line on the row it is placed against', async () => {
        draw();
        layOut();
        await wait();
        const handle = row('Chains').querySelector('[data-slot="sortable-tree-handle"]')!;
        await dragBy(handle, top('Chains') + 18, [60, top('Rotors') + 3]);
        const line = row('Rotors').querySelector<HTMLElement>('[data-slot="sortable-tree-drop"]')!;
        expect(line).not.toBeNull();
        expect(line.className).toContain('-top-px');
        // The line starts at the place's depth: Rotors is a level-two row.
        expect(line.style.insetInlineStart).toBe('28px');
        await release(top('Rotors') + 3);
        expect(requests[0]).toMatchObject({ key: 'chains', parentKey: 'brakes', index: 1 });
    });

    // Fails if: a release over the dragged row's own sub-tree moves it there.
    it('puts the row back on a release over its own sub-tree', async () => {
        draw();
        layOut();
        await wait();
        const handle = row('Drivetrain').querySelector('[data-slot="sortable-tree-handle"]')!;
        await dragBy(handle, top('Drivetrain') + 18, [60, top('Cassettes') + 18]);
        expect(document.querySelector('[data-drop]')).toBeNull();
        expect(document.querySelector('[data-slot="sortable-tree-drop"]')).toBeNull();
        await release(top('Cassettes') + 18);
        expect(requests).toEqual([]);
        expect(names()[0]).toBe('1:Drivetrain');
    });

    // Fails if: a press on the label starts a drag; only the handle drags.
    it('does not drag from the label', async () => {
        draw();
        layOut();
        await wait();
        const label = row('Chains').querySelector('[data-slot="sortable-tree-label"]')!;
        await dragBy(label, top('Chains') + 18, [100, 200]);
        expect(document.querySelector('[data-slot="sortable-tree-copy"]')).toBeNull();
        await release(200);
        expect(requests).toEqual([]);
    });
});
