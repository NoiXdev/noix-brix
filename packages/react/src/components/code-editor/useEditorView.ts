import type { Extension } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { type RefObject, useEffect, useLayoutEffect, useReducer, useRef } from 'react';

/** What the editor is built from, as of the latest commit. */
export interface EditorInputs {
    /** The text the document should hold: the parent's value, or the editor's own. */
    value: string;
    readonly: boolean;
    contentAttributes: Record<string, string> | undefined;
    /** Read once, when the view is built. */
    extensions: readonly Extension[];
    /** Called with the whole text whenever the document changed. */
    onDocChange: (text: string) => void;
    /** Called with the thrown value when the library could not be loaded. */
    onLoadError?: ((error: unknown) => void) | undefined;
}

interface Appliers {
    readonly: (readonly: boolean) => void;
    contentAttributes: (attributes: Record<string, string>) => void;
}

/**
 * The lifetime of one editor view, private to the family: the door exports neither this hook nor
 * anything it returns. Attach `hostRef` to the element the library is to own.
 *
 * ONE VIEW PER LIVE MOUNT. The view is built in an effect and destroyed in that effect's cleanup.
 * The library arrives through a dynamic import, so the view exists a few microtasks after the
 * mount, and the effect can be cleaned up before the import settles: a parent that unmounts the
 * editor at once, or StrictMode's first run. The `cancelled` flag belongs to one run of the
 * effect, so a cleaned-up run builds nothing, and the run that follows it builds its own. A view
 * that was built is destroyed by the cleanup of the run that built it.
 *
 * WHAT IS READ ONCE AND WHAT IS LIVE, as in the Vue family. The view is built from the inputs of
 * the latest commit when the import settles, so a change that arrived while it was loading is
 * already in it. `extensions` is read there and never again: a later change does not reconfigure
 * the view, and a consumer remounts with a `key` to change the language. `readonly` and
 * `contentAttributes` swap through compartments; `value` re-seeds the document.
 *
 * AN EXTERNAL VALUE, AND THE EDITOR'S OWN. The Vue family re-seeds the document from a new
 * `modelValue` unless the change came from the editor's own update listener, which it marks with
 * an `emitting` flag cleared on the next microtask. A React parent answers `onValueChange` in a
 * later commit, which may come after that microtask, so the flag here is cleared by a commit
 * instead: the listener marks the edit `pending` and asks for a render of its own in the same
 * batch as the parent's answer, and the commit that carries the answer clears the mark and leaves
 * the document alone. A parent that writes back something it has CHANGED (a trim, an
 * upper-casing) therefore does not re-seed the document mid-keystroke, which would map the caret
 * to the start of the replacement. A value that arrives in any later commit is external: it
 * re-seeds the document when it differs from it, and is echoed back through `onDocChange` (the
 * Vue family's rule: the callback says the document changed, not that a person typed). A value
 * equal to the document dispatches nothing, so the caret stays and nothing is echoed.
 */
