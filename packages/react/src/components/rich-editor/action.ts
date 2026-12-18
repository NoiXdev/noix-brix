import type { Editor } from '@tiptap/core';
import type { ReactNode } from 'react';

/**
 * One of the consumer's own buttons on the rich editor's toolbar (`toolbarActions`). It is drawn
 * after the built-in buttons with their look: a glyph and no text, named by `label`.
 */
export interface RichEditorAction {
    /** Unique among the actions; also the button's `data-action`. Duplicates are not merged. */
    key: string;
    /** The button's accessible name (`aria-label`); the button shows no text. */
    label: string;
    /**
     * The glyph, as a node, which is the React translation of a slot. Required, because a
     * toolbar button carries a glyph and never text.
     */
    icon: ReactNode;
    /**
     * Called with the running editor on a press, and never before it is built or after it is
     * destroyed. The toolbar does not focus the editor first: chain `.focus()` to put the caret
     * back. What it throws is not caught.
     */
    run: (editor: Editor) => void;
    /** Makes the button a toggle: `aria-pressed` and the active look follow it. */
    isActive?: (editor: Editor) => boolean;
    /** True disables the button. */
    isDisabled?: (editor: Editor) => boolean;
}

/** One row of a consumer's toolbar menu (`RichEditorMenuAction`). */
export interface RichEditorMenuItem {
    /** Unique among the menu's rows. */
    key: string;
    /** The row's text. */
    label: string;
    /** A quieter word after the label, in the menu's hint. */
    hint?: string;
    /**
     * Called with the running editor when the row is chosen. The menu returns the focus to the
     * text afterwards, unless `run` moved it somewhere else. What it throws is not caught.
     */
    run: (editor: Editor) => void;
    /** True fades the row and refuses it. Read when the menu opens and after every transaction. */
    isDisabled?: (editor: Editor) => boolean;
}

/**
 * A consumer's toolbar button that opens a menu of its own rows (`items`) instead of running. It
 * has the action button's look and place, is never a toggle, and is told apart from a
 * `RichEditorAction` by its `items`.
 */
export interface RichEditorMenuAction {
    /** Unique among the actions; also the button's `data-action`. */
    key: string;
    /** The button's accessible name (`aria-label`); the button shows no text. */
    label: string;
    /** The glyph, as a node, as `RichEditorAction`'s is. */
    icon: ReactNode;
    /** The menu's rows, in order. */
    items: readonly RichEditorMenuItem[];
    /** True disables the button. */
    isDisabled?: (editor: Editor) => boolean;
}

/** Whether a toolbar action opens a menu of its own rows. */
export function isMenuAction(
    action: RichEditorAction | RichEditorMenuAction,
): action is RichEditorMenuAction {
    return 'items' in action;
}
