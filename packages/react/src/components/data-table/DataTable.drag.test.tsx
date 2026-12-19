import { claimedDrop, DRAG_ITEMS_TYPE, type DataTableColumn } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Breadcrumbs } from '../breadcrumbs';
import { DropArea } from '../drop-area';
import { ROW_FOCUS_RING } from './cardClasses';
import { DataTable, type DataTableProps } from './DataTable';
import {
    CELL_DROP_MARK,
    DRAG_PREVIEW,
    PINNED_CELL_DROP_MARK,
    ROW_DRAGGED,
    ROW_DROP_MARK,
} from './dataTableDragClasses';
import { PINNED_CELL_DROP_WASH } from './pinned';

// Rows as drag sources and drop targets. The Vue package's `DataTable.drag.test.ts` holds the same
// cases by name.

installDomShims();

interface Doc {
    id: string;
    name: string;
    folder: boolean;
}

const columns: DataTableColumn[] = [
    { key: 'name', label: 'Name' },
    { key: 'kind', label: 'Kind' },
];

const docs: Doc[] = [
    { id: 'invoices', name: 'Invoices', folder: true },
    { id: 'photos', name: 'Photos', folder: true },
    { id: 'quote-1042', name: 'Quote 1042.pdf', folder: false },
    { id: 'wheel', name: 'Front wheel.jpg', folder: false },
];

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const cells: DataTableProps<Doc>['cells'] = {
    name: ({ row }) => <span>{row.name}</span>,
    kind: ({ row }) => (
        <span className="text-muted-foreground">{row.folder ? 'Folder' : 'File'}</span>
    ),
};

type Extra = Partial<DataTableProps<Doc>>;

function table(props: Extra = {}) {
    return (
        <DataTable<Doc>
            aria-label="Documents"
            columns={columns}
            rows={docs}
            rowKey={(doc) => doc.id}
            sort={null}
            columnMenu={false}
            cells={cells}
            {...props}
        />
    );
}

function drawDocs(props: Extra = {}) {
    const view = render(table(props));
    return { ...view, rerender: (next: Extra) => view.rerender(table({ ...props, ...next })) };
}

interface Transfer {
    types: string[];
    data: Record<string, string>;
    dropEffect: string;
    effectAllowed: string;
    items: unknown[];
    files: unknown[];
    setData: (type: string, value: string) => void;
    getData: (type: string) => string;
    clearData: ReturnType<typeof vi.fn>;
    setDragImage: ReturnType<typeof vi.fn>;
}

function transfer(types: string[] = []): Transfer {
    const data: Record<string, string> = {};
    const out: Transfer = {
        types: [...types],
        data,
        dropEffect: 'move',
        effectAllowed: 'all',
        items: [],
        files: [],
        setData: (type, value) => {
            data[type] = value;
            if (!out.types.includes(type)) out.types.push(type);
        },
        getData: (type) => data[type] ?? '',
        clearData: vi.fn(() => {
            for (const key of Object.keys(data)) delete data[key];
            out.types = [];
        }),
        setDragImage: vi.fn(),
    };
    return out;
}

function fire(el: Element, type: string, dataTransfer: Transfer | null = transfer()): DragEvent {
    const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
    if (dataTransfer) Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
}

function press(el: Element, pointerType: string): void {
    const event = new Event('pointerdown', { bubbles: true }) as PointerEvent;
    Object.defineProperty(event, 'pointerType', { value: pointerType });
    act(() => {
        el.dispatchEvent(event);
    });
}

const row = (key: string) =>
    document.querySelector<HTMLElement>(`tr[data-testid="data-table-row"][data-row-key="${key}"]`)!;
const cellOf = (key: string) => row(key).querySelector<HTMLElement>('td')!;
const preview = () => document.querySelector<HTMLElement>('[data-slot="data-table-drag-preview"]');
const previewLabel = () =>
    document.querySelector<HTMLElement>('[data-slot="data-table-drag-label"]')!;
const previewCount = () =>
    document.querySelector<HTMLElement>('[data-slot="data-table-drag-count"]')!;
const isFolder = (doc: Doc) => doc.folder;

