import { readDragItems } from '@noix-dev/brix-core';
import {
    act,
    cleanup,
    createEvent,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { useState, type ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { SelectionBar } from '../selection-bar';
import { TileGrid } from './index';

installDomShims();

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
beforeEach(() => {
    width = 520;
    direction = 'ltr';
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
    cleanup();
    vi.restoreAllMocks();
});

type Props = Partial<ComponentProps<typeof TileGrid<Photo>>>;
/** The grid as a page holds it, with the selection in the page's state. */
function Page({ rows = photos(8), onSelectedKeysChange, selectedKeys = [], ...props }: Props) {
    const [chosen, setChosen] = useState(selectedKeys);
    return (
        <TileGrid
            aria-label="Photos"
            rows={rows}
            rowKey={(row) => row.id}
            rowLabel={(row) => row.name}
            tileSecondary={(row) => row.note}
            selectedKeys={chosen}
            onSelectedKeysChange={(keys) => {
                setChosen(keys);
                onSelectedKeysChange?.(keys);
            }}
            {...props}
        />
    );
}

const tiles = () => [...document.querySelectorAll<HTMLElement>('[data-slot="tile-grid-tile"]')];
const tile = (n: number) =>
    document.querySelector<HTMLElement>(`[data-tile-key="sp${n}"]`) as HTMLElement;
const focused = () => document.activeElement?.getAttribute('data-tile-key');
const chosen = () =>
    tiles()
        .filter((el) => el.getAttribute('aria-selected') === 'true')
        .map((el) => el.dataset.tileKey!.slice(1));
const key = (name: string, options: object = {}) =>
    fireEvent.keyDown(document.activeElement!, { key: name, ...options });
const start = (n: number) => act(() => tile(n).focus());

describe('what is drawn', () => {
    it('is a grid of one-cell rows, named, counted and with one tab stop', () => {
        render(<Page rowCount={214} currentKey="p3" />);
        const grid = screen.getByRole('grid', { name: 'Photos' });
        expect(grid.getAttribute('aria-rowcount')).toBe('214');
        expect(grid.getAttribute('aria-colcount')).toBe('1');
        expect(grid.getAttribute('aria-multiselectable')).toBe('true');
        const row = screen.getByRole('row', { name: 'Photo 2 2 MB' });
        expect(row.getAttribute('aria-rowindex')).toBe('2');
        expect(row.querySelectorAll('[role="gridcell"]')).toHaveLength(1);
        expect(tile(3).getAttribute('aria-current')).toBe('true');
        // The current tile is the way in, and nothing inside a tile is a stop.
        const stops = [...grid.querySelectorAll<HTMLElement>('*')].filter((el) => el.tabIndex >= 0);
        expect(stops).toEqual([tile(3)]);
    });

    it('draws no box without a selection, and no second line without one', () => {
        render(<Page selectedKeys={undefined} tileSecondary={undefined} />);
        cleanup();
        render(<TileGrid rows={photos(2)} rowKey={(row) => row.id} rowLabel={(row) => row.name} />);
        expect(document.querySelector('[role="checkbox"]')).toBeNull();
        expect(document.querySelector('[data-slot="tile-grid-secondary"]')).toBeNull();
        expect(tile(1).hasAttribute('aria-selected')).toBe(false);
        start(1);
        expect(key(' ')).toBe(true);
    });

    it('keeps the text clear of the current bar by the same inset on every tile', () => {
        render(<Page currentKey="p1" />);
        const text = (n: number) => tile(n).querySelector('[data-slot="tile-grid-foot"] > div')!;
        expect(text(1).className).toContain('ps-1');
        expect(text(2).className).toBe(text(1).className);
    });

    it('gives the current tile one ground in every state, and a chosen one its edge as well', () => {
        render(<Page currentKey="p1" selectedKeys={['p1']} />);
        const grounds = tile(1)
            .className.split(' ')
            .filter((name) => name.endsWith('bg-muted'));
        expect(grounds.sort()).toEqual(['bg-muted', 'data-[menu-open]:bg-muted', 'hover:bg-muted']);
        expect(tile(1).className).not.toContain('color-mix');
        expect(tile(1).className).toContain('after:border-primary');
        expect(tile(2).className).toContain('hover:bg-[color-mix');
    });

    it('heads each group with its name and count, as a named row group', () => {
        render(
            <Page groupKey={(row) => row.shelf} groupLabel={(shelf) => `Shelf ${String(shelf)}`} />,
        );
        expect(screen.getByRole('rowgroup', { name: 'Shelf Frame 4' })).toBeTruthy();
        expect(
            screen
                .getByRole('rowgroup', { name: 'Shelf Wheels 4' })
                .contains(screen.getByRole('row', { name: /^Photo 5/ })),
        ).toBe(true);
    });
});

describe('opening', () => {
    it('opens on a press and on Enter, and not on a repeat, a modifier or a control', () => {
        const onRowActivate = vi.fn();
        render(<Page onRowActivate={onRowActivate} />);
        fireEvent.click(tile(2));
        start(3);
        key('Enter');
        key('Enter', { repeat: true });
        expect(onRowActivate.mock.calls.map(([row]) => (row as Photo).id)).toEqual(['p2', 'p3']);
        fireEvent.click(tile(4), { altKey: true });
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select Photo 4' }));
        expect(onRowActivate).toHaveBeenCalledTimes(2);
    });

    it('goes through the link where there is a destination, and leaves Ctrl on it alone', () => {
        const onNavigate = vi.fn((_to: string, event: { preventDefault: () => void }) =>
            event.preventDefault(),
        );
        const onRowActivate = vi.fn();
        const onSelectedKeysChange = vi.fn();
        render(
            <Page
                rowHref={(row) => (row.id === 'p1' ? '/photos/1' : undefined)}
                {...{ onNavigate, onRowActivate, onSelectedKeysChange }}
            />,
        );
        const link = screen.getByRole('link', { name: 'Photo 1' });
        fireEvent.click(tile(1));
        fireEvent.click(link);
        expect(onNavigate).toHaveBeenCalledTimes(2);
        expect(onNavigate.mock.calls[0]![0]).toBe('/photos/1');
        link.addEventListener('click', (event) => event.preventDefault());
        fireEvent.click(link, { ctrlKey: true });
        expect(onSelectedKeysChange).not.toHaveBeenCalled();
        expect(onRowActivate).not.toHaveBeenCalled();
    });
});

describe('choosing by pointer', () => {
    it('toggles by the box and by Ctrl or Cmd, and never opens', () => {
        const onRowActivate = vi.fn();
        render(<Page onRowActivate={onRowActivate} selectedKeys={['away']} />);
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select Photo 2' }));
        expect(chosen()).toEqual(['p2']);
        expect(focused()).toBe('sp2');
        fireEvent.click(tile(3), { metaKey: true });
        fireEvent.click(tile(2), { ctrlKey: true });
        expect(chosen()).toEqual(['p3']);
        // The plate around the box counts as the box.
        fireEvent.click(tile(5).querySelector('[data-slot="tile-grid-plate"]')!);
        expect(chosen()).toEqual(['p3', 'p5']);
        expect(onRowActivate).not.toHaveBeenCalled();
    });

    it("chooses after the caller's own handler, by the box, Ctrl and Shift", () => {
        const order: string[] = [];
        render(
            <Page
                onClick={() => order.push('caller')}
                onSelectedKeysChange={() => order.push('grid')}
            />,
        );
        fireEvent.click(tile(2).querySelector('[role="checkbox"]')!);
        fireEvent.click(tile(3), { ctrlKey: true });
        fireEvent.click(tile(4), { shiftKey: true });
        expect(order).toEqual(['caller', 'grid', 'caller', 'grid', 'caller', 'grid']);
    });

    it('takes the range with Shift from the last tile chosen, or from the stop', () => {
        render(<Page />);
        fireEvent.pointerDown(tile(3));
        fireEvent.click(tile(3), { shiftKey: true });
        expect(chosen()).toEqual(['p1', 'p2', 'p3']);
        fireEvent.click(tile(2), { shiftKey: true });
        expect(chosen()).toEqual(['p1', 'p2']);
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select Photo 6' }));
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select Photo 8' }), {
            shiftKey: true,
        });
        expect(chosen()).toEqual(['p1', 'p2', 'p6', 'p7', 'p8']);
    });

    it('passes over an item that may not be chosen', () => {
        render(<Page selectable={(row) => row.id !== 'p2'} />);
        const box = screen.getByRole('checkbox', { name: 'Select Photo 2' });
        expect((box as HTMLButtonElement).disabled).toBe(true);
        expect(tile(2).hasAttribute('aria-selected')).toBe(false);
        fireEvent.pointerDown(tile(3));
        fireEvent.click(tile(3), { shiftKey: true });
        expect(chosen()).toEqual(['p1', 'p3']);
        fireEvent.click(tile(2), { ctrlKey: true });
        expect(chosen()).toEqual(['p1', 'p3']);
        key('a', { ctrlKey: true });
        expect(chosen()).toEqual(['p1', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']);
    });
});

describe('the keys', () => {
    it('follow the drawn columns and stop at the edges', () => {
        render(<Page />);
        start(1);
        key('ArrowLeft');
        expect(focused()).toBe('sp1');
        key('ArrowRight');
        key('ArrowRight');
        key('ArrowRight');
        expect(focused()).toBe('sp3');
        key('ArrowDown');
        expect(focused()).toBe('sp6');
        // The last line is shorter: its last tile takes the focus.
        key('ArrowDown');
        expect(focused()).toBe('sp8');
        key('Home');
        expect(focused()).toBe('sp7');
        key('Home', { ctrlKey: true });
        expect(focused()).toBe('sp1');
        key('End', { metaKey: true });
        expect(focused()).toBe('sp8');
        width = 340;
        key('ArrowUp');
        expect(focused()).toBe('sp6');
        expect(tiles().filter((el) => el.tabIndex === 0)).toEqual([tile(6)]);
    });

    it('turn with the reading direction, and cross groups in the column', () => {
        direction = 'rtl';
        render(<Page groupKey={(row) => row.shelf} />);
        start(1);
        key('ArrowLeft');
        expect(focused()).toBe('sp2');
        key('ArrowDown');
        expect(focused()).toBe('sp4');
        key('ArrowDown');
        expect(focused()).toBe('sp5');
    });

    it('choose with Space, with Shift and a move, and with Ctrl+A, and let go with Escape', () => {
        const onSelectedKeysChange = vi.fn();
        render(<Page onSelectedKeysChange={onSelectedKeysChange} selectedKeys={['away']} />);
        start(2);
        key(' ');
        key(' ', { repeat: true });
        expect(chosen()).toEqual(['p2']);
        key('ArrowRight', { shiftKey: true });
        key('ArrowDown', { shiftKey: true });
        expect(chosen()).toEqual(['p2', 'p3', 'p4', 'p5', 'p6']);
        key('ArrowUp', { shiftKey: true });
        expect(chosen()).toEqual(['p2', 'p3']);
        key('a', { metaKey: true });
        expect(onSelectedKeysChange.mock.lastCall![0]).toHaveLength(9);
        // Taken: a dialog around the grid stays open. The next one is the dialog's.
        expect(key('Escape')).toBe(false);
        expect(onSelectedKeysChange.mock.lastCall![0]).toEqual([]);
        fireEvent.keyUp(document.activeElement!, { key: 'Escape' });
        expect(key('Escape')).toBe(true);
    });

    it('leave a key with Alt and a key in a control to the page', () => {
        render(<Page renderPreview={() => <input aria-label="Note" />} />);
        start(1);
        expect(key('ArrowRight', { altKey: true })).toBe(true);
        const field = screen.getAllByLabelText('Note')[0]!;
        act(() => field.focus());
        expect(fireEvent.keyDown(field, { key: 'ArrowRight' })).toBe(true);
    });
});

describe('the focus', () => {
    it('goes to the tile in the place of the one that left, and stays out of it otherwise', async () => {
        const all = photos(4);
        const { rerender } = render(<Page rows={all} />);
        start(2);
        rerender(<Page rows={all.filter((row) => row.id !== 'p2')} />);
        expect(focused()).toBe('sp3');
        act(() => (document.activeElement as HTMLElement).blur());
        await act(() => new Promise((done) => setTimeout(done)));
        rerender(<Page rows={[]} />);
        expect(document.activeElement).toBe(document.body);
    });

    it('goes to the grid itself when nothing is left', () => {
        const { rerender, container } = render(<Page rows={photos(1)} />);
        start(1);
        rerender(<Page rows={[]} />);
        expect(document.activeElement).toBe(container.querySelector('[data-slot="tile-grid"]'));
    });

    it('comes back from a selection bar beside it', () => {
        function Both() {
            const [keys, setKeys] = useState<(string | number)[]>(['p2']);
            const [box, setBox] = useState<HTMLDivElement | null>(null);
            return (
                <>
                    <SelectionBar
                        count={keys.length}
                        onClear={() => setKeys([])}
                        returnFocus={{ current: box }}
                    />
                    <div ref={setBox}>
                        <Page selectedKeys={keys} />
                    </div>
                </>
            );
        }
        render(<Both />);
        const clear = screen.getByRole('button', { name: 'Clear selection' });
        act(() => clear.focus());
        fireEvent.click(clear);
        expect(focused()).toBe('sp1');
    });
});

describe('the menu', () => {
    const rowActions = (row: Photo) =>
        row.id === 'p4' ? [] : [{ label: 'Rename', handler: () => undefined }];

    it('opens by its button and by the key, and hands the focus back', async () => {
        render(<Page rowActions={rowActions} />);
        expect(tile(4).querySelector('[data-slot="tile-grid-menu"]')).toBeNull();
        const button = screen.getByRole('button', { name: 'Actions for Photo 2' });
        fireEvent.pointerDown(button, { button: 0, pointerType: 'mouse' });
        expect(await screen.findByRole('menuitem', { name: 'Rename' })).toBeTruthy();
        expect(tile(2).hasAttribute('data-menu-open')).toBe(true);
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        expect(screen.queryByRole('menuitem')).toBeNull();
        await waitFor(() => expect(focused()).toBe('sp2'));

        // A row scrolled out of sight since it took the focus is brought back first (#371).
        const shown = vi.fn();
        tile(2).scrollIntoView = shown;
        key('F10', { shiftKey: true });
        expect(shown).toHaveBeenCalledWith({ block: 'nearest' });
        expect(await screen.findByRole('menuitem', { name: 'Rename' })).toBeTruthy();
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        await waitFor(() => expect(focused()).toBe('sp2'));
    });

    it("opens by a right press, and leaves the browser's menu where a tile has none", async () => {
        render(<Page rowActions={rowActions} />);
        fireEvent.pointerDown(tile(4), { button: 2 });
        expect(fireEvent.contextMenu(tile(4))).toBe(true);
        expect(fireEvent.contextMenu(tile(3), { clientX: 5, clientY: 5 })).toBe(false);
        expect(await screen.findByRole('menuitem', { name: 'Rename' })).toBeTruthy();
        // With a menu open, the next right press moves to the other tile's menu in one gesture.
        fireEvent.contextMenu(tile(1), { clientX: 5, clientY: 5 });
        await waitFor(() => expect(tile(1).hasAttribute('data-menu-open')).toBe(true));
    });

    it("opens from the tile's link only with rowLinkMenu, and not with Shift", async () => {
        const rowHref = (row: Photo) => `/photos/${row.id}`;
        const { rerender } = render(<Page rowActions={rowActions} rowHref={rowHref} />);
        const title = () => tile(2).querySelector('a')!;
        const at = { clientX: 5, clientY: 5 };
        expect(fireEvent.contextMenu(title(), at)).toBe(true);
        rerender(<Page rowActions={rowActions} rowHref={rowHref} rowLinkMenu />);
        expect(fireEvent.contextMenu(title(), { ...at, shiftKey: true })).toBe(true);
        expect(fireEvent.contextMenu(title(), at)).toBe(false);
        expect(await screen.findByRole('menuitem', { name: 'Rename' })).toBeTruthy();
    });

    // Fails if: an opening is said late, twice or not at all, or the change it makes shuts the menu.
    it('says that it opened before it takes the focus, and lets the caller choose the tile', async () => {
        const said: string[] = [];
        function Chooser() {
            const [keys, setKeys] = useState<(string | number)[]>(['p1']);
            return (
                <TileGrid
                    rows={photos(8)}
                    rowKey={(row) => row.id}
                    rowLabel={(row) => row.name}
                    selectedKeys={keys}
                    onSelectedKeysChange={setKeys}
                    rowActions={() => [
                        { label: `Delete ${keys.join(' ')}`, handler: () => undefined },
                    ]}
                    onRowMenuOpenChange={(row, open) => {
                        const inMenu = document.activeElement?.closest('[role="menu"]') != null;
                        said.push(`${row.id} ${open} ${inMenu}`);
                        if (open) setKeys([row.id]);
                    }}
                />
            );
        }
        render(<Chooser />);
        fireEvent.contextMenu(tile(3), { clientX: 5, clientY: 5 });
        expect(said).toEqual(['p3 true false']);
        expect(await screen.findByRole('menuitem', { name: 'Delete p3' })).toBeTruthy();
        fireEvent.contextMenu(tile(2), { clientX: 5, clientY: 5 });
        expect(await screen.findByRole('menuitem', { name: 'Delete p2' })).toBeTruthy();
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        await waitFor(() => expect(focused()).toBe('sp2'));
        key('ContextMenu');
        expect(said.map((each) => each.replace(/ \w+$/, ''))).toEqual([
            'p3 true',
            'p3 false',
            'p2 true',
            'p2 false',
            'p2 true',
        ]);
    });

    it('keeps the selection when Escape closes it', async () => {
        render(<Page rowActions={rowActions} selectedKeys={['p1']} />);
        start(1);
        key('ContextMenu');
        await screen.findByRole('menuitem', { name: 'Rename' });
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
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
    function drag(
        name: 'dragStart' | 'dragEnter' | 'dragOver' | 'drop',
        el: Element,
        data: object,
    ) {
        const event = createEvent[name](el);
        Object.defineProperty(event, 'dataTransfer', { value: data });
        fireEvent(el, event);
        return event;
    }

    it('carries the selection from a chosen tile and its own tile from another', () => {
        render(<Page rowDraggable dragId="photos" selectedKeys={['p1', 'p3', 'away']} />);
        const data = transfer();
        const event = drag('dragStart', tile(3), data) as DragEvent;
        expect(readDragItems(event)).toMatchObject({
            source: 'photos',
            items: [{ id: 'p1' }, { id: 'p3' }, { id: 'away' }],
        });
        const chip = document.querySelector('[data-slot="tile-grid-drag-preview"]')!;
        expect(chip.textContent).toBe('3Items: 3');
        expect(tile(1).className).toContain('opacity-40');
        fireEvent.dragEnd(tile(3));
        expect(tile(1).className).not.toContain('opacity-40');
        expect(readDragItems(drag('dragStart', tile(2), transfer()) as DragEvent)?.items).toEqual([
            expect.objectContaining({ id: 'p2' }),
        ]);
    });

    it('says which keys a drag carries, once its payload is written', () => {
        const said: unknown[] = [];
        render(
            <Page
                rowDraggable
                selectedKeys={['p1', 'p3']}
                onRowDragStart={({ keys, event }) =>
                    said.push([keys, readDragItems(event)?.items.length])
                }
            />,
        );
        drag('dragStart', tile(3), transfer());
        fireEvent.dragEnd(tile(3));
        drag('dragStart', tile(2), transfer());
        expect(said).toEqual([
            [['p1', 'p3'], 2],
            [['p2'], 1],
        ]);
    });

    it("drops after the caller's own handler, and not when that one prevented it", () => {
        const order: string[] = [];
        let stop = false;
        render(
            <Page
                canDrop={() => true}
                onDrop={(event) => {
                    order.push('caller');
                    if (stop) event.preventDefault();
                }}
                onRowDrop={() => order.push('grid')}
            />,
        );
        const dataTransfer = transfer();
        fireEvent.dragOver(tile(1), { dataTransfer });
        fireEvent.drop(tile(1), { dataTransfer });
        expect(order).toEqual(['caller', 'grid']);
        stop = true;
        fireEvent.dragOver(tile(1), { dataTransfer });
        fireEvent.drop(tile(1), { dataTransfer });
        expect(order).toEqual(['caller', 'grid', 'caller']);
    });

    it('starts nothing after a touch', () => {
        render(<Page rowDraggable />);
        fireEvent.pointerDown(tile(1), { pointerType: 'touch' });
        expect(drag('dragStart', tile(1), transfer()).defaultPrevented).toBe(true);
    });

    it('marks the tile that takes the drag, and drops on that one alone', () => {
        const onRowDrop = vi.fn();
        render(<Page canDrop={(row) => row.id === 'p1'} onRowDrop={onRowDrop} />);
        const data = transfer();
        expect(drag('dragOver', tile(1), data).defaultPrevented).toBe(true);
        expect(tile(1).hasAttribute('data-drop')).toBe(true);
        expect(drag('dragOver', tile(2), data).defaultPrevented).toBe(false);
        expect(tile(1).hasAttribute('data-drop')).toBe(false);
        drag('drop', tile(2), data);
        expect(onRowDrop).not.toHaveBeenCalled();
        drag('dragOver', tile(1), data);
        drag('drop', tile(1), data);
        expect(onRowDrop).toHaveBeenCalledWith(expect.objectContaining({ key: 'p1' }));
        expect(tile(1).hasAttribute('data-drop')).toBe(false);
    });
});

describe('the states', () => {
    const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`);

    it('draws shapes while the first page loads, and says so', () => {
        render(<Page rows={[]} loading />);
        expect(document.querySelectorAll('[data-slot="tile-grid-shape"]')).toHaveLength(12);
        expect(slot('tile-grid-shapes')!.getAttribute('aria-hidden')).toBe('true');
        expect(screen.getByRole('status').textContent).toBe('Loading data…');
        expect(screen.queryByRole('grid')).toBeNull();
    });

    it('keeps the tiles while it loads again or loads more', () => {
        const { rerender } = render(<Page loading />);
        expect(screen.getByRole('grid').getAttribute('aria-busy')).toBe('true');
        expect(slot('tile-grid-shapes')).toBeNull();
        rerender(<Page loadingMore />);
        expect(slot('tile-grid-shapes')!.className).toContain('auto-rows-[0px]');
        expect(slot('tile-grid-more')!.textContent).toBe('Loading data…');
    });

    it('says what is empty and what failed, with a way to try again', () => {
        const onRetry = vi.fn();
        const { rerender } = render(<Page rows={[]} emptyText="No photos yet." />);
        expect(slot('empty-state')!.textContent).toContain('No photos yet.');
        rerender(<Page rows={[]} error="The photos did not load." onRetry={onRetry} />);
        expect(screen.getByRole('alert').textContent).toContain('The photos did not load.');
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        rerender(<Page error="The rest did not load." onRetry={onRetry} />);
        expect(tiles()).toHaveLength(8);
        expect(slot('tile-grid-error')!.textContent).toContain('The rest did not load.');
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        expect(onRetry).toHaveBeenCalledTimes(2);
        rerender(<Page error="The rest did not load." />);
        expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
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
            const slot = this.getAttribute('data-slot');
            const height = slot === 'tile-grid-tile' ? 170 : slot === 'tile-grid-heading' ? 32 : 0;
            const box = document.querySelector('[data-slot="tile-grid-box"]')!;
            const top = slot === 'tile-grid-tiles' ? -box.scrollTop : 0;
            return { top, height, bottom: top + height, left: 0, right: 0, width: 0 } as DOMRect;
        });
    }
    const box = () => document.querySelector<HTMLElement>('[data-slot="tile-grid-box"]')!;
    const scrollTo = (top: number) => {
        box().scrollTop = top;
        fireEvent.scroll(box());
    };
    const drawn = () => tiles().map((el) => Number(el.getAttribute('aria-rowindex')));

    it('draws the first thirty before anything is measured', () => {
        render(<Page rows={photos(200)} virtual />);
        expect(tiles()).toHaveLength(30);
    });

    it('draws the lines in view, keeps the stop, and moves on to a tile that is not drawn', () => {
        layOut();
        render(<Page rows={photos(300)} virtual groupKey={(row) => row.shelf} />);
        expect(drawn().length).toBeLessThan(25);
        start(1);
        scrollTo(9000);
        // The stop's line, and then the lines in view.
        expect(drawn().slice(0, 3)).toEqual([1, 2, 3]);
        expect(drawn()[3]).toBeGreaterThan(100);
        expect(focused()).toBe('sp1');
        // The heading of a drawn tile is drawn with it.
        expect(screen.getAllByRole('rowgroup')).toHaveLength(2);
        key('End', { ctrlKey: true });
        expect(focused()).toBe('sp300');
        expect(box().scrollTop).toBeGreaterThan(16000);
        key('PageUp');
        expect(focused()).toBe('sp294');
    });

    it('asks for more once near the end, and again for a longer list', () => {
        layOut();
        const onEndReached = vi.fn();
        const { rerender } = render(<Page rows={photos(60)} virtual onEndReached={onEndReached} />);
        expect(onEndReached).not.toHaveBeenCalled();
        scrollTo(3300);
        scrollTo(3400);
        expect(onEndReached).toHaveBeenCalledTimes(1);
        rerender(<Page rows={photos(63)} virtual onEndReached={onEndReached} />);
        expect(onEndReached).toHaveBeenCalledTimes(2);
        rerender(<Page rows={photos(120)} virtual onEndReached={onEndReached} />);
        expect(onEndReached).toHaveBeenCalledTimes(2);
    });

    it('asks for nothing while there is an error', () => {
        layOut();
        const onEndReached = vi.fn();
        const page = (error?: string) => (
            <Page rows={photos(60)} virtual error={error} onEndReached={onEndReached} />
        );
        const { rerender } = render(page('No answer'));
        scrollTo(3400);
        scrollTo(0);
        scrollTo(3400);
        expect(onEndReached).not.toHaveBeenCalled();
        rerender(page());
        expect(onEndReached).toHaveBeenCalledTimes(1);
    });

    it('brings the current tile into view without the focus', () => {
        layOut();
        const { rerender } = render(<Page rows={photos(300)} virtual currentKey="p1" />);
        expect(box().scrollTop).toBe(0);
        rerender(<Page rows={photos(300)} virtual currentKey="p150" />);
        expect(drawn()).toContain(150);
        expect(document.activeElement).toBe(document.body);
    });
});

describe('a cut title', () => {
    it('is whole in a tooltip', async () => {
        render(<Page />);
        const title = tile(1).querySelector('[data-slot="tile-grid-title"]')!;
        Object.defineProperty(title, 'scrollWidth', { value: 900 });
        start(1);
        act(() => tile(1).blur());
        start(1);
        expect((await screen.findByRole('tooltip')).textContent).toContain('Photo 1');
    });
});
