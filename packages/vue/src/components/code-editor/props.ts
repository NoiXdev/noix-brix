// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { CodeDiagnostic } from './diagnostics';
import type { Extension } from '@codemirror/state';
import type { HTMLAttributes } from 'vue';

export interface CodeEditorProps {
    /** The document's text. A new value from outside is no undo step. */
    modelValue: string;
    /**
     * The consumer's own extensions — a keymap, a lint source, a grammar that never changes.
     * Read once, when the view is built: a later change does not reconfigure it. Pass Tab
     * indentation through here (`keymap.of([indentWithTab])` from `@codemirror/commands`) if
     * the editor should take Tab; by default Tab moves focus.
     */
    extensions?: Extension[];
    /**
     * The language grammar, in a slot of its own that is live: a new value reconfigures the
     * running view and keeps the document, the selection and the undo history. A change of
     * identity is a change, so hold it in a constant or a `computed` rather than writing it
     * inline. Placed after brix's own chrome and before `extensions`.
     */
    language?: Extension;
    /** The least room the box takes, so a short document still reads as an editor. */
    minHeight?: string;
    /**
     * Fixes the box's height; the editor scrolls inside it. Live. Below `minHeight` (320px
     * unless given) the height still takes effect: the minimum yields to it.
     */
    height?: string;
    /**
     * Lets the box grow with the document from `minHeight` up to this, and then scroll. Live.
     * Below `minHeight` the cap still takes effect: the minimum yields to it.
     */
    maxHeight?: string;
    /** Shown in the gutter's ink while the document is empty. Live. */
    placeholder?: string;
    /**
     * Focuses the editor when it is built (and the text fallback when it is drawn). Read
     * once: it never takes focus later.
     */
    autofocus?: boolean;
    /**
     * The most characters the document may hold. An edit that would make it longer is refused
     * whole; an edit that shortens it or keeps its length always passes. A `modelValue` from
     * outside is applied whatever its length, as a native text area takes a longer `value`.
     * Not an integer of 0 or more: no limit; `0` refuses every insertion. Live.
     */
    maxLength?: number;
    /**
     * Draws the invalid edge on the box and sets `aria-invalid="true"` on the content element,
     * over whatever `contentAttributes` says. An `aria-invalid` given only through
     * `contentAttributes` reaches the content and draws no edge. Live.
     */
    invalid?: boolean;
    /**
     * When the library cannot be loaded, draws a plain text area in the box instead of leaving
     * it empty. It holds the same value, reports edits, and honours `readonly`, `maxLength`,
     * `placeholder`, `invalid` and `contentAttributes`. Read when a load fails.
     */
    textFallback?: boolean;
    /** Shows the document without letting it be edited. */
    readonly?: boolean;
    /**
     * Problems to mark in the text, each a range in document offsets or a 1-based line with an
     * optional column; out-of-range values are clamped, an entry with neither is dropped.
     * Live. Not given: `@codemirror/lint` is never imported.
     */
    diagnostics?: readonly CodeDiagnostic[];
    /** With at least one diagnostic, the problem list at the foot of the surface. Live. */
    diagnosticsList?: boolean;
    /**
     * `'focus'` shows the Tab hint while the editor has the focus. Give it with Tab
     * indentation (`keymap.of([indentWithTab])` through `extensions`); the editor does not
     * take Tab itself, so the default is `'none'`. Live.
     */
    tabHint?: 'focus' | 'none';
    // The playground's page once named its field through `extensions`, which made it import
    // `@codemirror/view` to name a field, an import no consumer of this prop needs.

    /**
     * Attributes for the content element itself — the one the library creates, which no
     * template here can reach. It is how a field names the control: `id`, `aria-label`,
     * `aria-describedby`. Live: a change is applied to the running editor.
     *
     * It lets a consumer wire a field without importing the editor library. The same thing
     * is reachable through `extensions` as `EditorView.contentAttributes.of(…)`.
     */
    contentAttributes?: Record<string, string>;
    class?: HTMLAttributes['class'];
}
