/** One item of a sortable list. */
export interface SortableItem {
    /** A stable key; the list's order is a list of these. */
    id: string;
    /** The item's name, read in the handle's name and in every announcement. */
    label: string;
    /** Holds its place: a lock instead of a handle, no move buttons, and nothing passes it. */
    fixed?: boolean;
    /** Read after the position in the handle's name, such as "hidden". */
    note?: string;
}

/** A move a group asks the caller to make, with the caller's own item. */
export interface SortableMove<T extends SortableItem = SortableItem> {
    item: T;
    /** The `listId` it was in. */
    from: string;
    /** The `listId` it was dropped in, which may be the same one. */
    to: string;
    /** Its index there once it is there. */
    toIndex: number;
}

/** The caller's answer to a move: a string refuses it with that reason. */
export type SortableMoveAnswer = string | void | Promise<string | void>;
