import type { DataTableColumn } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createHash } from 'node:crypto';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { FrameListDetail } from '../frames';
import { DataTable, type DataTableProps } from './DataTable';
import {
    CARD_CURRENT,
    CARD_CURRENT_FLUSH,
    PINNED_CELL_CURRENT_WASH,
    ROW_CURRENT,
    ROW_CURRENT_BAR,
} from './currentRowClasses';
import { CELL_DROP_MARK, ROW_DROP_MARK } from './dataTableDragClasses';

// The current row (`currentKey`, issue #269): the row whose record is open beside the list. It
// takes an opaque `--muted` fill and a 3px `--primary` bar at its start, carries
// `aria-current="true"`, is the tab stop until a row has taken focus, and is brought into view
// when its key changes. The Vue package's `DataTable.current.test.ts` holds the same cases by
// name.

installDomShims();

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.replaceChildren();
});

interface Job {
    id: number;
    parent: number | null;
    bike: string;
    bench: string;
    hours: number;
}

const rows: Job[] = [
    { id: 1048, parent: null, bike: 'Wheel build, Ines', bench: 'Bench 2', hours: 3 },
    { id: 1053, parent: null, bike: 'Brake bleed, Pavel', bench: 'Bench 1', hours: 1 },
    { id: 1061, parent: 1048, bike: 'Spoke tension, Ines', bench: 'Bench 2', hours: 2 },
];

const plain: DataTableColumn[] = [
    { key: 'bike', label: 'Job', sortable: true },
    { key: 'bench', label: 'Bench' },
    { key: 'hours', label: 'Hours', align: 'right' },
];

const cells: DataTableProps<Job>['cells'] = {
    bike: ({ row }) => row.bike,
    bench: ({ row }) => row.bench,
    hours: ({ row }) => String(row.hours),
};

const totals: DataTableProps<Job>['footerCells'] = {
    bike: () => 'Total',
    hours: () => '6',
};

const menu = () => [{ label: 'Close the job', handler: () => undefined }];

function Table(props: Partial<DataTableProps<Job>>) {
    return (
        <DataTable<Job>
            aria-label="Jobs on the bench"
            columns={plain}
            rows={rows}
            rowKey={(row) => row.id}
            sort={null}
            columnMenu={false}
            cells={cells}
            {...props}
        />
    );
}

/** A viewport 375px wide, for the card list (`cardsBelow`). */
function phone(): void {
    vi.stubGlobal('matchMedia', (media: string) => ({
        matches: /max-width/.test(media) || /min-width:\s*(\d+)px/.exec(media)?.[1] === '0',
        media,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
    }));
}

const sha = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);
const classes = (el: Element) => el.className.split(/\s+/);
const rowOf = (key: number) =>
    document.querySelector<HTMLElement>(`[data-testid="data-table-row"][data-row-key="${key}"]`)!;
const currentRows = () => Array.from(document.querySelectorAll('[aria-current]'));
const firstCell = (key: number) => rowOf(key).querySelector<HTMLElement>(':scope > td')!;

/** The configurations a table without `currentKey` is pinned in. */
const PINNED: Record<string, Partial<DataTableProps<Job>>> = {
    plain: { rowHref: (row) => `https://example.test/jobs/${row.id}` },
    activatable: { rowActivatable: true, selectedKeys: [1061] },
    flush: { flush: true, selectedKeys: [1053], rowActions: menu, footerCells: totals },
    tree: { parentKey: (row) => row.parent, openKeys: [1048] },
    virtual: { virtual: true, rowActivatable: true },
    cards: { cardsBelow: 'md', cardTitleColumn: 'bike', rowActivatable: true },
    flushCards: { cardsBelow: 'md', cardTitleColumn: 'bike', flush: true, rowActions: menu },
};

