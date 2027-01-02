import { readDragItems } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, reactive, ref, type Slots } from 'vue';
import { createLinkDoor } from '../../linkDoor';
import { SelectionBar, TileGrid } from '../../index';

type Photo = { id: string; name: string; note: string; shelf: string };
const photos = (count: number): Photo[] =>
    Array.from({ length: count }, (_, index) => ({
        id: `p${index + 1}`,
        name: `Photo ${index + 1}`,
        note: `${index + 1} MB`,
        shelf: index < 4 ? 'Frame' : 'Wheels',
    }));

/** The width the grid is laid out in: 160px tiles and 12px gaps make three columns of 520px. */
let width = 520;
let direction = 'ltr';
const mounted: VueWrapper[] = [];

beforeEach(() => {
    width = 520;
    direction = 'ltr';
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe(): void {}
            unobserve(): void {}
            disconnect(): void {}
        },
    );
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            observe(): void {}
            disconnect(): void {}
        },
    );
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
        const style = real(el, pseudo);
        return new Proxy(style, {
            get: (target, name) => {
                if (name === 'direction') return direction;
                const value = Reflect.get(target, name, target) as unknown;
                return typeof value === 'function'
                    ? (value as (...args: unknown[]) => unknown).bind(target)
                    : value;
            },
        });
    });
});
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

/** The grid as a page holds it, with the selection in the page's state; the props can change. */
async function show(
    given: Record<string, unknown> = {},
    slots: Partial<
        Record<'preview' | 'title' | 'secondary', (props: { row: Photo }) => unknown>
    > = {
        secondary: ({ row }) => row.note,
    },
    plugins: ReturnType<typeof createLinkDoor>[] = [],
) {
    const props = reactive<Record<string, unknown>>({
        rows: photos(8),
        rowKey: (row: Photo) => row.id,
        rowLabel: (row: Photo) => row.name,
        selectedKeys: [],
        ...given,
    });
    const chose = vi.fn();
    const wrapper = mount(
        defineComponent(
            () => () =>
                h(
                    TileGrid as never,
                    {
                        'aria-label': 'Photos',
                        ...props,
                        'onUpdate:selectedKeys': (keys: (string | number)[]) => {
                            chose(keys);
                            props.selectedKeys = keys;
                        },
                    },
                    slots as unknown as Slots,
                ),
        ),
        { attachTo: document.body, global: { plugins } },
    );
    mounted.push(wrapper);
    await nextTick();
    await nextTick();
    return { props, chose, wrapper };
}

const slot = (name: string) => document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const tiles = () => [...document.querySelectorAll<HTMLElement>('[data-slot="tile-grid-tile"]')];
const tile = (n: number) =>
    document.querySelector<HTMLElement>(`[data-tile-key="sp${n}"]`) as HTMLElement;
const box = (n: number) => tile(n).querySelector<HTMLButtonElement>('[role="checkbox"]')!;
const focused = () => document.activeElement?.getAttribute('data-tile-key');
const chosen = () =>
    tiles()
        .filter((el) => el.getAttribute('aria-selected') === 'true')
        .map((el) => el.dataset.tileKey!.slice(1));
