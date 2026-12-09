<script setup lang="ts">
import type { Extension } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import type { HTMLAttributes } from 'vue';
import { getCurrentInstance, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { cn } from '../../lib/cn';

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
 * `extensions` is read when the view is built and a later change does not reconfigure it:
 * changing the language of a live editor is a remount in every editor there is, and the prop
 * exists so a consumer chooses a language once. Remount with a `key` to change it.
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
    defineProps<{
        /** The document's text. */
        modelValue: string;
        /** The consumer's own extensions — a language grammar, a keymap, a lint source. */
        extensions?: Extension[];
        /** The least room the box takes, so a short document still reads as an editor. */
        minHeight?: string;
        /** Shows the document without letting it be edited. */
        readonly?: boolean;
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
    }>(),
    {
        extensions: () => [],
        minHeight: '320px',
        readonly: false,
        contentAttributes: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** The document changed, by an edit or by a new `modelValue` being applied: its whole text. */
    (e: 'update:modelValue', value: string): void;
    /**
     * The editor library could not be loaded, so no editor will appear: the value the dynamic
     * import rejected with, untouched. Nothing is retried and the host stays empty. With no
     * listener the value goes to `console.error` instead, so a failed load is never silent. It
     * is not sent after the component is gone.
     */
    (e: 'loadError', error: unknown): void;
}>();

// Read when a load fails: a listener is told apart from none by the vnode's own props, which are
// the one place Vue records which `@…` the parent wrote (an emit with no listener is a no-op, so
// `emit` alone cannot say whether the error was heard).
const instance = getCurrentInstance();

// The three keys Vue's own `emit` looks a handler up under: `@load-error` and `@loadError` land on
// `onLoadError` (a handler or an array of them), `.once` on `onLoadErrorOnce`, and a hyphenated
// key is the spelling a render function can write. Anything else would be told "no listener" and
// logged, while `emit` itself would have called it.
function hasLoadErrorListener(): boolean {
    const given = instance?.vnode.props;
    return Boolean(given && (given.onLoadError || given.onLoadErrorOnce || given['onLoad-error']));
}

const host = ref<HTMLElement | null>(null);

// Without a document there is no DOM for the library to own, so the host element below is not
// rendered and nothing constructs a view. The guard is here, one level up from the code that
// would throw, rather than inside `onMounted`.
const hasDocument = typeof document !== 'undefined';

// Narrowed where used; the library's own types come in as types only, so nothing of it is in
// this module's import graph.
let view: EditorView | null = null;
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
            import('./syntaxTheme'),
        ]);
    } catch (error) {
        // A chunk that does not arrive (offline, a stale deploy, a missing peer) is reported, not
        // left as an unhandled rejection. A component that is gone has no one to tell.
        if (disposed) return;
        if (hasLoadErrorListener()) emit('loadError', error);
        else console.error(error);
        return;
    }
    const [{ EditorView: View, basicSetup }, { Compartment, EditorState }, { syntaxHighlighting }] =
        loaded;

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
     * on every theme swallows that token.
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
                // The box carries the prop; the editor inherits it down the one element between.
                minHeight: 'inherit',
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
            attributes.of(View.contentAttributes.of(props.contentAttributes ?? {})),
            ...props.extensions,
        ],
    });

    // The state above read both props after the await, so a change that arrived while the imports
    // were settling is already in it and needs no catching up here.
    view = new View({ state, parent: host.value });
    applyReadonly = (readonly) => {
        view?.dispatch({ effects: editability.reconfigure(editableFor(readonly)) });
    };
    applyContentAttributes = (next) => {
        view?.dispatch({
            effects: attributes.reconfigure(View.contentAttributes.of(next)),
        });
    };
});

// An external value — a document loaded, a parent resetting the field — re-seeds the editor,
// unless the change came from this editor's own update listener. The re-seed is itself a
// document change, so it is echoed out through that listener; `RichEditor` re-seeds silently
// (`emitUpdate: false`) and applies a changed write-back where this one skips it. Both are
// deliberate, each in its own file.
watch(
    () => props.modelValue,
    (value) => {
        if (!view || emitting) return;
        const current = view.state.doc.toString();
        if (current === (value ?? '')) return;
        view.dispatch({ changes: { from: 0, to: current.length, insert: value ?? '' } });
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
    () => JSON.stringify(props.contentAttributes ?? {}),
    () => applyContentAttributes?.(props.contentAttributes ?? {}),
);

onBeforeUnmount(() => {
    disposed = true;
    view?.destroy();
    view = null;
    applyReadonly = null;
    applyContentAttributes = null;
});

/**
 * Insert `text` over the current selection and refocus — the one reason to hold a reference.
 *
 * It does nothing before the view exists, which is until the library's chunk has loaded a tick
 * or two after mount, and nothing after the component is unmounted. A caller that needs to know
 * the text landed should read `modelValue` back rather than assume the call took.
 */
function insertAtCursor(text: string): void {
    if (!view) return;
    const { from, to } = view.state.selection.main;
    view.dispatch({
        changes: { from, to, insert: text },
        selection: { anchor: from + text.length },
    });
    view.focus();
}

defineExpose({ insertAtCursor });
</script>

<template>
    <div
        data-slot="code-editor"
        :style="{ minHeight: props.minHeight }"
        :class="
            cn(
                // The box, and the focus recipe for the whole family: the editor itself draws no
                // outline, so the ring here is the only focus cue. `focus-within`, because what
                // takes focus is the library's own content element inside.
                // The resting edge is `--muted-foreground`, which is CLAUDE.md's rule for an
                // active text field, rather than the approved mockup's `--input`: that edge is a
                // contrast ratio of at most 1.82 over the ground it is drawn on, under the 3:1
                // an indicator needs, where this one is at least 4.73. `docs/design/README.md`
                // records the deviation and carries every figure, in one place.
                'border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background overflow-hidden rounded-lg border outline-none focus-within:ring-2 focus-within:ring-offset-2',
                props.class,
            )
        "
    >
        <!-- The guard: with no document nothing builds an editor, and the box renders alone. -->
        <div v-if="hasDocument" ref="host" class="[min-height:inherit]" />
    </div>
</template>
