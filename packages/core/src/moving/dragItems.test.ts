import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    claimDrop,
    claimedDrop,
    DRAG_ITEMS_TYPE,
    DRAG_WATCHDOG_MS,
    dragHasFiles,
    dragHasItems,
    dragItemCount,
    dragRefusesAll,
    matchesAccept,
    readDragItems,
    takeFileDrag,
    trackDragPresence,
    writeDragItems,
    type DragItems,
} from './dragItems';

interface StubItem {
    kind: string;
    type: string;
}

interface Stub {
    data: Map<string, string>;
    types: unknown;
    items: StubItem[];
    files: File[];
    dropEffect: string;
    effectAllowed: string;
    getData(type: string): string;
    setData(type: string, value: string): void;
    clearData(): void;
    setDragImage?: ReturnType<typeof vi.fn>;
}

/** A `dataTransfer` jsdom can carry: jsdom has no `DataTransfer` of its own. */
function transfer(init: Partial<Pick<Stub, 'types' | 'items' | 'files'>> = {}): Stub {
    const data = new Map<string, string>();
    const stub: Stub = {
        data,
        types: init.types ?? [],
        items: init.items ?? [],
        files: init.files ?? [],
        dropEffect: 'none',
        effectAllowed: 'uninitialized',
        getData: (type) => data.get(type) ?? '',
        setData: (type, value) => {
            data.set(type, value);
        },
        clearData: () => {
            data.clear();
        },
        setDragImage: vi.fn(),
    };
    return stub;
}

/** A drag event jsdom can carry: an Event with a `dataTransfer` defined on it. */
function dragEvent(type: string, dataTransfer: Stub | null = transfer()): DragEvent {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
    return event as DragEvent;
}

/** A `DOMStringList`-like value: indexed, with a length and `item`, and no array methods. */
function stringList(...values: string[]): unknown {
    const list: Record<number | string, unknown> = { length: values.length };
    values.forEach((value, index) => {
        list[index] = value;
    });
    list.item = (index: number) => values[index] ?? null;
    list.contains = (value: string) => values.includes(value);
    return list;
}

const PAYLOAD: DragItems = {
    source: 'job-table',
    items: [
        { id: '1042', kind: 'job', label: 'Job #1042' },
        { id: '1043', kind: 'job', label: 'Job #1043' },
    ],
};

const RECORD = Symbol.for('noix.brix.drag-items');
const holder = globalThis as unknown as Record<symbol, unknown>;

function written(): Stub {
    const stub = transfer();
    writeDragItems(dragEvent('dragstart', stub), PAYLOAD);
    return stub;
}

/** A dragover in this window: the types a source in the page put on the drag. */
const overFromPage = (): DragEvent =>
    dragEvent('dragover', transfer({ types: [DRAG_ITEMS_TYPE, 'text/plain'] }));

