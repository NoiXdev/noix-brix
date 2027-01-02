import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useEffect, useLayoutEffect, useState } from 'react';
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { Dialog } from '../dialog/Dialog';
import { SortableList } from './SortableList';
import type { SortableItem } from './sortableItem';

const CHECKLIST: SortableItem[] = [
    { id: 'job', label: 'Job', fixed: true },
    { id: 'frame', label: 'Inspect frame', note: 'hidden' },
    { id: 'lube', label: 'Lube chain' },
];

const STEPS: SortableItem[] = [
    { id: 'frame', label: 'Inspect frame' },
    { id: 'wheels', label: 'True wheels' },
    { id: 'lube', label: 'Lube chain' },
    { id: 'brakes', label: 'Adjust brakes' },
    { id: 'ride', label: 'Test ride' },
];

let layout: MockInstance | null = null;
/** How far the page has scrolled: every rect moves up by it. */
let scrolled = 0;
afterEach(() => {
    scrolled = 0;
    cleanup();
    layout?.mockRestore();
    layout = null;
    document.body.innerHTML = '';
});

function rect(left: number, top: number, width: number, height: number): DOMRect {
    const box = { left, top, width, height, right: left + width, bottom: top + height };
    return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
}

/** jsdom lays nothing out: each row is 40px tall from y = 100, in the order it is drawn. */
function layOut() {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const rows = [...document.querySelectorAll('[data-slot="sortable-list-item"]')];
        const at = rows.indexOf(this);
        if (at >= 0) return rect(0, 100 + at * 40 - scrolled, 300, 40);
        if (this.tagName === 'UL') return rect(0, 100 - scrolled, 300, rows.length * 40);
        return rect(0, 0, 0, 0);
    });
}

function pointer(type: string, x: number, y: number, init: PointerEventInit = {}) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        // jsdom's default is false, and the engine takes only a primary pointer (ADR 0028).
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
        ...init,
    });
}
const pressAt = (target: Element, x: number, y: number, init: PointerEventInit = {}) =>
    act(() => {
        target.dispatchEvent(pointer('pointerdown', x, y, init));
    });
const moveTo = (x: number, y: number, init: PointerEventInit = {}) =>
    act(() => {
        window.dispatchEvent(pointer('pointermove', x, y, init));
    });
const releaseAt = (x: number, y: number) =>
    act(() => {
        window.dispatchEvent(pointer('pointerup', x, y));
    });

const reordered: SortableItem[][] = [];
/** What the test reaches inside the rendered callers, filled from their effects. */
const seen: { setItems: (items: SortableItem[]) => void; open: boolean } = {
    setItems: () => undefined,
    open: true,
};

/** A caller that owns the order and takes every new one, as the list expects. */
function Host({ start = STEPS }: { start?: SortableItem[] }) {
    const [items, set] = useState(start);
    useLayoutEffect(() => {
        seen.setItems = set;
    }, []);
    return (
        <SortableList
            items={items}
            label="Repair checklist"
            onReorder={(next) => {
                reordered.push(next);
                set(next);
            }}
        />
    );
}

function make(start = STEPS, strict = false) {
    reordered.length = 0;
    layOut();
    return render(
        strict ? (
            <StrictMode>
                <Host start={start} />
            </StrictMode>
        ) : (
            <Host start={start} />
        ),
    );
}

const handle = (label: string) => {
    const found = [
        ...document.querySelectorAll<HTMLElement>('[data-slot="sortable-list-handle"]'),
    ].find((el) => el.getAttribute('aria-label')?.startsWith(`Reorder ${label},`));
    if (!found) throw new Error(`no handle for ${label}`);
    return found;
};
const row = (id: string) => document.querySelector<HTMLElement>(`[data-item="${id}"]`)!;
const order = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="sortable-list-item"]')].map(
        (each) => each.dataset.item,
    );