describe('DataTable drag, the source', () => {
    it('rowDraggable off: no draggable attribute and no preview element', () => {
        drawDocs();
        for (const doc of docs) expect(row(doc.id).hasAttribute('draggable')).toBe(false);
        expect(preview()).toBeNull();
    });

    it('rowDraggable true: every body row is draggable', () => {
        drawDocs({ rowDraggable: true });
        for (const doc of docs) expect(row(doc.id).getAttribute('draggable')).toBe('true');
        expect(preview()!.className).toBe(DRAG_PREVIEW);
    });

    it('a function: only the rows it says yes to', () => {
        drawDocs({ rowDraggable: (doc) => !doc.folder });
        expect(row('invoices').hasAttribute('draggable')).toBe(false);
        expect(row('quote-1042').getAttribute('draggable')).toBe('true');
    });

    it('a mouse drag of an unchosen row writes one item and labels the preview with no count', () => {
        drawDocs({ rowDraggable: true, selectedKeys: ['wheel'] });
        press(row('quote-1042'), 'mouse');
        const data = transfer();
        fire(cellOf('quote-1042'), 'dragstart', data);
        expect(JSON.parse(data.data[DRAG_ITEMS_TYPE]!).items).toEqual([
            { id: 'quote-1042', kind: 'row', label: 'quote-1042' },
        ]);
        expect(data.data['text/plain']).toBe('quote-1042');
        expect(previewLabel().textContent).toBe('quote-1042');
        expect(previewCount().hidden).toBe(true);
        expect(data.setDragImage).toHaveBeenCalledWith(preview(), 8, expect.any(Number));
    });

    it('a drag of a chosen row writes the whole selection in order, a key off the page included', () => {
        const dragItems = vi.fn((keys: (string | number)[]) =>
            keys.map((key) => ({ id: String(key), kind: 'document', label: `Doc ${key}` })),
        );
        drawDocs({
            rowDraggable: true,
            selectedKeys: ['wheel', 'elsewhere', 'quote-1042'],
            dragItems,
            dragId: 'job-1042-documents',
        });
        const data = transfer();
        fire(row('quote-1042'), 'dragstart', data);
        expect(dragItems).toHaveBeenCalledWith(['wheel', 'elsewhere', 'quote-1042']);
        const payload = JSON.parse(data.data[DRAG_ITEMS_TYPE]!);
        expect(payload.source).toBe('job-1042-documents');
        expect(payload.items.map((item: { id: string }) => item.id)).toEqual([
            'wheel',
            'elsewhere',
            'quote-1042',
        ]);
        expect(previewCount().hidden).toBe(false);
        expect(previewCount().textContent).toBe('3');
        expect(previewLabel().textContent).toBe('Items: 3');
    });

    it('only drawn rows fade, and the fade clears on dragend', () => {
        drawDocs({ rowDraggable: true, selectedKeys: ['wheel', 'elsewhere'] });
        fire(row('wheel'), 'dragstart');
        expect(row('wheel').className).toContain(ROW_DRAGGED);
        expect(row('quote-1042').className).not.toContain(ROW_DRAGGED);
        fire(row('wheel'), 'dragend');
        expect(row('wheel').className).not.toContain(ROW_DRAGGED);
    });

    it('the fade clears on a document drop after the row was removed', () => {
        const view = drawDocs({ rowDraggable: true });
        fire(row('wheel'), 'dragstart');
        act(() => view.rerender({ rows: docs.slice(0, 3) }));
        act(() => view.rerender({ rows: docs }));
        // The rows change took every faded key away once, so the fade is already gone.
        expect(row('wheel').className).not.toContain(ROW_DRAGGED);
        fire(row('quote-1042'), 'dragstart');
        fire(document.body, 'drop');
        expect(row('quote-1042').className).not.toContain(ROW_DRAGGED);
    });

    it('the fade clears on rows dropping the keys', () => {
        const view = drawDocs({ rowDraggable: true });
        fire(row('wheel'), 'dragstart');
        act(() => view.rerender({ rows: docs.filter((doc) => doc.id !== 'wheel') }));
        act(() => view.rerender({ rows: docs }));
        expect(row('wheel').className).not.toContain(ROW_DRAGGED);
    });

    it('a drag after a touch press is cancelled; after a mouse or pen press, or none, it writes', () => {
        drawDocs({ rowDraggable: true });
        press(row('wheel'), 'touch');
        const touched = transfer();
        const event = fire(row('wheel'), 'dragstart', touched);
        expect(event.defaultPrevented).toBe(true);
        expect(touched.data[DRAG_ITEMS_TYPE]).toBeUndefined();
        for (const kind of ['mouse', 'pen']) {
            press(row('wheel'), kind);
            const data = transfer();
            expect(fire(row('wheel'), 'dragstart', data).defaultPrevented).toBe(false);
            expect(data.data[DRAG_ITEMS_TYPE]).toBeDefined();
        }
    });

    it('a drag with no press recorded writes', () => {
        drawDocs({ rowDraggable: true });
        const data = transfer();
        fire(row('wheel'), 'dragstart', data);
        expect(data.data[DRAG_ITEMS_TYPE]).toBeDefined();
    });

    it('a row the function refuses cancels its drag', () => {
        drawDocs({ rowDraggable: (doc) => !doc.folder });
        expect(fire(row('invoices'), 'dragstart').defaultPrevented).toBe(true);
    });

    it("a caller's data-testid on the table keeps its rows draggable", () => {
        drawDocs({ rowDraggable: true, ...({ 'data-testid': 'job-documents' } as Extra) });
        const data = transfer();
        fire(row('wheel'), 'dragstart', data);
        expect(data.data[DRAG_ITEMS_TYPE]).toBeDefined();
    });

    it('the preview element is outside the table element', () => {
        drawDocs({ rowDraggable: true });
        expect(preview()!.closest('table')).toBeNull();
        expect(preview()!.getAttribute('aria-hidden')).toBe('true');
    });

    it('server markup with rowDraggable hydrates without a warning', async () => {
        const html = renderToString(table({ rowDraggable: true }));
        expect(html).toContain('draggable="true"');
        expect(html).toContain('data-slot="data-table-drag-preview"');
        const error = vi.spyOn(console, 'error');
        const recoverable = vi.fn();
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const root = await act(async () =>
            hydrateRoot(host, table({ rowDraggable: true }), { onRecoverableError: recoverable }),
        );
        expect(recoverable).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        act(() => root.unmount());
    });

    it("a dragstart from a link inside a cell writes the payload over the link's data", () => {
        drawDocs({
            rowDraggable: true,
            cells: { ...cells, name: ({ row: doc }) => <a href={`#${doc.id}`}>{doc.name}</a> },
        });
        const data = transfer(['text/uri-list']);
        data.data['text/uri-list'] = '#wheel';
        fire(row('wheel').querySelector('a')!, 'dragstart', data);
        expect(data.clearData).toHaveBeenCalled();
        expect(data.data['text/uri-list']).toBeUndefined();
        expect(data.data[DRAG_ITEMS_TYPE]).toBeDefined();
    });

    it('rowDragStart is emitted after the write, with the keys', () => {
        const seen: unknown[] = [];
        drawDocs({
            rowDraggable: true,
            onRowDragStart: (payload) =>
                seen.push([
                    payload.keys,
                    payload.event.dataTransfer!.getData(DRAG_ITEMS_TYPE) !== '',
                ]),
        });
        fire(row('wheel'), 'dragstart');
        expect(seen).toEqual([[['wheel'], true]]);
    });
});

