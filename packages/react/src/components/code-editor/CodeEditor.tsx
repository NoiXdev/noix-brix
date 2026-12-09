import type { Extension } from '@codemirror/state';
import { type ComponentProps, type Ref, useImperativeHandle } from 'react';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { useEditorView } from './useEditorView';

/**
 * What the caller reaches through `ref`: the Vue family's `defineExpose({ insertAtCursor })`. Not
 * exported, as the Vue family exports no name for it; a caller types its ref with
 * `ComponentProps<typeof CodeEditor>['ref']`.
 */
interface CodeEditorHandle {
    /**
     * Insert `text` over the current selection and refocus — the one reason to hold a reference.
     *
     * It does nothing before the view exists, which is until the library's chunk has loaded a
     * tick or two after mount, and nothing after the component is unmounted. A caller that needs
     * to know the text landed should read `value` back rather than assume the call took.
     */
    insertAtCursor: (text: string) => void;
}

type CodeEditorProps = Omit<ComponentProps<'div'>, 'children' | 'defaultValue' | 'ref'> & {
    /**
     * The document's text. Give it and the caller owns it; leave it out and the editor keeps its
     * own. A parent that stops giving it leaves the document as it is.
     */
    value?: string;
    /**
     * The document changed, by an edit or by a new `value` being applied: its whole text. It says
     * the document changed, not that a person typed.
     */
    onValueChange?: (value: string) => void;
    /** The document's starting text while the editor keeps its own. */
    defaultValue?: string;
    /**
     * The consumer's own extensions — a language grammar, a keymap, a lint source. Read once, when
     * the editor is built: a later change does not reconfigure it. Remount with a `key` to change it.
     */
    extensions?: Extension[];
    /** The least room the box takes, so a short document still reads as an editor. */
    minHeight?: string;
    /** Shows the document without letting it be edited. */
    readonly?: boolean;
    /**
     * Attributes for the content element itself — the one the library creates, which no markup
     * here can reach. It is how a field names the control: `id`, `aria-label`,
     * `aria-describedby`. Live: a change is applied to the running editor.
     *
     * It lets a consumer wire a field without importing the editor library. The same thing is
     * reachable through `extensions` as `EditorView.contentAttributes.of(…)`.
     */
    contentAttributes?: Record<string, string>;
    /**
     * The editor library could not be loaded, so no editor will appear: called once with the
     * value the dynamic import rejected with. Nothing is retried and the box stays empty. With no
     * callback the value goes to `console.error`, so a failed load is never silent. Not called
     * after the component is gone. The latest callback is the one called; changing it does not
     * rebuild the editor.
     */
    onLoadError?: (error: unknown) => void;
    /** Reaches `insertAtCursor`. */
    ref?: Ref<CodeEditorHandle>;
};

/**
 * A code editor on the eight syntax roles: a text surface with line numbers, undo history,
 * bracket matching and highlighting, two-way bound to `value`.
 *
 * **THE DOOR.** This family carries the editor library as optional peer dependencies, so it is
 * not on the root barrel (ADR 0014): import it from `@noix-dev/brix-react/code-editor`, and install
 * `codemirror`, `@codemirror/state`, `@codemirror/view`, `@codemirror/language` and
 * `@lezer/highlight` beside it. A consumer who never renders an editor installs none of them.
 *
 * **GRAMMARS ARE THE CONSUMER'S.** `extensions` is where a language goes
 * (`@codemirror/lang-html`, `@codemirror/lang-javascript`, anything else). Left out, the editor
 * still edits; it simply highlights nothing, because nothing has parsed the text.
 *
 * **COLOUR.** Every colour here is a role, and none of them is read, resolved or subscribed to.
 * The library generates a stylesheet from the highlight style and from the theme, so a
 * `var(--syntax-tag)` goes into it verbatim and the cascade resolves it: a theme, mode or accent
 * change repaints the editor with nothing told about it.
 *
 * **Known limit: with no document there is no editor, only its box.** Nothing constructs an
 * editor where there is no DOM to own, so a server-rendered page logs a hydration mismatch when
 * the client adds the host; a consumer who minds wraps this in a client-only boundary. Server
 * rendering is not otherwise supported.
 *
 * **What is live and what is read once.** `value`, `minHeight`, `readonly` and
 * `contentAttributes` are live; `extensions` is read when the editor is built. The editor is
 * built in an effect, a few microtasks after the mount because the library is imported then,
 * and destroyed in that effect's cleanup.
 *
 * **`onValueChange` says the document changed, not that a person typed.** An external value
 * re-seeds the document and is echoed straight back out; a value equal to the document changes
 * nothing and is not echoed. A parent that writes back a changed value in answer to an edit (a
 * trim, a normalisation) does not re-seed the document mid-keystroke.
 *
 * Attributes and `className` land on the box.
 */
export function CodeEditor({
    value,
    onValueChange,
    defaultValue,
    extensions = [],
    minHeight = '320px',
    readonly = false,
    contentAttributes,
    onLoadError,
    ref,
    className,
    style,
    ...rest
}: CodeEditorProps) {
    const [current, setCurrent] = useControllableState({
        value,
        defaultValue: defaultValue ?? '',
        onChange: onValueChange,
        keepOnRelease: true,
    });

    // Without a document there is no DOM for the library to own, so the host element is not
    // rendered and nothing constructs a view.
    const hasDocument = typeof document !== 'undefined';

    const { hostRef, viewRef } = useEditorView({
        value: current,
        readonly,
        contentAttributes,
        extensions,
        onDocChange: setCurrent,
        onLoadError,
    });

    useImperativeHandle(
        ref,
        () => ({
            insertAtCursor(text: string): void {
                const view = viewRef.current;
                if (view === null) return;
                const { from, to } = view.state.selection.main;
                view.dispatch({
                    changes: { from, to, insert: text },
                    selection: { anchor: from + text.length },
                });
                view.focus();
            },
        }),
        [viewRef],
    );

    return (
        <div
            {...rest}
            data-slot="code-editor"
            style={{ minHeight, ...style }}
            className={cn(
                // The box, and the focus recipe for the whole family: the editor itself draws no
                // outline, so the ring here is the only focus cue. `focus-within`, because what
                // takes focus is the library's own content element inside.
                // The resting edge is `--muted-foreground`, which is CLAUDE.md's rule for an
                // active text field, rather than the approved mockup's `--input`: that edge is a
                // contrast ratio of at most 1.82 over the ground it is drawn on, under the 3:1
                // an indicator needs, where this one is at least 4.73. `docs/design/README.md`
                // records the deviation and carries every figure, in one place.
                'border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background overflow-hidden rounded-lg border outline-none focus-within:ring-2 focus-within:ring-offset-2',
                className,
            )}
        >
            {/* The guard: with no document nothing builds an editor, and the box renders alone. */}
            {hasDocument ? <div ref={hostRef} className="[min-height:inherit]" /> : null}
        </div>
    );
}
