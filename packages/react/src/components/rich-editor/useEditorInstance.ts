import type { RichEditorKitOptions } from '@noix-dev/brix-core';
import { type AnyExtension, Editor, getSchema } from '@tiptap/core';
import {
    type RefObject,
    useCallback,
    useEffect,
    useLayoutEffect,
    useReducer,
    useRef,
    useState,
} from 'react';
import { editorKit, roundTrips } from './kit';
import { htmlOf, isBlank, type RichEditorJson, readsJson, sameHtml, sameJson } from './value';

/** A document as the family hands it over: HTML, or the library's JSON (`null` is empty). */
export type EditorValue = string | RichEditorJson | null;

/**
 * What the key handler reads of the editor's view: a composition and where the caret is, and the
 * transaction that writes a code block's new line.
 */
export interface KeyView {
    composing: boolean;
    state: {
        selection: { $from: { depth: number; node(depth: number): { type: { name: string } } } };
        tr: { insertText(text: string): { scrollIntoView(): unknown } };
    };
    dispatch(transaction: unknown): void;
}

/** What the editor is built from and held to, as of the latest commit. */
export interface EditorInputs {
    /** The parent's document, or `undefined` while the editor keeps its own. */
    value: EditorValue | undefined;
    /** The starting document when no `value` is given. Read once, when the editor is built. */
    defaultValue: EditorValue | undefined;
    /**
     * Whether the documents are the library's JSON rather than HTML: seeded as JSON, compared as
     * a structure and reported as `getJSON()`. Read once, at the first render.
     */
    json: boolean;
    /**
     * Called with `true` when a JSON value the schema cannot read arrives, after the editor was
     * made read-only over the empty document drawn in its place, and with `false` when a value it
     * reads is seeded (the caller makes the editor editable again). Read when it is called.
     */
    onUnreadable?: (unreadable: boolean) => void;
    /** The attributes of the editable area, already merged with the content styles. */
    attributes: Record<string, string>;
    /**
     * Called with the document (HTML, `''` while it is one empty text block, or its JSON) after
     * every edit of the editor's own.
     */
    onUpdate: (value: string | RichEditorJson) => void;
    /** What the feature list keeps of the kit, and whether the link is added. Read at the build. */
    kitOptions: RichEditorKitOptions;
    /** Whether a feature list was given, which holds every node and mark to its kept attributes. */
    restricted: boolean;
    /** Whether the kit's paragraph after the last block is kept. Read at the build. */
    trailingParagraph: boolean;
    /** The caller's rule for a link a person adds, asked live. */
    allowedLink: (href: string) => boolean;
    /** The consumer's own extensions, after the kit and the link. Read at the build. */
    extensions: readonly AnyExtension[];
    /**
     * The presets' extensions, loaded with `import()`: given, the editor is built once they have
     * arrived, between the kit and the consumer's own. `accept` is called when the editor is built
     * with them, `discard` when the run is cleaned up first. Read at the build.
     */
    presets?: () => Promise<LoadedPresets>;
    /**
     * Called when `presets` rejects, after today's editor has been built without them: `editable`
     * says whether it was offered for editing (the value loses nothing under the plain schema) or
     * held read-only. Read when it is called.
     */
    onPresetsFailed?: (error: unknown, editable: boolean) => void;
    /**
     * Whether `data-empty` is added to `attributes` while the document is one empty text block,
     * for the placeholder. Read on every state.
     */
    markEmpty: boolean;
    /**
     * Whether the editor is built read-only. Read at the build; the family makes a running editor
     * editable or not itself.
     */
    readonly: boolean;
    /**
     * A key in the editable area, before the library's own keys: true cancels it and stops them.
     * Read when a key arrives. The library hands no key to an area that is not editable.
     */
    onKeyDown: (view: KeyView, event: KeyboardEvent) => boolean;
}

/** What a load of the presets hands the build. */
export interface LoadedPresets {
    extensions: AnyExtension[];
    /**
     * Turns a value into what the editor is seeded with (the merge fields' chips), at the build
     * and at every re-seed of an HTML value. The comparison with the document's HTML reads the
     * raw value.
     */
    prepare?: (html: string) => string;
    /** The editor is built with them. */
    accept: () => void;
    /** The run was cleaned up before it built: whatever the load made is dropped. */
    discard: () => void;
}

