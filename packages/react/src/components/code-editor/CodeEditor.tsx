import { CODE_EDITOR_LABELS, formatLabel } from '@noix-dev/brix-core';
import type { Extension } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import {
    type ComponentProps,
    type Ref,
    useEffect,
    useId,
    useImperativeHandle,
    useRef,
    useState,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import {
    type CodeDiagnostic,
    createDiagnosticsSync,
    createTabHintRoom,
    diagnosticsKey,
    hintParts,
    keyChipClass,
    PROBLEM_LIMIT,
    placeDiagnostics,
    problemButtonClass,
    problemListClass,
    problemListMaxHeight,
    problemMessageClass,
    problemMoreClass,
    problemPlaceClass,
    severityInkClass,
    severityWord,
    tabHintClass,
} from './diagnostics';
import { limitOf, useEditorView } from './useEditorView';

/**
 * What a caller reaches through `ref`, the Vue family's `defineExpose` under the same name:
 * `useRef<CodeEditorHandle>(null)`. `EditorView` is `@codemirror/view`'s, a peer the caller has
 * installed.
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
     * Forgets every undo and redo step, for a new `value` that starts another document: the steps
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

export type CodeEditorProps = Omit<ComponentProps<'div'>, 'children' | 'defaultValue' | 'ref'> & {
    /**
     * The document's text. Give it and the caller owns it; leave it out and the editor keeps its
     * own. A parent that stops giving it leaves the document as it is. A new value from outside is
     * no undo step.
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
     * The consumer's own extensions — a keymap, a lint source, a grammar that never changes. Read
     * once, when the editor is built: a later change does not reconfigure it. Remount with a `key`
     * to change it. Pass Tab indentation through here (`keymap.of([indentWithTab])` from
     * `@codemirror/commands`) if the editor should take Tab; by default Tab moves focus.
     */
    extensions?: Extension[];
    /**
     * The language grammar, in a slot of its own that is live: a new value reconfigures the
     * running editor and keeps the document, the selection and the undo history. A change of
     * identity is a change, so hold it in a constant or a `useMemo` rather than writing it
     * inline. Placed after brix's own chrome and before `extensions`.
     */
    language?: Extension;
    /** The least room the box takes, so a short document still reads as an editor. */
    minHeight?: string;
    /**
     * Fixes the box's height; the editor scrolls inside it. Live. Below `minHeight` (320px unless
     * given) the height still takes effect: the minimum yields to it.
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
     * Focuses the editor when it is built (and the text fallback when it is drawn). Read once: it
     * never takes focus later.
     */
    autoFocus?: boolean;
    /**
     * The most characters the document may hold. An edit that would make it longer is refused
     * whole; an edit that shortens it or keeps its length always passes. A `value` from outside is
     * applied whatever its length, as a native text area takes a longer `value`. Not an integer of
     * 0 or more: no limit; `0` refuses every insertion. Live.
     */
    maxLength?: number;
    /**
     * Draws the invalid edge on the box and sets `aria-invalid="true"` on the content element,
     * over whatever `contentAttributes` says. An `aria-invalid` given only through
     * `contentAttributes` reaches the content and draws no edge. Live.
     */
    invalid?: boolean;
    /**
     * When the library cannot be loaded, draws a plain text area in the box instead of leaving it
     * empty. It holds the same value, reports edits, and honours `readonly`, `maxLength`,
     * `placeholder`, `invalid` and `contentAttributes`. Read when a load fails.
     */
    textFallback?: boolean;
    /** Shows the document without letting it be edited. */
    readonly?: boolean;
    /**
     * Problems to mark in the text, each a range in document offsets or a 1-based line with an
     * optional column; out-of-range values are clamped, an entry with neither is dropped. Live.
     * Not given: `@codemirror/lint` is never imported.
     */
    diagnostics?: readonly CodeDiagnostic[];
    /** With at least one diagnostic, the problem list at the foot of the surface. Live. */
    diagnosticsList?: boolean;
    /**
     * `'focus'` shows the Tab hint while the editor has the focus. Give it with Tab indentation
     * (`keymap.of([indentWithTab])` through `extensions`); the editor does not take Tab itself, so
     * the default is `'none'`. Live.
     */
    tabHint?: 'focus' | 'none';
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
     * value the dynamic import rejected with. Nothing is retried and the box stays empty, unless
     * `textFallback` draws a text area in its place. With no
     * callback the value goes to `console.error`, so a failed load is never silent. Not called
     * after the component is gone. The latest callback is the one called; changing it does not
     * rebuild the editor.
     */
    onLoadError?: (error: unknown) => void;
    /** Reaches `view`, `focus`, `revealLine` and `insertAtCursor`. */
    ref?: Ref<CodeEditorHandle>;
};

