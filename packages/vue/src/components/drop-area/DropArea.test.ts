import { claimDrop, DRAG_ITEMS_TYPE } from '@noix-dev/brix-core';
import type { DroppedFiles } from '@noix-dev/brix-core';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import DropArea from './DropArea.vue';
import { DROP_AREA_EDGE, DROP_AREA_EDGE_REFUSED, DROP_AREA_REFUSAL } from './dropAreaClasses';
import type { DropAreaRefusal } from './types';

enableAutoUnmount(afterEach);
afterEach(() => {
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

function draw(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    return mount(DropArea, {
        attachTo: document.body,
        props: { 'data-testid': 'area', ...props },
        slots: {
            default: () => [
                h('div', { 'data-testid': 'region' }, [
                    h('span', { 'data-testid': 'child' }, 'Invoice 114.pdf'),
                ]),
            ],
            ...slots,
        },
    });
}

const root = () => document.querySelector<HTMLElement>('[data-slot="drop-area"]')!;
const layer = () => document.querySelector<HTMLElement>('[data-slot="drop-area-layer"]');
const message = () => document.querySelector<HTMLElement>('[data-slot="drop-area-message"]');
const refusedLines = () =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-slot="drop-area-refused"]'));
const status = () => document.querySelector<HTMLElement>('[data-slot="drop-area-status"]')!;
const child = () => document.querySelector<HTMLElement>('[data-testid="child"]')!;

async function enter(el: Element = root(), init: DragInit = {}): Promise<DragEvent> {
    const event = fire(el, 'dragenter', init);
    await flushPromises();
    return event;
}

async function dropOn(el: Element, init: DragInit): Promise<DragEvent> {
    await enter(el, init);
    fire(el, 'dragover', init);
    const event = fire(el, 'drop', init);
    await flushPromises();
    await flushPromises();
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
            expect(spy).not.toHaveBeenCalled();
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
            const wrapper = draw({ target: 'Job #1042' });
            await enter();
            expect(message()!.textContent).toContain('Drop files to upload them to Job #1042');
            await wrapper.setProps({ label: 'Drop the photos here', hint: 'PDF or images' });
            fire(root(), 'dragover');
            await flushPromises();
            expect(message()!.textContent).toContain('Drop the photos here');
            expect(message()!.textContent).toContain('PDF or images');
        });

        it('does not flicker while the drag crosses a child', async () => {
            draw();
            await enter(root());
            await enter(child());
            fire(root(), 'dragleave');
            await flushPromises();
            expect(layer()).not.toBeNull();
            fire(child(), 'dragleave');
            await flushPromises();
            expect(layer()).toBeNull();
        });

        it('lets the drag go after 1000 ms without a dragover, not at 999', async () => {
            vi.useFakeTimers();
            draw();
            await enter();
            vi.advanceTimersByTime(999);
            await flushPromises();
            expect(layer()).not.toBeNull();
            vi.advanceTimersByTime(1);
            await flushPromises();
            expect(layer()).toBeNull();
        });
    });

    describe('not for brix items', () => {
        it('leaves a drag of brix items, links and text untouched', async () => {
            draw();
            for (const types of [[DRAG_ITEMS_TYPE, 'Files'], ['text/uri-list']]) {
                const entered = await enter(root(), { types });
                const over = fire(root(), 'dragover', { types });
                const dropped = fire(root(), 'drop', { types });
                await flushPromises();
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
            const wrapper = draw();
            let claim = true;
            child().addEventListener('dragover', (event) => {
                if (claim) claimDrop(event as DragEvent, 'Invoices');
            });
            await enter(child());
            fire(child(), 'dragover');
            await flushPromises();
            expect(layer()).toBeNull();
            expect(message()!.textContent).toContain('Drop to upload into “Invoices”');
            claim = false;
            fire(child(), 'dragover');
            await flushPromises();
            expect(layer()!.className).toContain(DROP_AREA_EDGE);
            claim = true;
            const pdf = fileOf('invoice-114.pdf', 'application/pdf');
            fire(child(), 'dragover');
            child().addEventListener('drop', (event) => claimDrop(event as DragEvent, 'Invoices'));
            fire(child(), 'drop', { items: [itemOf(fileEntry(pdf, '/invoice-114.pdf'))] });
            await flushPromises();
            expect(wrapper.emitted('files')).toBeUndefined();
            expect(message()).toBeNull();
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
            const over = fire(root(), 'dragover', movies);
            await flushPromises();
            expect(layer()!.className).toContain(DROP_AREA_EDGE_REFUSED);
            expect(message()!.textContent).toContain("These files can't be uploaded here");
            expect(message()!.querySelector('circle')).not.toBeNull();
            expect(over.dataTransfer!.dropEffect).toBe('none');

            const folder = { items: [{ kind: 'file', type: '' }] };
            const next = fire(root(), 'dragover', folder);
            await flushPromises();
            expect(layer()!.className).toContain(DROP_AREA_EDGE);
            expect(next.dataTransfer!.dropEffect).toBe('copy');
        });
    });

    describe('drop', () => {
        it('takes a drop on a plain child of the area', async () => {
            const wrapper = draw();
            const pdf = fileOf('invoice-114.pdf', 'application/pdf');
            const event = await dropOn(child(), {
                items: [itemOf(fileEntry(pdf, '/invoice-114.pdf'), 'application/pdf')],
            });
            expect(event.defaultPrevented).toBe(true);
            const files = wrapper.emitted('files')![0]![0] as DroppedFiles;
            expect(files.files.map((entry) => entry.path)).toEqual(['invoice-114.pdf']);
            expect(layer()).toBeNull();
        });

        it('lets a shown layer go on a drop elsewhere in the document', async () => {
            draw();
            const elsewhere = document.createElement('div');
            document.body.append(elsewhere);
            await enter();
            expect(layer()).not.toBeNull();
            fire(elsewhere, 'drop');
            await flushPromises();
            expect(layer()).toBeNull();
            elsewhere.remove();
        });

        it('hands on flat files once, with their paths', async () => {
            const wrapper = draw();
            const a = fileOf('front-wheel.jpg', 'image/jpeg');
            const b = fileOf('invoice-114.pdf', 'application/pdf');
            await dropOn(root(), {
                items: [
                    itemOf(fileEntry(a, '/front-wheel.jpg')),
                    itemOf(fileEntry(b, '/invoice-114.pdf')),
                ],
            });
            expect(wrapper.emitted('files')).toHaveLength(1);
            const files = wrapper.emitted('files')![0]![0] as DroppedFiles;
            expect(files.files.map((entry) => entry.path)).toEqual([
                'front-wheel.jpg',
                'invoice-114.pdf',
            ]);
            expect(wrapper.emitted('reject')).toBeUndefined();
        });

        it('walks a folder tree, the empty folder included', async () => {
            const wrapper = draw();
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
            const files = wrapper.emitted('files')![0]![0] as DroppedFiles;
            expect(files.files.map((entry) => entry.path)).toEqual([
                'Job 1042/photos/front-wheel.jpg',
                'Job 1042/parts.pdf',
            ]);
            expect(files.folders).toEqual(['Job 1042', 'Job 1042/photos', 'Job 1042/empty']);
        });

        it('says it is reading, with the spinner and a count written at most every 200 ms', async () => {
            vi.useFakeTimers();
            const wrapper = draw();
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
            fire(root(), 'drop', { items: [itemOf(tree)] });
            await flushPromises();
            expect(status().textContent).toBe('Reading folders…');
            expect(message()!.textContent).toContain('Reading folders…');
            expect(message()!.querySelector('.animate-spin')).not.toBeNull();
            expect(message()!.textContent).toContain('Files read: 0');
            waiting.shift()!();
            await flushPromises();
            expect(message()!.textContent).toContain('Files read: 0');
            vi.advanceTimersByTime(200);
            await flushPromises();
            expect(message()!.textContent).toContain('Files read: 1');
            waiting.shift()!();
            await flushPromises();
            waiting.shift()!();
            await flushPromises();
            await flushPromises();
            expect(wrapper.emitted('files')).toHaveLength(1);
            expect(message()).toBeNull();
            expect(status().textContent).toBe('');
        });

        it('sorts by accept, maxBytes, maxFiles and folders into reject', async () => {
            const wrapper = draw({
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
            const taken = wrapper.emitted('files')![0]![0] as DroppedFiles;
            expect(taken.files.map((entry) => entry.path)).toEqual(['invoice-114.pdf']);
            const refused = wrapper.emitted('reject')![0]![0] as DropAreaRefusal[];
            expect(refused.map((entry) => [entry.name, entry.reason])).toEqual([
                ['Job 1042', 'folder'],
                ['test-ride.mov', 'type'],
                ['frame-crack.jpg', 'size'],
                ['invoice-115.pdf', 'count'],
            ]);
            expect(refused[1]!.file).toBe(movie);
            expect(refused[0]!.file).toBeUndefined();
        });

        it('says the refusals in order, the summary first, each an alert', async () => {
            draw({ accept: 'application/pdf' });
            const movie = fileOf('test-ride.mov', 'video/quicktime');
            await dropOn(root(), { items: [itemOf(fileEntry(movie, '/test-ride.mov'))] });
            const lines = refusedLines();
            expect(lines.map((line) => line.textContent!.trim())).toEqual([
                'Files not uploaded: 1',
                '“test-ride.mov” is not a file type that can be uploaded here.',
            ]);
            for (const line of lines) {
                expect(line.getAttribute('role')).toBe('alert');
                expect(line.className).toBe(DROP_AREA_REFUSAL);
            }
        });

        it('replaces the lines on a later drop, and clearRefusals clears them', async () => {
            const wrapper = draw({ accept: 'application/pdf' });
            const movie = fileOf('test-ride.mov', 'video/quicktime');
            const song = fileOf('bell.mp3', 'audio/mpeg');
            await dropOn(root(), { items: [itemOf(fileEntry(movie, '/test-ride.mov'))] });
            await dropOn(root(), { items: [itemOf(fileEntry(song, '/bell.mp3'))] });
            expect(refusedLines()[1]!.textContent).toContain('bell.mp3');
            expect(refusedLines()).toHaveLength(2);
            (wrapper.vm as unknown as { clearRefusals(): void }).clearRefusals();
            await flushPromises();
            expect(refusedLines()).toHaveLength(0);
        });
    });

    describe('disabled', () => {
        it('draws nothing, refuses the drop effect and emits nothing on drop', async () => {
            const wrapper = draw({ disabled: true });
            const over = await enter();
            expect(over.dataTransfer!.dropEffect).toBe('none');
            expect(layer()).toBeNull();
            expect(message()).toBeNull();
            const pdf = fileOf('invoice-114.pdf', 'application/pdf');
            const dropped = await dropOn(root(), { items: [itemOf(fileEntry(pdf, '/a.pdf'))] });
            expect(dropped.defaultPrevented).toBe(true);
            expect(wrapper.emitted('files')).toBeUndefined();
        });

        it('with a reason shows the lock, the reason and the target', async () => {
            draw({ disabledReason: 'The job is closed.', target: 'Job #1042' });
            await enter();
            expect(layer()).toBeNull();
            expect(message()!.textContent).toContain("You can't upload to Job #1042");
            expect(message()!.textContent).toContain('The job is closed.');
            expect(message()!.querySelector('rect')).not.toBeNull();
        });
    });

    describe('slot', () => {
        it('hands the message slot the state and the name', async () => {
            vi.useFakeTimers();
            const seen: string[] = [];
            const message = (props: { state: string; name?: string }) => {
                seen.push(`${props.state}:${props.name ?? ''}`);
                return h('span', { 'data-testid': 'own' }, props.state);
            };
            const wrapper = draw({ accept: 'application/pdf' }, { message });
            await enter();
            let claim = false;
            child().addEventListener('dragover', (event) => {
                if (claim) claimDrop(event as DragEvent, 'Invoices');
            });
            claim = true;
            fire(child(), 'dragover');
            await flushPromises();
            claim = false;
            fire(root(), 'dragover', { items: [{ kind: 'file', type: 'audio/mpeg' }] });
            await flushPromises();
            const waiting: (() => void)[] = [];
            const pdf = fileOf('a.pdf', 'application/pdf');
            const slow: FakeEntry = {
                ...fileEntry(pdf, '/a.pdf'),
                file: (ok) => waiting.push(() => ok(pdf)),
            };
            fire(root(), 'drop', { items: [itemOf(slow)] });
            await flushPromises();
            await wrapper.setProps({ disabledReason: 'Closed' });
            waiting.shift()!();
            await flushPromises();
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
            draw({ class: 'rounded-xl' });
            expect(root().getAttribute('data-testid')).toBe('area');
            expect(root().className).toContain('rounded-xl');
            expect(root().className).toContain('relative');
            await enter();
            expect(message()!.getAttribute('aria-hidden')).toBe('true');
        });

        it("runs a consumer's dragover before the area's", async () => {
            let atConsumer: boolean | undefined;
            mount(DropArea, {
                attachTo: document.body,
                attrs: {
                    onDragover: (event: Event) => (atConsumer = event.defaultPrevented),
                },
            });
            const event = fire(root(), 'dragover');
            expect(atConsumer).toBe(false);
            expect(event.defaultPrevented).toBe(true);
        });

        it('removes its document listeners when it unmounts mid-drag', async () => {
            const wrapper = draw();
            const spy = vi.spyOn(document, 'removeEventListener');
            await enter();
            wrapper.unmount();
            const removed = spy.mock.calls.map((call) => call[0]);
            expect(removed).toEqual(
                expect.arrayContaining(['dragenter', 'dragover', 'drop', 'dragend']),
            );
        });
    });
});