/**
 * The lifetime of one editor, private to the family: the door exports neither this hook nor
 * anything it returns. Attach `hostRef` to the element the editable area is to be put in.
 *
 * ONE EDITOR PER LIVE MOUNT. The editor is built in an effect and destroyed in that effect's
 * cleanup, from the library's own class: there is no wrapping library, so nothing else builds
 * one. The library is imported statically (the module is behind the door already), so the
 * build is synchronous: StrictMode's double run builds one, destroys it and builds another, and
 * one is alive after the mount. Nothing constructs an editor where there is no document, because
 * an effect never runs there.
 *
 * `onTransaction` bumps a counter held in state, so the toolbar renders again after every
 * transaction: the editor is not React state, and whether a mark is active is a reading of its
 * current state rather than a value. The Vue family's `active` computed reads the same counter.
 *
 * AN EXTERNAL VALUE, AND THE EDITOR'S OWN. The Vue family's watch re-seeds the document when
 * `modelValue` changes to something other than the document's HTML, with `emitUpdate: false`, so
 * the parent is not told what it just wrote. Here the same comparison runs in a layout effect,
 * after every commit in which `value` moved from the value last seen: the commit that carries a
 * parent's verbatim answer to an edit finds the document already equal to it and does nothing,
 * so the caret stays; one whose answer is CHANGED (a trim, a sanitiser) re-seeds the document,
 * which is the Vue family's deliberate choice; a value that arrives later is external and
 * re-seeds it the same way. A commit that leaves `value` where it was does not hold the document
 * to it again, as the Vue watch fires on a change and at no other time.
 *
 * JSON. With `json` the value seeds the editor as the library's JSON, every edit reports
 * `getJSON()`, and the comparison reads the value through the schema and compares it with the
 * document as a structure (`sameJson`), so a new object equal to the document leaves the caret
 * where it is. A JSON value the schema cannot read never reaches the library: the empty document
 * is seeded in its place, the editor is made read-only over it and `onUnreadable` is told.
 *
 * `value` GONE. A parent that stops giving a value (`undefined` after a string) hands the
 * document to the editor: it stays as it is, nothing is re-seeded, and edits are still reported.
 * A later string is a value from outside again.
 *
 * WITH A PRESET THE BUILD WAITS. `presets` loads libraries with `import()`, so the effect starts
 * the load and builds when it resolves. The flag that stops a cleaned-up run from building
 * belongs to that run: StrictMode's first run is cleaned up before its load resolves and builds
 * nothing, and the second builds the one editor. Without a preset the build is synchronous, as it
 * was before the presets existed. A load that rejects builds today's editor all the same, and
 * then tells `onPresetsFailed`: the editor never fails to appear for a preset.
 *
 * A FAILED LOAD NEVER FLATTENS THE VALUE. Today's editor is built read-only over the value, and
 * made editable only when the value round-trips through its schema unchanged (`roundTrips`): a
 * value that holds a mention, a table or a picture would lose them on the first edit, so it stays
 * read-only and shows what the plain schema can. An editor that is not editable reports nothing,
 * whatever runs a command on it.
 *
 * `kitOptions`, `restricted`, `trailingParagraph` and `extensions` are read at the build, as
 * `defaultValue` is: the schema of a running editor cannot change, so a later change does nothing.
 *
 * WHAT THE EDITABLE AREA IS HANDED is one object, rebuilt whole on every change, because the
 * library's `setOptions` replaces `editorProps` rather than merging it: the attributes, read
 * again on every state (which is how `data-empty` follows the document), and the key handler.
 *
 * `attributes` is live, keyed on its serialised form: a parent that rebuilds the literal on
 * every render (which a field's render function does on every keystroke) would otherwise
 * reconfigure the running editor on each one.
 */
