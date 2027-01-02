/**
 * Native drag and drop across families (ADR 0040): the payload a source writes, the readers a
 * target asks on `dragenter`, `dragover` and `drop`, the claim an inner target makes so an outer
 * one stands back, a presence tracker that does not flicker over children, and the readers of a
 * dropped or picked set of files. Framework-free, so both component packages read one rule. Every
 * helper takes the native `DragEvent`: a React caller passes `event.nativeEvent`.
 *
 * Nothing runs at import: the in-page record and the claim map are created by the first write and
 * the first claim, which only an event handler makes.
 */

/** The type brix items travel under. Lower case, because engines lower-case types. */
export const DRAG_ITEMS_TYPE = 'application/x-brix-items+json';

/**
 * How long a target waits for the next dragover before it assumes the drag is gone. Engines raise
 * a dragover every 350 ± 200 ms while the pointer rests, so 1000 ms outlasts the slowest of them.
 */
export const DRAG_WATCHDOG_MS = 1000;

/** One item a drag carries: what it is, which one, and the words a person reads for it. */
export interface DraggedItem {
    id: string;
    kind: string;
    label: string;
}

/** What a brix drag carries: the source that started it and its items, never empty. */
export interface DragItems {
    source: string;
    items: readonly DraggedItem[];
}

/** One file of a drop or a pick, with its path: `/`-separated, the dropped folder's name first. */
export interface DroppedFile {
    file: File;
    path: string;
}

/** What a drop or a pick of files and folders gave. Every list is always there, empty by default. */
export interface DroppedFiles {
    /** Every file read, in walk order. */
    files: DroppedFile[];
    /** Every folder walked, an empty one included, in walk order. */
    folders: string[];
    /** The top-level folders left unread because `folders` was `false`. */
    unwalked: string[];
    /** The paths whose file or whose listing could not be read. */
    unreadable: string[];
}

/** A target's count of the drags inside it, and the watchdog that ends one the engine lost. */
export interface DragPresence {
    /** A `dragenter`: one level deeper, and the watchdog restarts. */
    enter(): void;
    /** A `dragover`: the watchdog restarts. */
    over(): void;
    /** A `dragleave`: one level out; at the outermost level the drag is gone. */
    leave(): void;
    /** The drag ended here (a drop) or was given up: back to outside, the timer cleared, no call. */
    reset(): void;
    /** How many `dragenter`s have not yet been matched by a `dragleave`. */
    readonly depth: number;
}

// The record and the claim map live on the global object under registry symbols, for invariant 7's
// reason: a table built against one copy of core writes what an area built against another reads.
const RECORD_KEY = Symbol.for('noix.brix.drag-items');
const CLAIMS_KEY = Symbol.for('noix.brix.drag-claims');

interface DragRecord {
    payload: DragItems;
    disarm: () => void;
}

interface Shared {
    [RECORD_KEY]?: DragRecord;
    [CLAIMS_KEY]?: WeakMap<Event, { name: string }>;
}

const shared = (): Shared => globalThis as unknown as Shared;

// Any of these on the document ends the drag the record describes. None fires in the source
// document while a native drag runs except at its end, and a source removed mid-drag (a moved row,
// a windowed row) cannot be relied on to raise its own `dragend`.
const CLEAR_ON = ['dragend', 'drop', 'pointermove'] as const;

function clearRecord(): void {
    const record = shared()[RECORD_KEY];
    if (!record) return;
    delete shared()[RECORD_KEY];
    record.disarm();
}

/** The types a drag carries, from an array or a `DOMStringList`. */
function typesOf(event: DragEvent): string[] {
    const types = event.dataTransfer?.types as ArrayLike<string> | undefined;
    return types ? Array.from(types) : [];
}

