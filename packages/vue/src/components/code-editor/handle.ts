import type { EditorView } from '@codemirror/view';

/**
 * What a template ref on `CodeEditor` reaches, its `defineExpose`:
 * `useTemplateRef<CodeEditorHandle>('editor')`, or a `shallowRef` where the editor is drawn in a
 * render function (a plain `ref` unwraps the type of `view` into one no function of the library's
 * takes). `EditorView` is `@codemirror/view`'s, a peer the
 * caller has installed.
 */
export interface CodeEditorHandle {
    /**
     * The running `EditorView`, or `null` before it is built, after it is destroyed and while the
     * text fallback is drawn. The escape hatch for what this family does not wrap: push live
     * diagnostics from your own lint package through `view.dispatch`.
     */
    readonly view: EditorView | null;
    /** Focuses the editor's content element, or the text fallback. Nothing before either exists. */
    readonly focus: () => void;
    /**
     * Puts the caret at the start of `line` (1-based), scrolls it to the centre and focuses the
     * editor. A line past either end is clamped to the first or the last; a fraction is floored;
     * a value that is not finite does nothing. On the text fallback it sets the caret there and
     * focuses it. Nothing before the view exists.
     */
    readonly revealLine: (line: number) => void;
    /**
     * Forgets every undo and redo step, for a new `modelValue` that starts another document: the steps
     * from before it would put fragments of the old text back into the new one. The document, the
     * selection, the scroll position, the folds and your `extensions` stay, and nothing is
     * reported. An `extensions` entry that brings a `history()` of its own keeps its steps. Nothing
     * before the view exists and on the text fallback, whose undo is the browser's.
     */
    readonly clearHistory: () => void;
    /**
     * Insert `text` over the current selection and refocus — the one reason to hold a reference.
     *
     * It does nothing before the view exists, which is until the library's chunk has loaded a
     * tick or two after mount, and nothing after the component is unmounted. A caller that needs
     * to know the text landed should read `value` back rather than assume the call took.
     */
    readonly insertAtCursor: (text: string) => void;
}