describe('DataTable, a table without currentKey', () => {
    // Fails if: a table given no `currentKey` draws anything other than it drew before the
    // current row arrived, in the browser or on a server. The figures are the hashes of main's
    // output.
    it('draws the same markup as before the current row arrived', () => {
        const drawn: Record<string, string> = {};
        for (const [name, extra] of Object.entries(PINNED)) {
            if (name.endsWith('ards')) phone();
            const { container, unmount } = render(<Table {...extra} />);
            drawn[name] = sha(container.innerHTML);
            drawn[`${name} server`] = sha(renderToString(<Table {...extra} />));
            unmount();
            vi.unstubAllGlobals();
            vi.stubGlobal('ResizeObserver', Observer);
            vi.stubGlobal('IntersectionObserver', Observer);
        }
        expect(drawn).toMatchInlineSnapshot(`
          {
            "activatable": "a5f64e9401199e05",
            "activatable server": "5f72daddf9790548",
            "cards": "10b6a47a683df77f",
            "cards server": "70b219607e90e963",
            "flush": "00cf6b9517cd316b",
            "flush server": "0eb4b4857b684519",
            "flushCards": "4cbd89a4652fbd2f",
            "flushCards server": "0272190907c0d64f",
            "plain": "35ab11a09709e586",
            "plain server": "35ab11a09709e586",
            "tree": "7df6da0308b6ea32",
            "tree server": "867a642f9253efdc",
            "virtual": "b8c0a093bf13041e",
            "virtual server": "a20131fea33158d4",
          }
        `);
    });
});

/** jsdom draws no layout and has no `scrollIntoView`: a stand-in for each case, taken away after. */
function stubScroll(impl: (this: Element, options?: ScrollIntoViewOptions) => void = () => {}) {
    const into = vi.fn(impl);
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
        value: into,
        configurable: true,
        writable: true,
    });
    return into;
}
afterEach(() => {
    delete (HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView;
});

const FILL = ROW_CURRENT.split(' ');
const BAR = ROW_CURRENT_BAR.split(' ');
const has = (el: Element, list: string[]) => list.every((c) => classes(el).includes(c));
const lacks = (el: Element, list: string[]) => list.every((c) => !classes(el).includes(c));
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

function rightClick(on: Element): void {
    act(() => {
        on.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
        on.dispatchEvent(
            new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }),
        );
    });
}

function drag(el: Element, type: string): void {
    const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(event, 'dataTransfer', {
        value: {
            types: [],
            dropEffect: 'move',
            effectAllowed: 'all',
            items: [],
            files: [],
            getData: () => '',
            setData: () => {},
            clearData: () => {},
            setDragImage: () => {},
        },
    });
    act(() => {
        el.dispatchEvent(event);
    });
}

