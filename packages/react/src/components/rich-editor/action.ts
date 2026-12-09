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
