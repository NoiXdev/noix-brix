// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type {
    DataTableCurrentKey,
    DraggedItem,
    RowActivatable,
    RowDraggable,
} from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import type { RowMenuAction } from '../row-actions/rowActions';

export interface TileGridProps<T> {
    /** The items, in the order they are drawn: one tile each. */
    rows: T[];
    /** An item's key, unique in the list. */
    rowKey: (row: T) => string | number;
    /** An item's name, for its box and its menu button, and its title without a `title` slot. */
    rowLabel?: (row: T) => string;
    /** The least width of a tile in px; the columns share what is left. */
    minTileWidth?: number;
    /** The picture's width by its height, for the whole grid. */
    previewRatio?: number;
    /** The destination of an item, which makes its title a link and its press follow it. */
    rowHref?: (row: T) => string | undefined;
    /** Whether an item without a destination opens: all of them unless said otherwise. */
    rowActivatable?: RowActivatable<T>;
    /** A tile's menu: a button in its foot, a right press on it, and the menu key. */
    rowActions?: (row: T) => RowMenuAction[];
    /**
     * Gives a tile's own link to the tile's menu: a right-click on it, or on a picture in it, opens
     * that menu, and with Shift held the browser's. Every other link in the tile stays the
     * browser's.
     */
    rowLinkMenu?: boolean;
    /** The chosen keys, owned by the caller. Passing them at all is what draws the boxes. */
    selectedKeys?: (string | number)[];
    /** Whether an item may be chosen. Unset, every one may; a refused one draws a disabled box. */
    selectable?: (row: T) => boolean;
    /** The key of the item that is open beside the grid, compared strictly, or `null` for none. */
    currentKey?: DataTableCurrentKey;
    /** Heads each run of items with the same key; a group begins a new line. */
    groupKey?: (row: T) => string | number;
    /** A group's heading, given its key and its items. Defaults to the key. */
    groupLabel?: (groupKey: string | number, rows: T[]) => string;
    /** Items as drag sources: all of them, or a function of the item. */
    rowDraggable?: RowDraggable<T>;
    /** What the dragged keys are in the payload; core's `defaultDragItems` when left out. */
    dragItems?: (keys: (string | number)[]) => DraggedItem[];
    /** The payload's source; an id of the grid's own when left out. */
    dragId?: string;
    /** Whether an item takes what is dragged over it, asked with the native event. */
    canDrop?: (row: T, event: DragEvent) => boolean;
    /** The first page is on its way: without items, shapes of the tiles' size hold the place. */
    loading?: boolean;
    /** The next page is on its way: one line of shapes stands after the last tile. */
    loadingMore?: boolean;
    /** What the empty state says under its title. */
    emptyText?: string;
    /** What could not be loaded: in the tiles' place without items, else a line below them. */
    error?: string;
    /** Draws only the tiles in view, group headings included, in a box that scrolls. */
    virtual?: boolean;
    /** The most the windowed box is tall, a CSS length. */
    virtualHeight?: string;
    /** How many items the whole list holds, where that is more than `rows`. */
    rowCount?: number;
    class?: HTMLAttributes['class'];
}