describe('DataTable, the current row (1, the API)', () => {
    // Fails if: `currentKey` marks no row, a row it does not name, or keeps a mark when it moves.
    it('1-1, 1-2: marks the one row whose key it names, and moves with the key', () => {
        const { rerender } = render(<Table currentKey={1053} />);
        expect(currentRows()).toEqual([rowOf(1053)]);
        rerender(<Table currentKey={1048} />);
        expect(currentRows()).toEqual([rowOf(1048)]);
        rerender(<Table currentKey={null} />);
        expect(currentRows()).toEqual([]);
    });

    // Fails if: the row is not brought into view on mount and when the key changes, by the
    // nearest way, or the scroll moves focus.
    it('1-3: brings the row into view on mount and on a key change, focus untouched', async () => {
        const seen: (string | null)[] = [];
        const into = stubScroll(function (this: Element) {
            seen.push(this.getAttribute('data-row-key'));
        });
        const field = document.body.appendChild(document.createElement('input'));
        field.focus();
        const { rerender } = render(<Table currentKey={1053} rowActivatable />);
        await settle();
        expect(seen).toEqual(['1053']);
        expect(into.mock.calls[0]).toEqual([{ block: 'nearest' }]);
        rerender(<Table currentKey={1061} rowActivatable />);
        await settle();
        expect(seen).toEqual(['1053', '1061']);
        expect(document.activeElement).toBe(field);
    });

    // Fails if: a sort, new rows or a layout change scroll to the current row again.
    it('1-3: scrolls nothing on a sort, a filter or a layout change', async () => {
        const into = stubScroll();
        const { rerender } = render(<Table currentKey={1053} />);
        await settle();
        expect(into).toHaveBeenCalledTimes(1);
        rerender(<Table currentKey={1053} sort={{ column: 'bike', direction: 'desc' }} />);
        rerender(<Table currentKey={1053} rows={[...rows].reverse()} />);
        rerender(<Table currentKey={1053} rows={rows.slice(1)} />);
        rerender(<Table currentKey={1053} rows={rows.slice(1)} flush />);
        await settle();
        expect(into).toHaveBeenCalledTimes(1);
    });

    // Fails if: the current row is not the tab stop before a row has taken focus, or still takes
    // it from the row that held focus last.
    it('1-4: is the tab stop until a row has taken focus', () => {
        const { rerender } = render(<Table currentKey={1053} rowActivatable />);
        expect(rowOf(1053).getAttribute('tabindex')).toBe('0');
        expect(rowOf(1048).getAttribute('tabindex')).toBe('-1');
        act(() => rowOf(1061).focus());
        expect(rowOf(1061).getAttribute('tabindex')).toBe('0');
        rerender(<Table currentKey={1048} rowActivatable />);
        expect(rowOf(1061).getAttribute('tabindex')).toBe('0');
        expect(rowOf(1048).getAttribute('tabindex')).toBe('-1');
    });

    // Fails if: the current row is not a stop `FrameListDetail` can put focus on when a phone's
    // detail closes and no row of the list has held it.
    it("1-4: is where FrameListDetail's way back lands", async () => {
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
            this: HTMLElement,
        ) {
            return this.matches('[data-slot="frame-list-detail"]') ? 500 : 0;
        });
        const frame = (open: boolean) => (
            <FrameListDetail
                listLabel="Repair jobs"
                open={open}
                list={<Table currentKey={1053} rowActivatable />}
                detail={<p>Front brake pads worn</p>}
            />
        );
        const { rerender } = render(frame(true));
        await settle();
        act(() =>
            document.querySelector<HTMLElement>('[data-slot="frame-list-detail-back"]')!.focus(),
        );
        rerender(frame(false));
        await settle();
        expect(document.activeElement).toBe(rowOf(1053));
    });

    // Fails if: the current row of a tree is not its stop, or a plain table's rows take focus.
    it('1-4: is the stop of a tree, and adds no stop to a table without one', () => {
        const { unmount } = render(<Table currentKey={1053} parentKey={(row) => row.parent} />);
        expect(rowOf(1053).getAttribute('tabindex')).toBe('0');
        unmount();
        render(<Table currentKey={1053} />);
        expect(rowOf(1053).hasAttribute('tabindex')).toBe(false);
    });

    // Fails if: a current row that is not drawn marks another, unfolds its parent or its group,
    // or scrolls.
    it('1-5: a row that is not drawn marks nothing, unfolds nothing and scrolls nothing', async () => {
        const into = stubScroll();
        const onOpenKeysChange = vi.fn();
        const { unmount } = render(
            <Table
                currentKey={1061}
                parentKey={(row) => row.parent}
                openKeys={[]}
                onOpenKeysChange={onOpenKeysChange}
            />,
        );
        await settle();
        expect(currentRows()).toEqual([]);
        expect(onOpenKeysChange).not.toHaveBeenCalled();
        expect(rowOf(1048).getAttribute('tabindex')).toBe('0');
        unmount();
        const onCollapsedGroupsChange = vi.fn();
        const { rerender } = render(
            <Table
                currentKey={1053}
                groupKey={(row) => row.bench}
                collapsedGroups={['Bench 1']}
                onCollapsedGroupsChange={onCollapsedGroupsChange}
            />,
        );
        await settle();
        expect(currentRows()).toEqual([]);
        expect(onCollapsedGroupsChange).not.toHaveBeenCalled();
        rerender(
            <Table
                currentKey={1053}
                groupKey={(row) => row.bench}
                rows={rows.slice(0, 1)}
                collapsedGroups={[]}
            />,
        );
        await settle();
        expect(currentRows()).toEqual([]);
        expect(into).not.toHaveBeenCalled();
    });

    // Fails if: the scroll takes the current row of a table nested in a panel for its own.
    it("1-3: scrolls to its own row, never to a nested table's row of the same key", async () => {
        const seen: Element[] = [];
        stubScroll(function (this: Element) {
            seen.push(this);
        });
        const table = (currentKey: number | null) => (
            <Table
                currentKey={currentKey}
                expandedKeys={[1048]}
                expanded={() => <Table currentKey={1053} />}
            />
        );
        const { rerender } = render(table(null));
        await settle();
        seen.length = 0;
        rerender(table(1053));
        await settle();
        const [nested, own] = currentRows();
        expect(nested!.closest('[data-slot="data-table-panel"]')).not.toBeNull();
        expect(own!.closest('[data-slot="data-table-panel"]')).toBeNull();
        expect(seen).toEqual([own]);
    });

    // Fails if: the totals row takes the current row's mark.
    it('never marks the totals row', () => {
        render(<Table currentKey={1053} flush footerCells={totals} />);
        expect(document.querySelector('tfoot')).not.toBeNull();
        expect(document.querySelector('tfoot [aria-current]')).toBeNull();
        expect(currentRows()).toEqual([rowOf(1053)]);
    });
});

