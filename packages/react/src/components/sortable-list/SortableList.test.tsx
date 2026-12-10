import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useEffect, useState, type ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Checkbox } from '../checkbox';
import { Dialog } from '../dialog';
import { PopoverPanel } from '../popover-panel';
import { SortableList, type SortableListProps } from './SortableList';
import type { SortableItem } from './sortableItem';

const CHECKLIST: SortableItem[] = [
    { id: 'frame', label: 'Inspect frame' },
    { id: 'wheels', label: 'True wheels' },
    { id: 'lube', label: 'Lube chain' },
    { id: 'brakes', label: 'Adjust brakes' },
    { id: 'ride', label: 'Test ride' },
];

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));

const reordered: SortableItem[][] = [];

/** A caller that owns the order and takes every new one, as the list expects. */
function Host({
    start = CHECKLIST,
    ...listProps
}: { start?: SortableItem[] } & Partial<SortableListProps<SortableItem>>) {
    const [items, setItems] = useState(start);
    return (
        <SortableList
            items={items}
            label="Repair checklist"
            {...listProps}
            onReorder={(next) => {
                reordered.push(next);
                setItems(next);
            }}
        />
    );
}

async function make(node: ReactNode = <Host />) {
    reordered.length = 0;
    const view = render(node);
    await settle();
    return view;
}

const handle = (label: string) => {
    const found = [
        ...document.querySelectorAll<HTMLElement>('[data-slot="sortable-list-handle"]'),
    ].find((el) => el.getAttribute('aria-label')?.startsWith(`Reorder ${label},`));
    if (!found) throw new Error(`no handle for ${label}`);
    return found;
};
const order = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="sortable-list-item"]')].map(
        (row) => row.dataset.item,
    );
const liveText = () =>
    document
        .querySelector('[data-slot="sortable-list-live"]')!
        .textContent!.replaceAll(String.fromCharCode(0xa0), '')
        .trim();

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

async function click(el: HTMLElement): Promise<void> {
    await act(async () => el.click());
    await settle();
}