describe('DataTable drag, the target', () => {
    it('without canDrop nothing is prevented', () => {
        drawDocs();
        expect(fire(cellOf('invoices'), 'dragenter').defaultPrevented).toBe(false);
        expect(fire(cellOf('invoices'), 'dragover').defaultPrevented).toBe(false);
        expect(fire(cellOf('invoices'), 'drop').defaultPrevented).toBe(false);
    });

    it('canDrop is asked on enter and on every over, with the row and the native event', () => {
        const canDrop = vi.fn<(doc: Doc, event: DragEvent) => boolean>(() => true);
        drawDocs({ canDrop });
        const entered = fire(cellOf('invoices'), 'dragenter');
        const over = fire(cellOf('invoices'), 'dragover');
        fire(cellOf('invoices'), 'dragover');
        expect(canDrop).toHaveBeenCalledTimes(3);
        expect(canDrop.mock.calls[0]).toEqual([docs[0], entered]);
        expect(canDrop.mock.calls[1]).toEqual([docs[0], over]);
    });

    it('yes: prevented, the mark on that row only, every cell marked, the claim names the row', () => {
        drawDocs({
            canDrop: isFolder,
            dragItems: (keys) =>
                keys.map((key) => ({
                    id: String(key),
                    kind: 'folder',
                    label: key === 'invoices' ? 'Invoices' : String(key),
                })),
        });
        const event = fire(cellOf('invoices'), 'dragenter');
        expect(event.defaultPrevented).toBe(true);
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(true);
        expect(row('invoices').className).toContain(ROW_DROP_MARK);
        expect(row('photos').hasAttribute('data-drop-target')).toBe(false);
        for (const cell of row('invoices').querySelectorAll('td'))
            expect(cell.className).toContain('before:border-dashed');
        expect(cellOf('invoices').className).toContain(CELL_DROP_MARK.split(' ')[1]!);
        expect(claimedDrop(event)).toEqual({ name: 'Invoices' });
    });

    it('no: no mark, and the drop effect is none', () => {
        drawDocs({ canDrop: isFolder });
        const data = transfer();
        const event = fire(cellOf('wheel'), 'dragover', data);
        expect(event.defaultPrevented).toBe(false);
        expect(row('wheel').hasAttribute('data-drop-target')).toBe(false);
        expect(data.dropEffect).toBe('none');
    });

    it('crossing from a cell to the next keeps the mark, and the watchdog clears it at 1000 ms', () => {
        vi.useFakeTimers();
        drawDocs({ canDrop: isFolder });
        const [first, second] = row('invoices').querySelectorAll('td');
        fire(first!, 'dragenter');
        fire(second!, 'dragenter');
        fire(first!, 'dragleave');
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(true);
        act(() => void vi.advanceTimersByTime(999));
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(true);
        act(() => void vi.advanceTimersByTime(1));
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(false);
    });

    it('a drop emits rowDrop with the key and the same event; a drop off a marked row emits nothing', () => {
        const onRowDrop = vi.fn();
        drawDocs({ canDrop: isFolder, onRowDrop });
        fire(cellOf('invoices'), 'dragenter');
        fire(cellOf('invoices'), 'dragover');
        const drop = fire(cellOf('invoices'), 'drop');
        expect(drop.defaultPrevented).toBe(true);
        expect(onRowDrop.mock.calls).toEqual([[{ key: 'invoices', event: drop }]]);
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(false);
        fire(cellOf('wheel'), 'dragover');
        const off = fire(cellOf('wheel'), 'drop');
        expect(off.defaultPrevented).toBe(false);
        expect(onRowDrop).toHaveBeenCalledTimes(1);
    });

    it('a chosen row takes the mark over its selection wash and gets it back after', () => {
        drawDocs({ canDrop: isFolder, selectedKeys: ['invoices'] });
        fire(cellOf('invoices'), 'dragenter');
        expect(row('invoices').className).toContain('data-[state=selected]:bg-primary/10');
        expect(row('invoices').className).not.toContain('data-[state=selected]:bg-muted/50');
        fire(document.body, 'dragend');
        expect(row('invoices').className).toContain('data-[state=selected]:bg-muted/50');
    });

    it('a pinned actions cell carries the drop wash and keeps sticky (no relative) while marked', () => {
        drawDocs({
            canDrop: isFolder,
            flush: true,
            actions: () => <button type="button">Open</button>,
        });
        const actions = () => row('invoices').querySelector<HTMLElement>('[data-actions-cell]')!;
        expect(actions().className).toContain(PINNED_CELL_DROP_WASH);
        fire(cellOf('invoices'), 'dragenter');
        expect(actions().className).toContain(PINNED_CELL_DROP_MARK);
        expect(actions().className).toContain('sticky');
        expect(actions().classList.contains('relative')).toBe(false);
    });

    it('inside a DropArea, a folder row that says yes makes the area stand back and names the row', () => {
        render(
            <DropArea>
                {table({
                    canDrop: isFolder,
                    dragItems: (keys) =>
                        keys.map((key) => ({ id: String(key), kind: 'folder', label: 'Invoices' })),
                })}
            </DropArea>,
        );
        const files = transfer(['Files']);
        fire(cellOf('invoices'), 'dragenter', files);
        fire(cellOf('invoices'), 'dragover', files);
        expect(document.querySelector('[data-slot="drop-area-layer"]')).toBeNull();
        expect(document.querySelector('[data-slot="drop-area-message"]')!.textContent).toContain(
            'Drop to upload into “Invoices”',
        );
    });

    it('the focus ring stays on a stop row while marked', () => {
        drawDocs({ canDrop: isFolder, rowActivatable: true });
        fire(cellOf('invoices'), 'dragenter');
        expect(row('invoices').className).toContain(ROW_FOCUS_RING);
        expect(row('invoices').className).toContain(ROW_DROP_MARK);
    });

    it("runs a consumer's dragover and drop on the root before the table's", () => {
        const order: string[] = [];
        drawDocs({
            canDrop: isFolder,
            onDragOver: (event) => order.push(`dragover ${event.defaultPrevented}`),
            onDrop: (event) => order.push(`drop ${event.defaultPrevented}`),
        });
        fire(cellOf('invoices'), 'dragover');
        const drop = fire(cellOf('invoices'), 'drop');
        // The row was marked by the dragover, so the table did prevent the drop, after the consumer.
        expect(order).toEqual(['dragover false', 'drop false']);
        expect(drop.defaultPrevented).toBe(true);
    });

    it("stands down for a dragover and a drop the consumer's handler on the root prevented", () => {
        const onRowDrop = vi.fn();
        drawDocs({
            canDrop: isFolder,
            onRowDrop,
            onDragOver: (event) => event.preventDefault(),
            onDrop: (event) => event.preventDefault(),
        });
        // The innermost target wins, and a consumer's answer on the root runs first and counts.
        fire(cellOf('invoices'), 'dragover');
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(false);
        fire(cellOf('invoices'), 'drop');
        expect(onRowDrop).not.toHaveBeenCalled();
    });

    it('a drop in the same task as the dragover that marked the row is taken', () => {
        const onRowDrop = vi.fn();
        drawDocs({ canDrop: isFolder, onRowDrop });
        const data = transfer();
        const over = new Event('dragover', { bubbles: true, cancelable: true }) as DragEvent;
        const drop = new Event('drop', { bubbles: true, cancelable: true }) as DragEvent;
        for (const event of [over, drop]) {
            Object.defineProperty(event, 'dataTransfer', { value: data });
        }
        act(() => {
            cellOf('invoices').dispatchEvent(over);
            cellOf('invoices').dispatchEvent(drop);
        });
        expect(drop.defaultPrevented).toBe(true);
        expect(onRowDrop).toHaveBeenCalledTimes(1);
    });

    it('a crumb in the toolbar that took the drag gets the drop, and the table does not refuse it', () => {
        const onCrumbDrop = vi.fn();
        const onRowDrop = vi.fn();
        drawDocs({
            canDrop: isFolder,
            onRowDrop,
            toolbar: () => (
                <Breadcrumbs
                    items={[
                        { label: 'Documents', to: '/documents' },
                        { label: 'Invoices', to: '/documents/invoices' },
                        { label: 'Quote 1042.pdf' },
                    ]}
                    canDrop={() => true}
                    onCrumbDrop={onCrumbDrop}
                />
            ),
        });
        const link = document.querySelector<HTMLElement>('[data-slot="breadcrumbs-link"]')!;
        const data = transfer();
        const over = fire(link, 'dragover', data);
        expect(over.defaultPrevented).toBe(true);
        expect(data.dropEffect).toBe('move');
        expect(claimedDrop(over)).toEqual({ name: 'Documents' });
        const drop = fire(link, 'drop', data);
        expect(drop.defaultPrevented).toBe(true);
        expect(onCrumbDrop).toHaveBeenCalledTimes(1);
        expect(onRowDrop).not.toHaveBeenCalled();
    });

    it('a drop area in a row cell that took the drag is the only target: the row is not marked', () => {
        const onRowDrop = vi.fn();
        drawDocs({
            canDrop: isFolder,
            onRowDrop,
            cells: {
                ...cells,
                name: ({ row: doc }) =>
                    doc.id === 'invoices' ? (
                        <DropArea>
                            <span data-testid="inner">{doc.name}</span>
                        </DropArea>
                    ) : (
                        <span>{doc.name}</span>
                    ),
            },
        });
        const inner = document.querySelector<HTMLElement>('[data-testid="inner"]')!;
        const files = transfer(['Files']);
        fire(inner, 'dragenter', files);
        const over = fire(inner, 'dragover', files);
        expect(over.defaultPrevented).toBe(true);
        expect(document.querySelector('[data-slot="drop-area-layer"]')).not.toBeNull();
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(false);
        fire(inner, 'drop', files);
        expect(onRowDrop).not.toHaveBeenCalled();
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(false);
    });

    it("a caller's table in the toolbar slot does not hide the table's own rows", () => {
        const onRowDrop = vi.fn();
        drawDocs({
            canDrop: isFolder,
            onRowDrop,
            toolbar: () => (
                <table>
                    <tbody>
                        <tr>
                            <td>Spoke tension</td>
                        </tr>
                    </tbody>
                </table>
            ),
        });
        const over = fire(cellOf('invoices'), 'dragover');
        expect(over.defaultPrevented).toBe(true);
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(true);
        fire(cellOf('invoices'), 'drop');
        expect(onRowDrop).toHaveBeenCalledTimes(1);
    });
});

describe('DataTable drag, the cards', () => {
    it('below the breakpoint no card is draggable and none is a target', () => {
        vi.stubGlobal('matchMedia', (media: string) => ({
            matches: true,
            media,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
        }));
        drawDocs({ rowDraggable: true, canDrop: isFolder, cardsBelow: 'md' });
        const card = document.querySelector('[data-slot="data-table-card"]')!;
        expect(card).not.toBeNull();
        expect(document.querySelector('[draggable]')).toBeNull();
        expect(preview()).toBeNull();
        expect(fire(card, 'dragover').defaultPrevented).toBe(false);
    });
});