describe('DataTable, the current row (2, the look)', () => {
    // Fails if: the row lacks the opaque fill or the bar, or keeps a wash that would win over it.
    it('2-1: takes the opaque --muted and the bar, and no half wash', () => {
        render(<Table currentKey={1053} selectedKeys={[]} />);
        expect(has(rowOf(1053), FILL)).toBe(true);
        expect(has(rowOf(1053), BAR)).toBe(true);
        expect(classes(rowOf(1053)).filter((c) => c.endsWith('bg-muted/50'))).toEqual([]);
        expect(lacks(rowOf(1048), [...FILL, ...BAR])).toBe(true);
    });

    // Fails if: a cell of the current row changes its ink or anything else.
    it('2-2: leaves every cell as it is on any other row', () => {
        render(<Table currentKey={1053} selectedKeys={[]} rowActions={menu} />);
        const cellsOf = (key: number) =>
            Array.from(rowOf(key).querySelectorAll(':scope > td')).map((td) => td.className);
        expect(cellsOf(1053)).toEqual(cellsOf(1048));
    });

    // Fails if: the bar does not step in under the row's inset focus ring.
    it('2-3: steps the bar 2px in while the row shows its focus ring', () => {
        render(<Table currentKey={1053} rowActivatable />);
        expect(classes(rowOf(1053))).toContain('focus-visible:outline-solid');
        expect(classes(rowOf(1053))).toContain(
            'focus-visible:[&>td:first-child]:after:inset-y-0.5',
        );
        expect(classes(rowOf(1053))).toContain('focus-visible:[&>td:first-child]:after:start-0.5');
    });

    // Fails if: the fill gives way to the chosen, the menu-open or the hover wash, or wins over
    // the drop mark, or the bar leaves with the drop mark.
    it('2-4: holds its fill chosen and with its menu open, and gives the fill to the drop mark', async () => {
        render(
            <Table
                currentKey={1053}
                selectedKeys={[1053]}
                rowActions={menu}
                canDrop={() => true}
            />,
        );
        expect(rowOf(1053).getAttribute('data-state')).toBe('selected');
        expect(has(rowOf(1053), FILL)).toBe(true);
        rightClick(firstCell(1053));
        await settle();
        expect(rowOf(1053).hasAttribute('data-menu-open')).toBe(true);
        expect(has(rowOf(1053), FILL)).toBe(true);
        expect(classes(rowOf(1053)).filter((c) => c.endsWith('bg-muted/50'))).toEqual([]);
        fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
        await settle();
        drag(firstCell(1053), 'dragenter');
        expect(rowOf(1053).hasAttribute('data-drop-target')).toBe(true);
        expect(has(rowOf(1053), ROW_DROP_MARK.split(' '))).toBe(true);
        expect(classes(rowOf(1053))).not.toContain('bg-muted');
        expect(has(rowOf(1053), BAR)).toBe(true);
    });

    // Fails if: a flush table's pinned actions cell stays card-coloured beside the current row,
    // or keeps its current fill under the drop mark.
    it("2-4: gives a flush table's pinned cell the current fill", () => {
        render(<Table currentKey={1053} flush rowActions={menu} canDrop={() => true} />);
        const pinned = () => rowOf(1053).querySelector('[data-actions-cell]')!;
        expect(classes(pinned())).toContain(PINNED_CELL_CURRENT_WASH);
        expect(classes(rowOf(1048).querySelector('[data-actions-cell]')!)).not.toContain(
            PINNED_CELL_CURRENT_WASH,
        );
        drag(firstCell(1053), 'dragenter');
        expect(classes(pinned())).not.toContain(PINNED_CELL_CURRENT_WASH);
    });

    // Fails if: the bar is placed by a physical side, or on a pseudo-element the drop mark uses.
    it('2-5: draws the bar on the first cell, at its logical start', () => {
        expect(ROW_CURRENT_BAR).toContain('[&>td:first-child]:after:start-0');
        expect(ROW_CURRENT_BAR).toContain('[&>td:first-child]:after:border-s-3');
        expect(ROW_CURRENT_BAR).not.toMatch(/left|right|before:|border-l|border-r/);
        expect(CELL_DROP_MARK).toContain('before:');
        expect(CELL_DROP_MARK).not.toContain('after:');
    });

    // Fails if: the bar does not reach a tall row's full height, or the cells of a wrapping
    // current row lose their place at the top.
    it('spans a tall row and keeps a wrapping row at its top', () => {
        render(
            <Table
                currentKey={1053}
                columns={plain.map((column) =>
                    column.key === 'bike' ? { ...column, wrap: true } : column,
                )}
            />,
        );
        expect(ROW_CURRENT_BAR).toContain('[&>td:first-child]:after:inset-y-0');
        for (const td of rowOf(1053).querySelectorAll(':scope > td')) {
            expect(classes(td)).toContain('align-top');
        }
    });
});