/** Dispatches the event and waits for the page; `false` when its default was prevented. */
async function fire(el: Element, event: Event): Promise<boolean> {
    // Vue drops an event from the tick its listener was attached in.
    await new Promise((done) => setTimeout(done, 2));
    const left = el.dispatchEvent(event);
    await nextTick();
    await nextTick();
    return left;
}
const press = (el: Element, init: MouseEventInit = {}) =>
    fire(el, new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
const pointerdown = (el: Element, init: PointerEventInit = {}) =>
    fire(el, new PointerEvent('pointerdown', { bubbles: true, cancelable: true, ...init }));
const key = (name: string, init: KeyboardEventInit = {}) =>
    fire(
        document.activeElement!,
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
    );
async function start(n: number): Promise<void> {
    tile(n).focus();
    await nextTick();
}
const menuItem = () => document.querySelector('[role="menuitem"]');

describe('what is drawn', () => {
    it('is a grid of one-cell rows, named, counted and with one tab stop', async () => {
        await show({ rowCount: 214, currentKey: 'p3' });
        const grid = document.querySelector('[role="grid"]')!;
        expect(grid.getAttribute('aria-label')).toBe('Photos');
        expect(slot('tile-grid')!.hasAttribute('aria-label')).toBe(false);
        expect(grid.getAttribute('aria-rowcount')).toBe('214');
        expect(grid.getAttribute('aria-colcount')).toBe('1');
        expect(grid.getAttribute('aria-multiselectable')).toBe('true');
        const words = tile(2)
            .getAttribute('aria-labelledby')!
            .split(' ')
            .map((id) => document.getElementById(id)!.textContent);
        expect(words).toEqual(['Photo 2', '2 MB']);
        expect(tile(2).getAttribute('aria-rowindex')).toBe('2');
        expect(tile(2).querySelectorAll('[role="gridcell"]')).toHaveLength(1);
        expect(tile(3).getAttribute('aria-current')).toBe('true');
        // The current tile is the way in, and nothing inside a tile is a stop.
        const stops = [...grid.querySelectorAll<HTMLElement>('*')].filter((el) => el.tabIndex >= 0);
        expect(stops).toEqual([tile(3)]);
    });

    it('draws no box without a selection, and no second line without one', async () => {
        await show({ selectedKeys: undefined }, {});
        expect(document.querySelector('[role="checkbox"]')).toBeNull();
        expect(slot('tile-grid-secondary')).toBeNull();
        expect(tile(1).hasAttribute('aria-selected')).toBe(false);
        await start(1);
        expect(await key(' ')).toBe(true);
    });

    it('keeps the text clear of the current bar by the same inset on every tile', async () => {
        await show({ currentKey: 'p1' });
        const text = (n: number) => tile(n).querySelector('[data-slot="tile-grid-foot"] > div')!;
        expect(text(1).className).toContain('ps-1');
        expect(text(2).className).toBe(text(1).className);
    });

    it('gives the current tile one ground in every state, and a chosen one its edge as well', async () => {
        await show({ currentKey: 'p1', selectedKeys: ['p1'] });
        const grounds = tile(1)
            .className.split(' ')
            .filter((name) => name.endsWith('bg-muted'));
        expect(grounds.sort()).toEqual(['bg-muted', 'data-[menu-open]:bg-muted', 'hover:bg-muted']);
        expect(tile(1).className).not.toContain('color-mix');
        expect(tile(1).className).toContain('after:border-primary');
        expect(tile(2).className).toContain('hover:bg-[color-mix');
    });

    it('heads each group with its name and count, as a named row group', async () => {
        await show({
            groupKey: (row: Photo) => row.shelf,
            groupLabel: (shelf: string) => `Shelf ${shelf}`,
        });
        const groups = [...document.querySelectorAll('[role="rowgroup"]')];
        expect(
            groups.map((el) =>
                document.getElementById(el.getAttribute('aria-labelledby')!)!.textContent!.trim(),
            ),
        ).toEqual(['Shelf Frame 4', 'Shelf Wheels 4']);
        expect(groups[1]!.contains(tile(5))).toBe(true);
    });
});

describe('opening', () => {
    it('opens on a press and on Enter, and not on a repeat, a modifier or a control', async () => {
        const onRowActivate = vi.fn();
        await show({ onRowActivate });
        await press(tile(2));
        await start(3);
        await key('Enter');
        await key('Enter', { repeat: true });
        expect(onRowActivate.mock.calls.map(([row]) => (row as Photo).id)).toEqual(['p2', 'p3']);
        await press(tile(4), { altKey: true });
        await press(box(4));
        expect(onRowActivate).toHaveBeenCalledTimes(2);
    });

    it('goes through the link where there is a destination, and leaves Ctrl on it alone', async () => {
        const navigate = vi.fn();
        const onRowActivate = vi.fn();
        const { chose } = await show(
            {
                rowHref: (row: Photo) => (row.id === 'p1' ? '/photos/1' : undefined),
                onRowActivate,
            },
            {},
            [createLinkDoor({ navigate })],
        );
        const link = tile(1).querySelector('a')!;
        await press(tile(1));
        await press(link);
        expect(navigate).toHaveBeenCalledTimes(2);
        expect(navigate.mock.calls[0]![0]).toBe('/photos/1');
        link.addEventListener('click', (event) => event.preventDefault());
        await press(link, { ctrlKey: true });
        expect(chose).not.toHaveBeenCalled();
        expect(onRowActivate).not.toHaveBeenCalled();
    });
});

describe('choosing by pointer', () => {
    it('toggles by the box and by Ctrl or Cmd, and never opens', async () => {
        const onRowActivate = vi.fn();
        await show({ onRowActivate, selectedKeys: ['away'] });
        expect(box(2).getAttribute('aria-label')).toBe('Select Photo 2');
        await press(box(2));
        expect(chosen()).toEqual(['p2']);
        expect(box(2).getAttribute('aria-checked')).toBe('true');
        expect(focused()).toBe('sp2');
        await press(tile(3), { metaKey: true });
        await press(tile(2), { ctrlKey: true });
        expect(chosen()).toEqual(['p3']);
        // The plate around the box counts as the box.
        await press(tile(5).querySelector('[data-slot="tile-grid-plate"]')!);
        expect(chosen()).toEqual(['p3', 'p5']);
        expect(onRowActivate).not.toHaveBeenCalled();
    });

    it('takes the range with Shift from the last tile chosen, or from the stop', async () => {
        await show();
        await pointerdown(tile(3));
        await press(tile(3), { shiftKey: true });
        expect(chosen()).toEqual(['p1', 'p2', 'p3']);
        await press(tile(2), { shiftKey: true });
        expect(chosen()).toEqual(['p1', 'p2']);
        await press(box(6));
        await press(box(8), { shiftKey: true });
        expect(chosen()).toEqual(['p1', 'p2', 'p6', 'p7', 'p8']);
    });

    it('passes over an item that may not be chosen', async () => {
        await show({ selectable: (row: Photo) => row.id !== 'p2' });
        expect(box(2).disabled).toBe(true);
        expect(tile(2).hasAttribute('aria-selected')).toBe(false);
        await pointerdown(tile(3));
        await press(tile(3), { shiftKey: true });
        expect(chosen()).toEqual(['p1', 'p3']);
        await press(tile(2), { ctrlKey: true });
        expect(chosen()).toEqual(['p1', 'p3']);
        await key('a', { ctrlKey: true });
        expect(chosen()).toEqual(['p1', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']);
    });
});

describe('the keys', () => {
    it('follow the drawn columns and stop at the edges', async () => {
        await show();
        await start(1);
        await key('ArrowLeft');
        expect(focused()).toBe('sp1');
        await key('ArrowRight');
        await key('ArrowRight');
        await key('ArrowRight');
        expect(focused()).toBe('sp3');
        await key('ArrowDown');
        expect(focused()).toBe('sp6');
        // The last line is shorter: its last tile takes the focus.
        await key('ArrowDown');
        expect(focused()).toBe('sp8');
        await key('Home');
        expect(focused()).toBe('sp7');
        await key('Home', { ctrlKey: true });
        expect(focused()).toBe('sp1');
        await key('End', { metaKey: true });
        expect(focused()).toBe('sp8');
        width = 340;
        await key('ArrowUp');
        expect(focused()).toBe('sp6');
        expect(tiles().filter((el) => el.tabIndex === 0)).toEqual([tile(6)]);
    });

    it('turn with the reading direction, and cross groups in the column', async () => {
        direction = 'rtl';
        await show({ groupKey: (row: Photo) => row.shelf });
        await start(1);
        await key('ArrowLeft');
        expect(focused()).toBe('sp2');
        await key('ArrowDown');
        expect(focused()).toBe('sp4');
        await key('ArrowDown');
        expect(focused()).toBe('sp5');
    });

    it('choose with Space, with Shift and a move, and with Ctrl+A, and let go with Escape', async () => {
        const { chose } = await show({ selectedKeys: ['away'] });
        await start(2);
        await key(' ');
        await key(' ', { repeat: true });
        expect(chosen()).toEqual(['p2']);
        await key('ArrowRight', { shiftKey: true });
        await key('ArrowDown', { shiftKey: true });
        expect(chosen()).toEqual(['p2', 'p3', 'p4', 'p5', 'p6']);
        await key('ArrowUp', { shiftKey: true });
        expect(chosen()).toEqual(['p2', 'p3']);
        await key('a', { metaKey: true });
        expect(chose.mock.lastCall![0]).toHaveLength(9);
        // Taken: a dialog around the grid stays open. The next one is the dialog's.
        expect(await key('Escape')).toBe(false);
        expect(chose.mock.lastCall![0]).toEqual([]);
        await fire(
            document.activeElement!,
            new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }),
        );
        expect(await key('Escape')).toBe(true);
    });

    it('leave a key with Alt and a key in a control to the page', async () => {
        await show({}, { preview: () => h('input', { 'aria-label': 'Note' }) });
        await start(1);
        expect(await key('ArrowRight', { altKey: true })).toBe(true);
        tile(1).querySelector('input')!.focus();
        expect(await key('ArrowRight')).toBe(true);
    });
});

describe('the focus', () => {
    it('goes to the tile in the place of the one that left, and stays out of it otherwise', async () => {
        const all = photos(4);
        const { props } = await show({ rows: all });
        await start(2);
        props.rows = all.filter((row) => row.id !== 'p2');
        await flushPromises();
        expect(focused()).toBe('sp3');
        (document.activeElement as HTMLElement).blur();
        await new Promise((done) => setTimeout(done));
        props.rows = [];
        await flushPromises();
        expect(document.activeElement).toBe(document.body);
    });

    it('goes to the grid itself when nothing is left', async () => {
        const { props } = await show({ rows: photos(1) });
        await start(1);
        props.rows = [];
        await flushPromises();
        expect(document.activeElement).toBe(slot('tile-grid'));
    });

    it('comes back from a selection bar beside it', async () => {
        const keys = ref<(string | number)[]>(['p2']);
        const holder = ref<HTMLElement | null>(null);
        mounted.push(
            mount(
                defineComponent(() => () => [
                    h(SelectionBar, {
                        count: keys.value.length,
                        returnFocus: holder.value,
                        onClear: () => (keys.value = []),
                    }),
                    h('div', { ref: holder }, [
                        h(TileGrid as never, {
                            rows: photos(4),
                            rowKey: (row: Photo) => row.id,
                            rowLabel: (row: Photo) => row.name,
                            selectedKeys: keys.value,
                        }),
                    ]),
                ]),
                { attachTo: document.body },
            ),
        );
        await flushPromises();
        const clear = document.querySelector<HTMLElement>('[data-testid="selection-bar-clear"]')!;
        clear.focus();
        await press(clear);
        await flushPromises();
        expect(focused()).toBe('sp1');
    });
});

describe('the menu', () => {
    const rowActions = (row: Photo) =>
        row.id === 'p4' ? [] : [{ label: 'Rename', handler: () => undefined }];

    it('opens by its button and by the key, and hands the focus back', async () => {
        await show({ rowActions });
        expect(tile(4).querySelector('[data-slot="tile-grid-menu"]')).toBeNull();
        const button = tile(2).querySelector('[data-slot="tile-grid-menu"]')!;
        expect(button.getAttribute('aria-label')).toBe('Actions for Photo 2');
        await press(button);
        await flushPromises();
        expect(menuItem()!.textContent).toContain('Rename');
        expect(tile(2).hasAttribute('data-menu-open')).toBe(true);
        await key('Escape');
        await vi.waitFor(() => expect(focused()).toBe('sp2'));
        expect(menuItem()).toBeNull();

        // A row scrolled out of sight since it took the focus is brought back first (#371).
        const shown = vi.fn();
        tile(2).scrollIntoView = shown;
        await key('F10', { shiftKey: true });
        expect(shown).toHaveBeenCalledWith({ block: 'nearest' });
        await flushPromises();
        expect(menuItem()).not.toBeNull();
        await key('Escape');
        await vi.waitFor(() => expect(focused()).toBe('sp2'));
    });

    it("opens by a right press, and leaves the browser's menu where a tile has none", async () => {
        await show({ rowActions });
        const right = async (n: number) => {
            await pointerdown(tile(n), { button: 2 });
            return fire(
                tile(n),
                new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }),
            );
        };
        expect(await right(4)).toBe(true);
        expect(await right(3)).toBe(false);
        await flushPromises();
        expect(tile(3).hasAttribute('data-menu-open')).toBe(true);
        expect(menuItem()).not.toBeNull();
    });

    const rightPress = async (on: Element, init: MouseEventInit = {}) => {
        await pointerdown(on, { button: 2 });
        return fire(
            on,
            new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, ...init }),
        );
    };

    it("opens from the tile's link only with rowLinkMenu, and not with Shift", async () => {
        const { props } = await show({
            rowActions,
            rowHref: (row: Photo) => `/photos/${row.id}`,
        });
        const title = () => tile(2).querySelector('a')!;
        expect(await rightPress(title())).toBe(true);
        props.rowLinkMenu = true;
        await nextTick();
        expect(await rightPress(title(), { shiftKey: true })).toBe(true);
        expect(await rightPress(title())).toBe(false);
        await flushPromises();
        expect(menuItem()).not.toBeNull();
    });

    // Fails if: an opening is said late, twice or not at all, or the change it makes shuts the menu.
    it('says that it opened before it takes the focus, and lets the caller choose the tile', async () => {
        const said: string[] = [];
        const { props } = await show({ selectedKeys: ['p1'] });
        props.rowActions = () => [
            {
                label: `Delete ${(props.selectedKeys as string[]).join(' ')}`,
                handler: () => undefined,
            },
        ];
        props.onRowMenuOpenChange = (row: Photo, open: boolean) => {
            const inMenu = document.activeElement?.closest('[role="menu"]') != null;
            said.push(`${row.id} ${open} ${inMenu}`);
            if (open) props.selectedKeys = [row.id];
        };
        await nextTick();
        await rightPress(tile(3));
        expect(said).toEqual(['p3 true false']);
        await flushPromises();
        expect(menuItem()!.textContent).toContain('Delete p3');
        await rightPress(tile(2));
        await flushPromises();
        await vi.waitFor(() => expect(menuItem()!.textContent).toContain('Delete p2'));
        await key('Escape');
        await vi.waitFor(() => expect(focused()).toBe('sp2'));
        await key('ContextMenu');
        expect(said.map((each) => each.replace(/ \w+$/, ''))).toEqual([
            'p3 true',
            'p3 false',
            'p2 true',
            'p2 false',
            'p2 true',
        ]);
    });

    it('keeps the selection when Escape closes it', async () => {
        await show({ rowActions, selectedKeys: ['p1'] });
        await start(1);
        await key('ContextMenu');
        await flushPromises();
        expect(menuItem()).not.toBeNull();
        await key('Escape');
        expect(chosen()).toEqual(['p1']);
    });
});