// A token an engine honours: `.ext`, `type/subtype` or `type/*`. Anything else (`*/*`, `*`,
// `pdf`) is ignored, as engines ignore it, so an `accept` of nothing else is no filter at all.
const VALID_TOKEN = /^(\.[^./\s]+(\.[^./\s]+)*|[a-z0-9!#$&^_.+-]+\/([a-z0-9!#$&^_.+-]+|\*))$/;

/** The tokens of an `accept` value: split by commas, trimmed, lower-cased, invalid ones dropped. */
function acceptTokens(accept: string): string[] {
    return accept
        .split(',')
        .map((token) => token.trim().toLowerCase())
        .filter((token) => VALID_TOKEN.test(token));
}

// The MIME types a common extension stands for, for a file whose engine reported no type or one
// the operating system made up (a `.csv` reported as `application/vnd.ms-excel` on a machine with
// a spreadsheet program). Short on purpose: an extension it does not hold matches by `.ext` only.
const EXTENSION_TYPES: Readonly<Record<string, readonly string[]>> = {
    png: ['image/png'],
    jpg: ['image/jpeg'],
    jpeg: ['image/jpeg'],
    gif: ['image/gif'],
    webp: ['image/webp'],
    svg: ['image/svg+xml'],
    avif: ['image/avif'],
    heic: ['image/heic'],
    heif: ['image/heif'],
    pdf: ['application/pdf'],
    csv: ['text/csv'],
    txt: ['text/plain'],
    json: ['application/json'],
    xml: ['application/xml', 'text/xml'],
    zip: ['application/zip'],
    mp3: ['audio/mpeg'],
    mp4: ['video/mp4'],
    doc: ['application/msword'],
    docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    xls: ['application/vnd.ms-excel'],
    xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ppt: ['application/vnd.ms-powerpoint'],
    pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
};

/** The MIME types the table gives a file name's extension, or none. */
function typesOfName(name: string): readonly string[] {
    const dot = name.lastIndexOf('.');
    return dot > 0 ? (EXTENSION_TYPES[name.slice(dot + 1)] ?? []) : [];
}

/** Whether a non-empty MIME type matches a type token (`image/*` or `application/pdf`). */
function typeMatches(type: string, token: string): boolean {
    if (type === '' || token.startsWith('.')) return false;
    return token.endsWith('/*') ? type.startsWith(token.slice(0, -1)) : type === token;
}

function isDragItems(value: unknown): value is DragItems {
    if (typeof value !== 'object' || value === null) return false;
    const { source, items } = value as { source?: unknown; items?: unknown };
    return (
        typeof source === 'string' &&
        Array.isArray(items) &&
        items.length > 0 &&
        items.every(
            (item: unknown) =>
                typeof item === 'object' &&
                item !== null &&
                typeof (item as DraggedItem).id === 'string' &&
                typeof (item as DraggedItem).kind === 'string' &&
                typeof (item as DraggedItem).label === 'string',
        )
    );
}

/**
 * Writes a brix payload onto a starting drag: its JSON under `DRAG_ITEMS_TYPE`, a line of text per
 * item (unless `text: false`), the move effect and, given a `preview`, the drag image, offset 8px
 * in and half its height down unless `offset` says otherwise. It clears earlier data first unless
 * `clear: false`. It also keeps the payload as the in-page record, which a target in this window
 * reads before the drop, and arms one-time listeners on the document that clear it on `dragend`,
 * `drop` or the first `pointermove`. Does nothing without a `dataTransfer`; throws a `TypeError`
 * on an empty list of items.
 */
export function writeDragItems(
    event: DragEvent,
    payload: DragItems,
    options: {
        preview?: Element;
        offset?: { x: number; y: number };
        text?: boolean;
        clear?: boolean;
    } = {},
): void {
    if (payload.items.length === 0) {
        throw new TypeError('A drag carries at least one item.');
    }
    const transfer = event.dataTransfer;
    if (!transfer) return;
    if (options.clear !== false) transfer.clearData();
    transfer.setData(DRAG_ITEMS_TYPE, JSON.stringify(payload));
    if (options.text !== false) {
        transfer.setData('text/plain', payload.items.map((item) => item.label).join('\n'));
    }
    transfer.effectAllowed = 'move';
    if (options.preview && typeof transfer.setDragImage === 'function') {
        const offset = options.offset ?? {
            x: 8,
            y: options.preview.getBoundingClientRect().height / 2,
        };
        transfer.setDragImage(options.preview, offset.x, offset.y);
    }

    clearRecord();
    // With no document nothing could clear the record, so none is kept.
    if (typeof document === 'undefined') return;
    const end = (): void => {
        if (shared()[RECORD_KEY] === record) delete shared()[RECORD_KEY];
        disarm();
    };
    const disarm = (): void => {
        for (const type of CLEAR_ON) document.removeEventListener(type, end, true);
    };
    const record: DragRecord = { payload, disarm };
    shared()[RECORD_KEY] = record;
    for (const type of CLEAR_ON) document.addEventListener(type, end, true);
}

/** Whether a drag carries brix items, read from its types alone, so on any drag event. */
export function dragHasItems(event: DragEvent): boolean {
    return typesOf(event).includes(DRAG_ITEMS_TYPE);
}

/** Whether a drag carries files and no brix items: files from the operating system. */
export function dragHasFiles(event: DragEvent): boolean {
    const types = typesOf(event);
    return types.includes('Files') && !types.includes(DRAG_ITEMS_TYPE);
}

/**
 * The brix items a drag carries, or `null`. On `drop` it parses the data and checks its shape; on
 * any other event, where engines hide the data, it is the in-page record when the drag carries
 * the brix type, and `null` for a drag that started in another window.
 */
export function readDragItems(event: DragEvent): DragItems | null {
    if (event.type === 'drop') {
        const data = event.dataTransfer?.getData(DRAG_ITEMS_TYPE) ?? '';
        if (data === '') return null;
        try {
            const parsed: unknown = JSON.parse(data);
            return isDragItems(parsed) ? parsed : null;
        } catch {
            return null;
        }
    }
    const record = shared()[RECORD_KEY];
    return record && dragHasItems(event) ? record.payload : null;
}

/** How many brix items a drag carries, by `readDragItems`'s rule, or `null`. */
export function dragItemCount(event: DragEvent): number | null {
    return readDragItems(event)?.items.length ?? null;
}

/**
 * Says that an inner target takes this drag, under the name an outer target may print ("Drop to
 * upload into …"). It does not stop the event: an outer target reads the claim as the event
 * bubbles past it, and stands back.
 */
export function claimDrop(event: DragEvent, name: string): void {
    const holder = shared();
    (holder[CLAIMS_KEY] ??= new WeakMap()).set(event, { name });
}

/** The claim an inner target made on this event, or `null`. */
export function claimedDrop(event: DragEvent): { name: string } | null {
    return shared()[CLAIMS_KEY]?.get(event) ?? null;
}

/**
 * Keeps files dragged over a part, or dropped on it, from the browser, which would open a dropped
 * file in place of the page. For `dragenter`, `dragover` and `drop` alike: a browser asks an element
 * about the drop only where the drag over it was cancelled. Given `take`, the part claims the drag
 * and the dropped files go to it; without one the drag is only cancelled. A drag without files, one
 * an inner target claimed, and a default somebody already prevented are left alone, and the drop
 * effect is never written, because an element round the part may take what the part does not.
 */
export function takeFileDrag(event: DragEvent, take?: (files: File[]) => void): void {
    if (!dragHasFiles(event) || claimedDrop(event) !== null) return;
    if (take !== undefined) claimDrop(event, '');
    if (event.defaultPrevented) return;
    event.preventDefault();
    if (take !== undefined && event.type === 'drop') {
        take(Array.from((event.dataTransfer?.files ?? []) as ArrayLike<File>));
    }
}

/**
 * Whether a drag can already be refused while it hovers, before the drop: every item is a file
 * with a type, `accept` names no extension (a hover cannot read names), and no item's type matches
 * a type token. A folder has no type, so a drag holding one is never refused here. `false` with an
 * empty `accept`. The verdict is a hint taken from the reported types only: `matchesAccept`
 * decides the drop, and may accept by its extension a file the hover refused (a `.csv` reported
 * as `application/vnd.ms-excel` under `text/csv`). Never block a drop on this verdict.
 */
export function dragRefusesAll(event: DragEvent, accept: string): boolean {
    const tokens = acceptTokens(accept);
    if (tokens.length === 0 || tokens.some((token) => token.startsWith('.'))) return false;
    const items = Array.from(
        (event.dataTransfer?.items ?? []) as ArrayLike<{ kind: string; type: string }>,
    );
    if (items.length === 0) return false;
    return items.every((item) => {
        const type = item.type.toLowerCase();
        return (
            item.kind === 'file' && type !== '' && !tokens.some((token) => typeMatches(type, token))
        );
    });
}

/**
 * A target's presence count: `enter` on `dragenter`, `over` on `dragover`, `leave` on `dragleave`,
 * and `onGone` once the last level is left, so crossing a child never ends the drag. A watchdog
 * started on `enter` and `over` calls `onGone` when no dragover came for `watchdogMs` (default
 * `DRAG_WATCHDOG_MS`), for an engine that loses a `dragleave`. It never reads `relatedTarget`.
 * `onGone` is called at most once per presence: a `leave` outside does nothing, and an `over`
 * outside (a lost `dragenter`, or a drag back after the watchdog) starts a new presence as an
 * `enter` does. The HTML order, `dragenter` on the next element before `dragleave` on the last,
 * keeps the depth above 0 while the pointer crosses a child. The caller calls `reset()` when it
 * unmounts, or a pending watchdog calls `onGone` afterwards.
 */
export function trackDragPresence(
    onGone: () => void,
    options: { watchdogMs?: number } = {},
): DragPresence {
    const watchdogMs = options.watchdogMs ?? DRAG_WATCHDOG_MS;
    let depth = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const stop = (): void => {
        if (timer !== null) clearTimeout(timer);
        timer = null;
    };
    // Called only while inside (depth above 0), and leaves depth at 0: one call per presence.
    const gone = (): void => {
        stop();
        depth = 0;
        onGone();
    };
    const arm = (): void => {
        stop();
        timer = setTimeout(gone, watchdogMs);
    };
    const enter = (): void => {
        depth += 1;
        arm();
    };
    return {
        enter,
        over() {
            // A dragover while outside means the drag is here although its dragenter was lost
            // or the watchdog already ended it: it starts a presence, so the next leave ends it.
            if (depth === 0) enter();
            else arm();
        },
        leave() {
            if (depth === 0) return;
            depth -= 1;
            if (depth === 0) gone();
        },
        reset() {
            stop();
            depth = 0;
        },
        get depth() {
            return depth;
        },
    };
}

// The engines' entry tree, as much of it as the walk reads.
interface Entry {
    isFile: boolean;
    isDirectory: boolean;
    name: string;
    fullPath: string;
}
interface FileEntry extends Entry {
    file(success: (file: File) => void, failure?: (error: unknown) => void): void;
}
interface DirectoryEntry extends Entry {
    createReader(): {
        readEntries(success: (entries: Entry[]) => void, failure?: (error: unknown) => void): void;
    };
}
interface TransferItem {
    kind: string;
    type: string;
    webkitGetAsEntry?: () => Entry | null;
    getAsFile?: () => File | null;
}

const emptyFiles = (): DroppedFiles => ({ files: [], folders: [], unwalked: [], unreadable: [] });

const pathOf = (entry: Entry): string =>
    (entry.fullPath || entry.name).replace(/^\/+/, '') || entry.name;

/**
 * The files and folders of a drop. It takes every entry of the transfer before its first `await`,
 * as an engine empties the list once the drop handler returns, then walks each folder through
 * every batch its reader gives. Each path is `/`-separated with the dropped folder's name first;
 * `folders` lists every folder walked. With `folders: false` a dropped folder is not read and goes
 * to `unwalked`; a file or a folder that cannot be read goes to `unreadable` and the walk goes on.
 * `onProgress` hears the running count of files read, after each one; a callback that throws is
 * ignored and the file stays read. An item the engine gives neither an entry nor a file for goes
 * to `unreadable` as `''`. Where the engine gives no entries it reads the transfer's files, each
 * path its name. It never rejects.
 */
export async function readDroppedFiles(
    event: DragEvent,
    options: { folders?: boolean; onProgress?: (filesRead: number) => void } = {},
): Promise<DroppedFiles> {
    const result = emptyFiles();
    const transfer = event.dataTransfer;
    if (!transfer) return result;

    // Everything below up to the first `await` runs inside the drop handler.
    const items = Array.from((transfer.items ?? []) as ArrayLike<TransferItem>).filter(
        (item) => item.kind === 'file',
    );
    const taken: (Entry | File)[] = [];
    if (items.length > 0 && items.some((item) => typeof item.webkitGetAsEntry === 'function')) {
        for (const item of items) {
            const entry = item.webkitGetAsEntry?.() ?? null;
            const file = entry ? null : (item.getAsFile?.() ?? null);
            if (entry) taken.push(entry);
            else if (file) taken.push(file);
            // An item the engine gives neither form of has no name: it is counted, unnamed.
            else result.unreadable.push('');
        }
    } else {
        taken.push(...Array.from((transfer.files ?? []) as ArrayLike<File>));
    }

    const add = (file: File, path: string): void => {
        result.files.push({ file, path });
        try {
            options.onProgress?.(result.files.length);
        } catch {
            // The caller's callback failing says nothing about the file, which was read.
        }
    };

    const walk = async (entry: Entry, top: boolean): Promise<void> => {
        const path = pathOf(entry);
        if (entry.isFile) {
            try {
                const file = await new Promise<File>((resolve, reject) =>
                    (entry as FileEntry).file(resolve, reject),
                );
                add(file, path);
            } catch {
                result.unreadable.push(path);
            }
            return;
        }
        if (!entry.isDirectory) return;
        if (top && options.folders === false) {
            result.unwalked.push(path);
            return;
        }
        result.folders.push(path);
        const reader = (entry as DirectoryEntry).createReader();
        const children: Entry[] = [];
        try {
            for (;;) {
                const batch = await new Promise<Entry[]>((resolve, reject) =>
                    reader.readEntries(resolve, reject),
                );
                if (batch.length === 0) break;
                children.push(...batch);
            }
        } catch {
            result.unreadable.push(path);
        }
        for (const child of children) await walk(child, false);
    };

    try {
        for (const item of taken) {
            // An entry, not `instanceof File`: a file from another realm (a frame) is no `File` here.
            if ('isFile' in item) await walk(item, true);
            else add(item, item.name);
        }
    } catch {
        // Never rejects: what was read so far is the answer.
    }
    return result;
}

/**
 * Whether a file is one `accept` names, in the `<input accept>` syntax: comma-separated tokens,
 * case-insensitive; `.ext` matches the end of the name, `type/*` the type's family and a full type
 * exactly. A file whose type is empty, or matches no type token, still matches when its extension
 * is a common one whose type the token names (`report.csv` reported as `application/vnd.ms-excel`
 * matches `text/csv`): a short table in core maps png, jpg, jpeg, gif, webp, svg, avif, heic,
 * heif, pdf, csv, txt, json, xml, zip, mp3, mp4, doc, docx, xls, xlsx, ppt and pptx. A file with
 * no type and any other extension is refused by an `accept` of type tokens only, so list its
 * `.ext` beside them. A token that is none of the three forms (`*`, `pdf`) is ignored, and an
 * `accept` with no valid token, or an empty one, takes every file.
 */
export function matchesAccept(file: Pick<File, 'name' | 'type'>, accept: string): boolean {
    const tokens = acceptTokens(accept);
    if (tokens.length === 0) return true;
    const name = file.name.toLowerCase();
    const type = file.type.trim().toLowerCase();
    const byName = typesOfName(name);
    return tokens.some((token) =>
        token.startsWith('.')
            ? name.endsWith(token)
            : typeMatches(type, token) || byName.some((named) => typeMatches(named, token)),
    );
}

/** Every folder a list of `/`-separated file paths lies in, outermost first, each once. */
function foldersOf(paths: readonly string[]): string[] {
    const folders = new Set<string>();
    for (const path of paths) {
        const parts = path.split('/');
        for (let end = 1; end < parts.length; end += 1) folders.add(parts.slice(0, end).join('/'));
    }
    return [...folders];
}

/**
 * Opens the system's file picker and gives what was picked in the shape `readDroppedFiles` gives,
 * so a caller's button and a drop take one path: each file's path is its relative path in a
 * picked folder, else its name. `accept` and `multiple` are the input's; `folder` picks a folder.
 * Its `folders` are the ones its files lie in: an empty folder inside a picked one is not listed,
 * because a picker hands on files only.
 * Call it inside a user gesture (a click), or the engine opens nothing. It resolves empty on
 * `cancel`, and may never settle in an engine that raises no `cancel` event.
 */
export function pickFiles(
    options: { accept?: string; multiple?: boolean; folder?: boolean } = {},
): Promise<DroppedFiles> {
    return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.hidden = true;
        if (options.accept) input.accept = options.accept;
        input.multiple = options.multiple === true;
        if (options.folder) input.setAttribute('webkitdirectory', '');
        let settled = false;
        const settle = (value: DroppedFiles): void => {
            if (settled) return;
            settled = true;
            input.remove();
            resolve(value);
        };
        input.addEventListener('change', () => {
            const picked = Array.from((input.files ?? []) as ArrayLike<File>);
            const files = picked.map((file) => ({
                file,
                path: file.webkitRelativePath || file.name,
            }));
            settle({
                ...emptyFiles(),
                files,
                folders: foldersOf(files.map((entry) => entry.path)),
            });
        });
        input.addEventListener('cancel', () => settle(emptyFiles()));
        document.body.append(input);
        input.click();
    });
}
