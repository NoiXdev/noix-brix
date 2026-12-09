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