const liveText = () =>
    document
        .querySelector('[data-slot="sortable-list-live"]')!
        .textContent!.replaceAll(String.fromCharCode(0xa0), '')
        .trim();
const line = () => document.querySelector<HTMLElement>('[data-slot="sortable-list-drop"]');
const copy = () => document.querySelector<HTMLElement>('[data-slot="sortable-list-copy"]');
const click = (element: HTMLElement) =>
    act(() => {
        element.click();
    });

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

describe('SortableList by pointer', () => {
    it('the copy is painted under the drop line', async () => {
        layOut();
        render(<Host />);
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 205);
        await moveTo(10, 250);
        const list = document.querySelector('[data-slot="sortable-list"] > ul')!;
        const copy = document.querySelector<HTMLElement>('[data-slot="sortable-list-copy"]')!;
        const line = document.querySelector('[data-slot="sortable-list-drop"]')!;
        // First in the list, so the line, later in tree order in the same layer, paints over it.
        expect(list.firstElementChild).toBe(copy);
        expect(copy.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
        expect(copy.style.height).toBe('40px');
        await releaseAt(10, 250);
    });

    it('drags a row by its handle: a ghost, a copy and a line, and the drop lands on the line', async () => {
        make();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 203);
        expect(copy()).toBeNull();
        await moveTo(10, 250);
        expect(row('lube').className).toContain('opacity-40');
        expect(row('lube').className).not.toContain('ring-2');
        expect(copy()?.className).toContain('ring-2 ring-primary');
        expect(copy()?.getAttribute('aria-hidden')).toBe('true');
        expect(copy()?.hasAttribute('inert')).toBe(true);
        // The copy is where the row was, moved by the pointer's travel.
        expect(copy()?.style.top).toBe('130px');
        expect(copy()?.textContent).toContain('Lube chain');
        // Under the row it lands after, as the mockup draws it.
        expect(line()?.closest('[data-item]')?.getAttribute('data-item')).toBe('brakes');
        expect(line()?.className).toContain('-bottom-px');
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('true');
        expect(document.activeElement).toBe(handle('Lube chain'));
        // The rows do not move while a pointer drags.
        expect(order()).toEqual(['frame', 'wheels', 'lube', 'brakes', 'ride']);
        // A place is said once the pointer has rested on it.
        await act(() => new Promise((resolve) => setTimeout(resolve, 320)));
        expect(liveText()).toBe('Position 4 of 5.');
        expect(document.querySelector('[data-slot="sortable-list-hint"]')).toBeNull();
        await releaseAt(10, 250);
        expect(reordered).toEqual([[STEPS[0], STEPS[1], STEPS[3], STEPS[2], STEPS[4]]]);
        expect(order()).toEqual(['frame', 'wheels', 'brakes', 'lube', 'ride']);
        expect(liveText()).toBe('Lube chain dropped at position 4 of 5.');
        expect(line()).toBeNull();
        expect(copy()).toBeNull();
        expect(document.activeElement).toBe(handle('Lube chain'));
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('false');
    });

    it('says the pick-up in the keyboard’s words when the drag begins', async () => {
        make();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 210);
        expect(liveText()).toBe('Lube chain picked up, position 3 of 5.');
    });

    it('swallows the click its release fires, and the next press is a press again', async () => {
        make();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        // A browser fires the release's click straight after the pointerup.
        await act(() => {
            window.dispatchEvent(pointer('pointerup', 10, 250));
            handle('Lube chain').click();
        });
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('false');
        await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
        await click(handle('Lube chain'));
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('true');
    });

    it('takes a press that does not move as a press, and the keys work as before', async () => {
        make();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(11, 201);
        await releaseAt(11, 201);
        await click(handle('Lube chain'));
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('true');
        expect(document.querySelector('[data-slot="sortable-list-hint"]')).not.toBeNull();
        expect(copy()).toBeNull();
        const key = (k: string) =>
            act(() => {
                document.activeElement!.dispatchEvent(
                    new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }),
                );
            });
        await key('ArrowUp');
        await key(' ');
        expect(reordered[0]?.map((item) => item.id)).toEqual([
            'frame',
            'lube',
            'wheels',
            'brakes',
            'ride',
        ]);
    });

    it('drags only with the primary pointer and the main button', async () => {
        make();
        await pressAt(handle('Lube chain'), 10, 200, { button: 2, buttons: 2 });
        await moveTo(10, 250, { buttons: 2 });
        expect(copy()).toBeNull();
        await releaseAt(10, 250);
        await pressAt(handle('Lube chain'), 10, 200, { isPrimary: false });
        await moveTo(10, 250);
        expect(copy()).toBeNull();
        await releaseAt(10, 250);
        expect(reordered).toEqual([]);
    });

    it('draws the line over the first row when the drop lands first', async () => {
        make();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 95);
        expect(line()?.closest('[data-item]')?.getAttribute('data-item')).toBe('frame');
        expect(line()?.className).toContain('-top-px');
        await releaseAt(10, 95);
        expect(order()).toEqual(['lube', 'frame', 'wheels', 'brakes', 'ride']);
    });

    it('lets nothing pass a fixed item', async () => {
        make([{ id: 'job', label: 'Job', fixed: true }, ...STEPS]);
        await pressAt(handle('Lube chain'), 10, 240);
        await moveTo(10, 95);
        expect(line()?.closest('[data-item]')?.getAttribute('data-item')).toBe('job');
        await releaseAt(10, 95);
        expect(order()).toEqual(['job', 'lube', 'frame', 'wheels', 'brakes', 'ride']);
    });

    it('puts the item back on a cancelled pointer, says so, and emits nothing', async () => {
        make();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        await act(() => {
            window.dispatchEvent(pointer('pointercancel', 10, 250));
        });
        expect(reordered).toEqual([]);
        expect(copy()).toBeNull();
        expect(order()).toEqual(['frame', 'wheels', 'lube', 'brakes', 'ride']);
        expect(liveText()).toBe('Cancelled. Lube chain is back at position 3 of 5.');
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('false');
    });

    it('blocks text selection while it drags, and gives it back', async () => {
        make();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        expect(document.documentElement.style.userSelect).toBe('none');
        await releaseAt(10, 250);
        expect(document.documentElement.style.userSelect).toBe('');
    });

    it('sets the touch action on the handle only, so the list still scrolls under a finger', () => {
        make();
        expect(handle('Lube chain').className).toContain('touch-manipulation');
        const others = [
            document.querySelector('[data-slot="sortable-list"]')!,
            document.querySelector('ul')!,
            row('lube'),
        ];
        others.forEach((element) => expect(element.className).not.toMatch(/touch-/));
    });

    it('ends the drag, and says so, when the parent removes the dragged item', async () => {
        make();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        await act(() => seen.setItems(STEPS.filter((item) => item.id !== 'lube')));
        expect(liveText()).toBe('Lube chain was removed.');
        expect(copy()).toBeNull();
        expect(line()).toBeNull();
        // The row that took its place takes the focus.
        expect(document.activeElement).toBe(handle('Adjust brakes'));
        await releaseAt(10, 250);
        expect(reordered).toEqual([]);
        expect(order()).toEqual(['frame', 'wheels', 'brakes', 'ride']);
    });

    it('drops where the line is when the parent changes the items under the drag', async () => {
        make();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        await act(() => seen.setItems([{ id: 'bell', label: 'Fit bell' }, ...STEPS]));
        const marked = line()?.closest('[data-item]')?.getAttribute('data-item');
        expect(marked).toBe('wheels');
        await releaseAt(10, 250);
        const dropped = order();
        expect(dropped[dropped.indexOf('lube') - 1]).toBe(marked);
        expect(dropped).toEqual(['bell', 'frame', 'wheels', 'lube', 'brakes', 'ride']);
    });

    it('leaves no listener behind after a drop, a cancel and an unmount, under StrictMode', async () => {
        const ledger = listenerLedger();
        const view = make(STEPS, true);
        const resting = ledger.open();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        expect(ledger.open()).toBeGreaterThan(resting);
        await releaseAt(10, 250);
        await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
        expect(ledger.open()).toBe(resting);
        await pressAt(handle('Lube chain'), 10, 250);
        await moveTo(10, 150);
        await act(() => {
            window.dispatchEvent(pointer('pointercancel', 10, 150));
        });
        await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
        expect(ledger.open()).toBe(resting);
        await pressAt(handle('Lube chain'), 10, 250);
        await moveTo(10, 150);
        view.unmount();
        await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
        expect(ledger.open()).toBe(0);
        expect(document.documentElement.style.userSelect).toBe('');
        ledger.restore();
    });

    it('consumes the Escape that cancels a drag in a dialog, and the next Escape is the dialog’s', async () => {
        reordered.length = 0;
        layOut();
        function Shell() {
            const [shown, setShown] = useState(true);
            useLayoutEffect(() => {
                seen.open = shown;
            });
            return (
                <Dialog
                    open={shown}
                    onOpenChange={setShown}
                    title="Checklist"
                    description="Put the steps in order."
                >
                    <Host />
                </Dialog>
            );
        }
        render(<Shell />);
        await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        const escape = () =>
            act(() => {
                (document.activeElement ?? document.body).dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'Escape',
                        bubbles: true,
                        cancelable: true,
                    }),
                );
            });
        await escape();
        expect(seen.open).toBe(true);
        expect(copy()).toBeNull();
        expect(liveText()).toBe('Cancelled. Lube chain is back at position 3 of 5.');
        document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
        await releaseAt(10, 250);
        expect(reordered).toEqual([]);
        await escape();
        await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
        expect(seen.open).toBe(false);
    });
});