export function useEditorView(inputs: EditorInputs): {
    hostRef: RefObject<HTMLDivElement | null>;
    viewRef: RefObject<EditorView | null>;
} {
    const hostRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView | null>(null);
    const appliersRef = useRef<Appliers | null>(null);
    // The inputs of the latest commit, read by the build and by the update listener.
    const latestRef = useRef(inputs);
    // The value the document was last held to, so a commit that does not move the value does not
    // hold the document to it again: the Vue family's watch fires on a change and nothing else.
    const lastValueRef = useRef<string | null>(null);
    // Set by the update listener, cleared by the commit that carries the parent's answer.
    const pendingRef = useRef(false);
    // The render the update listener asks for, so a commit follows every edit even when the
    // parent does not answer: without one, the mark would outlive the edit and the next external
    // value would be taken for an answer.
    const [, bump] = useReducer((count: number) => count + 1, 0);

    useLayoutEffect(() => {
        latestRef.current = inputs;
    });

    useEffect(() => {
        const host = hostRef.current;
        if (host === null) return;
        let cancelled = false;
        let built: EditorView | null = null;

        // Imported here, so this module names no editor package statically; the door's `index.ts`
        // does re-export `./syntaxTheme`, so its two packages are in the entry chunk all the same.
        // `codemirror` bundles `basicSetup` (line numbers, undo history, the default keymap,
        // bracket matching and a fallback highlight style) and re-exports `EditorView`;
        // `./syntaxTheme` reaches the library for `HighlightStyle`.
        void Promise.all([
            import('codemirror'),
            import('@codemirror/state'),
            import('./syntaxTheme'),
        ]).then(
            ([
                { EditorView: View, basicSetup },
                { Compartment, EditorState },
                { syntaxHighlighting },
            ]) => {
                // The run was cleaned up while the chunk was loading: building now would leave a
                // detached editor, its listeners and its injected sheet alive, with nothing left
                // to destroy it.
                if (cancelled || hostRef.current !== host) return;
                const { value, readonly, contentAttributes, extensions } = latestRef.current;

                // A compartment is a slot in the configuration that can be swapped without
                // rebuilding the view, which is what makes `readonly` live. `readOnly` is the
                // state's own flag, which commands and extensions read; `editable` is what takes
                // the content element out of `contenteditable`. A reader needs both.
                const editability = new Compartment();
                const editableFor = (next: boolean): Extension => [
                    EditorState.readOnly.of(next),
                    View.editable.of(!next),
                ];

                // The consumer's attributes for the content element, in a compartment of their
                // own. The facet combines, so an extension that sets its own is not displaced.
                // A copy goes in: the object is the consumer's.
                const attributes = new Compartment();

                /*
                 * The chrome — the gutter, the active line, the selection and the caret — is not
                 * syntax: it is the editor's own furniture, and it takes existing roles rather
                 * than new ones. The ink at a share for the gutter, `--code-selection` for the
                 * selection, the ink itself for the caret. The active line paints nothing behind
                 * its text, which is decided below.
                 *
                 * `dark: true` is a statement about this surface rather than about the page:
                 * `--code-surface` is each theme's own dark card in both modes (the owner's
                 * decision, ADR 0016), so the editor is a dark editor under a light page too, and
                 * the library's `&dark` fallbacks are the ones that belong under these rules.
                 *
                 * THE ACTIVE LINE HAS NO BACKGROUND, and that is a decision rather than an
                 * omission. The contract measures the eight syntax roles against
                 * `--code-surface`, and the owner approved the colours against that ground. A
                 * wash under the text is a second ground the gate never sees: the dimmest token,
                 * the comment, clears 4.57 on the bare surface and falls below 4.5 on an 8% wash
                 * of the ink, and measured down to 3% graphite is still short, so no share holds.
                 * The cue is the gutter, whose active number is painted in the full ink. The
                 * library's own dark fallback paints a faint wash here, so it is set to
                 * `transparent` rather than left out.
                 *
                 * THE GUTTER IS A CONTRACT ENTRY: its numbers are text, so the 55% below is
                 * measured at 4.5:1 by the `--code-foreground` indicator in `contract.json`.
                 *
                 * THE SELECTION IS `--code-selection`, A ROLE OF ITS OWN, not `--primary` and not
                 * a ramp rung. The surface is each theme's dark card in both modes, and
                 * `--primary` follows the page's mode: in light it is a dark fill on a dark card
                 * and the band all but vanishes. The band stays under 3:1 and is recorded in
                 * `contract.json` rather than enforced: a share high enough to see as a band on
                 * every theme swallows the comment token.
                 *
                 * SELECTION IS THE ONE LONG SELECTOR, and the length is specificity rather than
                 * caution: the library's base theme writes the focused selection five class
                 * selectors deep, and a short rule loses to it however late it is mounted.
                 * Everything else it paints is two deep, which a theme rule ties and then wins,
                 * because a view theme's sheet is mounted after the base theme's.
                 */
                const chrome = View.theme(
                    {
                        '&': {
                            height: '100%',
                            // The box carries the prop; the editor inherits it down the one
                            // element between.
                            minHeight: 'inherit',
                            backgroundColor: 'var(--code-surface)',
                            color: 'var(--code-foreground)',
                            fontSize: '13px',
                        },
                        // The box draws the focus ring for the whole family, so the editor draws
                        // none.
                        '&.cm-focused': { outline: 'none' },
                        '.cm-scroller': {
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                            lineHeight: '1.6',
                        },
                        '.cm-content': { caretColor: 'var(--code-foreground)' },
                        '.cm-cursor, .cm-dropCursor': {
                            borderLeftColor: 'var(--code-foreground)',
                        },
                        '.cm-gutters': {
                            backgroundColor: 'transparent',
                            border: 'none',
                            color: 'color-mix(in oklab, var(--code-foreground) 55%, transparent)',
                        },
                        '.cm-activeLine': { backgroundColor: 'transparent' },
                        '.cm-activeLineGutter': {
                            backgroundColor: 'transparent',
                            color: 'var(--code-foreground)',
                        },
                        [[
                            '.cm-selectionLayer .cm-selectionBackground',
                            '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground',
                            '.cm-content ::selection',
                        ].join(', ')]: {
                            background: 'var(--code-selection)',
                        },
                    },
                    { dark: true },
                );

                const updateListener = View.updateListener.of((update) => {
                    if (!update.docChanged) return;
                    pendingRef.current = true;
                    bump();
                    latestRef.current.onDocChange(update.state.doc.toString());
                });

                const state = EditorState.create({
                    doc: value,
                    // Earlier is higher precedence, so brix's own highlight and chrome outrank
                    // whatever the prop carries: an extension that ships a theme of its own does
                    // not take the editor off the roles. A copy of the consumer's array goes in.
                    extensions: [
                        basicSetup,
                        syntaxHighlighting(),
                        chrome,
                        View.lineWrapping,
                        updateListener,
                        editability.of(editableFor(readonly)),
                        attributes.of(View.contentAttributes.of({ ...contentAttributes })),
                        ...extensions,
                    ],
                });

                const view = new View({ state, parent: host });
                built = view;
                viewRef.current = view;
                lastValueRef.current = value;
                appliersRef.current = {
                    readonly: (next) => {
                        view.dispatch({ effects: editability.reconfigure(editableFor(next)) });
                    },
                    contentAttributes: (next) => {
                        view.dispatch({
                            effects: attributes.reconfigure(View.contentAttributes.of({ ...next })),
                        });
                    },
                };
            },
            (error: unknown) => {
                // The library did not arrive: reported through the latest callback, or logged
                // when there is none. A cleaned-up run has no one to tell, which is also what
                // keeps StrictMode's first run from reporting a second time.
                if (cancelled) return;
                const { onLoadError } = latestRef.current;
                if (!onLoadError) {
                    console.error(error);
                    return;
                }
                // A listener that throws would leave an unhandled rejection of this promise
                // chain: what it threw is logged, and the load error, which it was given, is not.
                try {
                    onLoadError(error);
                } catch (thrown) {
                    console.error(thrown);
                }
            },
        );

        return () => {
            cancelled = true;
            built?.destroy();
            if (built !== null && viewRef.current === built) {
                viewRef.current = null;
                appliersRef.current = null;
                lastValueRef.current = null;
            }
        };
    }, []);

    // Every commit: the one that answers an edit clears its mark and leaves the document alone;
    // any other that moves the value re-seeds the document from it, if the two differ.
    useLayoutEffect(() => {
        const pending = pendingRef.current;
        pendingRef.current = false;
        const view = viewRef.current;
        if (view === null) return;
        const { value } = inputs;
        if (value === lastValueRef.current) return;
        lastValueRef.current = value;
        if (pending) return;
        const current = view.state.doc.toString();
        if (current === value) return;
        view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
    });

    const { readonly } = inputs;
    useEffect(() => {
        appliersRef.current?.readonly(readonly);
    }, [readonly]);

    // Keyed on the serialised attributes rather than the object: a parent that rebuilds the
    // literal on every render (which is what a field's render function does on every keystroke)
    // would otherwise reconfigure the running view on each one.
    const attributesKey = JSON.stringify(inputs.contentAttributes ?? {});
    useEffect(() => {
        appliersRef.current?.contentAttributes(latestRef.current.contentAttributes ?? {});
    }, [attributesKey]);

    return { hostRef, viewRef };
}