describe('SortableList', () => {
    it('moves by keyboard and emits on drop only', async () => {
        await make();
        handle('Lube chain').focus();

        await keys(' ');
        expect(liveText()).toBe('Lube chain picked up, position 3 of 5.');
        await keys('ArrowUp');
        expect(liveText()).toBe('Position 2 of 5.');
        // The rows show the preview, and the focus stays on the moved item's handle.
        expect(order()).toEqual(['frame', 'lube', 'wheels', 'brakes', 'ride']);
        expect(document.activeElement).toBe(handle('Lube chain'));
        expect(reordered).toHaveLength(0);

        await keys(' ');
        expect(reordered).toHaveLength(1);
        expect(reordered[0]!.map((item) => item.id)).toEqual([
            'frame',
            'lube',
            'wheels',
            'brakes',
            'ride',
        ]);
        expect(liveText()).toBe('Lube chain dropped at position 2 of 5.');
        expect(document.activeElement).toBe(handle('Lube chain'));
        expect(handle('Lube chain').getAttribute('aria-label')).toBe(
            'Reorder Lube chain, position 2 of 5',
        );
    });

    it('picks up and drops with Enter, and goes to either end with Home and End', async () => {
        await make();
        handle('True wheels').focus();
        await keys('Enter', 'End');
        expect(order()).toEqual(['frame', 'lube', 'brakes', 'ride', 'wheels']);
        await keys('Home');
        expect(order()).toEqual(['wheels', 'frame', 'lube', 'brakes', 'ride']);
        await keys('Enter');
        expect(reordered.at(-1)!.map((item) => item.id)[0]).toBe('wheels');
    });

    it('clamps at an end and says the position again', async () => {
        await make();
        handle('Inspect frame').focus();
        await keys(' ', 'ArrowUp');
        expect(order()[0]).toBe('frame');
        expect(liveText()).toBe('Position 1 of 5.');
        await keys('ArrowUp');
        expect(liveText()).toBe('Position 1 of 5.');
        await keys(' ');
        // A drop where it started is not a new order.
        expect(reordered).toHaveLength(0);
    });

    it('puts the item back on Escape, emits nothing and says where it is', async () => {
        await make();
        handle('Lube chain').focus();
        const reached: string[] = [];
        document.body.addEventListener('keydown', (event) => reached.push(event.key));
        await keys(' ', 'ArrowUp', 'ArrowUp');
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(reached).not.toContain('Escape');
        expect(order()).toEqual(CHECKLIST.map((item) => item.id));
        expect(reordered).toHaveLength(0);
        expect(liveText()).toBe('Cancelled. Lube chain is back at position 3 of 5.');
        expect(document.activeElement).toBe(handle('Lube chain'));
    });

    it('lets Escape pass at rest', async () => {
        await make();
        handle('Lube chain').focus();
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(false);
    });

    it('consumes Escape inside a dialog', async () => {
        const log = { open: true };
        const record = (open: boolean) => {
            log.open = open;
        };
        function InDialog() {
            const [open, setOpen] = useState(true);
            useEffect(() => record(open));
            return (
                <Dialog open={open} onOpenChange={setOpen} title="Checklist">
                    <Host />
                </Dialog>
            );
        }
        await make(<InDialog />);
        await settle();
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp', 'Escape');
        expect(log.open).toBe(true);
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        expect(reordered).toHaveLength(0);
        // At rest the key is not the list's: the same Escape closes the dialog.
        await keys('Escape');
        expect(log.open).toBe(false);
    });

    it('drops on Tab', async () => {
        await make();
        handle('Lube chain').focus();
        await keys(' ', 'ArrowDown');
        const down = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        await act(async () => handle('Lube chain').dispatchEvent(down));
        await settle();
        // Tab is not taken: the browser moves the focus on.
        expect(down.defaultPrevented).toBe(false);
        expect(reordered).toHaveLength(1);
        expect(reordered[0]!.map((item) => item.id)).toEqual([
            'frame',
            'wheels',
            'brakes',
            'lube',
            'ride',
        ]);
        expect(document.querySelector('[data-slot="sortable-list-hint"]')).toBeNull();
    });

    it('puts the item back when the focus leaves by anything but Tab', async () => {
        await make(
            <>
                <Host />
                <button type="button" id="outside">
                    outside
                </button>
            </>,
        );
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        await act(async () => document.getElementById('outside')!.focus());
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        expect(order()).toEqual(CHECKLIST.map((item) => item.id));
        expect(reordered).toHaveLength(0);
        expect(liveText()).toBe('Cancelled. Lube chain is back at position 3 of 5.');
        expect(document.querySelector('[data-slot="sortable-list-hint"]')).toBeNull();
    });

    it('stays open in a popover panel', async () => {
        const log = { open: true, shown: {} as Record<string, boolean> };
        const record = (open: boolean, shown: Record<string, boolean>) => {
            log.open = open;
            log.shown = shown;
        };
        function InPanel() {
            const [open, setOpen] = useState(true);
            const [shown, setShown] = useState<Record<string, boolean>>({
                frame: true,
                wheels: true,
                lube: true,
            });
            useEffect(() => record(open, shown));
            return (
                <PopoverPanel
                    open={open}
                    onOpenChange={setOpen}
                    trigger={<button type="button">Columns</button>}
                    panel={
                        <Host
                            start={CHECKLIST.slice(0, 3)}
                            surface="popover"
                            renderItem={(item) => (
                                <>
                                    <Checkbox
                                        value={shown[item.id] ?? false}
                                        aria-label={`Show ${item.label}`}
                                        onValueChange={(value) =>
                                            setShown((was) => ({ ...was, [item.id]: value }))
                                        }
                                    />
                                    <span>{item.label}</span>
                                </>
                            )}
                        />
                    }
                />
            );
        }
        await make(<InPanel />);
        await settle();
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp', ' ');
        expect(reordered).toHaveLength(1);
        expect(log.open).toBe(true);
        await keys(' ', 'Escape');
        expect(log.open).toBe(true);

        await click(document.querySelector<HTMLElement>('[aria-label="Show True wheels"]')!);
        expect(log.shown.wheels).toBe(false);
        expect(log.open).toBe(true);
    });

    it('does not move past a fixed item', async () => {
        await make(
            <Host
                moveButtons
                start={[
                    { id: 'job', label: 'Job', fixed: true },
                    { id: 'customer', label: 'Customer' },
                    { id: 'bike', label: 'Bike' },
                ]}
            />,
        );
        const rows = document.querySelectorAll('[data-slot="sortable-list-item"]');
        expect(rows[0]!.querySelector('[data-slot="sortable-list-handle"]')).toBeNull();
        expect(rows[0]!.querySelector('[data-slot="sortable-list-fixed"] svg')).not.toBeNull();
        expect(rows[0]!.querySelector('[data-slot="sortable-list-move"]')).toBeNull();
        expect(rows[0]!.textContent).toContain('Job, fixed in place');
        const up = document.querySelector<HTMLButtonElement>('[aria-label="Move Customer up"]')!;
        expect(up.disabled).toBe(true);

        handle('Bike').focus();
        await keys(' ', 'ArrowUp', 'ArrowUp', 'Home');
        expect(order()).toEqual(['job', 'bike', 'customer']);
    });

    it('names the handle with its position and note', async () => {
        await make(
            <Host
                start={[
                    { id: 'customer', label: 'Customer' },
                    { id: 'status', label: 'Status', note: 'hidden' },
                ]}
            />,
        );
        const named = handle('Status');
        expect(named.getAttribute('aria-label')).toBe('Reorder Status, position 2 of 2, hidden');
        const described = document.getElementById(named.getAttribute('aria-describedby')!);
        expect(described?.textContent).toBe(
            'Press Space or Enter to pick up. Arrow keys move. Space or Enter drops. Escape cancels.',
        );
        expect(document.querySelector('ul')!.getAttribute('aria-label')).toBe('Repair checklist');
    });

    it('presses the handle while picked up', async () => {
        await make();
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('false');
        handle('Lube chain').focus();
        await keys(' ');
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('true');
        expect(handle('Inspect frame').getAttribute('aria-pressed')).toBe('false');
        await keys(' ');
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('false');
    });

    it('toggles on a press that is not a key', async () => {
        await make();
        await click(handle('Lube chain'));
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('true');
        await click(handle('Lube chain'));
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('false');
        expect(reordered).toHaveLength(0);
    });

    it('moves with the buttons and keeps focus', async () => {
        await make(<Host moveButtons />);
        const up = () =>
            document.querySelector<HTMLButtonElement>('[aria-label="Move True wheels up"]')!;
        const down = () =>
            document.querySelector<HTMLButtonElement>('[aria-label="Move True wheels down"]')!;
        up().focus();
        await click(up());
        expect(order()).toEqual(['wheels', 'frame', 'lube', 'brakes', 'ride']);
        expect(reordered).toHaveLength(1);
        expect(liveText()).toBe('Position 1 of 5.');
        // At the top the up button is disabled, so the focus went to its twin.
        expect(up().disabled).toBe(true);
        expect(document.activeElement).toBe(down());
        await click(down());
        expect(order()).toEqual(['frame', 'wheels', 'lube', 'brakes', 'ride']);
        expect(document.activeElement).toBe(down());
        expect(
            document.querySelector<HTMLButtonElement>('[aria-label="Move Test ride down"]')!
                .disabled,
        ).toBe(true);
    });

    it('draws no move buttons without moveButtons', async () => {
        await make();
        expect(document.querySelector('[data-slot="sortable-list-move"]')).toBeNull();
    });

    it('shows the hint bar only while carrying', async () => {
        await make();
        const hint = () => document.querySelector('[data-slot="sortable-list-hint"]');
        expect(hint()).toBeNull();
        handle('Lube chain').focus();
        await keys(' ');
        const groups = [...hint()!.children].map((part) => part.textContent!.replace(/\s+/g, ''));
        expect(groups).toEqual(['↑↓move', '·', 'Spacedrop', '·', 'Esccancel']);
        expect(hint()!.querySelectorAll('kbd')).toHaveLength(4);
        await keys('Escape');
        expect(hint()).toBeNull();
    });

    it('draws the lifted row without a wash', async () => {
        await make();
        handle('Lube chain').focus();
        await keys(' ');
        const row = handle('Lube chain').closest('li')!;
        expect(row.className).toContain('ring-primary');
        expect(row.className).toContain('ring-2');
        expect(row.className).not.toMatch(/bg-primary\//);
        expect(row.className).not.toContain('shadow-[inset_0_1px_0_var(--border)]');
    });

    it("does not start a move from a row's own control", async () => {
        await make(
            <Host
                renderItem={(item) => (
                    <button type="button" data-own={item.id}>
                        {item.label}
                    </button>
                )}
            />,
        );
        document.querySelector<HTMLElement>('[data-own="lube"]')!.focus();
        await keys(' ', 'ArrowUp', ' ');
        expect(reordered).toHaveLength(0);
        expect(document.querySelector('[aria-pressed="true"]')).toBeNull();
    });

    it('draws rules on a card and none in a popover', async () => {
        await make();
        let rows = document.querySelectorAll('[data-slot="sortable-list-item"]');
        expect(rows[0]!.className).not.toContain('shadow-[inset_0_1px_0_var(--border)]');
        expect(rows[1]!.className).toContain('shadow-[inset_0_1px_0_var(--border)]');
        expect(rows[1]!.classList).toContain('bg-card');
        cleanup();

        await make(<Host surface="popover" />);
        rows = document.querySelectorAll('[data-slot="sortable-list-item"]');
        expect(rows[1]!.className).not.toContain('shadow-[inset_0_1px_0_var(--border)]');
        expect(rows[1]!.classList).toContain('bg-popover');
    });

    it('renders each row with the item, its index and whether it is lifted', async () => {
        const seen: string[] = [];
        await make(
            <Host
                renderItem={(item, state) => {
                    seen.push(`${item.id}:${state.index}:${state.lifted}`);
                    return <em>{item.label}</em>;
                }}
            />,
        );
        expect(seen).toContain('lube:2:false');
        handle('Lube chain').focus();
        await keys(' ');
        expect(seen).toContain('lube:2:true');
        expect(document.querySelectorAll('em')).toHaveLength(5);
    });

    it('keeps a carry through a parent that derives a new array on every render', async () => {
        const caller = { tick: () => {} };
        const expose = (tick: () => void) => {
            caller.tick = tick;
        };
        function Deriving() {
            const [items, setItems] = useState(CHECKLIST);
            const [tick, setTick] = useState(0);
            useEffect(() => expose(() => setTick((was) => was + 1)), []);
            return (
                <div data-tick={tick}>
                    <SortableList
                        items={items.map((item) => item)}
                        label="Checklist"
                        onReorder={(next) => {
                            reordered.push(next);
                            setItems(next);
                        }}
                    />
                </div>
            );
        }
        await make(<Deriving />);
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        await act(async () => caller.tick());
        await settle();
        expect(order()).toEqual(['frame', 'lube', 'wheels', 'brakes', 'ride']);
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('true');
        await keys('ArrowUp', ' ');
        expect(reordered.at(-1)!.map((item) => item.id)).toEqual([
            'lube',
            'frame',
            'wheels',
            'brakes',
            'ride',
        ]);
    });

    it('drops an item the caller removed during a carry, in place or as a new array', async () => {
        const caller = { splice: () => {}, filter: () => {} };
        const expose = (next: typeof caller) => {
            Object.assign(caller, next);
        };
        function Outside() {
            const [items, setItems] = useState(() => CHECKLIST.slice());
            const [, setTick] = useState(0);
            useEffect(
                () =>
                    expose({
                        // In place, then a render, as a parent that mutates its own array does.
                        splice: () => {
                            items.splice(0, 1);
                            setTick((was) => was + 1);
                        },
                        filter: () => setItems((was) => was.filter((item) => item.id !== 'ride')),
                    }),
                [items],
            );
            return (
                <SortableList
                    items={items}
                    label="Checklist"
                    onReorder={(next) => reordered.push(next)}
                />
            );
        }
        await make(<Outside />);
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        await act(async () => caller.splice());
        await settle();
        expect(order()).toEqual(['lube', 'wheels', 'brakes', 'ride']);
        await act(async () => caller.filter());
        await settle();
        expect(order()).toEqual(['lube', 'wheels', 'brakes']);
        await keys('ArrowDown', 'ArrowDown', ' ');
        // The removed items do not come back with the drop.
        expect(reordered.at(-1)!.map((item) => item.id)).toEqual(['wheels', 'brakes', 'lube']);
    });

    it('ends a carry, and says so, when the carried item is removed', async () => {
        const caller = { remove: () => {} };
        const expose = (remove: () => void) => {
            caller.remove = remove;
        };
        function Outside() {
            const [items, setItems] = useState(CHECKLIST);
            useEffect(
                () => expose(() => setItems((was) => was.filter((item) => item.id !== 'lube'))),
                [],
            );
            return <SortableList items={items} label="Checklist" />;
        }
        await make(<Outside />);
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        await act(async () => caller.remove());
        await settle();
        expect(order()).toEqual(['frame', 'wheels', 'brakes', 'ride']);
        expect(document.querySelector('[data-slot="sortable-list-hint"]')).toBeNull();
        expect(liveText()).toBe('Lube chain was removed.');
    });

    it('moves the focus to the row that took the place of a removed carried item, else the one above', async () => {
        const caller: { remove(id: string): void } = { remove: () => {} };
        function Outside() {
            const [items, setItems] = useState(CHECKLIST);
            useEffect(() => {
                caller.remove = (id) => setItems((was) => was.filter((item) => item.id !== id));
            }, []);
            return <SortableList items={items} label="Checklist" />;
        }
        await make(<Outside />);
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        await act(async () => caller.remove('lube'));
        await settle();
        // Shown between Inspect frame and True wheels: True wheels took its place.
        expect(document.activeElement).toBe(handle('True wheels'));

        handle('Test ride').focus();
        await keys(' ');
        await act(async () => caller.remove('ride'));
        await settle();
        // Nothing took the last row's place: the row above it.
        expect(document.activeElement).toBe(handle('Adjust brakes'));
    });

    it('ends a carry on an Escape from a control in the carried row, and the next is the dialog’s', async () => {
        function InDialog() {
            const [open, setOpen] = useState(true);
            return (
                <Dialog open={open} onOpenChange={setOpen} title="Checklist">
                    <Host
                        renderItem={(item) => (
                            <button type="button" data-own={item.id}>
                                {item.label}
                            </button>
                        )}
                    />
                </Dialog>
            );
        }
        await make(<InDialog />);
        await settle();
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        // A press on the row's own control that focuses nothing: the handle keeps the focus.
        const escape = await press(document.querySelector('[data-own="lube"]')!, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(order()).toEqual(['frame', 'wheels', 'lube', 'brakes', 'ride']);
        expect(liveText()).toBe('Cancelled. Lube chain is back at position 3 of 5.');
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        await press(document.querySelector('[data-own="lube"]')!, 'Escape');
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('cancels, and says so, when the focus moves into a control of the carried row', async () => {
        await make(
            <Host
                renderItem={(item) => (
                    <button type="button" data-own={item.id}>
                        {item.label}
                    </button>
                )}
            />,
        );
        handle('Lube chain').focus();
        await keys(' ');
        const own = document.querySelector<HTMLElement>('[data-own="lube"]')!;
        await act(async () => own.focus());
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 10)));
        expect(document.querySelector('[aria-pressed="true"]')).toBeNull();
        expect(liveText()).toBe('Cancelled. Lube chain is back at position 3 of 5.');
        expect(document.activeElement).toBe(own);
    });

    it('ignores a held Space and a held Enter', async () => {
        await make();
        handle('Lube chain').focus();
        await hold(document.activeElement!, ' ');
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('true');
        await keys('ArrowUp');
        await hold(document.activeElement!, 'Enter');
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('false');
        expect(reordered).toHaveLength(1);
    });

    it('keeps a dialog open under a held Escape', async () => {
        const log = { open: true };
        const record = (open: boolean) => {
            log.open = open;
        };
        function InDialog() {
            const [open, setOpen] = useState(true);
            useEffect(() => record(open));
            return (
                <Dialog open={open} onOpenChange={setOpen} title="Checklist">
                    <Host />
                </Dialog>
            );
        }
        await make(<InDialog />);
        await settle();
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        await hold(document.activeElement!, 'Escape');
        expect(log.open).toBe(true);
        expect(order()).toEqual(CHECKLIST.map((item) => item.id));
    });

    it('moves the focus to the handle a press picks up', async () => {
        await make();
        await click(handle('Lube chain'));
        expect(document.activeElement).toBe(handle('Lube chain'));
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
                <Host moveButtons />
            </form>,
        );
        for (const button of document.querySelectorAll<HTMLButtonElement>('form button')) {
            expect(button.type).toBe('button');
            await click(button);
        }
        expect(submitted).toHaveLength(0);
    });

    it('takes its window listeners away when it unmounts mid-carry', async () => {
        const view = await make();
        handle('Lube chain').focus();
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
        handle('Lube chain').focus();
        await keys(' ', 'ArrowUp');
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(order()).toEqual(CHECKLIST.map((item) => item.id));
        await keys(' ', 'ArrowDown', ' ');
        expect(reordered).toHaveLength(1);
    });
});