describe('SortableList by pointer: the copy is a picture, not a second render', () => {
    let mounts = 0;
    /** A row a caller renders: a field with an id and a name, and a radio of one group. */
    function Probe({ id }: { id: string }) {
        useEffect(() => {
            mounts += 1;
        }, []);
        return (
            <span>
                <label htmlFor={`part-${id}`}>Part</label>
                <input id={`part-${id}`} name={`part-${id}`} />
                <input type="radio" name="main" value={id} />
            </span>
        );
    }
    function ProbeHost() {
        const [items, set] = useState(STEPS);
        return (
            <SortableList
                items={items}
                label="Repair checklist"
                renderItem={(item) => <Probe id={item.id} />}
                onReorder={(next) => {
                    reordered.push(next);
                    set(next);
                }}
            />
        );
    }
    function makeProbed() {
        mounts = 0;
        reordered.length = 0;
        layOut();
        return render(<ProbeHost />);
    }
    const duplicates = (attribute: string) => {
        const values = [...document.querySelectorAll(`[${attribute}]`)].map((element) =>
            element.getAttribute(attribute),
        );
        return values.filter((value, index) => values.indexOf(value) !== index);
    };

    it('mounts the caller’s content once per row through a drag start, its moves and the drop', async () => {
        makeProbed();
        expect(mounts).toBe(5);
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        await moveTo(10, 290);
        expect(copy()).not.toBeNull();
        expect(mounts).toBe(5);
        await releaseAt(10, 290);
        expect(mounts).toBe(5);
    });

    it('puts no id and no name in the document twice while it drags', async () => {
        makeProbed();
        const named = document.querySelectorAll('[name]').length;
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        expect(copy()?.textContent).toContain('Part');
        expect(copy()?.querySelectorAll('input')).toHaveLength(2);
        expect(duplicates('id')).toEqual([]);
        expect(document.querySelectorAll('[name]')).toHaveLength(named);
        expect(copy()?.querySelector('[id], [name], [for]')).toBeNull();
        await releaseAt(10, 250);
    });

    it('keeps a checked radio of the source checked through the drag and the drop, and draws it so', async () => {
        makeProbed();
        const radio = () => row('lube').querySelector<HTMLInputElement>('[type="radio"]')!;
        radio().checked = true;
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        expect(copy()?.querySelector<HTMLInputElement>('[type="radio"]')?.checked).toBe(true);
        expect(radio().checked).toBe(true);
        await releaseAt(10, 250);
        expect(order()).toEqual(['frame', 'wheels', 'brakes', 'lube', 'ride']);
        expect(radio().checked).toBe(true);
    });

    it('is as tall as the row it pictures', async () => {
        make();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        expect(copy()?.style.height).toBe('40px');
        expect(copy()?.textContent).toContain('Lube chain');
    });

    it('follows a scroll under a resting pointer', async () => {
        make();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        expect(copy()?.style.top).toBe('130px');
        scrolled = 50;
        await act(() => {
            window.dispatchEvent(new Event('scroll'));
        });
        expect(copy()?.style.top).toBe('180px');
        await releaseAt(10, 250);
    });
});

