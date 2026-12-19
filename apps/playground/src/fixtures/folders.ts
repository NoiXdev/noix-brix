/**
 * The workshop's documents for the data table's "Documents" section and the drop area's page:
 * folders and the files in them, moved by dragging rows onto a folder, by a desktop drop onto a
 * folder, or by "Move to…". Framework-free, so both playgrounds share it.
 */
import { dragHasFiles, readDragItems, type DraggedItem } from '@noix-dev/brix-core';

export interface WorkshopDocument {
    id: string;
    name: string;
    /** `folder` for a folder; a file's own kind otherwise. */
    kind: 'folder' | 'PDF' | 'Photo';
    /** The folder a file is in, by id; `null` for a folder or a file at the top. */
    folder: string | null;
}

export const workshopDocuments: WorkshopDocument[] = [
    { id: 'invoices', name: 'Invoices', kind: 'folder', folder: null },
    { id: 'photos', name: 'Photos of the damage', kind: 'folder', folder: null },
    { id: 'quotes', name: 'Quotes', kind: 'folder', folder: null },
    { id: 'invoice-114', name: 'invoice-114.pdf', kind: 'PDF', folder: 'invoices' },
    { id: 'quote-1042', name: 'quote-job-1042.pdf', kind: 'PDF', folder: null },
    { id: 'front-wheel', name: 'front-wheel.jpg', kind: 'Photo', folder: null },
    { id: 'frame-crack', name: 'frame-crack.jpg', kind: 'Photo', folder: null },
];

export const isFolder = (doc: WorkshopDocument): boolean => doc.kind === 'folder';

/** What each dragged key is: a document with its name, for the payload and the drag chip. */
export function documentItems(docs: readonly WorkshopDocument[]) {
    return (keys: (string | number)[]): DraggedItem[] =>
        keys.map((key) => {
            const doc = docs.find((one) => one.id === key);
            return { id: String(key), kind: 'document', label: doc?.name ?? String(key) };
        });
}

/**
 * Whether a folder row takes what is dragged over it: documents that are not the folder itself
 * (the page's `takes`), and, where `files` is set, files from the desktop.
 */
export function folderTakes(files = false) {
    return (doc: WorkshopDocument, event: DragEvent): boolean => {
        if (!isFolder(doc)) return false;
        if (files && dragHasFiles(event)) return true;
        const items = readDragItems(event)?.items;
        return items !== undefined && !items.some((item) => item.id === doc.id);
    };
}

/** The documents with `ids` moved into `folder`; a folder among them stays where it is. */
export function moveDocuments(
    docs: readonly WorkshopDocument[],
    ids: readonly string[],
    folder: string,
): WorkshopDocument[] {
    return docs.map((doc) =>
        ids.includes(doc.id) && !isFolder(doc) && doc.id !== folder ? { ...doc, folder } : doc,
    );
}

/** The trail above the documents: its two upper crumbs take what is dragged from the table. */
export const documentsTrail = [
    { label: 'Customers', to: '#customers' },
    { label: 'Mara Linden', to: '#mara-linden' },
    { label: 'Job #1042' },
];

/** Whether a crumb takes what is dragged over it: documents from the table. */
export const crumbTakes = (...asked: [unknown, number, DragEvent]): boolean =>
    readDragItems(asked[2])?.items.some((item) => item.kind === 'document') ?? false;

/** A folder's name, for the "In" column and the status line. */
export const folderName = (docs: readonly WorkshopDocument[], id: string | null): string =>
    id === null ? '—' : (docs.find((doc) => doc.id === id)?.name ?? id);
