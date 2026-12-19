import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { claimedDrop, DRAG_ITEMS_TYPE, type DataTableColumn } from '@noix-dev/brix-core';
import Breadcrumbs from '../breadcrumbs/Breadcrumbs.vue';
import DropArea from '../drop-area/DropArea.vue';
import { ROW_FOCUS_RING } from './cardClasses';
import DataTable from './DataTable.vue';
import {
    CELL_DROP_MARK,
    DRAG_PREVIEW,
    PINNED_CELL_DROP_MARK,
    ROW_DRAGGED,
    ROW_DROP_MARK,
} from './dataTableDragClasses';
import { PINNED_CELL_DROP_WASH } from './pinned';

// Rows as drag sources and drop targets. The React package's `DataTable.drag.test.tsx` holds the
// same cases by name.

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

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const cells = {
    'cell:name': ({ row }: { row: Doc }) => h('span', row.name),
    'cell:kind': ({ row }: { row: Doc }) =>
        h('span', { class: 'text-muted-foreground' }, row.folder ? 'Folder' : 'File'),
};

function mountDocs(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper: VueWrapper = mount(DataTable as never, {
        attachTo: document.body,
        props: {
            'aria-label': 'Documents',
            columns,
            rows: docs,
            rowKey: (row: unknown) => (row as Doc).id,
            sort: null,
            columnMenu: false,
            ...props,
        } as never,
        slots: { ...cells, ...slots } as never,
    });
    mounted.push(wrapper);
    return wrapper;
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
    el.dispatchEvent(event);
    return event;
}