export function useEditorInstance(inputs: EditorInputs): {
    hostRef: RefObject<HTMLDivElement | null>;
    editorRef: RefObject<Editor | null>;
    editor: Editor | null;
    transactions: number;
} {
    const hostRef = useRef<HTMLDivElement>(null);
    const editorRef = useRef<Editor | null>(null);
    // State as well as a ref, so the toolbar renders once more when the editor arrives.
    const [editor, setEditor] = useState<Editor | null>(null);
    const [transactions, bump] = useReducer((count: number) => count + 1, 0);
    // The inputs of the latest commit, read by the build and by the update listener.
    const latestRef = useRef(inputs);
    // The value last seen, so a commit that does not move it does not re-seed the document.
    const lastValueRef = useRef<EditorValue | undefined>(undefined);
    // Read once, as the schema is: a running editor bound in one form is not handed the other.
    const [json] = useState(inputs.json);
    /**
     * After a JSON seed: a value the schema could not read holds the editor read-only, over the
     * empty document seeded in its place; one it read is said, so the caller lets the hold go.
     */
    const heldUnread = useCallback(
        (current: Editor, bad: boolean) => {
            if (!json) return;
            if (bad) current.setEditable(false, false);
            latestRef.current.onUnreadable?.(bad);
        },
        [json],
    );
    /** What the running editor is seeded with from a value; the presets can change it. */
    const prepareRef = useRef<(html: string) => string>((html) => html);
    // The serialised attributes the running editor carries, so its own build is not repeated.
    const appliedKeyRef = useRef<string | null>(null);

    useLayoutEffect(() => {
        latestRef.current = inputs;
    });

    // Both read the inputs of the latest commit when the library calls them.
    const [editorProps] = useState(() => () => ({
        attributes: (state: { doc: Parameters<typeof isBlank>[0] }) => {
            const { attributes, markEmpty } = latestRef.current;
            return markEmpty && isBlank(state.doc)
                ? { ...attributes, 'data-empty': '' }
                : attributes;
        },
        handleKeyDown: (view: KeyView, event: KeyboardEvent) =>
            latestRef.current.onKeyDown(view, event),
    }));

    useEffect(() => {
        const host = hostRef.current;
        if (host === null) return;
        let built: Editor | null = null;
        let cleaned = false;
        const build = (
            added: readonly AnyExtension[],
            editable = true,
            prepare: (html: string) => string = (html) => html,
        ) => {
            const { value, defaultValue, attributes, kitOptions, extensions } = latestRef.current;
            const { restricted, trailingParagraph, allowedLink } = latestRef.current;
            // Read here rather than at the first render, so a value that arrived in between is
            // the one seeded.
            const seeded = value === undefined ? defaultValue : value;
            const list = [
                ...editorKit(kitOptions, {
                    restricted,
                    json,
                    trailingParagraph,
                    allowed: allowedLink,
                }),
                ...added,
                ...extensions,
            ];
            const readable =
                !json || readsJson(seeded as RichEditorJson | null | undefined, getSchema(list));
            built = new Editor({
                element: host,
                content: json
                    ? readable
                        ? ((seeded ?? null) as RichEditorJson | null)
                        : null
                    : prepare((seeded ?? '') as string),
                extensions: list,
                editable: editable && !latestRef.current.readonly,
                editorProps: editorProps(),
                // An editor held read-only is never reported, whatever ran a command on it.
                onUpdate: ({ editor: changed }) => {
                    if (changed.isEditable)
                        latestRef.current.onUpdate(json ? changed.getJSON() : htmlOf(changed));
                },
                onTransaction: () => bump(),
            });
            editorRef.current = built;
            prepareRef.current = prepare;
            lastValueRef.current = value;
            appliedKeyRef.current = JSON.stringify([attributes, latestRef.current.markEmpty]);
            setEditor(built);
            return { seeded, readable };
        };
        const { presets } = latestRef.current;
        if (presets === undefined) {
            const { readable } = build([]);
            const done = built as Editor | null;
            if (done !== null) heldUnread(done, !readable);
        } else
            void presets().then(
                (loaded) => {
                    if (cleaned) {
                        loaded.discard();
                        return;
                    }
                    loaded.accept();
                    const { readable } = build(loaded.extensions, true, loaded.prepare);
                    const done = built as Editor | null;
                    if (done !== null) heldUnread(done, !readable);
                },
                (error: unknown) => {
                    if (cleaned) return;
                    const { seeded } = build([], false);
                    const plain = built as Editor | null;
                    const editable =
                        plain !== null &&
                        (json
                            ? sameJson(seeded as RichEditorJson | null | undefined, plain)
                            : roundTrips((seeded ?? '') as string, plain));
                    // Without an update: the parent is told nothing it did not do.
                    if (editable && !latestRef.current.readonly) plain.setEditable(true, false);
                    latestRef.current.onPresetsFailed?.(error, editable);
                },
            );
        return () => {
            cleaned = true;
            const done = built as Editor | null;
            if (done === null) return;
            done.destroy();
            if (editorRef.current === done) editorRef.current = null;
            setEditor((current) => (current === done ? null : current));
        };
    }, [editorProps, json, heldUnread]);

    // Every commit: a value that moved, and differs from the document, re-seeds it.
    useLayoutEffect(() => {
        const current = editorRef.current;
        if (current === null) return;
        const { value } = inputs;
        if (value === lastValueRef.current) return;
        lastValueRef.current = value;
        if (value === undefined) return;
        if (json) {
            const next = value as RichEditorJson | null;
            // The document already (an unreadable value's empty stand-in, given `null`): nothing
            // to seed, but a hold ends all the same.
            if (sameJson(next, current)) {
                heldUnread(current, false);
                return;
            }
            const readable = readsJson(next, current.schema);
            current.commands.setContent(readable ? next : null, { emitUpdate: false });
            heldUnread(current, !readable);
            return;
        }
        if (sameHtml(value as string, current)) return;
        current.commands.setContent(prepareRef.current(value as string), {
            emitUpdate: false,
        });
    });

    const attributesKey = JSON.stringify([inputs.attributes, inputs.markEmpty]);
    useEffect(() => {
        const current = editorRef.current;
        if (current === null || appliedKeyRef.current === attributesKey) return;
        appliedKeyRef.current = attributesKey;
        current.setOptions({ editorProps: editorProps() });
    }, [attributesKey, editorProps]);

    return { hostRef, editorRef, editor, transactions };
}
