<script setup lang="ts">
import { CODE_EDITOR_LABELS, formatLabel } from '@noix-dev/brix-core';
import type { Extension } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type { HTMLAttributes } from 'vue';
import {
    computed,
    getCurrentInstance,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    useId,
    watch,
} from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import {
    type CodeDiagnostic,
    createDiagnosticsSync,
    createTabHintRoom,
    diagnosticsKey,
    hintParts,
    keyChipClass,
    PROBLEM_LIMIT,
    placeDiagnostics,
    type PlacedDiagnostic,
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
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A code editor on the eight syntax roles: a text surface with line numbers, undo history,
 * bracket matching and highlighting, two-way bound to `modelValue`.
 *
 * **THE DOOR.** This family carries the editor library as optional peer dependencies, so it is
 * not on the root barrel (ADR 0014): import it from `@noix-dev/brix-vue/code-editor`, and install
 * `codemirror`, `@codemirror/state`, `@codemirror/view`, `@codemirror/language` and
 * `@lezer/highlight` beside it. A consumer who never renders an editor installs none of them.
 *
 * **GRAMMARS ARE THE CONSUMER'S.** `extensions` is where a language goes
 * (`@codemirror/lang-html`, `@codemirror/lang-javascript`, anything else), which is what keeps
 * every grammar out of this package's dependencies. Left out, the editor still edits — it simply
 * highlights nothing, because nothing has parsed the text.
 *
 * **COLOUR.** Every colour here is a role, and none of them is read, resolved or subscribed to.
 * The library generates a stylesheet from the highlight style and from the theme below, so a
 * `var(--syntax-tag)` goes into it verbatim and the cascade resolves it: a theme, mode or accent
 * change repaints the editor with nothing told about it. `syntaxTheme.ts` says why that is the
 * opposite of what a chart's canvas needs.
 *
 * **Known limit: with no document there is no editor, only its box.** The guard sits one level up
 * from the library, on the host element, the way `chart/BarChart.vue` keeps the canvas behind one:
 * nothing constructs an `EditorView` where there is no DOM to own. A server-rendered page will
 * therefore log a hydration mismatch when the client adds the editor, and a consumer who minds
 * should wrap this in a client-only boundary. Server rendering is not otherwise supported.
 *
 * **What is live and what is read once, and the asymmetry is a decision.** `modelValue`,
 * `minHeight`, `readonly` and `contentAttributes` are live: the last two swap through a
 * compartment, the library's own idiom for a configuration slot, because a prop whose updates
 * were silently ignored leaves a consumer unable to tell a bug from a misunderstanding.
 * `extensions` is read when the view is built and a later change does not reconfigure it: an
 * array written inline is a new array on every render, and a live prop would reconfigure the view
 * on each one. Remount with a `key` to change it. `language` is the live slot for a grammar, and
 * `placeholder`, `maxLength`, `invalid`, `height` and `maxHeight` are live too, each through a
 * compartment of its own or the box's style; `autofocus` is read once.
 *
 * **THE HANDLE.** `view` is the running `EditorView`, the documented escape hatch for what this
 * family does not wrap: live diagnostics from the consumer's own lint package go in through
 * `view.dispatch`. `focus()` and `revealLine(line)` move the caret; `insertAtCursor(text)` writes.
 *
 * **WHEN THE LIBRARY DOES NOT ARRIVE.** `loadError` still fires; with `textFallback` the box then
 * draws a plain text area holding the same value, on the code surface in the code ink inside the
 * box's own edge, so the text can still be read and edited. Tab in it is the browser's.
 *
 * **DIAGNOSTICS.** `diagnostics` marks problems in the text: a cross, a triangle or a circle in a
 * 16px column before the line numbers, in `--syntax-invalid`, `--syntax-attribute` and
 * `--syntax-meta`, a wavy underline under the span in the same role, and the message in the
 * library's hover tooltip in the shipped tooltip's colours. `@codemirror/lint` is loaded the first
 * time they are given and never before, so a caller who gives them installs it beside the five
 * libraries above; an empty array is given, and loads it and draws the empty lint column, and a
 * prop that goes back to `undefined` clears the marks and keeps the column. The marks are synced
 * when the prop changes BY CONTENT (an equal array written inline is no change), never when the
 * text does: between two lint runs the library maps them through the edits. With at least one, a
 * problem list at the foot of the surface (`diagnosticsList`) names each, at most 200 and one line
 * for the rest, in a cap of its own that scrolls (a third of a fixed or capped box, else 160px);
 * a press moves the caret there and focuses the editor (in a `readonly` editor the content takes
 * no focus, so the caret moves and the focus stays on the row). Its count is said politely when it
 * changes.
 *
 * **THE TAB HINT.** `tabHint="focus"` draws, while the editor has the focus, a quiet line in the
 * editor's corner saying that Tab indents and how to leave, above the problem list, with 26px of
 * room under the last line for as long as the prop is on. The drawn line is hidden from readers;
 * the same words, from the label contract's `codeEditorTabHint`, are the content element's
 * description (`aria-describedby`, after the caller's own). The editor does not take Tab itself
 * (see `extensions`), so the hint is the caller's to turn on, with the binding.
 *
 * **`update:modelValue` says the document changed, not that a person typed.** An external value
 * re-seeds the document and is echoed straight back out. It terminates, because the watch
 * compares the document before it dispatches, and under `v-model` the echo writes the same string
 * the parent just wrote — but a parent that reads the event as "the user edited this" has to
 * compare for itself.
 *
 * `RichEditor` chose the opposite on both halves, and the difference is a decision on each side
 * and not an oversight on either: it re-seeds an external value with `emitUpdate: false` and says
 * nothing back, and it applies a changed write-back mid-keystroke where this one suppresses it.
 */

const props = withDefaults(
    defineProps<
        {
            /** The document's text. */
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
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        extensions: () => [],
        language: undefined,
        minHeight: '320px',
        height: undefined,
        maxHeight: undefined,
        placeholder: undefined,
        autofocus: false,
        maxLength: undefined,
        invalid: false,
        textFallback: false,
        readonly: false,
        diagnostics: undefined,
        diagnosticsList: true,
        tabHint: 'none',
        contentAttributes: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** The document changed, by an edit or by a new `modelValue` being applied: its whole text. */
    (e: 'update:modelValue', value: string): void;
    /**
     * The editor library could not be loaded, so no editor will appear: the value the dynamic
     * import rejected with, untouched. Nothing is retried and the host stays empty, unless
     * `textFallback` draws a text area in its place. With no
     * listener the value goes to `console.error` instead, so a failed load is never silent. It
     * is not sent after the component is gone.
     */
    (e: 'loadError', error: unknown): void;
}>();

// Read when a load fails: a listener is told apart from none by the vnode's own props, which are
// the one place Vue records which `@…` the parent wrote (an emit with no listener is a no-op, so
// `emit` alone cannot say whether the error was heard).
const instance = getCurrentInstance();

// The keys Vue's own `emit` looks a handler up under: `@load-error` and `@loadError` land on
// `onLoadError` (a handler or an array of them), and `.once` on `onLoadErrorOnce`. Asking about
// any other key would say "listener" where `emit` finds nothing, and the error would vanish.
function hasLoadErrorListener(): boolean {
    const given = instance?.vnode.props;
    return Boolean(given && (given.onLoadError || given.onLoadErrorOnce));
}

const labels = useFamilyLabels(CODE_EDITOR_LABELS);
const host = ref<HTMLElement | null>(null);
// True while the focus is inside the editor, for the Tab hint.
const focused = ref(false);
function onHostFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    focused.value = next instanceof Node && host.value?.contains(next) === true;
}

/**
 * The diagnostics, placed in the text as it is when they change by content. Not on every edit:
 * between two changes the library maps the marks through the edits, and the list keeps the places
 * the caller gave.
 */
const diagnosticsSeen = computed(() => diagnosticsKey(props.diagnostics));
const placed = shallowRef<PlacedDiagnostic[]>(
    placeDiagnostics(props.modelValue ?? '', props.diagnostics),
);
watch(diagnosticsSeen, () => {
    placed.value = placeDiagnostics(
        view.value?.state.doc.toString() ?? props.modelValue ?? '',
        props.diagnostics,
    );
});
const diagnosticsSync = createDiagnosticsSync((error) => console.error(error));
const tabHintRoom = createTabHintRoom();
const tabHintId = `code-editor-tab-hint-${useId()}`;
const listShown = computed(
    () => !fallback.value && props.diagnosticsList && placed.value.length > 0,
);
/** What the polite region says: the problem count, when it changes. */
const announcement = ref('');
watch(
    () => placed.value.length,
    (count, before) => {
        if (props.diagnostics === undefined || count === before) return;
        announcement.value = formatLabel(labels.value.codeEditorProblemsCount, { count });
    },
);
const fallbackArea = ref<HTMLTextAreaElement | null>(null);
// True once a failed load has drawn the text fallback in the host's place.
const fallback = ref(false);

// Without a document there is no DOM for the library to own, so the host element below is not
// rendered and nothing constructs a view. The guard is here, one level up from the code that
// would throw, rather than inside `onMounted`.
const hasDocument = typeof document !== 'undefined';

// Narrowed where used; the library's own types come in as types only, so nothing of it is in
// this module's import graph.
// Exposed as the handle's `view`: shallow, because the view is a large object that drives its own
// DOM, and a deep ref would make Vue walk it.
const view = shallowRef<EditorView | null>(null);
watch([view, placed], ([running]) => {
    if (running) {
        diagnosticsSync.sync(running, props.diagnostics === undefined ? undefined : placed.value);
    }
});
watch([view, () => props.tabHint], ([running, hint]) => {
    if (running) tabHintRoom.apply(running, hint === 'focus');
});
// True while the update listener is propagating an edit of the editor's own, so the watch below
// does not re-seed the document from the value that edit just produced. An identical write-back
// is already a no-op — the watch compares the document first — so what this covers is a parent
// that writes back something it has CHANGED, a trim or a normalisation: re-seeding mid-keystroke
// maps the caret to the start of the replacement, and the next character lands in front of the
// last. `CodeEditor.test.ts` measures it by where that character goes.
let emitting = false;
// Set once the view exists, because the compartments they swap exist only then. The watches on
// `readonly` and `contentAttributes` are registered at setup, where Vue collects them, and do
// nothing until these are set.
let applyReadonly: ((readonly: boolean) => void) | null = null;
let applyContentAttributes: ((attributes: Record<string, string>) => void) | null = null;
let applyLanguage: ((language: Extension | undefined) => void) | null = null;
let applyPlaceholder: ((text: string | undefined) => void) | null = null;
let applyMaxLength: ((limit: number | undefined) => void) | null = null;
// Puts the caret at a document position and scrolls it to the centre; it needs the library's
// own `scrollIntoView` effect, so it is built beside the view.
let revealAt: ((position: number) => void) | null = null;
// Marks the watch's re-seed below, so the length limit lets a parent's value through whatever
// its length.
let markExternal: (() => unknown) | null = null;

/**
 * What the content element carries: the consumer's attributes, and `aria-invalid` over them
 * while `invalid` is set.
 */
function contentAttributesFor(): Record<string, string> {
    return {
        ...props.contentAttributes,
        ...(props.invalid ? { 'aria-invalid': 'true' } : {}),
    };
}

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
 * What the editor's content element carries: the attributes above, and while the Tab hint is on
 * its words as a description after the caller's own. The text fallback takes the attributes alone,
 * because Tab there is the browser's and the words would not be true of it.
 */
function editorAttributesFor(): Record<string, string> {
    const attributes = contentAttributesFor();
    if (props.tabHint !== 'focus') return attributes;
    const described = [attributes['aria-describedby'], tabHintId].filter(Boolean).join(' ');
    return { ...attributes, 'aria-describedby': described };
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

/** A usable limit: an integer of 0 or more. Anything else is no limit. */
function limitOf(limit: number | undefined): number | null {
    return typeof limit === 'number' && Number.isInteger(limit) && limit >= 0 ? limit : null;
}
// True from the moment the component starts going away. The import below is a chunk of the
// editor library, and a mount followed by a navigation is an ordinary gesture, so the component
// can be gone before it arrives — see the check after the await.
let disposed = false;

onMounted(async () => {
    if (!host.value) return;

    // The library is imported here rather than at module scope, so this module's own graph holds
    // none of it. `codemirror` bundles `basicSetup` — line numbers, undo history, the default
    // keymap, bracket matching and a fallback highlight style — and re-exports `EditorView`;
    // `./syntaxTheme` comes the same way, because it reaches the library for `HighlightStyle`.
    let loaded;
    try {
        loaded = await Promise.all([
            import('codemirror'),
            import('@codemirror/state'),
            import('@codemirror/view'),
            import('./syntaxTheme'),
        ]);
    } catch (error) {
        // A chunk that does not arrive (offline, a stale deploy, a missing peer) is reported, not
        // left as an unhandled rejection. A component that is gone has no one to tell.
        if (disposed) return;
        // Drawn before the report, so a listener that reads the page finds the text area.
        if (props.textFallback) showFallback();
        if (hasLoadErrorListener()) emit('loadError', error);
        else console.error(error);
        return;
    }
    const [
        { EditorView: View, basicSetup },
        { Annotation, Compartment, EditorState },
        { placeholder: placeholderOf },
        { syntaxHighlighting },
    ] = loaded;

    // The component may have gone while that chunk was loading, in which case `onBeforeUnmount`
    // has already run against a `view` that was still null. Building one now would leave a
    // detached editor — its listeners, its compartment and its injected sheet alive — with
    // nothing left to destroy it, and with `host.value` already null it would not even be on the
    // page. Both conditions are checked: the flag is the component's own word for it, and the
    // null host is what Vue leaves behind.
    if (disposed || !host.value) return;

    // A compartment is a slot in the configuration that can be swapped without rebuilding the
    // view, which is what makes `readonly` a live prop. `readOnly` is the state's own flag, which
    // commands and extensions read; `editable` is what takes the content element out of
    // `contenteditable`. A reader needs both: without the first, a keymap can still edit the
    // document; without the second, the caret still lands in it.
    const editability = new Compartment();
    const editableFor = (readonly: boolean): Extension => [
        EditorState.readOnly.of(readonly),
        View.editable.of(!readonly),
    ];

    // The consumer's attributes for the content element, in a compartment of their own for the
    // reason `readonly` has one: a field that renames its control mid-life is obeyed. The facet
    // combines, so an extension of the consumer's that sets its own attributes is not displaced.
    const attributes = new Compartment();

    // The grammar, the placeholder and the length limit, one compartment each, so every one of
    // them is live without rebuilding the view: a reconfigure keeps the document, the selection
    // and the undo history.
    const language = new Compartment();
    const placeholderSlot = new Compartment();
    const placeholderFor = (text: string | undefined): Extension =>
        text === undefined || text === '' ? [] : placeholderOf(text);

    // The re-seed from a new `modelValue` carries this, and the limit lets it through: the parent
    // owns the value, as a native text area takes a longer `value` than its `maxlength`.
    const external = Annotation.define<boolean>();
    const lengthLimit = new Compartment();
    const limitFor = (limit: number | undefined): Extension => {
        const max = limitOf(limit);
        if (max === null) return [];
        // A transaction that grows the document past the limit is dropped whole; one that
        // shortens it, or keeps its length, always passes, so a document already over the limit
        // can still be cut back.
        return EditorState.transactionFilter.of((transaction) =>
            transaction.docChanged &&
            transaction.annotation(external) !== true &&
            transaction.newDoc.length > max &&
            transaction.newDoc.length > transaction.startState.doc.length
                ? []
                : transaction,
        );
    };

    /*
     * The chrome — the gutter, the active line, the selection and the caret — is not syntax: it
     * is the editor's own furniture, and it takes existing roles rather than new ones. The ink at
     * a share for the gutter, `--code-selection` for the selection, the ink itself for the caret.
     * The active line paints nothing behind its text, which is decided below.
     *
     * That replaces the four hand-written dark-mode overrides the ported source needed. Those
     * existed because its colours were fixed for a light page, so the dark mode had to restate
     * every one of them; a share of a role has nothing to restate.
     *
     * `dark: true` is a statement about this surface rather than about the page: `--code-surface`
     * is each theme's own dark card in both modes (the owner's decision, ADR 0016), so the editor
     * is a dark editor under a light page too, and the library's `&dark` fallbacks are the ones
     * that belong under these rules.
     *
     * THE ACTIVE LINE HAS NO BACKGROUND, and that is a decision rather than an omission. The
     * contract measures the eight syntax roles against `--code-surface`, and the owner approved
     * the colours against that ground. A wash under the text is a second ground the gate never
     * sees: the dimmest token, the comment, clears 4.57 on the bare surface and falls below 4.5
     * on an 8% wash of the ink, and measured down to 3% graphite is still short, so no share
     * holds. Changing an approved colour is not this component's call, and an editor that paints
     * a ground the gate does not measure is the canvas failure of the previous slice in a
     * different place. The cue is the gutter, whose active number is painted in the full ink.
     * The library's own dark fallback paints a faint wash here, so it is set to `transparent`
     * rather than left out.
     *
     * THE GUTTER IS A CONTRACT ENTRY: its numbers are text, so the 55% below is measured at
     * 4.5:1 by the `--code-foreground` indicator in `contract.json`.
     *
     * THE SELECTION IS `--code-selection`, A ROLE OF ITS OWN, not `--primary` and not a ramp
     * rung. The surface is each theme's dark card in both modes, and `--primary` follows the
     * page's mode: in light it is a dark fill on a dark card and the band all but vanishes. What
     * the band needs is a colour that does not follow the mode, and a rung would supply that by
     * coincidence while a role declares it. A rung is also the wrong thing to name where text is
     * read over it, and the comment token is read over this band. The band stays under 3:1 and
     * is recorded in `contract.json` rather than enforced: a share high enough to see as a band
     * on every theme swallows that token. The text over it is in the contract too since
     * 2026-12-25: the eight syntax inks recorded (the comment at 1.67, kingfisher), the code ink
     * enforced (5.87 at worst).
     *
     * SELECTION IS THE ONE LONG SELECTOR, and the length is specificity rather than caution: the
     * library's base theme writes the focused selection as
     * `&dark.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground`, five class
     * selectors deep, and a short rule loses to it however late it is mounted. Everything else it
     * paints is two deep, which a theme rule ties and then wins, because a view theme's sheet is
     * mounted after the base theme's. No `:deep()` block is needed for any of it.
     */
    const chrome = View.theme(
        {
            '&': {
                height: '100%',
                // The box carries the props; the editor inherits them down the one element
                // between, so a capped box scrolls inside rather than growing past its cap.
                minHeight: 'inherit',
                maxHeight: 'inherit',
                backgroundColor: 'var(--code-surface)',
                color: 'var(--code-foreground)',
                fontSize: '13px',
            },
            // The box draws the focus ring for the whole family, so the editor draws none.
            '&.cm-focused': { outline: 'none' },
            '.cm-scroller': {
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                lineHeight: '1.6',
            },
            '.cm-content': { caretColor: 'var(--code-foreground)' },
            '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--code-foreground)' },
            '.cm-gutters': {
                backgroundColor: 'transparent',
                border: 'none',
                color: 'color-mix(in oklab, var(--code-foreground) 55%, transparent)',
            },
            // The placeholder is read as text on the surface, so it takes the gutter's ink: the
            // same share, held at 4.5:1 by the same `--code-foreground` entry.
            '.cm-placeholder': {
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
        emitting = true;
        emit('update:modelValue', update.state.doc.toString());
        // Cleared on the next microtask, after the prop has flowed back through the watch.
        queueMicrotask(() => {
            emitting = false;
        });
    });

    const state = EditorState.create({
        doc: props.modelValue ?? '',
        // Earlier is higher precedence, so brix's own highlight and chrome outrank whatever the
        // prop carries: an extension that ships a theme of its own does not take the editor off
        // the roles. A consumer who wants another look rebinds the roles.
        extensions: [
            basicSetup,
            syntaxHighlighting(),
            chrome,
            View.lineWrapping,
            updateListener,
            editability.of(editableFor(props.readonly)),
            attributes.of(View.contentAttributes.of(editorAttributesFor())),
            language.of(props.language ?? []),
            placeholderSlot.of(placeholderFor(props.placeholder)),
            lengthLimit.of(limitFor(props.maxLength)),
            ...props.extensions,
        ],
    });

    // The state above read every prop after the await, so a change that arrived while the
    // imports were settling is already in it and needs no catching up here.
    const built = new View({ state, parent: host.value });
    view.value = built;
    applyReadonly = (readonly) => {
        built.dispatch({ effects: editability.reconfigure(editableFor(readonly)) });
    };
    applyContentAttributes = (next) => {
        built.dispatch({
            effects: attributes.reconfigure(View.contentAttributes.of(next)),
        });
    };
    applyLanguage = (next) => {
        built.dispatch({ effects: language.reconfigure(next ?? []) });
    };
    applyPlaceholder = (next) => {
        built.dispatch({ effects: placeholderSlot.reconfigure(placeholderFor(next)) });
    };
    applyMaxLength = (next) => {
        built.dispatch({ effects: lengthLimit.reconfigure(limitFor(next)) });
    };
    revealAt = (position) => {
        built.dispatch({
            selection: { anchor: position },
            effects: View.scrollIntoView(position, { y: 'center' }),
        });
        built.focus();
    };
    markExternal = () => external.of(true);
    if (props.autofocus) built.focus();
});

/** Draws the text area in the host's place, focused when `autofocus` asks for it. */
function showFallback(): void {
    fallback.value = true;
    if (props.autofocus) void nextTick(() => fallbackArea.value?.focus());
}

/** The text area's own attributes: the consumer's, with `class` merged into the field's look. */
const fallbackAttributes = (): Record<string, string> => {
    const { class: consumerClass, ...rest } = contentAttributesFor();
    return {
        ...rest,
        class: cn(
            'block w-full resize-none bg-(--code-surface) px-3 py-2 font-mono text-[13px] leading-[1.6] text-(--code-foreground) caret-(--code-foreground) outline-none placeholder:text-(--code-foreground)/55 [min-height:inherit] [height:inherit] [max-height:inherit]',
            consumerClass,
        ),
    };
};

function onFallbackInput(event: Event): void {
    emit('update:modelValue', (event.target as HTMLTextAreaElement).value);
}

// An external value — a document loaded, a parent resetting the field — re-seeds the editor,
// unless the change came from this editor's own update listener. The re-seed is itself a
// document change, so it is echoed out through that listener; `RichEditor` re-seeds silently
// (`emitUpdate: false`) and applies a changed write-back where this one skips it. Both are
// deliberate, each in its own file.
watch(
    () => props.modelValue,
    (value) => {
        const running = view.value;
        if (!running || emitting) return;
        const current = running.state.doc.toString();
        if (current === (value ?? '')) return;
        running.dispatch({
            changes: { from: 0, to: current.length, insert: value ?? '' },
            ...(markExternal ? { annotations: markExternal() as never } : {}),
        });
    },
);

watch(
    () => props.readonly,
    (readonly) => applyReadonly?.(readonly),
);

// The getter is the serialised attributes rather than the object: a parent that rebuilds the
// literal on every render — which is what `FormField`'s slot does on every keystroke — would
// otherwise reconfigure the running view on each one.
watch(
    () => JSON.stringify(editorAttributesFor()),
    () => applyContentAttributes?.(editorAttributesFor()),
);

// By identity, as the docblock says: a grammar written inline is a new one on every render.
watch(
    () => props.language,
    (next) => applyLanguage?.(next),
);
watch(
    () => props.placeholder,
    (next) => applyPlaceholder?.(next),
);
watch(
    () => props.maxLength,
    (next) => applyMaxLength?.(next),
);

onBeforeUnmount(() => {
    disposed = true;
    if (view.value) {
        diagnosticsSync.forget(view.value);
        tabHintRoom.forget(view.value);
    }
    view.value?.destroy();
    view.value = null;
    applyReadonly = null;
    applyContentAttributes = null;
    applyLanguage = null;
    applyPlaceholder = null;
    applyMaxLength = null;
    revealAt = null;
    markExternal = null;
});

/**
 * Insert `text` over the current selection and refocus — the one reason to hold a reference.
 *
 * It does nothing before the view exists, which is until the library's chunk has loaded a tick
 * or two after mount, and nothing after the component is unmounted. A caller that needs to know
 * the text landed should read `modelValue` back rather than assume the call took.
 */
function insertAtCursor(text: string): void {
    const area = fallbackArea.value;
    if (fallback.value && area) {
        // On the fallback: the text area's selection is replaced and the new value reported, as
        // an edit there would be.
        const { selectionStart, selectionEnd, value } = area;
        const next = value.slice(0, selectionStart) + text + value.slice(selectionEnd);
        // The view's limit, which `maxlength` does not apply to a script's write: an insertion
        // that grows the text past it is refused whole.
        const max = limitOf(props.maxLength);
        if (max !== null && next.length > max && next.length > value.length) return;
        area.value = next;
        area.setSelectionRange(selectionStart + text.length, selectionStart + text.length);
        area.focus();
        emit('update:modelValue', area.value);
        return;
    }
    const running = view.value;
    if (!running) return;
    const { from, to } = running.state.selection.main;
    running.dispatch({
        changes: { from, to, insert: text },
        selection: { anchor: from + text.length },
    });
    running.focus();
}

/** Focuses the editor's content element, or the text fallback. Nothing before either exists. */
function focus(): void {
    if (fallback.value) {
        fallbackArea.value?.focus();
        return;
    }
    view.value?.focus();
}

/**
 * Puts the caret at the start of `line` (1-based), scrolls it to the centre and focuses the
 * editor. A line past either end is clamped to the first or the last; a fraction is floored; a
 * value that is not finite does nothing. On the text fallback it sets the caret there and focuses
 * it. Nothing before the view exists.
 */
function revealLine(line: number): void {
    if (!Number.isFinite(line)) return;
    const wanted = Math.floor(line);
    const area = fallbackArea.value;
    if (fallback.value && area) {
        const lines = area.value.split('\n');
        const index = Math.min(Math.max(wanted, 1), lines.length) - 1;
        const position = lines.slice(0, index).reduce((sum, text) => sum + text.length + 1, 0);
        area.focus();
        area.setSelectionRange(position, position);
        return;
    }
    const running = view.value;
    if (!running || !revealAt) return;
    const { doc } = running.state;
    revealAt(doc.line(Math.min(Math.max(wanted, 1), doc.lines)).from);
}

/** Moves the caret to a problem and focuses the editor. */
function revealProblem(position: number, line: number): void {
    if (revealAt && view.value) revealAt(Math.min(position, view.value.state.doc.length));
    else revealLine(line);
}

defineExpose({
    insertAtCursor,
    focus,
    revealLine,
    /**
     * The running `EditorView`, or `null` before it is built, after it is destroyed and while
     * the text fallback is drawn. The escape hatch for what this family does not wrap: push live
     * diagnostics from your own lint package through `view.dispatch`.
     */
    view,
});
</script>

<template>
    <div
        data-slot="code-editor"
        :data-fallback="fallback ? 'true' : undefined"
        :aria-invalid="props.invalid ? 'true' : undefined"
        :style="{
            minHeight: minimumOf(props.minHeight, props.height, props.maxHeight),
            height: props.height,
            maxHeight: props.maxHeight,
        }"
        :class="
            cn(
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
                props.class,
            )
        "
    >
        <!-- The fallback a failed load draws, on the code surface in the code ink, inside the box's
             own edge, focus ring and invalid edge: no line numbers and no colours. -->
        <textarea
            v-if="fallback"
            ref="fallbackArea"
            data-slot="code-editor-fallback"
            v-bind="fallbackAttributes()"
            :value="props.modelValue"
            :readonly="props.readonly"
            :maxlength="limitOf(props.maxLength) ?? undefined"
            :placeholder="props.placeholder"
            spellcheck="false"
            @input="onFallbackInput"
        />
        <!-- The guard: with no document nothing builds an editor, and the box renders alone. -->
        <!-- With a height or a cap, the host passes them on too, so the editor scrolls inside. -->
        <div
            v-else-if="hasDocument"
            ref="host"
            :class="
                cn(
                    '[min-height:inherit]',
                    (props.height !== undefined || props.maxHeight !== undefined) &&
                        (listShown ? 'min-h-0 flex-1' : '[height:inherit] [max-height:inherit]'),
                    // The hint is drawn against the editor's own area, so it sits above the list.
                    props.tabHint === 'focus' && 'relative',
                )
            "
            @focusin="focused = true"
            @focusout="onHostFocusOut"
        >
            <!-- The library appends its editor to this element; the hint is the one child drawn
                 here, and it takes no room (absolute, no pointer). -->
            <div
                v-if="props.tabHint === 'focus' && focused"
                aria-hidden="true"
                data-slot="code-editor-tab-hint"
                :class="tabHintClass"
            >
                <template
                    v-for="(part, index) in hintParts(labels.codeEditorTabHintShort, {
                        tab: 'Tab',
                        esc: 'Esc',
                    })"
                    :key="index"
                >
                    <kbd v-if="part.key" :class="keyChipClass">{{ part.text }}</kbd>
                    <span v-else>{{ part.text }}</span>
                </template>
            </div>
        </div>
        <ul
            v-if="listShown"
            data-slot="code-editor-problems"
            :aria-label="formatLabel(labels.codeEditorProblemsCount, { count: placed.length })"
            :class="problemListClass"
            :style="{ maxHeight: problemListMaxHeight(props.height, props.maxHeight) }"
        >
            <li v-for="(entry, index) in placed.slice(0, PROBLEM_LIMIT)" :key="index">
                <button
                    type="button"
                    :class="problemButtonClass"
                    :aria-label="
                        formatLabel(labels.codeEditorProblem, {
                            line: entry.line,
                            column: entry.column,
                            severity: severityWord(entry.severity, labels),
                            message: entry.message,
                        })
                    "
                    @click="revealProblem(entry.from, entry.line)"
                >
                    <svg
                        aria-hidden="true"
                        viewBox="0 0 10 10"
                        :class="
                            cn('size-2.5 shrink-0 self-center', severityInkClass[entry.severity])
                        "
                    >
                        <path
                            v-if="entry.severity === 'error'"
                            d="M2 2l6 6M8 2l-6 6"
                            stroke="currentColor"
                            stroke-width="2"
                        />
                        <path
                            v-else-if="entry.severity === 'warning'"
                            d="M5 1l4.5 8h-9z"
                            fill="currentColor"
                        />
                        <circle v-else cx="5" cy="5" r="4" fill="currentColor" />
                    </svg>
                    <span :class="problemPlaceClass">{{ entry.line }}:{{ entry.column }}</span>
                    <span :class="problemMessageClass">{{ entry.message }}</span>
                </button>
            </li>
            <li v-if="placed.length > PROBLEM_LIMIT" :class="problemMoreClass">
                {{
                    formatLabel(labels.codeEditorProblemsMore, {
                        count: placed.length - PROBLEM_LIMIT,
                    })
                }}
            </li>
        </ul>
        <span v-if="props.tabHint === 'focus' && !fallback" :id="tabHintId" class="sr-only">
            {{ labels.codeEditorTabHint }}
        </span>
        <div
            v-if="props.diagnostics !== undefined"
            role="status"
            aria-live="polite"
            class="sr-only"
        >
            {{ announcement }}
        </div>
    </div>
</template>
