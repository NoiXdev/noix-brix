import { afterEach, describe, expect, it, vi } from 'vitest';
import { matchesAccept, pickFiles, readDroppedFiles } from './dragItems';

// A fake of the engines' entry tree: what `webkitGetAsEntry()` returns. jsdom has none.
interface FakeEntry {
    isFile: boolean;
    isDirectory: boolean;
    name: string;
    fullPath: string;
    file?: (ok: (file: File) => void, fail: (error: unknown) => void) => void;
    createReader?: () => {
        readEntries: (ok: (entries: FakeEntry[]) => void, fail: (error: unknown) => void) => void;
    };
}

const fileOf = (name: string, type = ''): File => new File(['x'], name, { type });

function fileEntry(fullPath: string, options: { fails?: boolean } = {}): FakeEntry {
    const name = fullPath.slice(fullPath.lastIndexOf('/') + 1);
    return {
        isFile: true,
        isDirectory: false,
        name,
        fullPath,
        file: (ok, fail) =>
            queueMicrotask(() =>
                options.fails ? fail(new Error('gone')) : ok(fileOf(name, 'image/jpeg')),
            ),
    };
}

/** A folder whose reader hands its children out at most `batch` at a time, then `[]`. */
function folderEntry(
    fullPath: string,
    children: FakeEntry[],
    options: { batch?: number; fails?: boolean } = {},
): FakeEntry & { reads: number } {
    const name = fullPath.slice(fullPath.lastIndexOf('/') + 1);
    const entry = {
        isFile: false,
        isDirectory: true,
        name,
        fullPath,
        reads: 0,
        createReader: () => {
            let at = 0;
            return {
                readEntries: (ok: (entries: FakeEntry[]) => void, fail: (e: unknown) => void) => {
                    entry.reads += 1;
                    queueMicrotask(() => {
                        if (options.fails) return fail(new Error('denied'));
                        const next = children.slice(at, at + (options.batch ?? 100));
                        at += next.length;
                        ok(next);
                    });
                },
            };
        },
    };
    return entry;
}

interface ItemStub {
    kind: string;
    type: string;
    webkitGetAsEntry?: () => FakeEntry | null;
    getAsFile?: () => File | null;
}

function dropOf(items: ItemStub[], files: File[] = []): DragEvent {
    const event = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', {
        value: { types: ['Files'], items, files, getData: () => '' },
    });
    return event as DragEvent;
}

const entryItem = (entry: FakeEntry): ItemStub => ({
    kind: 'file',
    type: '',
    webkitGetAsEntry: () => entry,
});

const JOB = (): FakeEntry & { reads: number } =>
    folderEntry(
        '/Job 1042',
        [
            fileEntry('/Job 1042/invoice.pdf'),
            folderEntry(
                '/Job 1042/photos',
                [
                    fileEntry('/Job 1042/photos/front-wheel.jpg'),
                    fileEntry('/Job 1042/photos/rear-hub.jpg'),
                    fileEntry('/Job 1042/photos/chain.jpg'),
                    fileEntry('/Job 1042/photos/saddle.jpg'),
                ],
                { batch: 3 },
            ),
            folderEntry('/Job 1042/empty', []),
            fileEntry('/Job 1042/parts.csv'),
        ],
        { batch: 3 },
    );

afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