describe('SortableList by pointer: what it says while the pointer travels', () => {
    // Faked once the list is mounted, for the rest a pointer takes on a place.
    const fake = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    afterEach(() => vi.useRealTimers());
    const rest = (ms: number) =>
        act(() => {
            vi.advanceTimersByTime(ms);
        });
    const PICKED = 'Lube chain picked up, position 3 of 5.';

    it('says a target once the pointer has rested on it for 300 ms, and not on the way', async () => {
        make();
        fake();
        await pressAt(handle('Lube chain'), 10, 200);
        // The first dragging move is already past a neighbour: the pick-up is still said.
        await moveTo(10, 250);
        expect(liveText()).toBe(PICKED);
        await rest(299);
        expect(liveText()).toBe(PICKED);
        await moveTo(10, 290);
        await rest(299);
        expect(liveText()).toBe(PICKED);
        await rest(1);
        expect(liveText()).toBe('Position 5 of 5.');
    });

    it('says the drop at once, and no target after it', async () => {
        make();
        fake();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        await releaseAt(10, 250);
        expect(liveText()).toBe('Lube chain dropped at position 4 of 5.');
        await rest(400);
        expect(liveText()).toBe('Lube chain dropped at position 4 of 5.');
    });

    it('says a cancel at once, and no target after it', async () => {
        make();
        fake();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        await act(() => {
            window.dispatchEvent(pointer('pointercancel', 10, 250));
        });
        expect(liveText()).toBe('Cancelled. Lube chain is back at position 3 of 5.');
        await rest(400);
        expect(liveText()).toBe('Cancelled. Lube chain is back at position 3 of 5.');
    });

    it('leaves no timer behind when it unmounts mid-drag', async () => {
        const view = make();
        fake();
        await pressAt(handle('Lube chain'), 10, 200);
        await moveTo(10, 250);
        const pending = vi.getTimerCount();
        view.unmount();
        // The place it would have said goes with it; what is left is not the list's.
        expect(vi.getTimerCount()).toBe(pending - 1);
    });

    it('says every step of a keyboard carry at once, as before', async () => {
        make();
        fake();
        const key = (k: string) =>
            act(() => {
                document.activeElement!.dispatchEvent(
                    new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }),
                );
            });
        act(() => handle('Lube chain').focus());
        await key(' ');
        await key('ArrowDown');
        expect(liveText()).toBe('Position 4 of 5.');
        await key(' ');
    });
});

