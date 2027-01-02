import type { TreeNavMoveEvent, TreeNavNode } from '@noix-dev/brix-core';
import type { Component } from 'vue';

/** A row of the tree navigation: core's row, with its leading glyph. */
export interface TreeNavRow extends TreeNavNode {
    /** The row's leading glyph, a component drawn at the navigation icon's size. */
    icon?: Component;
}

/**
 * A move the tree asks the caller to make: core's move (the row's key, its new `parentKey` and
 * its index there, which `moveTreeNavRow` takes as it is), with the caller's own row and where it
 * was.
 */
export interface TreeNavMoveRequest extends TreeNavMoveEvent {
    /** The caller's row, as it was when it was dropped. */
    row: TreeNavRow;
    /** Where the row was: its parent (`null` for the top) and its index among its siblings. */
    from: { parentKey: string | null; index: number };
}

/**
 * The caller's answer to a move: `true` or nothing keeps it, `false` puts the row back, and a
 * string puts it back and says that string as the reason. A promise is waited for.
 */
export type TreeNavMoveAnswer = boolean | string | void | Promise<boolean | string | void>;

/** What the `row-end` slot is given: the row, its level (1 at the top), current and open. */
export interface TreeNavRowEndProps {
    row: TreeNavRow;
    /** The row's level in the tree, 1 for a top row, as its `aria-level`. */
    level: number;
    /** Whether the row is the current page's, or in `mode="select"` the selected one. */
    current: boolean;
    /** Whether the row is an open folder. */
    open: boolean;
}

/**
 * What a tree's handle reaches: one row by its key, and the list. It speaks of what is drawn at the
 * moment of the call, so after the rows or `open` change, call it once they are rendered.
 */
export interface TreeNavHandle {
    /**
     * Brings a row into view, and with `focus` gives it the focus and the tree's tab stop. `false`
     * when the row is not drawn: its folder is shut or not loaded, or the tree has no such row.
     */
    revealRow: (key: string, options?: { focus?: boolean }) => boolean;
    /** The tree's list element, `null` before it is mounted. */
    readonly list: HTMLUListElement | null;
}