describe('readDroppedFiles', () => {
    it('reads flat files with a path that is their name', async () => {
        const result = await readDroppedFiles(
            dropOf([entryItem(fileEntry('/front-wheel.jpg')), entryItem(fileEntry('/chain.jpg'))]),
        );
        expect(result.files.map((dropped) => dropped.path)).toEqual([
            'front-wheel.jpg',
            'chain.jpg',
        ]);
        expect(result.files[0]!.file.name).toBe('front-wheel.jpg');
        expect(result).toMatchObject({ folders: [], unwalked: [], unreadable: [] });
    });

    it('walks a folder of two levels through every batch of its reader', async () => {
        const job = JOB();
        const result = await readDroppedFiles(dropOf([entryItem(job)]));
        expect(result.files.map((dropped) => dropped.path)).toEqual([
            'Job 1042/invoice.pdf',
            'Job 1042/photos/front-wheel.jpg',
            'Job 1042/photos/rear-hub.jpg',
            'Job 1042/photos/chain.jpg',
            'Job 1042/photos/saddle.jpg',
            'Job 1042/parts.csv',
        ]);
        // Five entries at three per call: two calls with entries, then the empty one.
        expect(job.reads).toBe(3);
    });

    it('lists every folder it walked, an empty one included, in walk order', async () => {
        const result = await readDroppedFiles(dropOf([entryItem(JOB())]));
        expect(result.folders).toEqual(['Job 1042', 'Job 1042/photos', 'Job 1042/empty']);
    });

    it('takes every entry before its first await', async () => {
        const items = [entryItem(fileEntry('/front-wheel.jpg')), entryItem(JOB())];
        const pending = readDroppedFiles(dropOf(items));
        // An engine empties the list once the drop handler returns.
        items.length = 0;
        const result = await pending;
        expect(result.files).toHaveLength(7);
    });

    it('falls back on the files where the engine gives no entries', async () => {
        const files = [fileOf('front-wheel.jpg', 'image/jpeg'), fileOf('invoice.pdf')];
        const result = await readDroppedFiles(
            dropOf(
                files.map((file) => ({ kind: 'file', type: file.type })),
                files,
            ),
        );
        expect(result.files).toEqual([
            { file: files[0], path: 'front-wheel.jpg' },
            { file: files[1], path: 'invoice.pdf' },
        ]);
    });

    it('leaves top-level folders unwalked with folders: false', async () => {
        const job = JOB();
        const result = await readDroppedFiles(
            dropOf([entryItem(job), entryItem(fileEntry('/chain.jpg'))]),
            { folders: false },
        );
        expect(result.unwalked).toEqual(['Job 1042']);
        expect(result.folders).toEqual([]);
        expect(result.files.map((dropped) => dropped.path)).toEqual(['chain.jpg']);
        expect(job.reads).toBe(0);
    });

    it('names a file it could not read and reads the rest', async () => {
        const folder = folderEntry('/Job 1043', [
            fileEntry('/Job 1043/a.jpg'),
            fileEntry('/Job 1043/b.jpg', { fails: true }),
            fileEntry('/Job 1043/c.jpg'),
        ]);
        const result = await readDroppedFiles(dropOf([entryItem(folder)]));
        expect(result.unreadable).toEqual(['Job 1043/b.jpg']);
        expect(result.files.map((dropped) => dropped.path)).toEqual([
            'Job 1043/a.jpg',
            'Job 1043/c.jpg',
        ]);
    });

    it('names a folder it could not list and never rejects', async () => {
        const result = await readDroppedFiles(
            dropOf([entryItem(folderEntry('/Locked', [], { fails: true }))]),
        );
        expect(result.unreadable).toEqual(['Locked']);
    });

    it('reports the running count of files read, after each file', async () => {
        const seen: number[] = [];
        await readDroppedFiles(dropOf([entryItem(JOB())]), {
            onProgress: (count) => seen.push(count),
        });
        expect(seen).toEqual([1, 2, 3, 4, 5, 6]);
    });

    it('keeps a file read when the progress callback throws', async () => {
        const result = await readDroppedFiles(dropOf([entryItem(fileEntry('/chain.jpg'))]), {
            onProgress: () => {
                throw new Error('caller failed');
            },
        });
        expect(result.files.map((dropped) => dropped.path)).toEqual(['chain.jpg']);
        expect(result.unreadable).toEqual([]);
    });

    it('counts an item that gives neither an entry nor a file as unreadable', async () => {
        const result = await readDroppedFiles(
            dropOf([
                { kind: 'file', type: '', webkitGetAsEntry: () => null, getAsFile: () => null },
                entryItem(fileEntry('/chain.jpg')),
            ]),
        );
        expect(result.unreadable).toEqual(['']);
        expect(result.files.map((dropped) => dropped.path)).toEqual(['chain.jpg']);
    });

    it('takes a file from another realm, which is no File here', async () => {
        const foreign = { name: 'invoice.pdf', type: 'application/pdf', size: 1 } as File;
        const result = await readDroppedFiles(dropOf([{ kind: 'file', type: '' }], [foreign]));
        expect(result.files).toEqual([{ file: foreign, path: 'invoice.pdf' }]);
    });

    it('reads an empty shape from a drop with no transfer', async () => {
        const event = new Event('drop') as DragEvent;
        expect(await readDroppedFiles(event)).toEqual({
            files: [],
            folders: [],
            unwalked: [],
            unreadable: [],
        });
    });
});

