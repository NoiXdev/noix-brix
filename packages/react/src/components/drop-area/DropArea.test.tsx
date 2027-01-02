import { claimDrop, DRAG_ITEMS_TYPE } from '@noix-dev/brix-core';
import type { DroppedFiles } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRef, type ComponentProps } from 'react';
import { DropArea } from './DropArea';
import { DROP_AREA_EDGE, DROP_AREA_EDGE_REFUSED, DROP_AREA_REFUSAL } from './dropAreaClasses';
import type { DropAreaRefusal } from './types';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

// ---- Native drag in jsdom: an Event with a `dataTransfer` defined on it --------------------------

interface FakeEntry {
    isFile: boolean;
    isDirectory: boolean;
    name: string;
    fullPath: string;
    file?: (ok: (file: File) => void, fail?: (error: unknown) => void) => void;
    createReader?: () => {
        readEntries: (ok: (entries: FakeEntry[]) => void, fail?: (e: unknown) => void) => void;
    };
}

interface DragInit {
    types?: string[];
    items?: { kind: string; type: string; webkitGetAsEntry?: () => FakeEntry | null }[];
    files?: File[];
}

function makeDrag(type: string, init: DragInit = {}): DragEvent {
    const event = new Event(type, { bubbles: true, cancelable: true });
    const transfer = {
        types: init.types ?? ['Files'],
        items: init.items ?? [],
        files: init.files ?? [],
        dropEffect: 'none',
        effectAllowed: 'all',
        getData: () => '',
        setData: () => undefined,
        clearData: () => undefined,
        setDragImage: () => undefined,
    };
    Object.defineProperty(event, 'dataTransfer', { value: transfer });
    return event as DragEvent;
}

function fire(el: Element, type: string, init: DragInit = {}): DragEvent {
    const event = makeDrag(type, init);
    el.dispatchEvent(event);
    return event;
}

const fileOf = (name: string, type: string, bytes = 3): File =>
    new File([new Uint8Array(bytes)], name, { type });

function fileEntry(file: File, fullPath: string): FakeEntry {
    return {
        isFile: true,
        isDirectory: false,
        name: file.name,
        fullPath,
        file: (ok) => ok(file),
    };
}

function folderEntry(name: string, fullPath: string, children: FakeEntry[]): FakeEntry {
    return {
        isFile: false,
        isDirectory: true,
        name,
        fullPath,
        createReader: () => {
            let given = false;
            return {
                readEntries: (ok) => {
                    ok(given ? [] : children);
                    given = true;
                },
            };
        },
    };
}

const itemOf = (entry: FakeEntry, type = '') => ({
    kind: 'file',
    type,
    webkitGetAsEntry: () => entry,
});
type Props = Partial<ComponentProps<typeof DropArea>>;

function draw(props: Props = {}) {
    const onFiles = vi.fn<(dropped: DroppedFiles) => void>();
    const onReject = vi.fn<(refused: DropAreaRefusal[]) => void>();
    const ref = createRef<{ clearRefusals(): void }>();
    const view = (next: Props) => (
        <DropArea data-testid="area" ref={ref} onFiles={onFiles} onReject={onReject} {...next}>
            <div data-testid="region">
                <span data-testid="child">Invoice 114.pdf</span>
            </div>
        </DropArea>
    );
    const result = render(view(props));
    return {
        onFiles,
        onReject,
        ref,
        rerender: (next: Props) => result.rerender(view({ ...props, ...next })),
        unmount: result.unmount,
    };
}

const root = () => document.querySelector<HTMLElement>('[data-slot="drop-area"]')!;
const layer = () => document.querySelector<HTMLElement>('[data-slot="drop-area-layer"]');
const message = () => document.querySelector<HTMLElement>('[data-slot="drop-area-message"]');
const refusedLines = () =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-slot="drop-area-refused"]'));
const status = () => document.querySelector<HTMLElement>('[data-slot="drop-area-status"]')!;
const child = () => document.querySelector<HTMLElement>('[data-testid="child"]')!;