describe('SortableList by pointer: Escape on a press that is not a drag yet, in a dialog', () => {
    it('keeps the dialog open through the held key, lifts nothing, and a fresh Escape closes it', async () => {
        reordered.length = 0;
        layOut();
        function Shell() {
            const [shown, setShown] = useState(true);
            useLayoutEffect(() => {
                seen.open = shown;
            });
            return (
                <Dialog
                    open={shown}
                    onOpenChange={setShown}
                    title="Checklist"
                    description="Put the steps in order."
                >
                    <Host />
                </Dialog>
            );
        }
        render(<Shell />);
        const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
        await settle();
        const escape = (repeat = false) =>
            act(() => {
                (document.activeElement ?? document.body).dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'Escape',
                        repeat,
                        bubbles: true,
                        cancelable: true,
                    }),
                );
            });
        await pressAt(handle('Lube chain'), 10, 200);
        await escape();
        await settle();
        expect(seen.open).toBe(true);
        expect(liveText()).toBe('');
        await escape(true);
        await escape(true);
        await settle();
        expect(seen.open).toBe(true);
        // The release and its click: the press ended, so nothing is picked up.
        await act(() => {
            window.dispatchEvent(pointer('pointerup', 10, 200));
            handle('Lube chain').click();
        });
        expect(handle('Lube chain').getAttribute('aria-pressed')).toBe('false');
        expect(liveText()).toBe('');
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
        await settle();
        await escape();
        await settle();
        expect(seen.open).toBe(false);
    });
});

