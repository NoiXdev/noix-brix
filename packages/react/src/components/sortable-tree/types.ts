import type { TreeMoveEvent } from '@noix-dev/brix-core';
import type { ComponentType } from 'react';

/**
 * One row of a sortable tree, flat: it names the row it is drawn under by `parentKey` (none, `null`
 * or a key no row has: a top row), as the tree navigation's and the data table's tree rows do.
 */
export interface SortableTreeNode {
    key: string;
    /** The key of the row this one is drawn under. */
    parentKey?: string | null;
    /** The row's name: its label, and what the carry's words and type-ahead read. */
    label: string;
    /** A quiet second value at the row's end, before its buttons: a count, a code. */
    meta?: string;
    /** Focusable and heard, opens and shuts, but is never selected, lifted or acted on. */
    disabled?: boolean;
}

/**
 * One of a row's actions: a button at the row's end (a pointer target, no tab stop) and a row of
 * the row's menu, which the keyboard opens with Shift+F10 or the ContextMenu key.
 */
export interface SortableTreeAction {
    /** Stable among the row's actions: the button's and the menu row's key. */
    key: string;
    /** The action's name, as the menu row reads it and the button's tooltip shows it. */
    label: string;
    /** The button's glyph, drawn at 16px; the menu row draws it too. */
    icon?: ComponentType<{ className?: string }>;
    /** A destructive action: its glyph turns `--destructive` under the pointer, its menu row too. */
    danger?: boolean;
    /** Drawn faded; neither the button nor the menu row calls `onSelect`. */
    disabled?: boolean;
    /** The action itself, given the row. */
    onSelect: (row: SortableTreeNode) => void;
}

/**
 * A move the tree asks the caller to make: core's move (the row's key, its new `parentKey` and its
 * index there, which `moveTreeRow` takes as it is), with the caller's own row and where it was.
 */
export interface SortableTreeMoveRequest extends TreeMoveEvent {
    /** The caller's row, as it was when it was dropped. */
    row: SortableTreeNode;
    /** Where the row was: its parent (`null` for the top) and its index among its siblings. */
    from: { parentKey: string | null; index: number };
}

/**
 * The caller's answer to a move: `true` or nothing keeps it, `false` puts the row back, and a
 * string puts it back, says that string as the reason and draws it under the tree. A promise is
 * waited for, with the row drawn at its new place, busy.
 */
export type SortableTreeMoveAnswer = boolean | string | void | Promise<boolean | string | void>;

/** What `rowEnd` is given: the row, its level (1 at the top), selected and open. */
export interface SortableTreeRowEndProps {
    row: SortableTreeNode;
    /** The row's level in the tree, 1 for a top row, as its `aria-level`. */
    level: number;
    /** Whether the row is the selected one. */
    selected: boolean;
    /** Whether the row is open and shows its children. */
    open: boolean;
}