afterEach(() => {
    document.dispatchEvent(new Event('dragend'));
    delete holder[RECORD];
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('writeDragItems', () => {
    it('writes the JSON, a line of text per item and the move effect', () => {
        const stub = written();
        expect(JSON.parse(stub.data.get(DRAG_ITEMS_TYPE)!)).toEqual(PAYLOAD);
        expect(stub.data.get('text/plain')).toBe('Job #1042\nJob #1043');
        expect(stub.effectAllowed).toBe('move');
    });

    it('names its type in lower case, as engines report types', () => {
        expect(DRAG_ITEMS_TYPE).toBe(DRAG_ITEMS_TYPE.toLowerCase());
    });

    it('writes no text with text: false', () => {
        const stub = transfer();
        writeDragItems(dragEvent('dragstart', stub), PAYLOAD, { text: false });
        expect(stub.data.has('text/plain')).toBe(false);
        expect(stub.data.has(DRAG_ITEMS_TYPE)).toBe(true);
    });

    it('clears earlier data, and keeps it with clear: false', () => {
        const cleared = transfer();
        cleared.setData('text/uri-list', 'https://example.test/a');
        writeDragItems(dragEvent('dragstart', cleared), PAYLOAD);
        expect(cleared.data.has('text/uri-list')).toBe(false);

        const kept = transfer();
        kept.setData('text/uri-list', 'https://example.test/a');
        writeDragItems(dragEvent('dragstart', kept), PAYLOAD, { clear: false });
        expect(kept.data.get('text/uri-list')).toBe('https://example.test/a');
    });

    it('sets the preview with an 8px offset at half its height', () => {
        const stub = transfer();
        const preview = document.createElement('div');
        vi.spyOn(preview, 'getBoundingClientRect').mockReturnValue({ height: 30 } as DOMRect);
        writeDragItems(dragEvent('dragstart', stub), PAYLOAD, { preview });
        expect(stub.setDragImage).toHaveBeenCalledWith(preview, 8, 15);
    });

    it('takes a given offset for the preview', () => {
        const stub = transfer();
        const preview = document.createElement('div');
        writeDragItems(dragEvent('dragstart', stub), PAYLOAD, {
            preview,
            offset: { x: 2, y: 3 },
        });
        expect(stub.setDragImage).toHaveBeenCalledWith(preview, 2, 3);
    });

    it('is safe where the transfer has no setDragImage', () => {
        const stub = transfer();
        delete stub.setDragImage;
        expect(() =>
            writeDragItems(dragEvent('dragstart', stub), PAYLOAD, {
                preview: document.createElement('div'),
            }),
        ).not.toThrow();
    });

    it('does nothing without a dataTransfer', () => {
        writeDragItems(dragEvent('dragstart', null), PAYLOAD);
        expect(holder[RECORD]).toBeUndefined();
    });

    it('throws on an empty list of items', () => {
        expect(() =>
            writeDragItems(dragEvent('dragstart'), { source: 'job-table', items: [] }),
        ).toThrow(TypeError);
    });
});

describe('reading the types', () => {
    it('sees the brix type in an array and in a DOMStringList', () => {
        expect(dragHasItems(dragEvent('dragover', transfer({ types: [DRAG_ITEMS_TYPE] })))).toBe(
            true,
        );
        expect(
            dragHasItems(dragEvent('dragover', transfer({ types: stringList(DRAG_ITEMS_TYPE) }))),
        ).toBe(true);
        expect(dragHasItems(dragEvent('dragover', transfer({ types: ['Files'] })))).toBe(false);
        expect(dragHasItems(dragEvent('dragover', null))).toBe(false);
    });

    it('sees files in an array and in a DOMStringList', () => {
        expect(dragHasFiles(dragEvent('dragover', transfer({ types: ['Files'] })))).toBe(true);
        expect(dragHasFiles(dragEvent('dragover', transfer({ types: stringList('Files') })))).toBe(
            true,
        );
        expect(dragHasFiles(dragEvent('dragover', transfer({ types: ['text/plain'] })))).toBe(
            false,
        );
    });

    it('does not count files that travel with brix items as files', () => {
        const both = transfer({ types: ['Files', DRAG_ITEMS_TYPE] });
        expect(dragHasFiles(dragEvent('dragover', both))).toBe(false);
        expect(dragHasItems(dragEvent('dragover', both))).toBe(true);
    });
});

describe('readDragItems', () => {
    it('reads the record written in this window during a dragover', () => {
        written();
        expect(readDragItems(overFromPage())).toEqual(PAYLOAD);
        expect(dragItemCount(overFromPage())).toBe(2);
    });

    it('reads null during a dragover with no record: a drag from another window', () => {
        expect(readDragItems(overFromPage())).toBeNull();
        expect(dragItemCount(overFromPage())).toBeNull();
    });

    it('reads null during a dragover whose types lack the brix type', () => {
        written();
        const files = dragEvent('dragover', transfer({ types: ['Files'] }));
        expect(readDragItems(files)).toBeNull();
        expect(dragItemCount(files)).toBeNull();
    });

    it('parses the data on a drop', () => {
        const stub = transfer({ types: [DRAG_ITEMS_TYPE] });
        stub.setData(DRAG_ITEMS_TYPE, JSON.stringify(PAYLOAD));
        expect(readDragItems(dragEvent('drop', stub))).toEqual(PAYLOAD);
        expect(dragItemCount(dragEvent('drop', stub))).toBe(2);
    });

    it.each([
        ['malformed JSON', '{"source":'],
        ['an empty list', JSON.stringify({ source: 'job-table', items: [] })],
        [
            'a non-string id',
            JSON.stringify({ source: 'job-table', items: [{ id: 1042, kind: 'job', label: 'x' }] }),
        ],
        ['a missing source', JSON.stringify({ items: PAYLOAD.items })],
        ['no data at all', ''],
    ])('reads null on a drop carrying %s', (_, data) => {
        const stub = transfer({ types: [DRAG_ITEMS_TYPE] });
        if (data) stub.setData(DRAG_ITEMS_TYPE, data);
        expect(readDragItems(dragEvent('drop', stub))).toBeNull();
        expect(dragItemCount(dragEvent('drop', stub))).toBeNull();
    });
});

describe('the in-page record', () => {
    it.each(['dragend', 'drop', 'pointermove'])('clears on a %s on the document', (type) => {
        written();
        expect(readDragItems(overFromPage())).toEqual(PAYLOAD);
        document.body.dispatchEvent(new Event(type, { bubbles: true }));
        expect(readDragItems(overFromPage())).toBeNull();
    });

    it('clears when the source row was removed before its dragend', () => {
        const source = document.createElement('tr');
        const target = document.createElement('div');
        document.body.append(source, target);
        const stub = transfer();
        const start = new Event('dragstart', { bubbles: true, cancelable: true });
        Object.defineProperty(start, 'dataTransfer', { value: stub });
        source.dispatchEvent(start);
        writeDragItems(start as DragEvent, PAYLOAD);

        // The row is moved away mid-drag: its own dragend fires on a detached node and never
        // reaches the document, and the drop lands in another window.
        source.remove();
        source.dispatchEvent(new Event('dragend', { bubbles: true }));
        expect(readDragItems(overFromPage())).toEqual(PAYLOAD);
        // Back in this window, the first pointer move ends it.
        target.dispatchEvent(new Event('pointermove', { bubbles: true }));
        expect(readDragItems(overFromPage())).toBeNull();
    });

    it('lets a second write replace the first and leaves one set of listeners', () => {
        const added = vi.spyOn(document, 'addEventListener');
        const removed = vi.spyOn(document, 'removeEventListener');
        written();
        const second: DragItems = {
            source: 'job-table',
            items: [{ id: '7', kind: 'job', label: 'Job #7' }],
        };
        writeDragItems(dragEvent('dragstart'), second);
        expect(readDragItems(overFromPage())).toEqual(second);
        // The second write took down the first one's three listeners before arming its own.
        expect(added).toHaveBeenCalledTimes(6);
        expect(removed).toHaveBeenCalledTimes(3);

        document.dispatchEvent(new Event('dragend'));
        expect(removed).toHaveBeenCalledTimes(6);
        expect(readDragItems(overFromPage())).toBeNull();
    });

    it('is shared by a second copy of the module, as are the claims', async () => {
        written();
        const event = dragEvent('drop');
        claimDrop(event, 'Mara Linden');
        vi.resetModules();
        const copy = await import('./dragItems');
        expect(copy.readDragItems(overFromPage())).toEqual(PAYLOAD);
        expect(copy.claimedDrop(event)).toEqual({ name: 'Mara Linden' });
    });
});

describe('claims', () => {
    it('are kept per event', () => {
        const first = dragEvent('drop');
        const second = dragEvent('drop');
        claimDrop(first, 'Job #1042');
        expect(claimedDrop(first)).toEqual({ name: 'Job #1042' });
        expect(claimedDrop(second)).toBeNull();
    });

    it('survive bubbling to the document without stopping the event', () => {
        const row = document.createElement('div');
        document.body.append(row);
        row.addEventListener('drop', (event) => claimDrop(event as DragEvent, 'Invoices'));
        let seen: { name: string } | null = null;
        const onDocument = (event: Event) => {
            seen = claimedDrop(event as DragEvent);
        };
        document.addEventListener('drop', onDocument);
        const event = dragEvent('drop');
        row.dispatchEvent(event);
        document.removeEventListener('drop', onDocument);
        expect(seen).toEqual({ name: 'Invoices' });
    });
});

describe('dragRefusesAll', () => {
    const files = (...types: string[]): DragEvent =>
        dragEvent(
            'dragover',
            transfer({ types: ['Files'], items: types.map((type) => ({ kind: 'file', type })) }),
        );

    it('refuses when every item is typed and none matches', () => {
        expect(
            dragRefusesAll(files('video/quicktime', 'text/plain'), 'image/*,application/pdf'),
        ).toBe(true);
    });

    it('takes the drag when one item matches', () => {
        expect(dragRefusesAll(files('video/quicktime', 'image/jpeg'), 'image/*')).toBe(false);
        expect(dragRefusesAll(files('application/pdf'), 'APPLICATION/PDF')).toBe(false);
    });

    it('never refuses an item with no type, which may be a folder', () => {
        expect(dragRefusesAll(files('video/quicktime', ''), 'image/*')).toBe(false);
    });

    it('never refuses while accept holds an extension, which no hover can read', () => {
        expect(dragRefusesAll(files('video/quicktime'), 'image/*, .pdf')).toBe(false);
    });

    it('never refuses with an empty accept', () => {
        expect(dragRefusesAll(files('video/quicktime'), '')).toBe(false);
        expect(dragRefusesAll(files('video/quicktime'), ' , ')).toBe(false);
        expect(dragRefusesAll(files('video/quicktime'), '*/*')).toBe(false);
    });

    it('may refuse on hover a file the drop accepts by its extension', () => {
        // The hover reads types only; the drop also reads the name. The two disagree here on
        // purpose, and a caller never blocks a drop on the hover's verdict.
        const sheet = { name: 'parts.csv', type: 'application/vnd.ms-excel' };
        expect(dragRefusesAll(files(sheet.type), 'text/csv')).toBe(true);
        expect(matchesAccept(sheet, 'text/csv')).toBe(true);
    });

    it('never refuses a drag that carries no file items', () => {
        expect(dragRefusesAll(files(), 'image/*')).toBe(false);
        const text = dragEvent(
            'dragover',
            transfer({ types: ['text/plain'], items: [{ kind: 'string', type: 'text/plain' }] }),
        );
        expect(dragRefusesAll(text, 'image/*')).toBe(false);
    });
});

describe('trackDragPresence', () => {
    it('stays over children and calls onGone once at the last leave', () => {
        const gone = vi.fn();
        const presence = trackDragPresence(gone);
        presence.enter();
        presence.enter();
        presence.leave();
        expect(gone).not.toHaveBeenCalled();
        expect(presence.depth).toBe(1);
        presence.leave();
        expect(gone).toHaveBeenCalledTimes(1);
        expect(presence.depth).toBe(0);
        presence.reset();
    });

    it('fires the watchdog at 1000 ms without a dragover, and not at 999', () => {
        vi.useFakeTimers();
        const gone = vi.fn();
        const presence = trackDragPresence(gone);
        expect(DRAG_WATCHDOG_MS).toBe(1000);
        presence.enter();
        vi.advanceTimersByTime(999);
        expect(gone).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(gone).toHaveBeenCalledTimes(1);
        expect(presence.depth).toBe(0);
    });

    it('restarts the watchdog on every dragover', () => {
        vi.useFakeTimers();
        const gone = vi.fn();
        const presence = trackDragPresence(gone);
        presence.enter();
        vi.advanceTimersByTime(800);
        presence.over();
        vi.advanceTimersByTime(800);
        expect(gone).not.toHaveBeenCalled();
        vi.advanceTimersByTime(200);
        expect(gone).toHaveBeenCalledTimes(1);
    });

    it('takes its own watchdog time', () => {
        vi.useFakeTimers();
        const gone = vi.fn();
        trackDragPresence(gone, { watchdogMs: 300 }).enter();
        vi.advanceTimersByTime(300);
        expect(gone).toHaveBeenCalledTimes(1);
    });

    it('calls nothing on reset, and its watchdog no longer fires', () => {
        vi.useFakeTimers();
        const gone = vi.fn();
        const presence = trackDragPresence(gone);
        presence.enter();
        presence.enter();
        presence.reset();
        expect(presence.depth).toBe(0);
        vi.advanceTimersByTime(5000);
        expect(gone).not.toHaveBeenCalled();
    });

    it('arms no timer until a drag enters', () => {
        vi.useFakeTimers();
        trackDragPresence(vi.fn());
        expect(vi.getTimerCount()).toBe(0);
    });

    it('stays when dragenter on the next child comes before dragleave on the last', () => {
        const gone = vi.fn();
        const presence = trackDragPresence(gone);
        presence.enter(); // the target
        presence.enter(); // child A
        presence.enter(); // child B, entered before A is left, as HTML orders it
        presence.leave(); // child A
        presence.leave(); // child B to the target
        expect(gone).not.toHaveBeenCalled();
        expect(presence.depth).toBe(1);
        presence.leave();
        expect(gone).toHaveBeenCalledTimes(1);
    });

    it('does nothing on a leave outside, after the last leave or the watchdog', () => {
        vi.useFakeTimers();
        const gone = vi.fn();
        const presence = trackDragPresence(gone);
        presence.leave();
        expect(gone).not.toHaveBeenCalled();
        presence.enter();
        vi.advanceTimersByTime(1000);
        expect(gone).toHaveBeenCalledTimes(1);
        presence.leave();
        presence.leave();
        expect(gone).toHaveBeenCalledTimes(1);
        expect(presence.depth).toBe(0);
    });

    it('calls onGone once per presence, however the presence ends', () => {
        vi.useFakeTimers();
        const gone = vi.fn();
        const presence = trackDragPresence(gone);
        presence.enter();
        presence.leave();
        vi.advanceTimersByTime(5000);
        expect(gone).toHaveBeenCalledTimes(1);
    });

    it('takes a dragover after the watchdog as the drag coming back', () => {
        vi.useFakeTimers();
        const gone = vi.fn();
        const presence = trackDragPresence(gone);
        presence.enter();
        vi.advanceTimersByTime(1000);
        expect(gone).toHaveBeenCalledTimes(1);

        presence.over();
        expect(presence.depth).toBe(1);
        // Crossing a child keeps it, and the last leave ends this second presence once.
        presence.enter();
        presence.leave();
        expect(gone).toHaveBeenCalledTimes(1);
        presence.leave();
        expect(gone).toHaveBeenCalledTimes(2);
        vi.advanceTimersByTime(5000);
        expect(gone).toHaveBeenCalledTimes(2);
    });

    it('calls nothing after a reset on unmount, with a watchdog pending', () => {
        vi.useFakeTimers();
        const gone = vi.fn();
        const presence = trackDragPresence(gone);
        presence.over();
        presence.reset();
        vi.advanceTimersByTime(5000);
        expect(gone).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);
    });
});

describe('takeFileDrag', () => {
    const files = () => transfer({ types: ['Files'], files: [new File(['x'], 'hub.jpg')] });

    it('cancels every event of a drag with files, and claims none without a taker', () => {
        for (const type of ['dragenter', 'dragover', 'drop']) {
            const event = dragEvent(type, files());
            takeFileDrag(event);
            expect(event.defaultPrevented, type).toBe(true);
            expect(claimedDrop(event), type).toBeNull();
        }
    });

    it('claims the drag for a taker and hands it the dropped files once', () => {
        const take = vi.fn();
        const over = dragEvent('dragover', files());
        takeFileDrag(over, take);
        expect(claimedDrop(over)).toEqual({ name: '' });
        expect(take).not.toHaveBeenCalled();
        const drop = dragEvent('drop', files());
        takeFileDrag(drop, take);
        takeFileDrag(drop, take);
        expect(take.mock.calls.map(([list]) => (list as File[]).map((file) => file.name))).toEqual([
            ['hub.jpg'],
        ]);
    });

    it('leaves alone a drag without files, a claimed one and a prevented one', () => {
        const take = vi.fn();
        const text = dragEvent('drop', transfer({ types: ['text/plain'] }));
        takeFileDrag(text, take);
        expect(text.defaultPrevented).toBe(false);
        const claimed = dragEvent('drop', files());
        claimDrop(claimed, 'Job #1042');
        takeFileDrag(claimed, take);
        expect(claimed.defaultPrevented).toBe(false);
        expect(claimedDrop(claimed)).toEqual({ name: 'Job #1042' });
        const prevented = dragEvent('drop', files());
        prevented.preventDefault();
        takeFileDrag(prevented, take);
        expect(take).not.toHaveBeenCalled();
    });
});