const settle = async (): Promise<void> => {
    await act(async () => {
        await Promise.resolve();
    });
};

function send(el: Element, type: string, init: DragInit = {}): DragEvent {
    let event!: DragEvent;
    act(() => {
        event = fire(el, type, init);
    });
    return event;
}

async function enter(el: Element = root(), init: DragInit = {}): Promise<DragEvent> {
    const event = send(el, 'dragenter', init);
    await settle();
    return event;
}

async function dropOn(el: Element, init: DragInit): Promise<DragEvent> {
    await enter(el, init);
    send(el, 'dragover', init);
    const event = send(el, 'drop', init);
    for (let i = 0; i < 5; i += 1) await settle();
    return event;
}

describe('DropArea', () => {
    describe('at rest', () => {
        it('renders the region and no layer, panel or line', () => {
            draw();
            expect(document.querySelector('[data-testid="region"]')).not.toBeNull();
            expect(layer()).toBeNull();
            expect(message()).toBeNull();
            expect(refusedLines()).toHaveLength(0);
            expect(status().textContent).toBe('');
            expect(status().getAttribute('role')).toBe('status');
        });

        it('adds no document listener while it mounts', () => {
            const spy = vi.spyOn(document, 'addEventListener');
            draw();
            const drags = spy.mock.calls.filter((call) => /^drag|^drop/.test(String(call[0])));
            expect(drags).toHaveLength(0);
        });
    });

    describe('files over', () => {
        it('shows the edge and the panel with the contract words on dragenter', async () => {
            draw();
            const event = await enter();
            expect(event.defaultPrevented).toBe(true);
            expect(layer()!.className).toContain(DROP_AREA_EDGE);
            expect(layer()!.getAttribute('aria-hidden')).toBe('true');
            expect(message()!.textContent).toContain('Drop files to upload them');
            expect(event.dataTransfer!.dropEffect).toBe('copy');
        });

        it('names the target, and label and hint win', async () => {
            const view = draw({ target: 'Job #1042' });
            await enter();
            expect(message()!.textContent).toContain('Drop files to upload them to Job #1042');
            view.rerender({ label: 'Drop the photos here', hint: 'PDF or images' });
            send(root(), 'dragover');
            await settle();
            expect(message()!.textContent).toContain('Drop the photos here');
            expect(message()!.textContent).toContain('PDF or images');
        });

        it('does not flicker while the drag crosses a child', async () => {
            draw();
            await enter(root());
            await enter(child());
            send(root(), 'dragleave');
            await settle();
            expect(layer()).not.toBeNull();
            send(child(), 'dragleave');
            await settle();
            expect(layer()).toBeNull();
        });

        it('lets the drag go after 1000 ms without a dragover, not at 999', async () => {
            vi.useFakeTimers();
            draw();
            await enter();
            act(() => void vi.advanceTimersByTime(999));
            expect(layer()).not.toBeNull();
            act(() => void vi.advanceTimersByTime(1));
            expect(layer()).toBeNull();
        });
    });

    describe('not for brix items', () => {
        it('leaves a drag of brix items, links and text untouched', async () => {
            draw();
            for (const types of [[DRAG_ITEMS_TYPE, 'Files'], ['text/uri-list']]) {
                const entered = await enter(root(), { types });
                const over = send(root(), 'dragover', { types });
                const dropped = send(root(), 'drop', { types });
                await settle();
                expect(entered.defaultPrevented).toBe(false);
                expect(over.defaultPrevented).toBe(false);
                expect(dropped.defaultPrevented).toBe(false);
                expect(layer()).toBeNull();
                expect(message()).toBeNull();
            }
        });
    });

    describe('claimed', () => {
        it('stands back for an inner target and names it, and the edge returns after', async () => {
            const view = draw();
            let claim = true;
            child().addEventListener('dragover', (event) => {
                if (claim) claimDrop(event as DragEvent, 'Invoices');
            });
            await enter(child());
            send(child(), 'dragover');
            await settle();
            expect(layer()).toBeNull();
            expect(message()!.textContent).toContain('Drop to upload into “Invoices”');
            claim = false;
            send(child(), 'dragover');
            await settle();
            expect(layer()!.className).toContain(DROP_AREA_EDGE);
            claim = true;
            const pdf = fileOf('invoice-114.pdf', 'application/pdf');
            send(child(), 'dragover');
            child().addEventListener('drop', (event) => claimDrop(event as DragEvent, 'Invoices'));
            send(child(), 'drop', { items: [itemOf(fileEntry(pdf, '/invoice-114.pdf'))] });
            await settle();
            expect(view.onFiles).not.toHaveBeenCalled();
            expect(message()).toBeNull();
        });

        it('stands back for a claim from an inner native listener and from a React onDragOver', async () => {
            render(
                <DropArea>
                    <span data-testid="native">Invoices</span>
                    <span
                        data-testid="react"
                        onDragOver={(event) => claimDrop(event.nativeEvent, 'Photos')}
                    >
                        Photos
                    </span>
                </DropArea>,
            );
            const native = document.querySelector('[data-testid="native"]')!;
            native.addEventListener('dragover', (event) =>
                claimDrop(event as DragEvent, 'Invoices'),
            );
            await enter(native);
            send(native, 'dragover');
            await settle();
            expect(layer()).toBeNull();
            expect(message()!.textContent).toContain('“Invoices”');
            const react = document.querySelector('[data-testid="react"]')!;
            send(react, 'dragover');
            await settle();
            expect(layer()).toBeNull();
            expect(message()!.textContent).toContain('“Photos”');
        });
    });

    describe('refused while hovering', () => {
        it('refuses typed files accept does not name, and never a folder', async () => {
            draw({ accept: 'application/pdf,image/*' });
            const movies = {
                items: [
                    { kind: 'file', type: 'video/quicktime' },
                    { kind: 'file', type: 'video/quicktime' },
                ],
            };
            await enter(root(), movies);
            const over = send(root(), 'dragover', movies);
            await settle();
            expect(layer()!.className).toContain(DROP_AREA_EDGE_REFUSED);
            expect(message()!.textContent).toContain("These files can't be uploaded here");
            expect(message()!.querySelector('circle')).not.toBeNull();
            expect(over.dataTransfer!.dropEffect).toBe('none');

            const folder = { items: [{ kind: 'file', type: '' }] };
            const next = send(root(), 'dragover', folder);
            await settle();
            expect(layer()!.className).toContain(DROP_AREA_EDGE);
            expect(next.dataTransfer!.dropEffect).toBe('copy');
        });
    });

    describe('drop', () => {
        it('takes a drop on a plain child of the area', async () => {
            const view = draw();
            const pdf = fileOf('invoice-114.pdf', 'application/pdf');
            const event = await dropOn(child(), {
                items: [itemOf(fileEntry(pdf, '/invoice-114.pdf'), 'application/pdf')],
            });
            expect(event.defaultPrevented).toBe(true);
            const files = view.onFiles.mock.calls[0]![0];
            expect(files.files.map((entry) => entry.path)).toEqual(['invoice-114.pdf']);
            expect(layer()).toBeNull();
        });

        it('lets a shown layer go on a drop elsewhere in the document', async () => {
            draw();
            const elsewhere = document.createElement('div');
            document.body.append(elsewhere);
            await enter();
            expect(layer()).not.toBeNull();
            send(elsewhere, 'drop');
            await settle();
            expect(layer()).toBeNull();
            elsewhere.remove();
        });

        it('takes the next drop after a callback that threw', async () => {
            const thrown: unknown[] = [];
            const onUnhandled = (reason: unknown) => thrown.push(reason);
            process.on('unhandledRejection', onUnhandled);
            try {
                const onFiles = vi.fn<(dropped: DroppedFiles) => void>(() => {
                    throw new Error('the bench is full');
                });
                draw({ onFiles });
                const pdf = fileOf('invoice-114.pdf', 'application/pdf');
                const init = { items: [itemOf(fileEntry(pdf, '/invoice-114.pdf'))] };
                await dropOn(child(), init);
                expect(onFiles).toHaveBeenCalledTimes(1);
                expect(message()).toBeNull();
                onFiles.mockImplementation(() => {});
                const again = await dropOn(child(), init);
                expect(again.defaultPrevented).toBe(true);
                expect(onFiles).toHaveBeenCalledTimes(2);
                expect(message()).toBeNull();
            } finally {
                process.off('unhandledRejection', onUnhandled);
            }
            expect(thrown).toHaveLength(1);
        });

        it('hands on flat files once, with their paths', async () => {
            const view = draw();
            const a = fileOf('front-wheel.jpg', 'image/jpeg');
            const b = fileOf('invoice-114.pdf', 'application/pdf');
            await dropOn(root(), {
                items: [
                    itemOf(fileEntry(a, '/front-wheel.jpg')),
                    itemOf(fileEntry(b, '/invoice-114.pdf')),
                ],
            });
            expect(view.onFiles).toHaveBeenCalledTimes(1);
            const files = view.onFiles.mock.calls[0]![0];
            expect(files.files.map((entry) => entry.path)).toEqual([
                'front-wheel.jpg',
                'invoice-114.pdf',
            ]);
            expect(view.onReject).not.toHaveBeenCalled();
        });

        it('walks a folder tree, the empty folder included', async () => {
            const view = draw();
            const front = fileOf('front-wheel.jpg', 'image/jpeg');
            const sheet = fileOf('parts.pdf', 'application/pdf');
            const tree = folderEntry('Job 1042', '/Job 1042', [
                folderEntry('photos', '/Job 1042/photos', [
                    fileEntry(front, '/Job 1042/photos/front-wheel.jpg'),
                ]),
                folderEntry('empty', '/Job 1042/empty', []),
                fileEntry(sheet, '/Job 1042/parts.pdf'),
            ]);
            await dropOn(root(), { items: [itemOf(tree)] });
            const files = view.onFiles.mock.calls[0]![0];
            expect(files.files.map((entry) => entry.path)).toEqual([
                'Job 1042/photos/front-wheel.jpg',
                'Job 1042/parts.pdf',
            ]);
            expect(files.folders).toEqual(['Job 1042', 'Job 1042/photos', 'Job 1042/empty']);
        });

        it('hands on a drop of empty folders alone, with their names and no file', async () => {
            const view = draw();
            const tree = folderEntry('Job 1042', '/Job 1042', [
                folderEntry('photos', '/Job 1042/photos', []),
            ]);
            await dropOn(root(), { items: [itemOf(tree)] });
            expect(view.onFiles.mock.calls).toEqual([
                [expect.objectContaining({ files: [], folders: ['Job 1042', 'Job 1042/photos'] })],
            ]);
            expect(view.onReject).not.toHaveBeenCalled();
        });

        it('hands on nothing when every file of a folder was refused', async () => {
            const view = draw({ accept: 'image/*' });
            const sheet = fileOf('parts.pdf', 'application/pdf');
            const tree = folderEntry('Job 1042', '/Job 1042', [
                fileEntry(sheet, '/Job 1042/parts.pdf'),
            ]);
            await dropOn(root(), { items: [itemOf(tree)] });
            expect(view.onFiles).not.toHaveBeenCalled();
            expect(view.onReject).toHaveBeenCalledTimes(1);
        });

        it('says it is reading, with the spinner and a count written at most every 200 ms', async () => {
            vi.useFakeTimers();
            const view = draw();
            const files = [1, 2, 3].map((n) => fileOf(`photo-${n}.jpg`, 'image/jpeg'));
            const waiting: (() => void)[] = [];
            const slow = (file: File, path: string): FakeEntry => ({
                ...fileEntry(file, path),
                file: (ok) => waiting.push(() => ok(file)),
            });
            const tree = folderEntry(
                'photos',
                '/photos',
                files.map((file) => slow(file, `/photos/${file.name}`)),
            );
            await enter(root(), { items: [itemOf(tree)] });
            send(root(), 'drop', { items: [itemOf(tree)] });
            await settle();
            await settle();
            expect(status().textContent).toBe('Reading folders…');
            expect(message()!.textContent).toContain('Reading folders…');
            expect(message()!.querySelector('.animate-spin')).not.toBeNull();
            expect(message()!.textContent).toContain('Files read: 0');
            act(() => waiting.shift()!());
            await settle();
            expect(message()!.textContent).toContain('Files read: 0');
            act(() => void vi.advanceTimersByTime(200));
            await settle();
            expect(message()!.textContent).toContain('Files read: 1');
            act(() => waiting.shift()!());
            await settle();
            act(() => waiting.shift()!());
            for (let i = 0; i < 5; i += 1) await settle();
            expect(view.onFiles).toHaveBeenCalledTimes(1);
            expect(message()).toBeNull();
            expect(status().textContent).toBe('');
        });

        it('sorts by accept, maxBytes, maxFiles and folders into reject', async () => {
            const view = draw({
                accept: 'application/pdf,image/*',
                maxBytes: 10,
                maxFiles: 1,
                folders: false,
            });
            const movie = fileOf('test-ride.mov', 'video/quicktime');
            const big = fileOf('frame-crack.jpg', 'image/jpeg', 20);
            const first = fileOf('invoice-114.pdf', 'application/pdf');
            const second = fileOf('invoice-115.pdf', 'application/pdf');
            await dropOn(root(), {
                items: [
                    itemOf(fileEntry(movie, '/test-ride.mov')),
                    itemOf(fileEntry(big, '/frame-crack.jpg')),
                    itemOf(fileEntry(first, '/invoice-114.pdf')),
                    itemOf(fileEntry(second, '/invoice-115.pdf')),
                    itemOf(folderEntry('Job 1042', '/Job 1042', [])),
                ],
            });
            const taken = view.onFiles.mock.calls[0]![0];
            expect(taken.files.map((entry) => entry.path)).toEqual(['invoice-114.pdf']);
            const refused = view.onReject.mock.calls[0]![0];
            expect(refused.map((entry) => [entry.name, entry.reason])).toEqual([
                ['Job 1042', 'folder'],
                ['test-ride.mov', 'type'],
                ['frame-crack.jpg', 'size'],
                ['invoice-115.pdf', 'count'],
            ]);
            expect(refused[1]!.file).toBe(movie);
            expect(refused[0]!.file).toBeUndefined();
        });

        it('says the refusals in order in one alert, the summary first', async () => {
            draw({ accept: 'application/pdf' });
            const movie = fileOf('test-ride.mov', 'video/quicktime');
            await dropOn(root(), { items: [itemOf(fileEntry(movie, '/test-ride.mov'))] });
            const alerts = document.querySelectorAll('[role="alert"]');
            expect(alerts).toHaveLength(1);
            expect(alerts[0]!.getAttribute('data-slot')).toBe('drop-area-refusals');
            const lines = refusedLines();
            expect(lines.map((line) => line.textContent!.trim())).toEqual([
                'Files not uploaded: 1',
                '“test-ride.mov” is not a file type that can be uploaded here.',
            ]);
            for (const line of lines) {
                expect(line.parentElement).toBe(alerts[0]);
                expect(line.hasAttribute('role')).toBe(false);
                expect(line.className).toBe(DROP_AREA_REFUSAL);
            }
        });

        it('lists five of thirty refusals and counts the rest, in one alert', async () => {
            const view = draw({ accept: 'application/pdf' });
            const movies = Array.from({ length: 30 }, (_, n) =>
                fileOf(`test-ride-${n + 1}.mov`, 'video/quicktime'),
            );
            await dropOn(root(), {
                items: movies.map((movie) => itemOf(fileEntry(movie, `/${movie.name}`))),
            });
            expect(view.onReject.mock.calls[0]![0]).toHaveLength(30);
            expect(document.querySelectorAll('[role="alert"]')).toHaveLength(1);
            const lines = refusedLines().map((line) => line.textContent!.trim());
            expect(lines).toHaveLength(7);
            expect(lines[0]).toBe('Files not uploaded: 30');
            expect(lines[5]).toContain('test-ride-5.mov');
            expect(lines[6]).toBe('And 25 more');
        });

        it('says an item the engine gave no entry and no file as a dropped item', async () => {
            const view = draw();
            const sheet = fileOf('parts.pdf', 'application/pdf');
            await dropOn(root(), {
                items: [
                    itemOf(fileEntry(sheet, '/parts.pdf')),
                    { kind: 'file', type: '', webkitGetAsEntry: () => null },
                ],
            });
            expect(view.onFiles).toHaveBeenCalledTimes(1);
            expect(refusedLines().map((line) => line.textContent!.trim())).toEqual([
                'Files not uploaded: 1',
                'A dropped item could not be read.',
            ]);
        });

        it('replaces the lines on a later drop, and clearRefusals clears them', async () => {
            const view = draw({ accept: 'application/pdf' });
            const movie = fileOf('test-ride.mov', 'video/quicktime');
            const song = fileOf('bell.mp3', 'audio/mpeg');
            await dropOn(root(), { items: [itemOf(fileEntry(movie, '/test-ride.mov'))] });
            await dropOn(root(), { items: [itemOf(fileEntry(song, '/bell.mp3'))] });
            expect(refusedLines()[1]!.textContent).toContain('bell.mp3');
            expect(refusedLines()).toHaveLength(2);
            act(() => view.ref.current!.clearRefusals());
            expect(refusedLines()).toHaveLength(0);
        });
    });

    describe('while reading', () => {
        function slowTree(): { tree: FakeEntry; waiting: (() => void)[] } {
            const waiting: (() => void)[] = [];
            const files = [1, 2, 3].map((n) => fileOf(`photo-${n}.jpg`, 'image/jpeg'));
            const tree = folderEntry(
                'photos',
                '/photos',
                files.map((file) => ({
                    ...fileEntry(file, `/photos/${file.name}`),
                    file: (ok: (file: File) => void) => waiting.push(() => ok(file)),
                })),
            );
            return { tree, waiting };
        }

        it('keeps the reading panel through a drag, and refuses a second drop', async () => {
            const view = draw();
            const { tree, waiting } = slowTree();
            await enter(root(), { items: [itemOf(tree)] });
            send(root(), 'drop', { items: [itemOf(tree)] });
            await settle();
            await settle();
            const second = fileOf('invoice-114.pdf', 'application/pdf');
            const init = { items: [itemOf(fileEntry(second, '/invoice-114.pdf'))] };
            await enter(child(), init);
            const over = send(child(), 'dragover', init);
            await settle();
            expect(over.dataTransfer!.dropEffect).toBe('none');
            expect(layer()).toBeNull();
            expect(message()!.textContent).toContain('Reading folders…');
            const drop = send(child(), 'drop', init);
            await settle();
            expect(drop.defaultPrevented).toBe(true);
            expect(message()!.textContent).toContain('Reading folders…');
            while (waiting.length > 0) {
                act(() => waiting.shift()!());
                await settle();
            }
            for (let i = 0; i < 5; i += 1) await settle();
            expect(view.onFiles).toHaveBeenCalledTimes(1);
            expect(view.onFiles.mock.calls[0]![0].files.map((entry) => entry.file.name)).toEqual([
                'photo-1.jpg',
                'photo-2.jpg',
                'photo-3.jpg',
            ]);
            expect(view.onReject).not.toHaveBeenCalled();
            expect(message()).toBeNull();
        });

        it('holds one count timer for a walk, and none once it is sorted', async () => {
            vi.useFakeTimers();
            draw();
            const { tree, waiting } = slowTree();
            await enter(root(), { items: [itemOf(tree)] });
            send(root(), 'drop', { items: [itemOf(tree)] });
            await settle();
            act(() => waiting.shift()!());
            await settle();
            act(() => waiting.shift()!());
            await settle();
            expect(vi.getTimerCount()).toBe(1);
            act(() => waiting.shift()!());
            for (let i = 0; i < 5; i += 1) await settle();
            expect(vi.getTimerCount()).toBe(0);
        });
    });

    describe('nested', () => {
        function nest(inner: Props) {
            const onOuter = vi.fn();
            const onInner = vi.fn();
            render(
                <DropArea data-testid="outer" onFiles={onOuter}>
                    <DropArea {...inner} onFiles={onInner}>
                        <span data-testid="child">Invoice 114.pdf</span>
                    </DropArea>
                </DropArea>,
            );
            return { onOuter, onInner };
        }

        it('lets the inner area take the drop, and the outer one names it and stands back', async () => {
            const { onOuter, onInner } = nest({ target: 'Invoices' });
            const sheet = fileOf('invoice-114.pdf', 'application/pdf');
            const init = { items: [itemOf(fileEntry(sheet, '/invoice-114.pdf'))] };
            await enter(child(), init);
            send(child(), 'dragover', init);
            await settle();
            const messages = document.querySelectorAll('[data-slot="drop-area-message"]');
            expect(messages).toHaveLength(2);
            expect(messages[0]!.textContent).toContain('Drop files to upload them to Invoices');
            expect(messages[1]!.textContent).toContain('Drop to upload into “Invoices”');
            expect(document.querySelectorAll('[data-slot="drop-area-layer"]')).toHaveLength(1);
            send(child(), 'drop', init);
            for (let i = 0; i < 5; i += 1) await settle();
            expect(onInner).toHaveBeenCalledTimes(1);
            expect(onOuter).not.toHaveBeenCalled();
        });

        it('draws nothing in the outer area over an unnamed inner one', async () => {
            const { onOuter, onInner } = nest({});
            const sheet = fileOf('invoice-114.pdf', 'application/pdf');
            const init = { items: [itemOf(fileEntry(sheet, '/invoice-114.pdf'))] };
            await enter(child(), init);
            send(child(), 'dragover', init);
            await settle();
            expect(document.querySelectorAll('[data-slot="drop-area-message"]')).toHaveLength(1);
            send(child(), 'drop', init);
            for (let i = 0; i < 5; i += 1) await settle();
            expect(onInner).toHaveBeenCalledTimes(1);
            expect(onOuter).not.toHaveBeenCalled();
        });
    });

    describe('disabled', () => {
        it('draws nothing, refuses the drop effect and emits nothing on drop', async () => {
            const view = draw({ disabled: true });
            const over = await enter();
            expect(over.dataTransfer!.dropEffect).toBe('none');
            expect(layer()).toBeNull();
            expect(message()).toBeNull();
            const pdf = fileOf('invoice-114.pdf', 'application/pdf');
            const dropped = await dropOn(root(), { items: [itemOf(fileEntry(pdf, '/a.pdf'))] });
            expect(dropped.defaultPrevented).toBe(true);
            expect(view.onFiles).not.toHaveBeenCalled();
        });

        it('with a reason shows the lock, the reason and the target', async () => {
            draw({ disabledReason: 'The job is closed.', target: 'Job #1042' });
            await enter();
            expect(layer()).toBeNull();
            expect(message()!.textContent).toContain("You can't upload to Job #1042");
            expect(message()!.textContent).toContain('The job is closed.');
            expect(message()!.querySelector('rect')).not.toBeNull();
        });

        it('lets a target inside take the files while it is disabled itself', async () => {
            for (const props of [
                { disabledReason: 'The list takes no files.' },
                { disabled: true },
            ]) {
                draw(props);
                child().addEventListener('dragover', (event) => {
                    claimDrop(event as DragEvent, 'Invoices');
                    (event as DragEvent).dataTransfer!.dropEffect = 'copy';
                });
                await enter();
                const over = send(child(), 'dragover');
                await settle();
                expect(over.dataTransfer!.dropEffect).toBe('copy');
                if (props.disabledReason === undefined) expect(message()).toBeNull();
                else expect(message()!.textContent).toContain('Drop to upload into “Invoices”');
                send(root(), 'dragover');
                await settle();
                if (props.disabledReason === undefined) expect(message()).toBeNull();
                else expect(message()!.textContent).toContain('The list takes no files.');
                cleanup();
            }
        });
    });

    describe('slot', () => {
        it('hands the message slot the state and the name', async () => {
            vi.useFakeTimers();
            const seen: string[] = [];
            const message = (props: { state: string; name?: string }) => {
                seen.push(`${props.state}:${props.name ?? ''}`);
                return <span data-testid="own">{props.state}</span>;
            };
            const view = draw({ accept: 'application/pdf', message });
            await enter();
            let claim = false;
            child().addEventListener('dragover', (event) => {
                if (claim) claimDrop(event as DragEvent, 'Invoices');
            });
            claim = true;
            send(child(), 'dragover');
            await settle();
            claim = false;
            send(root(), 'dragover', { items: [{ kind: 'file', type: 'audio/mpeg' }] });
            await settle();
            const waiting: (() => void)[] = [];
            const pdf = fileOf('a.pdf', 'application/pdf');
            const slow: FakeEntry = {
                ...fileEntry(pdf, '/a.pdf'),
                file: (ok) => waiting.push(() => ok(pdf)),
            };
            send(root(), 'drop', { items: [itemOf(slow)] });
            await settle();
            view.rerender({ disabledReason: 'Closed' });
            act(() => waiting.shift()!());
            for (let i = 0; i < 5; i += 1) await settle();
            await enter();
            expect(seen).toContain('over:');
            expect(seen).toContain('into:Invoices');
            expect(seen).toContain('refused:');
            expect(seen).toContain('reading:');
            expect(seen).toContain('disabled:');
            expect(document.querySelector('[data-testid="own"]')).not.toBeNull();
        });
    });

    describe('attributes', () => {
        it('lands class and attributes on the root', async () => {
            draw({ className: 'rounded-xl' });
            expect(root().getAttribute('data-testid')).toBe('area');
            expect(root().className).toContain('rounded-xl');
            expect(root().className).toContain('relative');
            await enter();
            expect(message()!.getAttribute('aria-hidden')).toBe('true');
        });

        it("runs a consumer's dragover before the area's", () => {
            let atConsumer: boolean | undefined;
            render(<DropArea onDragOver={(event) => (atConsumer = event.defaultPrevented)} />);
            const event = send(root(), 'dragover');
            expect(atConsumer).toBe(false);
            expect(event.defaultPrevented).toBe(true);
        });

        it('removes the very listeners it added when it unmounts mid-drag', async () => {
            const view = draw();
            const added = vi.spyOn(document, 'addEventListener');
            const removed = vi.spyOn(document, 'removeEventListener');
            await enter();
            const ours = added.mock.calls.filter((call) =>
                ['dragenter', 'dragover', 'drop', 'dragend'].includes(call[0]),
            );
            expect(ours.map((call) => call[0]).sort()).toEqual([
                'dragend',
                'dragenter',
                'dragover',
                'drop',
                'drop',
            ]);
            view.unmount();
            for (const [type, listener, options] of ours) {
                expect(
                    removed.mock.calls.some(
                        (call) =>
                            call[0] === type &&
                            call[1] === listener &&
                            Boolean(call[2]) === Boolean(options),
                    ),
                    `${type} removed`,
                ).toBe(true);
            }
        });
    });
});