describe('matchesAccept', () => {
    const pdf = { name: 'Invoice 1042.PDF', type: 'application/pdf' };
    const photo = { name: 'front-wheel.jpg', type: 'image/jpeg' };
    const untyped = { name: 'parts.csv', type: '' };

    it('matches an extension at the end of the name, in any case', () => {
        expect(matchesAccept(pdf, '.pdf')).toBe(true);
        expect(matchesAccept(photo, '.PDF')).toBe(false);
    });

    it('matches a type family by its prefix', () => {
        expect(matchesAccept(photo, 'image/*')).toBe(true);
        expect(matchesAccept(pdf, 'image/*')).toBe(false);
    });

    it('matches a full type exactly', () => {
        expect(matchesAccept(pdf, ' Application/PDF ')).toBe(true);
        expect(matchesAccept(photo, 'image/png')).toBe(false);
    });

    it('takes any token of a list', () => {
        expect(matchesAccept(photo, 'application/pdf, image/*')).toBe(true);
    });

    it('matches a file with no type by a common extension the table maps', () => {
        expect(matchesAccept(untyped, 'text/csv')).toBe(true);
        expect(matchesAccept(untyped, '.csv')).toBe(true);
        expect(matchesAccept({ name: 'Job 1042.DOCX', type: '' }, 'application/msword')).toBe(
            false,
        );
    });

    it('matches through a type family by the table', () => {
        expect(matchesAccept(untyped, 'text/*')).toBe(true);
        expect(matchesAccept({ name: 'front-wheel.HEIC', type: '' }, 'image/*')).toBe(true);
        expect(matchesAccept({ name: 'front-wheel.heic', type: '' }, 'video/*')).toBe(false);
    });

    it('matches a file the system typed otherwise by its extension', () => {
        // A spreadsheet program on one desktop system reports every CSV as its own type.
        const sheet = { name: 'parts.csv', type: 'application/vnd.ms-excel' };
        expect(matchesAccept(sheet, 'text/csv')).toBe(true);
        expect(matchesAccept(sheet, 'application/pdf')).toBe(false);
    });

    it('refuses a file with no type and an extension the table does not map', () => {
        const notes = { name: 'workshop-notes.md', type: '' };
        expect(matchesAccept(notes, 'text/plain')).toBe(false);
        expect(matchesAccept(notes, 'text/*')).toBe(false);
        expect(matchesAccept(notes, 'text/plain, .md')).toBe(true);
        expect(matchesAccept({ name: 'README', type: '' }, 'text/plain')).toBe(false);
    });

    it('ignores tokens of none of the three forms', () => {
        expect(matchesAccept(photo, 'pdf, application/pdf')).toBe(false);
        expect(matchesAccept(pdf, 'pdf, application/pdf')).toBe(true);
    });

    it('takes every file when accept holds no valid token', () => {
        for (const accept of ['*/*', '*', 'pdf', 'image', '*/*, pdf']) {
            expect(matchesAccept(photo, accept), accept).toBe(true);
            expect(matchesAccept(untyped, accept), accept).toBe(true);
        }
    });

    it('takes every file with an empty accept', () => {
        expect(matchesAccept(untyped, '')).toBe(true);
        expect(matchesAccept(photo, ' , ')).toBe(true);
    });
});

describe('pickFiles', () => {
    /** The input `pickFiles` appended, caught as it is clicked. */
    function catchInput(): { input: () => HTMLInputElement } {
        let caught: HTMLInputElement | null = null;
        vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
        return {
            input: () =>
                (caught ??= document.body.querySelector<HTMLInputElement>('input[type="file"]'))!,
        };
    }

    it('sets accept, multiple and the folder attribute on a hidden input in the body', () => {
        const { input } = catchInput();
        void pickFiles({ accept: 'image/*', multiple: true, folder: true });
        expect(input().type).toBe('file');
        expect(input().hidden).toBe(true);
        expect(input().accept).toBe('image/*');
        expect(input().multiple).toBe(true);
        expect(input().hasAttribute('webkitdirectory')).toBe(true);
        expect(input().isConnected).toBe(true);
        input().dispatchEvent(new Event('cancel'));
    });

    it('sets no folder attribute without folder', () => {
        const { input } = catchInput();
        void pickFiles();
        expect(input().hasAttribute('webkitdirectory')).toBe(false);
        expect(input().multiple).toBe(false);
        input().dispatchEvent(new Event('cancel'));
    });

    it('resolves on change with paths and folders, and removes the input', async () => {
        const { input } = catchInput();
        const pending = pickFiles({ folder: true });
        const photo = fileOf('front-wheel.jpg', 'image/jpeg');
        const invoice = fileOf('invoice.pdf', 'application/pdf');
        Object.defineProperty(photo, 'webkitRelativePath', {
            value: 'Job 1042/photos/front-wheel.jpg',
        });
        Object.defineProperty(invoice, 'webkitRelativePath', { value: 'Job 1042/invoice.pdf' });
        Object.defineProperty(input(), 'files', { value: [photo, invoice] });
        input().dispatchEvent(new Event('change'));

        expect(await pending).toEqual({
            files: [
                { file: photo, path: 'Job 1042/photos/front-wheel.jpg' },
                { file: invoice, path: 'Job 1042/invoice.pdf' },
            ],
            folders: ['Job 1042', 'Job 1042/photos'],
            unwalked: [],
            unreadable: [],
        });
        expect(input().isConnected).toBe(false);
    });

    it('takes the name as the path of a file picked on its own', async () => {
        const { input } = catchInput();
        const pending = pickFiles();
        const photo = fileOf('front-wheel.jpg', 'image/jpeg');
        Object.defineProperty(input(), 'files', { value: [photo] });
        input().dispatchEvent(new Event('change'));
        expect((await pending).files).toEqual([{ file: photo, path: 'front-wheel.jpg' }]);
    });

    it('resolves empty on cancel and removes the input', async () => {
        const { input } = catchInput();
        const pending = pickFiles();
        input().dispatchEvent(new Event('cancel'));
        expect(await pending).toEqual({ files: [], folders: [], unwalked: [], unreadable: [] });
        expect(input().isConnected).toBe(false);
    });
});
