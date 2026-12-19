/**
 * The drop area's states, for both playgrounds' pages: the edge and the message panel exist only
 * while files are over the area or a drop is being read. Each state does what an engine does,
 * dispatches the drag events, and keeps the drag alive with a `dragover` every 300 ms (an engine
 * sends one every 350 ± 200 ms while the pointer rests, and the area lets a drag go after a second
 * without one). Each looks its surface up when it is DRIVEN and throws, naming what it drove, when
 * the surface is absent (the `OpenState` contract in `measureContrast.ts`). Every event is sent on
 * a real timer, never in the render's own tick (CLAUDE.md, "Measuring this system in a browser").
 * Nothing here focuses an element, so nothing can scroll the page.
 */
import type { OpenState } from './measureContrast';
import { need, until } from './mediaDrive';

/** What a drag of files carries while it hovers: the `Files` type and each item's kind and type. */
export interface FilesDrag {
    items: { kind: string; type: string; webkitGetAsEntry?: () => unknown }[];
}

/** A pair of photos of the job, as the desktop offers them while they hover. */
export const PHOTOS: FilesDrag = {
    items: [
        { kind: 'file', type: 'image/jpeg' },
        { kind: 'file', type: 'image/jpeg' },
    ],
};

/** Two videos of a test ride, which an area that takes PDFs and images refuses while they hover. */
export const VIDEOS: FilesDrag = {
    items: [
        { kind: 'file', type: 'video/quicktime' },
        { kind: 'file', type: 'video/quicktime' },
    ],
};

/** A drag event as an engine sends it: a plain event carrying a `dataTransfer`. */
export function filesEvent(target: EventTarget, type: string, drag: FilesDrag = PHOTOS): void {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', {
        value: {
            types: ['Files'],
            items: drag.items,
            files: [],
            dropEffect: 'none',
            effectAllowed: 'all',
            getData: () => '',
        },
    });
    target.dispatchEvent(event);
}

const later = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

let keepAlive: ReturnType<typeof setInterval> | undefined;
let release: (() => void) | undefined;

/** Ends whatever drag this module started: the interval, a held folder, and the drag itself. */
export async function endFilesDrag(): Promise<void> {
    clearInterval(keepAlive);
    keepAlive = undefined;
    release?.();
    release = undefined;
    await later();
    document.dispatchEvent(new Event('dragend'));
    await later();
}

/** Holds files over the area with this test id until `endFilesDrag`. */
export async function holdFilesOver(testid: string, drag: FilesDrag = PHOTOS): Promise<void> {
    await endFilesDrag();
    const area = need(testid);
    filesEvent(area, 'dragenter', drag);
    await later();
    filesEvent(area, 'dragover', drag);
    keepAlive = setInterval(() => filesEvent(need(testid), 'dragover', drag), 300);
}

/**
 * Drops a folder on the area whose one file is read only when the drag is ended, so the area
 * stays in its reading state, with the spinner and the count, until then.
 */
export async function holdReading(testid: string): Promise<void> {
    await endFilesDrag();
    const area = need(testid);
    const photo = new File(['photo'], 'front-wheel.jpg', { type: 'image/jpeg' });
    const file = {
        isFile: true,
        isDirectory: false,
        name: photo.name,
        fullPath: '/Job 1042/front-wheel.jpg',
        file: (ok: (file: File) => void) => (release = () => ok(photo)),
    };
    const folder = {
        isFile: false,
        isDirectory: true,
        name: 'Job 1042',
        fullPath: '/Job 1042',
        createReader: () => {
            let given = false;
            return {
                readEntries: (ok: (entries: unknown[]) => void) => {
                    ok(given ? [] : [file]);
                    given = true;
                },
            };
        },
    };
    const drag: FilesDrag = { items: [{ kind: 'file', type: '', webkitGetAsEntry: () => folder }] };
    filesEvent(area, 'dragenter', drag);
    await later();
    filesEvent(area, 'drop', drag);
}

const panelIn = (testid: string): HTMLElement | null =>
    need(testid).querySelector<HTMLElement>('[data-slot="drop-area-message"]');

/** Throws, naming the state, when the area's panel does not say `words`. */
async function panelSays(testid: string, words: string, state: string): Promise<void> {
    if (!(await until(() => panelIn(testid)?.textContent?.includes(words) === true))) {
        throw new Error(`the drop area "${testid}" shows no panel saying "${words}" (${state})`);
    }
}

async function panelGone(testid: string): Promise<void> {
    if (!(await until(() => panelIn(testid) === null))) {
        throw new Error(`the drop area "${testid}" kept its panel after the drag ended`);
    }
}

/** The page's four declared states, on the areas with these test ids. */
export function dropAreaOpenStates(main: string, closed: string): OpenState[] {
    return [
        {
            name: 'files over the area',
            open: async () => {
                await holdFilesOver(main);
                await panelSays(main, 'Drop files to upload them', 'files over');
            },
            close: async () => {
                await endFilesDrag();
                await panelGone(main);
            },
        },
        {
            name: 'files the area refuses, over it',
            open: async () => {
                await holdFilesOver(main, VIDEOS);
                await panelSays(main, "These files can't be uploaded here", 'refused');
            },
            close: async () => {
                await endFilesDrag();
                await panelGone(main);
            },
        },
        {
            name: 'files over an area disabled with a reason',
            open: async () => {
                await holdFilesOver(closed);
                await panelSays(closed, "You can't upload", 'disabled');
            },
            close: async () => {
                await endFilesDrag();
                await panelGone(closed);
            },
        },
        {
            name: 'a dropped folder being read',
            open: async () => {
                await holdReading(main);
                await panelSays(main, 'Reading folders…', 'reading');
            },
            close: async () => {
                await endFilesDrag();
                await panelGone(main);
            },
        },
    ];
}
