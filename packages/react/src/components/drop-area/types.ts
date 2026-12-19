/** What the drop area shows while something is over it or a drop is read. */
export type DropAreaState = 'over' | 'into' | 'refused' | 'disabled' | 'reading';

/** One thing a drop held that the area did not take, and why. */
export interface DropAreaRefusal {
    /** The file's or the folder's name. */
    name: string;
    /** Its path in the drop, the dropped folder's name first. */
    path: string;
    /** Of a type `accept` does not name, over `maxBytes`, past `maxFiles`, a folder, or unread. */
    reason: 'type' | 'size' | 'count' | 'folder' | 'unreadable';
    /** The file itself; a refused folder and an unread path have none. */
    file?: File;
}