describe('SortableList without the pointer', () => {
    it('draws what it drew before the pointer drag, but for the handle', () => {
        const { container } = render(<SortableList items={CHECKLIST} label="Repair checklist" />);
        const html = container.innerHTML.replace(/«[^»]*»|_r_\w+_|:r\w+:/g, 'ID');
        expect(html).toMatchInlineSnapshot(
            `"<div data-slot="sortable-list"><ul aria-label="Repair checklist" class="grid grid-cols-[minmax(0,1fr)]"><li data-slot="sortable-list-item" data-item="job" class="relative flex min-h-10 items-center gap-2 rounded-lg py-1 ps-1 pe-1.5 text-sm bg-card"><span data-slot="sortable-list-fixed" aria-hidden="true" class="grid h-7 w-6 shrink-0 place-items-center text-muted-foreground"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3.5"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg></span><span class="sr-only">Job, fixed in place</span><div class="flex min-w-0 flex-1 items-center gap-2">Job</div></li><li data-slot="sortable-list-item" data-item="frame" class="relative flex min-h-10 items-center gap-2 rounded-lg py-1 ps-1 pe-1.5 text-sm bg-card shadow-[inset_0_1px_0_var(--border)]"><button type="button" data-slot="sortable-list-handle" aria-label="Reorder Inspect frame, position 2 of 3, hidden" aria-describedby="ID-instructions" aria-pressed="false" class="grid h-7 w-6 shrink-0 cursor-grab touch-manipulation place-items-center rounded-[5px] text-muted-foreground outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="19" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="19" r="1"></circle></svg></button><div class="flex min-w-0 flex-1 items-center gap-2">Inspect frame</div></li><li data-slot="sortable-list-item" data-item="lube" class="relative flex min-h-10 items-center gap-2 rounded-lg py-1 ps-1 pe-1.5 text-sm bg-card shadow-[inset_0_1px_0_var(--border)]"><button type="button" data-slot="sortable-list-handle" aria-label="Reorder Lube chain, position 3 of 3" aria-describedby="ID-instructions" aria-pressed="false" class="grid h-7 w-6 shrink-0 cursor-grab touch-manipulation place-items-center rounded-[5px] text-muted-foreground outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="19" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="19" r="1"></circle></svg></button><div class="flex min-w-0 flex-1 items-center gap-2">Lube chain</div></li></ul><span id="ID-instructions" class="sr-only">Press Space or Enter to pick up. Arrow keys move. Space or Enter drops. Escape cancels.</span><span data-slot="sortable-list-live" role="status" aria-live="polite" aria-atomic="true" class="sr-only"></span></div>"`,
        );
    });
});