describe('DataTable, the current row (3, what it says)', () => {
    // Fails if: the row carries another token, or says anything more than the attribute.
    it('3-1, 3-2: carries aria-current="true" and no other words', () => {
        render(<Table currentKey={1053} rowHref={(row) => `/jobs/${row.id}`} />);
        expect(rowOf(1053).getAttribute('aria-current')).toBe('true');
        expect(rowOf(1053).querySelector('[aria-current]')).toBeNull();
        const names = (el: Element) =>
            ['aria-label', 'aria-labelledby', 'aria-describedby', 'title'].map((name) =>
                el.getAttribute(name),
            );
        expect(names(rowOf(1053))).toEqual(names(rowOf(1048)));
        expect(rowOf(1053).textContent).toBe('Brake bleed, PavelBench 11');
    });
});

describe('DataTable, the current row (4, the cards)', () => {
    // Fails if: a current card lacks the attribute, the fill, the ink or the bar.
    it('4-1: gives the card the row look, with its text in --foreground', () => {
        phone();
        render(<Table currentKey={1053} cardsBelow="md" cardTitleColumn="bike" />);
        const card = rowOf(1053);
        expect(card.tagName).toBe('LI');
        expect(card.getAttribute('aria-current')).toBe('true');
        expect(has(card, CARD_CURRENT.split(' '))).toBe(true);
        expect(classes(card)).not.toContain('text-card-foreground');
        expect(classes(card)).not.toContain('bg-card');
        expect(lacks(rowOf(1048), ['bg-muted', 'text-foreground'])).toBe(true);
    });

    // Fails if: a flush current card keeps the rounded, inset bar, or does not step it in under
    // its inset ring.
    it('4-1: gives a flush card the bar its full height', () => {
        phone();
        render(
            <Table currentKey={1053} cardsBelow="md" cardTitleColumn="bike" flush rowActivatable />,
        );
        const card = rowOf(1053);
        expect(has(card, CARD_CURRENT_FLUSH.split(' '))).toBe(true);
        expect(classes(card)).not.toContain('after:inset-y-3');
        expect(classes(card)).toContain('focus-visible:outline-solid');
        expect(card.getAttribute('tabindex')).toBe('0');
    });
});

describe('DataTable, the current row (5, density, touch and print)', () => {
    // Fails if: the bar takes another width at a density step or the touch size, or is drawn
    // as a background, which a browser leaves off paper.
    it('5-1, 5-2: is 3px everywhere and a border', () => {
        for (const bar of [ROW_CURRENT_BAR, CARD_CURRENT, CARD_CURRENT_FLUSH]) {
            expect(bar).toMatch(/after:border-s-3 /);
            expect(bar).not.toMatch(/after:bg-|after:w-|print:|density|touch/);
        }
    });
});

describe('DataTable, the current row on a server', () => {
    // Fails if: the mark is drawn only once mounted, or the scroll reads the document while
    // rendering.
    it('draws the mark on the server and hydrates without a warning', async () => {
        const table = <Table currentKey={1053} rowActivatable />;
        const html = renderToString(table);
        expect(html).toMatch(
            /<tr[^>]*aria-current="true"[^>]*data-row-key="1053"|<tr[^>]*data-row-key="1053"[^>]*aria-current="true"/,
        );
        const messages: string[] = [];
        vi.spyOn(console, 'warn').mockImplementation((...args) => messages.push(args.join(' ')));
        vi.spyOn(console, 'error').mockImplementation((...args) => messages.push(args.join(' ')));
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        let root: ReturnType<typeof hydrateRoot> | undefined;
        await act(async () => {
            root = hydrateRoot(host, table, {
                onRecoverableError: (error) => messages.push(String(error)),
            });
        });
        expect(messages).toEqual([]);
        expect(host.querySelector('[aria-current="true"]')?.getAttribute('data-row-key')).toBe(
            '1053',
        );
        act(() => root!.unmount());
    });
});