describe('dragging', () => {
    function transfer() {
        const data = new Map<string, string>();
        return {
            effectAllowed: 'none',
            dropEffect: 'none',
            get types() {
                return [...data.keys()];
            },
            setData: (type: string, value: string) => void data.set(type, value),
            getData: (type: string) => data.get(type) ?? '',
            clearData: () => data.clear(),
            setDragImage: vi.fn(),
            files: [],
            items: [],
        };
    }
    async function drag(name: string, el: Element, data: object): Promise<DragEvent> {
        const event = new Event(name, { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'dataTransfer', { value: data });
        await fire(el, event);
        return event as DragEvent;
    }

    it('carries the selection from a chosen tile and its own tile from another', async () => {
        await show({ rowDraggable: true, dragId: 'photos', selectedKeys: ['p1', 'p3', 'away'] });
        const event = await drag('dragstart', tile(3), transfer());
        expect(readDragItems(event)).toMatchObject({
            source: 'photos',
            items: [{ id: 'p1' }, { id: 'p3' }, { id: 'away' }],
        });
        expect(slot('tile-grid-drag-preview')!.textContent).toBe('3Items: 3');
        expect(tile(1).className).toContain('opacity-40');
        await drag('dragend', tile(3), transfer());
        expect(tile(1).className).not.toContain('opacity-40');
        expect(readDragItems(await drag('dragstart', tile(2), transfer()))?.items).toEqual([
            expect.objectContaining({ id: 'p2' }),
        ]);
    });

    it('says which keys a drag carries, once its payload is written', async () => {
        const said: unknown[] = [];
        await show({
            rowDraggable: true,
            selectedKeys: ['p1', 'p3'],
            onRowDragStart: ({ keys, event }: { keys: unknown[]; event: DragEvent }) =>
                said.push([keys, readDragItems(event)?.items.length]),
        });
        await drag('dragstart', tile(3), transfer());
        await drag('dragend', tile(3), transfer());
        await drag('dragstart', tile(2), transfer());
        expect(said).toEqual([
            [['p1', 'p3'], 2],
            [['p2'], 1],
        ]);
    });

    it("drops after the caller's own handler, and not when that one prevented it", async () => {
        const order: string[] = [];
        let stop = false;
        await show({
            canDrop: () => true,
            onDrop: (event: Event) => {
                order.push('caller');
                if (stop) event.preventDefault();
            },
            onRowDrop: () => order.push('grid'),
        });
        const data = transfer();
        await drag('dragover', tile(1), data);
        await drag('drop', tile(1), data);
        expect(order).toEqual(['caller', 'grid']);
        stop = true;
        await drag('dragover', tile(1), data);
        await drag('drop', tile(1), data);
        expect(order).toEqual(['caller', 'grid', 'caller']);
    });

    it('starts nothing after a touch', async () => {
        await show({ rowDraggable: true });
        await pointerdown(tile(1), { pointerType: 'touch' });
        expect((await drag('dragstart', tile(1), transfer())).defaultPrevented).toBe(true);
    });

    it('marks the tile that takes the drag, and drops on that one alone', async () => {
        const onRowDrop = vi.fn();
        await show({ canDrop: (row: Photo) => row.id === 'p1', onRowDrop });
        const data = transfer();
        expect((await drag('dragover', tile(1), data)).defaultPrevented).toBe(true);
        expect(tile(1).hasAttribute('data-drop')).toBe(true);
        expect((await drag('dragover', tile(2), data)).defaultPrevented).toBe(false);
        expect(tile(1).hasAttribute('data-drop')).toBe(false);
        await drag('drop', tile(2), data);
        expect(onRowDrop).not.toHaveBeenCalled();
        await drag('dragover', tile(1), data);
        await drag('drop', tile(1), data);
        expect(onRowDrop).toHaveBeenCalledWith(expect.objectContaining({ key: 'p1' }));
        expect(tile(1).hasAttribute('data-drop')).toBe(false);
    });
});

describe('the states', () => {
    it('draws shapes while the first page loads, and says so', async () => {
        await show({ rows: [], loading: true });
        expect(document.querySelectorAll('[data-slot="tile-grid-shape"]')).toHaveLength(12);
        expect(slot('tile-grid-shapes')!.getAttribute('aria-hidden')).toBe('true');
        expect(slot('tile-grid-status')!.textContent).toBe('Loading data…');
        expect(document.querySelector('[role="grid"]')).toBeNull();
    });

    it('keeps the tiles while it loads again or loads more', async () => {
        const { props } = await show({ loading: true });
        expect(document.querySelector('[role="grid"]')!.getAttribute('aria-busy')).toBe('true');
        expect(slot('tile-grid-shapes')).toBeNull();
        props.loading = false;
        props.loadingMore = true;
        await nextTick();
        expect(slot('tile-grid-shapes')!.className).toContain('auto-rows-[0px]');
        expect(slot('tile-grid-more')!.textContent).toBe('Loading data…');
    });

    it('says what is empty and what failed, with a way to try again', async () => {
        const onRetry = vi.fn();
        const again = () =>
            [...document.querySelectorAll('button')].find((el) =>
                el.textContent!.includes('Try again'),
            );
        const { props } = await show({ rows: [], emptyText: 'No photos yet.' });
        expect(slot('empty-state')!.textContent).toContain('No photos yet.');
        Object.assign(props, { error: 'The photos did not load.', onRetry });
        await nextTick();
        expect(document.querySelector('[role="alert"]')!.textContent).toContain(
            'The photos did not load.',
        );
        await press(again()!);
        Object.assign(props, { rows: photos(8), error: 'The rest did not load.' });
        await nextTick();
        expect(tiles()).toHaveLength(8);
        expect(slot('tile-grid-error')!.textContent).toContain('The rest did not load.');
        await press(again()!);
        expect(onRetry).toHaveBeenCalledTimes(2);
        delete props.onRetry;
        props.error = 'The rest did not load again.';
        await nextTick();
        expect(again()).toBeUndefined();
    });
});

describe('a long list', () => {
    /** Tiles 170px tall and headings 32px, in a box 400px tall. */
    function layOut() {
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => 400);
        vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => 170);
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
            this: Element,
        ) {
            const name = this.getAttribute('data-slot');
            const height = name === 'tile-grid-tile' ? 170 : name === 'tile-grid-heading' ? 32 : 0;
            const top = name === 'tile-grid-tiles' ? -slot('tile-grid-box')!.scrollTop : 0;
            return { top, height, bottom: top + height, left: 0, right: 0, width: 0 } as DOMRect;
        });
    }
    const scrollTo = async (top: number) => {
        slot('tile-grid-box')!.scrollTop = top;
        await fire(slot('tile-grid-box')!, new Event('scroll'));
    };
    const drawn = () => tiles().map((el) => Number(el.getAttribute('aria-rowindex')));

    it('draws the first thirty before anything is measured', async () => {
        await show({ rows: photos(200), virtual: true });
        expect(tiles()).toHaveLength(30);
    });

    it('draws the lines in view, keeps the stop, and moves on to a tile that is not drawn', async () => {
        layOut();
        await show({ rows: photos(300), virtual: true, groupKey: (row: Photo) => row.shelf });
        expect(drawn().length).toBeLessThan(25);
        await start(1);
        await scrollTo(9000);
        // The stop's line, and then the lines in view.
        expect(drawn().slice(0, 3)).toEqual([1, 2, 3]);
        expect(drawn()[3]).toBeGreaterThan(100);
        expect(focused()).toBe('sp1');
        // The heading of a drawn tile is drawn with it.
        expect(document.querySelectorAll('[role="rowgroup"]')).toHaveLength(2);
        await key('End', { ctrlKey: true });
        expect(focused()).toBe('sp300');
        expect(slot('tile-grid-box')!.scrollTop).toBeGreaterThan(16000);
        await key('PageUp');
        expect(focused()).toBe('sp294');
    });

    it('asks for more once near the end, and again for a longer list', async () => {
        layOut();
        const onEndReached = vi.fn();
        const { props } = await show({ rows: photos(60), virtual: true, onEndReached });
        expect(onEndReached).not.toHaveBeenCalled();
        await scrollTo(3300);
        await scrollTo(3400);
        expect(onEndReached).toHaveBeenCalledTimes(1);
        props.rows = photos(63);
        await flushPromises();
        expect(onEndReached).toHaveBeenCalledTimes(2);
        props.rows = photos(120);
        await flushPromises();
        expect(onEndReached).toHaveBeenCalledTimes(2);
    });

    it('asks for nothing while there is an error', async () => {
        layOut();
        const onEndReached = vi.fn();
        const { props } = await show({
            rows: photos(60),
            virtual: true,
            error: 'No answer',
            onEndReached,
        });
        await scrollTo(3400);
        await scrollTo(0);
        await scrollTo(3400);
        expect(onEndReached).not.toHaveBeenCalled();
        props.error = undefined;
        await flushPromises();
        expect(onEndReached).toHaveBeenCalledTimes(1);
    });

    it('brings the current tile into view without the focus', async () => {
        layOut();
        const { props } = await show({ rows: photos(300), virtual: true, currentKey: 'p1' });
        expect(slot('tile-grid-box')!.scrollTop).toBe(0);
        props.currentKey = 'p150';
        await flushPromises();
        expect(drawn()).toContain(150);
        expect(document.activeElement).toBe(document.body);
    });
});

describe('a cut title', () => {
    it('is whole in a tooltip', async () => {
        await show();
        Object.defineProperty(slot('tile-grid-title')!, 'scrollWidth', { value: 900 });
        await start(1);
        tile(1).blur();
        await start(1);
        await vi.waitFor(() =>
            expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('Photo 1'),
        );
    });
});