function press(el: Element, pointerType: string): void {
    const event = new Event('pointerdown', { bubbles: true }) as PointerEvent;
    Object.defineProperty(event, 'pointerType', { value: pointerType });
    el.dispatchEvent(event);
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
        mountDocs();
        for (const doc of docs) expect(row(doc.id).hasAttribute('draggable')).toBe(false);
        expect(preview()).toBeNull();
    });

    it('rowDraggable true: every body row is draggable', () => {
        mountDocs({ rowDraggable: true });
        for (const doc of docs) expect(row(doc.id).getAttribute('draggable')).toBe('true');
        expect(preview()!.className).toBe(DRAG_PREVIEW);
    });

    it('a function: only the rows it says yes to', () => {
        mountDocs({ rowDraggable: (doc: Doc) => !doc.folder });
        expect(row('invoices').hasAttribute('draggable')).toBe(false);
        expect(row('quote-1042').getAttribute('draggable')).toBe('true');
    });

    it('a mouse drag of an unchosen row writes one item and labels the preview with no count', () => {
        mountDocs({ rowDraggable: true, selectedKeys: ['wheel'] });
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
        mountDocs({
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

    it('only drawn rows fade, and the fade clears on dragend', async () => {
        mountDocs({ rowDraggable: true, selectedKeys: ['wheel', 'elsewhere'] });
        fire(row('wheel'), 'dragstart');
        await nextTick();
        expect(row('wheel').className).toContain(ROW_DRAGGED);
        expect(row('quote-1042').className).not.toContain(ROW_DRAGGED);
        fire(row('wheel'), 'dragend');
        await nextTick();
        expect(row('wheel').className).not.toContain(ROW_DRAGGED);
    });

    it('the fade clears on a document drop after the row was removed', async () => {
        const wrapper = mountDocs({ rowDraggable: true });
        fire(row('wheel'), 'dragstart');
        await nextTick();
        await wrapper.setProps({ rows: docs.slice(0, 3) });
        await wrapper.setProps({ rows: docs });
        // The rows change took every faded key away once, so the fade is already gone.
        expect(row('wheel').className).not.toContain(ROW_DRAGGED);
        fire(row('quote-1042'), 'dragstart');
        await nextTick();
        fire(document.body, 'drop');
        await nextTick();
        expect(row('quote-1042').className).not.toContain(ROW_DRAGGED);
    });

    it('the fade clears on rows dropping the keys', async () => {
        const wrapper = mountDocs({ rowDraggable: true });
        fire(row('wheel'), 'dragstart');
        await nextTick();
        await wrapper.setProps({ rows: docs.filter((doc) => doc.id !== 'wheel') });
        await wrapper.setProps({ rows: docs });
        expect(row('wheel').className).not.toContain(ROW_DRAGGED);
    });

    it('a drag after a touch press is cancelled; after a mouse or pen press, or none, it writes', () => {
        mountDocs({ rowDraggable: true });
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
        mountDocs({ rowDraggable: true });
        const data = transfer();
        fire(row('wheel'), 'dragstart', data);
        expect(data.data[DRAG_ITEMS_TYPE]).toBeDefined();
    });

    it('a row the function refuses cancels its drag', () => {
        mountDocs({ rowDraggable: (doc: Doc) => !doc.folder });
        expect(fire(row('invoices'), 'dragstart').defaultPrevented).toBe(true);
    });

    it("a caller's data-testid on the table keeps its rows draggable", () => {
        mountDocs({ rowDraggable: true, 'data-testid': 'job-documents' });
        const data = transfer();
        fire(row('wheel'), 'dragstart', data);
        expect(data.data[DRAG_ITEMS_TYPE]).toBeDefined();
    });

    it('the preview element is outside the table element', () => {
        mountDocs({ rowDraggable: true });
        expect(preview()!.closest('table')).toBeNull();
        expect(preview()!.getAttribute('aria-hidden')).toBe('true');
    });

    it('server markup with rowDraggable hydrates without a warning', async () => {
        const app = () =>
            createSSRApp({
                render: () =>
                    h(
                        DataTable,
                        {
                            'aria-label': 'Documents',
                            columns,
                            rows: docs,
                            rowKey: (doc: unknown) => (doc as Doc).id,
                            sort: null,
                            columnMenu: false,
                            rowDraggable: true,
                        } as never,
                        cells,
                    ),
            });
        const html = await renderToString(app());
        expect(html).toContain('draggable="true"');
        expect(html).toContain('data-slot="data-table-drag-preview"');
        const messages: string[] = [];
        vi.spyOn(console, 'warn').mockImplementation(
            (...args) => void messages.push(args.join(' ')),
        );
        vi.spyOn(console, 'error').mockImplementation(
            (...args) => void messages.push(args.join(' ')),
        );
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const client = app();
        client.mount(host);
        await flushPromises();
        expect(messages).toEqual([]);
        client.unmount();
    });

    it("a dragstart from a link inside a cell writes the payload over the link's data", () => {
        mountDocs(
            { rowDraggable: true },
            {
                'cell:name': ({ row: doc }: { row: Doc }) =>
                    h('a', { href: `#${doc.id}` }, doc.name),
            },
        );
        const data = transfer(['text/uri-list']);
        data.data['text/uri-list'] = '#wheel';
        fire(row('wheel').querySelector('a')!, 'dragstart', data);
        expect(data.clearData).toHaveBeenCalled();
        expect(data.data['text/uri-list']).toBeUndefined();
        expect(data.data[DRAG_ITEMS_TYPE]).toBeDefined();
    });

    it('rowDragStart is emitted after the write, with the keys', () => {
        const seen: unknown[] = [];
        const wrapper = mountDocs({
            rowDraggable: true,
            onRowDragStart: (payload: { keys: unknown[]; event: DragEvent }) =>
                seen.push([
                    payload.keys,
                    payload.event.dataTransfer!.getData(DRAG_ITEMS_TYPE) !== '',
                ]),
        });
        fire(row('wheel'), 'dragstart');
        expect(seen).toEqual([[['wheel'], true]]);
        expect(wrapper.emitted('rowDragStart')).toHaveLength(1);
    });
});

describe('DataTable drag, the target', () => {
    it('without canDrop nothing is prevented', () => {
        mountDocs();
        expect(fire(cellOf('invoices'), 'dragenter').defaultPrevented).toBe(false);
        expect(fire(cellOf('invoices'), 'dragover').defaultPrevented).toBe(false);
        expect(fire(cellOf('invoices'), 'drop').defaultPrevented).toBe(false);
    });

    it('canDrop is asked on enter and on every over, with the row and the native event', () => {
        const canDrop = vi.fn(() => true);
        mountDocs({ canDrop });
        const entered = fire(cellOf('invoices'), 'dragenter');
        const over = fire(cellOf('invoices'), 'dragover');
        fire(cellOf('invoices'), 'dragover');
        expect(canDrop).toHaveBeenCalledTimes(3);
        expect(canDrop.mock.calls[0]).toEqual([docs[0], entered]);
        expect(canDrop.mock.calls[1]).toEqual([docs[0], over]);
    });

    it('yes: prevented, the mark on that row only, every cell marked, the claim names the row', async () => {
        mountDocs({
            canDrop: isFolder,
            dragItems: (keys: string[]) =>
                keys.map((key) => ({
                    id: key,
                    kind: 'folder',
                    label: key === 'invoices' ? 'Invoices' : key,
                })),
        });
        const event = fire(cellOf('invoices'), 'dragenter');
        await nextTick();
        expect(event.defaultPrevented).toBe(true);
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(true);
        expect(row('invoices').className).toContain(ROW_DROP_MARK);
        expect(row('photos').hasAttribute('data-drop-target')).toBe(false);
        for (const cell of row('invoices').querySelectorAll('td'))
            expect(cell.className).toContain('before:border-dashed');
        expect(cellOf('invoices').className).toContain(CELL_DROP_MARK.split(' ')[1]!);
        expect(claimedDrop(event)).toEqual({ name: 'Invoices' });
    });

    it('no: no mark, and the drop effect is none', async () => {
        mountDocs({ canDrop: isFolder });
        const data = transfer();
        const event = fire(cellOf('wheel'), 'dragover', data);
        await nextTick();
        expect(event.defaultPrevented).toBe(false);
        expect(row('wheel').hasAttribute('data-drop-target')).toBe(false);
        expect(data.dropEffect).toBe('none');
    });

    it('crossing from a cell to the next keeps the mark, and the watchdog clears it at 1000 ms', async () => {
        vi.useFakeTimers();
        mountDocs({ canDrop: isFolder });
        const [first, second] = row('invoices').querySelectorAll('td');
        fire(first!, 'dragenter');
        fire(second!, 'dragenter');
        fire(first!, 'dragleave');
        await nextTick();
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(true);
        vi.advanceTimersByTime(999);
        await nextTick();
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(true);
        vi.advanceTimersByTime(1);
        await nextTick();
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(false);
    });

    it('a drop emits rowDrop with the key and the same event; a drop off a marked row emits nothing', async () => {
        const wrapper = mountDocs({ canDrop: isFolder });
        fire(cellOf('invoices'), 'dragenter');
        fire(cellOf('invoices'), 'dragover');
        const drop = fire(cellOf('invoices'), 'drop');
        await nextTick();
        expect(drop.defaultPrevented).toBe(true);
        expect(wrapper.emitted('rowDrop')).toEqual([[{ key: 'invoices', event: drop }]]);
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(false);
        fire(cellOf('wheel'), 'dragover');
        const off = fire(cellOf('wheel'), 'drop');
        expect(off.defaultPrevented).toBe(false);
        expect(wrapper.emitted('rowDrop')).toHaveLength(1);
    });

    it('a chosen row takes the mark over its selection wash and gets it back after', async () => {
        mountDocs({ canDrop: isFolder, selectedKeys: ['invoices'] });
        fire(cellOf('invoices'), 'dragenter');
        await nextTick();
        expect(row('invoices').className).toContain('data-[state=selected]:bg-primary/10');
        expect(row('invoices').className).not.toContain('data-[state=selected]:bg-muted/50');
        fire(document.body, 'dragend');
        await nextTick();
        expect(row('invoices').className).toContain('data-[state=selected]:bg-muted/50');
    });

    it('a pinned actions cell carries the drop wash and keeps sticky (no relative) while marked', async () => {
        mountDocs(
            { canDrop: isFolder, flush: true },
            { actions: () => h('button', { type: 'button' }, 'Open') },
        );
        const actions = () => row('invoices').querySelector<HTMLElement>('[data-actions-cell]')!;
        expect(actions().className).toContain(PINNED_CELL_DROP_WASH);
        fire(cellOf('invoices'), 'dragenter');
        await nextTick();
        expect(actions().className).toContain(PINNED_CELL_DROP_MARK);
        expect(actions().className).toContain('sticky');
        expect(actions().classList.contains('relative')).toBe(false);
    });

    it('inside a DropArea, a folder row that says yes makes the area stand back and names the row', async () => {
        const wrapper = mount(
            {
                render: () =>
                    h(DropArea, null, () =>
                        h(
                            DataTable,
                            {
                                'aria-label': 'Documents',
                                columns,
                                rows: docs,
                                rowKey: (doc: unknown) => (doc as Doc).id,
                                sort: null,
                                columnMenu: false,
                                canDrop: isFolder,
                                dragItems: (keys: string[]) =>
                                    keys.map((key) => ({
                                        id: key,
                                        kind: 'folder',
                                        label: 'Invoices',
                                    })),
                            } as never,
                            cells,
                        ),
                    ),
            },
            { attachTo: document.body },
        );
        mounted.push(wrapper as VueWrapper);
        // Vue skips a listener attached in the same millisecond as the event's first one ran, so
        // the area's own listeners need a real tick before the first synthetic drag.
        await new Promise((resolve) => setTimeout(resolve, 2));
        const files = transfer(['Files']);
        fire(cellOf('invoices'), 'dragenter', files);
        fire(cellOf('invoices'), 'dragover', files);
        await nextTick();
        expect(document.querySelector('[data-slot="drop-area-layer"]')).toBeNull();
        expect(document.querySelector('[data-slot="drop-area-message"]')!.textContent).toContain(
            'Drop to upload into “Invoices”',
        );
    });

    it('the focus ring stays on a stop row while marked', async () => {
        mountDocs({ canDrop: isFolder, rowActivatable: true });
        fire(cellOf('invoices'), 'dragenter');
        await nextTick();
        expect(row('invoices').className).toContain(ROW_FOCUS_RING);
        expect(row('invoices').className).toContain(ROW_DROP_MARK);
    });

    it("runs a consumer's dragover and drop on the root before the table's", () => {
        const order: string[] = [];
        mountDocs({
            canDrop: isFolder,
            onDragover: (event: DragEvent) => order.push(`dragover ${event.defaultPrevented}`),
            onDrop: (event: DragEvent) => order.push(`drop ${event.defaultPrevented}`),
        });
        fire(cellOf('invoices'), 'dragover');
        const drop = fire(cellOf('invoices'), 'drop');
        // The row was marked by the dragover, so the table did prevent the drop, after the consumer.
        expect(order).toEqual(['dragover false', 'drop false']);
        expect(drop.defaultPrevented).toBe(true);
    });

    it('a drop in the same task as the dragover that marked the row is taken', () => {
        const wrapper = mountDocs({ canDrop: isFolder });
        const data = transfer();
        fire(cellOf('invoices'), 'dragover', data);
        const drop = fire(cellOf('invoices'), 'drop', data);
        expect(drop.defaultPrevented).toBe(true);
        expect(wrapper.emitted('rowDrop')).toHaveLength(1);
    });

    it('a crumb in the toolbar that took the drag gets the drop, and the table does not refuse it', async () => {
        const crumbDrop = vi.fn();
        const wrapper = mountDocs(
            { canDrop: isFolder },
            {
                toolbar: () =>
                    h(Breadcrumbs, {
                        items: [
                            { label: 'Documents', to: '/documents' },
                            { label: 'Invoices', to: '/documents/invoices' },
                            { label: 'Quote 1042.pdf' },
                        ],
                        canDrop: () => true,
                        onCrumbDrop: crumbDrop,
                    } as never),
            },
        );
        const link = document.querySelector<HTMLElement>('[data-slot="breadcrumbs-link"]')!;
        const data = transfer();
        const over = fire(link, 'dragover', data);
        await nextTick();
        expect(over.defaultPrevented).toBe(true);
        expect(data.dropEffect).toBe('move');
        expect(claimedDrop(over)).toEqual({ name: 'Documents' });
        const drop = fire(link, 'drop', data);
        expect(drop.defaultPrevented).toBe(true);
        expect(crumbDrop).toHaveBeenCalledTimes(1);
        expect(wrapper.emitted('rowDrop')).toBeUndefined();
    });

    it('a drop area in a row cell that took the drag is the only target: the row is not marked', async () => {
        const wrapper = mountDocs(
            { canDrop: isFolder },
            {
                'cell:name': ({ row: doc }: { row: Doc }) =>
                    doc.id === 'invoices'
                        ? h(DropArea, null, () => h('span', { 'data-testid': 'inner' }, doc.name))
                        : h('span', doc.name),
            },
        );
        // Vue skips a listener attached in the same millisecond as the event's first one ran.
        await new Promise((resolve) => setTimeout(resolve, 2));
        const inner = document.querySelector<HTMLElement>('[data-testid="inner"]')!;
        const files = transfer(['Files']);
        fire(inner, 'dragenter', files);
        const over = fire(inner, 'dragover', files);
        await nextTick();
        expect(over.defaultPrevented).toBe(true);
        expect(document.querySelector('[data-slot="drop-area-layer"]')).not.toBeNull();
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(false);
        fire(inner, 'drop', files);
        await nextTick();
        expect(wrapper.emitted('rowDrop')).toBeUndefined();
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(false);
    });

    it("a caller's table in the toolbar slot does not hide the table's own rows", async () => {
        const wrapper = mountDocs(
            { canDrop: isFolder },
            {
                toolbar: () => h('table', [h('tbody', [h('tr', [h('td', 'Spoke tension')])])]),
            },
        );
        const over = fire(cellOf('invoices'), 'dragover');
        await nextTick();
        expect(over.defaultPrevented).toBe(true);
        expect(row('invoices').hasAttribute('data-drop-target')).toBe(true);
        fire(cellOf('invoices'), 'drop');
        expect(wrapper.emitted('rowDrop')).toHaveLength(1);
    });
});

describe('DataTable drag, the cards', () => {
    it('below the breakpoint no card is draggable and none is a target', async () => {
        vi.stubGlobal('matchMedia', (media: string) => ({
            matches: true,
            media,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
        }));
        mountDocs({ rowDraggable: true, canDrop: isFolder, cardsBelow: 'md' });
        await flushPromises();
        const card = document.querySelector('[data-slot="data-table-card"]')!;
        expect(card).not.toBeNull();
        expect(document.querySelector('[draggable]')).toBeNull();
        expect(preview()).toBeNull();
        expect(fire(card, 'dragover').defaultPrevented).toBe(false);
    });
});