/**
 * Whether `size` can stand in a `min()`: a non-blank value that is not a bare keyword. `auto`,
 * `none`, `fit-content` and the like are valid heights but no lengths, and one of them (or an
 * empty value) inside `min()` makes the whole declaration invalid.
 */
function isLength(size: string | null | undefined): size is string {
    if (typeof size !== 'string') return false;
    const value = size.trim();
    return value !== '' && !/^[a-z-]+$/i.test(value);
}

/**
 * The box's least height. A `height` or a `maxHeight` below `minHeight` takes effect: the minimum
 * is the smallest of the three given, so the box is the height it was asked to be. Only lengths
 * are compared (`isLength`); a keyword or an empty value is left out, so `height="auto"` keeps the
 * 320px minimum.
 */
function minimumOf(
    minHeight: string | null | undefined,
    height: string | null | undefined,
    maxHeight: string | null | undefined,
): string | undefined {
    const given = [minHeight, height, maxHeight].filter(isLength);
    return given.length > 1 ? `min(${given.join(', ')})` : given[0];
}

/**
 * A code editor on the eight syntax roles: a text surface with line numbers, undo history,
 * bracket matching and highlighting, two-way bound to `value`.
 *
 * **THE DOOR.** This family carries the editor library as optional peer dependencies, so it is
 * not on the root barrel (ADR 0014): import it from `@noix-dev/brix-react/code-editor`, and install
 * `codemirror`, `@codemirror/state`, `@codemirror/view`, `@codemirror/language` and
 * `@lezer/highlight` beside it. A consumer who never renders an editor installs none of them.
 *
 * **GRAMMARS ARE THE CONSUMER'S.** `language` (live) or `extensions` (read once) is where a
 * language goes (`@codemirror/lang-html`, `@codemirror/lang-javascript`, anything else). Left out,
 * the editor still edits; it simply highlights nothing, because nothing has parsed the text.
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
 * **What is live and what is read once.** `value`, `minHeight`, `height`, `maxHeight`,
 * `readonly`, `contentAttributes`, `language`, `placeholder`, `maxLength` and `invalid` are live;
 * `extensions` and `autoFocus` are read when the editor is built. The editor is built in an
 * effect, a few microtasks after the mount because the library is imported then, and destroyed in
 * that effect's cleanup.
 *
 * **THE HANDLE.** `view` is the running `EditorView`, the documented escape hatch for what this
 * family does not wrap: live diagnostics from the consumer's own lint package go in through
 * `view.dispatch`. `focus()` and `revealLine(line)` move the caret; `insertAtCursor(text)` writes.
 *
 * **A VALUE FROM OUTSIDE IS NO UNDO STEP.** Undo takes back what a person did, never the parent's
 * new `value`: undoing that would bring the replaced text back and report it as an edit. The
 * steps from before it stay, moved to where they fall in the new text, so undoing a deletion can
 * put a piece of the old text into the new one. Where the new value is another document, call
 * `clearHistory()` on the handle.
 *
 * **WHEN THE LIBRARY DOES NOT ARRIVE.** `onLoadError` is still called; with `textFallback` the box
 * then draws a plain text area holding the same value, on the code surface in the code ink inside
 * the box's own edge, so the text can still be read and edited. Tab in it is the browser's.
 *
 * **DIAGNOSTICS.** `diagnostics` marks problems in the text: a cross, a triangle or a circle in a
 * 16px column before the line numbers, in `--syntax-invalid`, `--syntax-attribute` and
 * `--syntax-meta`, a wavy underline under the span in the same role, and the message in the
 * library's hover tooltip in the shipped tooltip's colours. `@codemirror/lint` is loaded the first
 * time they are given and never before, so a caller who gives them installs it beside the five
 * libraries above; an empty array is given, and loads it and draws the empty lint column, and a
 * prop that goes back to `undefined` clears the marks and keeps the column. The marks are synced
 * when the prop changes BY CONTENT (an equal array written inline, a new array on every render,
 * is no change), never when the text does: between two lint runs the library maps them through
 * the edits. With at least one, a problem list at the foot of the surface (`diagnosticsList`)
 * names each, at most 200 and one line for the rest, in a cap of its own that scrolls (a third of
 * a fixed or capped box, else 160px); a press moves the caret there and focuses the editor (in a
 * `readonly` editor the content takes no focus, so the caret moves and the focus stays on the
 * row). Its count is said politely when it changes.
 *
 * **THE TAB HINT.** `tabHint="focus"` draws, while the editor has the focus, a quiet line in the
 * editor's corner saying that Tab indents and how to leave, above the problem list, with 26px of
 * room under the last line for as long as the prop is on. The drawn line is hidden from readers;
 * the same words, from the label contract's `codeEditorTabHint`, are the content element's
 * description (`aria-describedby`, after the caller's own). The editor does not take Tab itself
 * (see `extensions`), so the hint is the caller's to turn on, with the binding.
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
    language,
    minHeight = '320px',
    height,
    maxHeight,
    placeholder,
    autoFocus = false,
    maxLength,
    invalid = false,
    textFallback = false,
    readonly = false,
    diagnostics,
    diagnosticsList = true,
    tabHint = 'none',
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

    // What the content element carries: the consumer's attributes, and `aria-invalid` over them
    // while `invalid` is set.
    const attributes: Record<string, string> = {
        ...contentAttributes,
        ...(invalid ? { 'aria-invalid': 'true' } : {}),
    };
    // The editor's content element also takes the Tab hint's words as a description, after the
    // caller's own, while the hint is on. The text fallback takes `attributes` alone: Tab there is
    // the browser's, so the words would not be true of it.
    const tabHintId = `code-editor-tab-hint-${useId()}`;
    const editorAttributes: Record<string, string> =
        tabHint === 'focus'
            ? {
                  ...attributes,
                  'aria-describedby': [attributes['aria-describedby'], tabHintId]
                      .filter(Boolean)
                      .join(' '),
              }
            : attributes;

    const { hostRef, viewRef, fallback, reveal, clearHistory, running } = useEditorView({
        value: current,
        readonly,
        contentAttributes: editorAttributes,
        extensions,
        language,
        placeholder,
        maxLength,
        autoFocus,
        textFallback,
        onDocChange: setCurrent,
        onLoadError,
    });

    const labels = useFamilyLabels(CODE_EDITOR_LABELS);
    // True while the focus is inside the editor, for the Tab hint.
    const [focused, setFocused] = useState(false);
    // The diagnostics, placed in the text as it is when they change BY CONTENT: an equal array
    // written inline is a new array on every render and no change. Not on every edit either:
    // between two changes the library maps the marks through the edits.
    const key = diagnosticsKey(diagnostics);
    const [seen, setSeen] = useState(() => ({
        key,
        placed: placeDiagnostics(current, diagnostics),
    }));
    if (seen.key !== key) {
        setSeen({
            key,
            placed: placeDiagnostics(running?.state.doc.toString() ?? current, diagnostics),
        });
    }
    const placed = seen.placed;
    const given = diagnostics !== undefined;
    const [diagnosticsSync] = useState(() =>
        createDiagnosticsSync((error) => console.error(error)),
    );
    const [tabHintRoom] = useState(createTabHintRoom);
    useEffect(() => {
        if (running !== null) diagnosticsSync.sync(running, given ? placed : undefined);
    }, [running, placed, given, diagnosticsSync]);
    useEffect(() => {
        if (running !== null) tabHintRoom.apply(running, tabHint === 'focus');
    }, [running, tabHint, tabHintRoom]);
    useEffect(() => {
        if (running === null) return;
        return () => {
            diagnosticsSync.forget(running);
            tabHintRoom.forget(running);
        };
    }, [running, diagnosticsSync, tabHintRoom]);
    /** What the polite region says: the problem count, when it changes. */
    const [announcement, setAnnouncement] = useState('');
    const [saidCount, setSaidCount] = useState(placed.length);
    if (saidCount !== placed.length) {
        setSaidCount(placed.length);
        if (given) {
            setAnnouncement(formatLabel(labels.codeEditorProblemsCount, { count: placed.length }));
        }
    }
    const listShown = !fallback && diagnosticsList && placed.length > 0;

    const areaRef = useRef<HTMLTextAreaElement>(null);
    // `autoFocus` reaches the text fallback when it is drawn, and never later.
    const autoFocusRef = useRef(autoFocus);
    useEffect(() => {
        if (fallback && autoFocusRef.current) areaRef.current?.focus();
    }, [fallback]);

    useImperativeHandle(
        ref,
        () => ({
            get view(): EditorView | null {
                return viewRef.current;
            },
            focus(): void {
                if (fallback) {
                    areaRef.current?.focus();
                    return;
                }
                viewRef.current?.focus();
            },
            revealLine(line: number): void {
                if (!Number.isFinite(line)) return;
                const wanted = Math.floor(line);
                const area = areaRef.current;
                if (fallback && area) {
                    const lines = area.value.split('\n');
                    const index = Math.min(Math.max(wanted, 1), lines.length) - 1;
                    const position = lines
                        .slice(0, index)
                        .reduce((sum, text) => sum + text.length + 1, 0);
                    area.focus();
                    area.setSelectionRange(position, position);
                    return;
                }
                const view = viewRef.current;
                if (view === null) return;
                const { doc } = view.state;
                reveal(doc.line(Math.min(Math.max(wanted, 1), doc.lines)).from);
            },
            clearHistory,
            insertAtCursor(text: string): void {
                const area = areaRef.current;
                if (fallback && area) {
                    // On the fallback: the text area's selection is replaced and the new value
                    // reported, as an edit there would be.
                    const { selectionStart, selectionEnd, value: before } = area;
                    const next =
                        before.slice(0, selectionStart) + text + before.slice(selectionEnd);
                    // The view's limit, which `maxLength` does not apply to a script's write: an
                    // insertion that grows the text past it is refused whole.
                    const max = limitOf(maxLength);
                    if (max !== null && next.length > max && next.length > before.length) return;
                    area.value = next;
                    area.setSelectionRange(
                        selectionStart + text.length,
                        selectionStart + text.length,
                    );
                    area.focus();
                    setCurrent(next);
                    return;
                }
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
        [viewRef, fallback, reveal, clearHistory, setCurrent, maxLength],
    );

    // The text area's own attributes: the consumer's, with `class` merged into the field's look.
    const { class: consumerClass, ...areaAttributes } = attributes;

    return (
        <div
            {...rest}
            data-slot="code-editor"
            data-fallback={fallback ? 'true' : undefined}
            aria-invalid={invalid ? 'true' : undefined}
            style={{
                minHeight: minimumOf(minHeight, height, maxHeight),
                height,
                maxHeight,
                ...style,
            }}
            className={cn(
                // The box, and the focus recipe for the whole family: the editor itself draws no
                // outline, so the ring here is the only focus cue. `focus-within`, because what
                // takes focus is the library's own content element inside.
                // The resting edge is `--muted-foreground`, which is CLAUDE.md's rule for an
                // active text field, rather than the approved mockup's `--input`: that edge is a
                // contrast ratio of at most 1.82 over the ground it is drawn on, under the 3:1
                // an indicator needs, where this one is at least 5.49. `docs/design/README.md`
                // records the deviation and carries every figure, in one place. The invalid edge is
                // the control-state recipe's, at full strength, as `Input` draws it.
                'border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background overflow-hidden rounded-lg border outline-none focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
                // With a fixed or capped height the list takes its room from the editor, which
                // scrolls, rather than being cut off by the box.
                listShown && 'flex flex-col',
                className,
            )}
        >
            {fallback ? (
                // The fallback a failed load draws, on the code surface in the code ink, inside the
                // box's own edge, focus ring and invalid edge: no line numbers and no colours.
                <textarea
                    {...areaAttributes}
                    ref={areaRef}
                    data-slot="code-editor-fallback"
                    className={cn(
                        'block w-full resize-none bg-(--code-surface) px-3 py-2 font-mono text-[13px] leading-[1.6] text-(--code-foreground) caret-(--code-foreground) outline-none placeholder:text-(--code-foreground)/55 [min-height:inherit] [height:inherit] [max-height:inherit]',
                        consumerClass,
                    )}
                    value={current}
                    readOnly={readonly}
                    maxLength={limitOf(maxLength) ?? undefined}
                    placeholder={placeholder}
                    spellCheck={false}
                    onChange={(event) => setCurrent(event.target.value)}
                />
            ) : hasDocument ? (
                // The guard: with no document nothing builds an editor, and the box renders alone.
                // With a height or a cap, the host passes them on too, so the editor scrolls
                // inside.
                <div
                    ref={hostRef}
                    className={cn(
                        '[min-height:inherit]',
                        (height !== undefined || maxHeight !== undefined) &&
                            (listShown
                                ? 'min-h-0 flex-1'
                                : '[height:inherit] [max-height:inherit]'),
                        // The hint is drawn against the editor's own area, so it sits above the list.
                        tabHint === 'focus' && 'relative',
                    )}
                    onFocus={() => setFocused(true)}
                    onBlur={(event) => {
                        const next = event.relatedTarget;
                        setFocused(next instanceof Node && event.currentTarget.contains(next));
                    }}
                >
                    {/* The library appends its editor to this element; the hint is the one child
                        drawn here, and it takes no room (absolute, no pointer). */}
                    {tabHint === 'focus' && focused ? (
                        <div
                            aria-hidden="true"
                            data-slot="code-editor-tab-hint"
                            className={tabHintClass}
                        >
                            {hintParts(labels.codeEditorTabHintShort, {
                                tab: 'Tab',
                                esc: 'Esc',
                            }).map((part, index) =>
                                part.key ? (
                                    <kbd key={index} className={keyChipClass}>
                                        {part.text}
                                    </kbd>
                                ) : (
                                    <span key={index}>{part.text}</span>
                                ),
                            )}
                        </div>
                    ) : null}
                </div>
            ) : null}
            {listShown ? (
                <ul
                    data-slot="code-editor-problems"
                    aria-label={formatLabel(labels.codeEditorProblemsCount, {
                        count: placed.length,
                    })}
                    className={problemListClass}
                    style={{ maxHeight: problemListMaxHeight(height, maxHeight) }}
                >
                    {placed.slice(0, PROBLEM_LIMIT).map((entry, index) => (
                        <li key={index}>
                            <button
                                type="button"
                                className={problemButtonClass}
                                aria-label={formatLabel(labels.codeEditorProblem, {
                                    line: entry.line,
                                    column: entry.column,
                                    severity: severityWord(entry.severity, labels),
                                    message: entry.message,
                                })}
                                onClick={() => {
                                    const view = viewRef.current;
                                    if (view !== null) {
                                        reveal(Math.min(entry.from, view.state.doc.length));
                                    }
                                }}
                            >
                                <svg
                                    aria-hidden="true"
                                    viewBox="0 0 10 10"
                                    className={cn(
                                        'size-2.5 shrink-0 self-center',
                                        severityInkClass[entry.severity],
                                    )}
                                >
                                    {entry.severity === 'error' ? (
                                        <path
                                            d="M2 2l6 6M8 2l-6 6"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                        />
                                    ) : entry.severity === 'warning' ? (
                                        <path d="M5 1l4.5 8h-9z" fill="currentColor" />
                                    ) : (
                                        <circle cx="5" cy="5" r="4" fill="currentColor" />
                                    )}
                                </svg>
                                <span className={problemPlaceClass}>
                                    {entry.line}:{entry.column}
                                </span>
                                <span className={problemMessageClass}>{entry.message}</span>
                            </button>
                        </li>
                    ))}
                    {placed.length > PROBLEM_LIMIT ? (
                        <li className={problemMoreClass}>
                            {formatLabel(labels.codeEditorProblemsMore, {
                                count: placed.length - PROBLEM_LIMIT,
                            })}
                        </li>
                    ) : null}
                </ul>
            ) : null}
            {tabHint === 'focus' && !fallback ? (
                <span id={tabHintId} className="sr-only">
                    {labels.codeEditorTabHint}
                </span>
            ) : null}
            {given ? (
                <div role="status" aria-live="polite" className="sr-only">
                    {announcement}
                </div>
            ) : null}
        </div>
    );
}
