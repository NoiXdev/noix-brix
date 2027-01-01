import {
    claimDrop,
    claimedDrop,
    dragHasFiles,
    connectToolbar,
    formatLabel,
    isMergeFieldToken,
    type MergeField,
    RICH_EDITOR_LABELS,
    type RichEditorFeature,
    type RichEditorLabels,
    richEditorKitOptions,
    richEditorToolbar,
} from '@noix-dev/brix-core';
import {
    type AnyExtension,
    type Editor,
    Extension,
    flattenExtensions,
    InputRule,
    Node as EditorNode,
    PasteRule,
} from '@tiptap/core';
import {
    type ComponentProps,
    type DragEvent as ReactDragEvent,
    Fragment,
    type JSX,
    type ReactNode,
    type Ref,
    useCallback,
    useEffect,
    useImperativeHandle,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import {
    RICH_CONTENT_RULES,
    RICH_IMAGE_RULES,
    RICH_MENTION_RULES,
    RICH_MERGE_FIELD_RULES,
} from '../prose/contentRules';
import { isMenuAction, type RichEditorAction, type RichEditorMenuAction } from './action';
import { changeLink, currentLink } from './links';
import { RichEditorLinkDialog } from './RichEditorLinkDialog';
import { RichEditorNodeViews } from './RichEditorNodeViews';
import {
    createMentionBridge,
    showsRows,
    type RichEditorMentions,
    type RichEditorMergeFields,
    type RichEditorUpload,
} from './presets';
import type { UploadController } from './richEditorUpload';
import { RichEditorTool } from './RichEditorTool';
import { TOOLBAR_TOOLS, type ToolbarTool } from './toolbar';
import { useEditorInstance, type KeyView } from './useEditorInstance';
import type { RichEditorEmitted, RichEditorFormat, RichEditorJson, RichEditorValue } from './value';

/**
 * Whether a plain Enter belongs to the block the caret is in: a code block takes it as a new
 * line and a list item as a new item (or, on an empty item, as leaving the list), so with
 * `submitKey` `enter` it is not a send there.
 */
function enterStaysInBlock(view: KeyView): boolean {
    const { $from } = view.state.selection;
    for (let depth = $from.depth; depth > 0; depth -= 1) {
        const name = $from.node(depth).type.name;
        if (name === 'codeBlock' || name === 'listItem' || name === 'taskItem') return true;
    }
    return false;
}

/** Whether the caret is in a code block. */
function inCodeBlock(view: KeyView): boolean {
    const { $from } = view.state.selection;
    for (let depth = $from.depth; depth > 0; depth -= 1) {
        if ($from.node(depth).type.name === 'codeBlock') return true;
    }
    return false;
}

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/** What the presets' run time module holds; reached by `import()` only. */
type PresetRuntime = typeof import('./presetRuntime');

/**
 * What the caller reaches through `ref`: the Vue family's `defineExpose`, under the name the Vue
 * family exports for it. A caller types its ref as `Ref<RichEditorExposed>` (or with
 * `ComponentProps<typeof RichEditor>['ref']`), and `Editor` is `@tiptap/core`'s, a peer the caller
 * has installed.
 */
export interface RichEditorExposed {
    /**
     * The running editor, for a command this toolbar does not carry: `getHTML()`, `isEmpty`,
     * `commands.clearContent()`, `commands.focus()`. Read at call time: `null` until the editor
     * is built in the effect after the mount, and again once it is destroyed.
     */
    readonly editor: Editor | null;
    /**
     * Inserts `text` over the selection as plain text — never parsed as HTML — leaves the caret
     * after it and focuses the editor. An empty string does nothing, so it does not delete the
     * selection either; so does a call before the editor is built or after it is destroyed.
     */
    readonly insertText: (text: string) => void;
    /**
     * Uploads files to the caret, as a paste would: a consumer's own toolbar action with a file
     * input reaches the upload this way from the keyboard. Does nothing without `upload`, before
     * the editor is built and once it is destroyed.
     */
    readonly insertFiles: (files: readonly File[]) => void;
    /**
     * Inserts a merge field's chip for `token` over the selection, leaves the caret after it,
     * focuses the editor and announces it, as the menu does; a token the list does not hold is
     * inserted as an unknown chip. Returns whether it inserted the chip. Refuses, and returns
     * `false`, for a token of the wrong shape, without `mergeFields`, before its run time has
     * arrived, while the editor is not editable, while the selection sits in code, and before it
     * is built or once destroyed.
     */
    readonly insertMergeField: (token: string) => boolean;
    /**
     * Closes the list under the caret, mentions or merge fields, and leaves what was typed as text,
     * as Escape does; a query still waiting for its answer ends too. It opens again at the next
     * trigger. Moves no focus, and does nothing while no list is open or asked for.
     */
    readonly closeSuggestions: () => void;
}

/**
 * A selected merge field chip: a 2px `--primary` ring with no offset and no gap, because a gap
 * would cover the letters beside it. A state, not focus (the box rings for focus), and the
 * editor's own: the class the library paints on a selected node is never written into the value.
 */
const MERGE_FIELD_SELECTED_CLASS =
    '[&_[data-type=merge-field].ProseMirror-selectednode]:ring-2 [&_[data-type=merge-field].ProseMirror-selectednode]:ring-primary';

/**
 * The editor's props in one format. Exported from this module for the family's own suites; the
 * door exports the component, whose two signatures pick the form by `format`.
 */
export type RichEditorProps<F extends RichEditorFormat = 'html'> = Omit<
    ComponentProps<'div'>,
    'children' | 'defaultValue' | 'ref' | 'onSubmit'
> & {
    /**
     * The document: HTML (`''` for the empty document, which is also what an emptied editor
     * reports), or with `format="json"` the library's JSON (`null` for the empty document). Give it
     * and the caller owns it; leave it out and the editor keeps its own. A parent that stops giving
     * it leaves the document as it is.
     */
    value?: RichEditorValue<F>;
    /**
     * Called with the document after every edit: HTML, or with `format="json"` its JSON. The
     * editor's own edits only: a `value` that arrives from outside re-seeds the document without
     * being reported back.
     */
    onValueChange?: (value: RichEditorEmitted<F>) => void;
    /** The starting document while the editor keeps its own. Read once, when it is built. */
    defaultValue?: RichEditorValue<F>;
    /**
     * The form `value` is bound in: `html` (the default) or `json`, the library's own document,
     * which keeps every attribute of every node. Read once, at the first render; remount with a
     * `key` to bind the other.
     */
    format?: F;
    /**
     * Attributes for the editable area itself — the element the library creates, which no markup
     * here can reach. It is how a field names the control: `id`, `aria-label`,
     * `aria-describedby`. Live: a change is applied to the running editor.
     *
     * `class` is merged into the content styles rather than replacing them, through `cn`, so
     * a consumer can override one utility without losing the rest.
     */
    contentAttributes?: Record<string, string>;
    /**
     * The marks, nodes and buttons the editor allows, as an allowlist. Not given: the kit's whole
     * schema and today's six buttons. Given: the schema holds paragraphs, text, hard breaks, the
     * undo history and the cursors, plus exactly what the list names, and the toolbar draws the
     * buttons of what it names, in a fixed order (marks, headings, blocks, the link, removing
     * formatting). `horizontalRule` is schema only and draws no button; `clearFormatting` is a
     * button only. An empty list leaves paragraphs and text, and no toolbar.
     *
     * Read once, at the first render: the schema of a running editor cannot change, so a later
     * change does nothing. Remount with a `key` to build another. A seeded value is not reported
     * back, so the first edit's HTML is the first to show formatting the list dropped;
     * `preserve` keeps what a stored value carries.
     */
    features?: readonly RichEditorFeature[];
    /**
     * The marks and nodes the schema keeps beside `features` for reading only, so a stored value's
     * headings, quotes, struck or code text are drawn and written back unchanged by its first edit,
     * while nothing authors more: what only this list names has no button, no keyboard shortcut, no
     * typed rule and no paste rule, and a link it alone keeps is made from no typed or pasted URL.
     * Copying, pasting and dragging content that already carries it keep it, because the schema
     * reads it, and Enter and Tab still work inside a stored list. It keeps only the attributes a
     * restricted editor keeps. The same tokens as `features`; `clearFormatting`, a button only, is
     * ignored. Without `features` it changes nothing, because the whole kit is there. Read once, as
     * `features` is.
     */
    preserve?: readonly RichEditorFeature[];
    /**
     * Whether the editor keeps an empty paragraph after a last block that is not a paragraph (a
     * heading, a list, a quote, a code block, a rule, a table, a picture). True when not given: the
     * paragraph is added by the first change to the document or the selection, so an edit elsewhere
     * reports it, and a document that is compared or versioned gains a block nobody wrote. False:
     * the document ends where it was left.
     *
     * What a person loses is the empty line to click into below that block. Text is still added
     * there from the keyboard: Enter in a heading, Enter on an empty line of a list or a quote,
     * ArrowDown (or Enter three times) at the end of a code block, and after a rule, a table or a
     * picture the arrow keys reach a cursor between blocks where typing starts a paragraph. That
     * cursor does not exist after a code block, because its text is reachable. Read once, when the
     * editor is built.
     */
    trailingParagraph?: boolean;
    /**
     * The consumer's own editor extensions, added after the kit and the link. Read once, when
     * the editor is built. They are outside the `features` allowlist, as the `editor` the ref
     * reaches is: an extension can add back a node the list left out, and the running editor can
     * do anything. `features` bounds the kit, not what a consumer adds to it. To replace one of the kit's (a code block with highlighting, a link
     * with other attributes), leave the kit's out of `features` and pass your own: two
     * extensions of one name are the library's warning, not this family's error. A node named
     * `image` is the exception: `upload` leaves its own picture out for it, and what a pasted
     * `<img>` becomes is then that node's rule. What they
     * render is yours to style; the content styles cover the kit's nodes only.
     */
    extensions?: readonly AnyExtension[];
    /**
     * The consumer's own toolbar buttons, drawn after the built-in ones behind one separator, in
     * array order, with the toolbar's look. Live. A press calls `run` with the running editor and
     * does not focus it first: an action that wants the caret back chains `.focus()` itself.
     * `isActive` makes the button a toggle; `isDisabled` disables it. Both are read again after
     * every transaction.
     */
    toolbarActions?: readonly (RichEditorAction | RichEditorMenuAction)[];
    /**
     * Draws the invalid edge on the box and sets `aria-invalid="true"` on the editable area, over
     * whatever `contentAttributes` says. An `aria-invalid` given only through
     * `contentAttributes` reaches the area and draws no edge.
     */
    invalid?: boolean;
    /**
     * Mentions: typing the trigger (`'@'`) opens a list of the items `items` answers for the
     * text typed after it, and Enter, Tab or a press inserts one as an atom.
     * The preset and its trigger are read once; `items` is read live.
     */
    mentions?: RichEditorMentions;
    /** A "Table" menu on the toolbar, and tables in the schema. Read once. */
    tables?: boolean;
    /**
     * Merge fields: each `{{token}}` of the value, outside code, is drawn as a chip with its
     * field's label (a token the list does not hold is marked unknown) and is written back as
     * `{{token}}`; typing `{{name}}` through its closing braces and pasting one make a chip too.
     * The preset is read once; its `fields` are read live.
     */
    mergeFields?: RichEditorMergeFields;
    /**
     * Uploads pasted and dropped files, and those `insertFiles` is given: a picture (`image/*`)
     * becomes an image, any other file a link named by the file, and an answer that is a node
     * (`{ type, attrs }`) that node. A file dropped beside the text goes where a paste would;
     * without `upload` a dropped file is cancelled and nothing happens. Read once.
     */
    upload?: RichEditorUpload;
    /**
     * With `upload`: whether a picture in pasted or dropped HTML may keep its `src`. Without it a
     * pasted picture is kept only when its source is known to this editor (its upload answered
     * it, or the document has held it, so a cut and paste inside the editor keeps it), so a paste
     * from another page fetches nothing. `data:` and `blob:` are refused whatever it says. A
     * document set as the value keeps its pictures. Read once.
     */
    allowImageSrc?: (src: string) => boolean;
    /**
     * The application's own rule for a link's target, asked beside the link library's, so it can
     * refuse more and never allow more. The dialog, an address typed or pasted as text, and the
     * links of pasted or dropped HTML all follow it: the dialog says `editorLinkInvalid`, and the
     * others put in the text without a link. Asked with the target as it would be stored
     * (`https://example.com`, `mailto:…`, and in pasted HTML an address relative to the page as it
     * is written). Read live. It is a rule for what a person adds: a link in the value it is given
     * stays, even one it refuses, and so do an upload's answer and a command run on the `editor`.
     */
    isAllowedLink?: (href: string) => boolean;
    /**
     * A preset's library could not be loaded: the editor is drawn without the presets. Called
     * once, with the reason. The editor is then editable only when the value loses nothing
     * without them; a value that holds a mention, a table or a picture is shown read-only, and
     * nothing is reported for it. Remount (a `key`) to load again.
     */
    onPresetError?: (error: unknown) => void;
    /**
     * Drawn as the first line's text while the document is empty, in `--muted-foreground`. Live.
     * The editable area carries it as `data-placeholder` and, while the document is one empty
     * text block, `data-empty`; neither is set without it. It is not the area's accessible name:
     * name the control through `contentAttributes` or a field's label.
     */
    placeholder?: string;
    /**
     * The text cannot be edited but can be selected and copied; the toolbar is disabled, as the
     * editor's locked state disables it, and nothing is reported: no `onValueChange`, no
     * `onEscape`, no `onSubmit` (the library hands no key to an area that is not editable). Live,
     * both ways. A value the presets' failure locked stays locked whatever this says.
     */
    readonly?: boolean;
    /**
     * Escape in the editable area, while neither the mention list nor the link dialog is open
     * (each takes its own Escape), and only for a key nobody has cancelled. The editor does not
     * cancel it itself. **Inside a `Dialog` this is not called at all.** The dialog answers Escape
     * from a capture-phase listener on the document, which runs before the key reaches the
     * editable area, and cancels it as it closes, or as it stays when `persistent` (measured in
     * `RichEditor.states.test.tsx`). The Vue family hears the key before its dialog does and
     * emits `escape` there (`docs/residuals.md`). Not during a composition, and not while
     * `readonly`.
     */
    onEscape?: (event: KeyboardEvent) => void;
    /**
     * Ctrl+Enter or Cmd+Enter (without Alt or Shift) in the editable area, and with `submitKey`
     * `enter` a plain Enter too, except in a code block or a list, where it stays a new line or
     * a new item: the key is cancelled and nothing is inserted. Otherwise a plain Enter is
     * unchanged. Not during a composition, not while the mention list is open (its Enter
     * inserts the active option), and not while `readonly`.
     */
    onSubmit?: (event: KeyboardEvent) => void;
    /**
     * The key that sends. `mod-enter` (the default): Ctrl+Enter or Cmd+Enter, and a plain Enter
     * breaks the paragraph. `enter`: a plain Enter sends as well, except in a code block (a new
     * line) or a list (a new item, and on an empty item, leaving the list), Shift+Enter breaks the
     * line (in a code block, a new line in the block), and Ctrl+Enter or Cmd+Enter still sends; a
     * code block is left by pressing Enter three times at its end. Either way, not during a
     * composition and not while the mention list is open. Live.
     */
    submitKey?: 'mod-enter' | 'enter';
    /** The bold button's glyph. */
    boldIcon?: ReactNode;
    /** The italic button's glyph. */
    italicIcon?: ReactNode;
    /** The underline button's glyph. */
    underlineIcon?: ReactNode;
    /** The bullet-list button's glyph. */
    bulletListIcon?: ReactNode;
    /** The numbered-list button's glyph. */
    orderedListIcon?: ReactNode;
    /** The link button's glyph. */
    linkIcon?: ReactNode;
    /** Reaches the running `editor`, `insertText`, `insertFiles` and `insertMergeField`. */
    ref?: Ref<RichEditorExposed>;
};

/**
 * What the editable area draws: its own box, then the content rules a viewer reads too
 * (`../prose/contentRules.ts`, which says what each covers).
 *
 * It is one string on one element because that element is the library's, handed over through
 * `editorProps`: there is no component here to put a class on.
 */
const CONTENT_CLASS = [
    // The area itself. No outline of its own: the box below rings for the whole family.
    'min-h-14 px-3 py-2 text-base outline-none md:text-sm',
    RICH_CONTENT_RULES,
    // The library's own stylesheet wraps a code block, outside every layer; stored text does not.
    '[&_pre]:whitespace-pre!',
].join(' ');

/**
 * A table: `--border` cells, the header row on 50% `--muted` at weight 600, a selected cell on a
 * 10% `--primary` wash with a 2px `--primary` edge (an `inset-ring`, a state and not focus). The
 * editor's own: `Prose` draws the approved design's table instead.
 */
const TABLE_CONTENT_CLASS = [
    '[&_table]:my-3 [&_table]:w-full [&_table]:border-collapse',
    '[&_:is(td,th)]:border-border [&_:is(td,th)]:border [&_:is(td,th)]:px-2 [&_:is(td,th)]:py-1 [&_:is(td,th)]:text-left [&_:is(td,th)]:align-top',
    '[&_:is(td,th)>p]:my-0 [&_th]:bg-muted/50 [&_th]:font-semibold',
    '[&_.selectedCell]:bg-primary/10 [&_.selectedCell]:inset-ring-2 [&_.selectedCell]:inset-ring-primary',
].join(' ');

/**
 * One toolbar button: the ghost button's own hover and focus, with the resting ink and the
 * active state of the approved design on top. `data-active` is the hook, so the look follows
 * the same attribute a reader's `aria-pressed` does.
 */
const TOOL_CLASS =
    'text-muted-foreground data-[active=true]:bg-muted data-[active=true]:text-foreground';

/**
 * The placeholder, on the editable area while `data-empty` is set: the area's own `::before`
 * holds `data-placeholder`, floated with no height so the caret stays at the start of the first
 * line and the text sits on it. `--muted-foreground` on the box's `--background`, a gated pair.
 * Only while a placeholder is given; `Prose` never draws it, so it is the editor's and not a
 * content rule.
 */
const PLACEHOLDER_CLASS =
    'data-[empty]:before:text-muted-foreground data-[empty]:before:pointer-events-none data-[empty]:before:float-start data-[empty]:before:h-0 data-[empty]:before:content-[attr(data-placeholder)]';

/**
 * What the editable area carries: the family's content styles, and whatever the consumer needs
 * on the control itself. Their `class` is merged in rather than over, so the two cannot be
 * traded for one another by accident.
 */
function editableAttributes(
    contentAttributes: Record<string, string> | undefined,
    invalid: boolean,
    presetClass: string,
    placeholder: string | undefined,
): Record<string, string> {
    const { class: consumerClass, ...rest } = contentAttributes ?? {};
    return {
        ...rest,
        ...(invalid ? { 'aria-invalid': 'true' } : {}),
        ...(placeholder === undefined ? {} : { 'data-placeholder': placeholder }),
        class: cn(
            CONTENT_CLASS,
            placeholder !== undefined && PLACEHOLDER_CLASS,
            presetClass,
            consumerClass,
        ),
    };
}

/** A value the presets' callbacks read when they run, set after every render. */
function holder<T>(initial: T): { get: () => T; set: (next: T) => void } {
    let value = initial;
    return {
        get: () => value,
        set: (next) => {
            value = next;
        },
    };
}

/** A store that never changes, for a list that is not there. */
const noSubscription = () => () => {};

/** The packages each given preset needs, for the console line a failed load writes. */
function presetPackages(
    mentions: boolean,
    tables: boolean,
    upload: boolean,
    fieldTrigger: boolean,
): string[] {
    return [
        ...(mentions ? ['@tiptap/extension-mention', '@tiptap/suggestion'] : []),
        ...(tables ? ['@tiptap/extension-table'] : []),
        ...(upload ? ['@tiptap/extension-image'] : []),
        ...(mentions || upload || fieldTrigger ? ['@tiptap/pm'] : []),
        ...(!mentions && fieldTrigger ? ['@tiptap/suggestion'] : []),
    ];
}

/** The editor, or nothing when it is not built or already destroyed. */
function running(editor: Editor | null): Editor | null {
    return editor === null || editor.isDestroyed ? null : editor;
}

/**
 * Whether the selection sits in code, where no chip goes (decision 9): a code block, or a code mark
 * on the text at the caret or among the marks the next character would take.
 */
function selectionInCode(editor: Editor): boolean {
    const { selection, storedMarks } = editor.state;
    const coded = (marks: readonly { type: { spec: { code?: boolean } } }[] | null) =>
        marks?.some((mark) => mark.type.spec.code === true) === true;
    return (
        selection.$from.parent.type.spec.code === true ||
        coded(storedMarks) ||
        coded(selection.$from.marks())
    );
}

/**
 * A rich text editor: six actions on a toolbar over an editable area, two-way bound to `value`
 * as HTML, or with `format="json"` as the editor library's JSON document.
 *
 * **THE DOOR.** This family carries the editor library as optional peer dependencies, so it is
 * not on the root barrel (ADR 0014): import it from `@noix-dev/brix-react/rich-editor`, and
 * install `@tiptap/core`, `@tiptap/starter-kit` and `@tiptap/extension-link` beside it. A
 * consumer who never renders an editor installs none of them. There is no wrapping library: the
 * editor is the library's own class, built in an effect on the element below the toolbar.
 *
 * **THE SCHEMA IS THE KIT'S**, with its bundled link turned off in favour of the configured one
 * (`rel="noreferrer noopener"`, `target="_blank"`). The toolbar reaches six of what the kit
 * brings; the rest of the schema — headings, quotes, inline code, rules — arrives by paste and
 * by stored HTML, which is why the content styles cover more than six.
 *
 * **`features` NARROWS IT.** Given, the list is an allowlist over the schema and the toolbar
 * together (core's `richEditorKitOptions` and `richEditorToolbar`): a mark or node it leaves out is
 * not in the schema, so its button is not drawn, its shortcut does nothing, and pasted or seeded
 * HTML that carries it is parsed without it. `preserve` names what the schema keeps beside it for
 * reading only (no button, shortcut, typed or paste rule), so a stored value loses nothing the list
 * does not draw. `extensions` adds the consumer's own after the kit, and `toolbarActions` the
 * consumer's own buttons after the built-in ones. A toolbar that holds more than today's six wraps
 * inside the box rather than being cut by it, and a toolbar with nothing in it is not drawn at all.
 *
 * **THE TOOLBAR IS ONE TAB STOP** (`role="toolbar"`): ArrowLeft and ArrowRight move between its
 * tools in the reading direction and wrap, Home and End go to the first and the last, and Tab comes
 * back to the tool it left. The menus and `toolbarActions` take part. A disabled tool is passed
 * over, except the link button where no link goes, which stays reachable and says why. Each tool
 * shows its name in a tooltip on hover and on keyboard focus, with the editor's own shortcut where
 * it has one (`⌘ B`, or `Ctrl B` off Apple), which `aria-keyshortcuts` says as well.
 *
 * **WHAT THE HTML CAN CARRY**, so that a server's allowlist can be written from it. Every mode
 * writes `p` and `br`, which are always in the schema, and drops every `style`, `id` and `on*`
 * attribute and every element the schema does not hold. Restricted (`features` given): the elements
 * the list and `preserve` name (`strong`, `em`, `u`, `s`, `code`, `h1`-`h6`, `ul`, `ol`, `li`,
 * `blockquote`, `pre > code`, `hr`, `a`) and no attribute but a link's: `a[href]`, with the fixed
 * `target="_blank"` and `rel="noreferrer noopener"`. A pasted or seeded link's own `target`, `rel`,
 * `class` and `title`, a list's `start` and `type` and a code block's language class are not kept.
 * With `format="json"` a restricted editor does keep a numbered list's `start` and a code block's
 * `language`, in the document it binds and so in what `editor.getHTML()` and a copy write
 * (`ol[start]`, `pre > code[class="language-…"]`): an allowlist for HTML made from a JSON document
 * takes both.
 * Not restricted: every element above, and the kit's attributes as the library parses them:
 * `a[href,target,rel,class,title]` (the fixed pair only where the content names none),
 * `ol[start,type]` and `pre > code[class="language-…"]`.
 *
 * **COLOUR.** Every colour here is a role or a share of one, and the content styles are brix's
 * own, written as descendant variants on the editable area, because the element that carries
 * them is created by the library.
 *
 * **Known limit: with no document there is no editor.** It is built in an effect, which never
 * runs on a server, so a server renders the box, the toolbar and an empty host. The client then
 * adds the editable area; a consumer who minds wraps this in a client-only boundary. Server
 * rendering is not otherwise supported.
 *
 * **A DROPPED FILE NEVER REACHES THE BROWSER**, which would open it in place of the page. With
 * `upload`, a file dropped on the text goes where it was dropped, and one dropped elsewhere on the
 * box goes where a paste would. Without `upload`, before its run time has arrived or while the editor
 * is not editable, the drop is cancelled and nothing happens; dropped text and HTML are untouched.
 * An editor that takes the files claims the drag, so a `DropArea` round it leaves them alone; one
 * that does not leaves them to the area.
 *
 * **FOUR PRESETS, EACH OPT-IN AND READ ONCE.** `mentions` opens a list under the caret while
 * its trigger is typed and inserts an atom (`<span data-type="mention" data-id data-label>`),
 * drawn in the info tone; `tables` adds a "Table" menu to the toolbar and the table's content
 * styles; `upload` takes pasted and dropped files (and `insertFiles`) through the caller's
 * callback, with a block in the text while it runs and once it has failed; `mergeFields` draws
 * each `{{token}}` as a chip that shows its field's label and is stepped over and deleted as one
 * character, while the value holds plain `{{token}}` text: no new element or attribute reaches the
 * HTML, so the promise below is unchanged with it. Each loads its
 * libraries with `import()` only when given (`presetRuntime.ts`, reached by `import()` too), so
 * the editor is then built once they have arrived rather than in the effect's own run. A consumer
 * who gives none installs none of them under Vite, and bundles none of that code but the bridge
 * in `presets.ts`; a bundler that resolves every `import()` specifier needs them installed or
 * external all the same (ADR 0014). The nodes they add keep only the attributes
 * `presetRuntime.ts` names, with or without
 * `features`: `span[data-type="mention"][data-id][data-label]`, `img[src][alt]` with the link's
 * schemes, `table > tbody > tr > (th|td)[colspan][rowspan]`.
 *
 * **A PRESET THAT CANNOT BE LOADED NEVER FLATTENS THE VALUE.** While the presets load there is no
 * editable area, and nothing is reported. When a library is not installed (or fails to load), the
 * editor is built without the presets, says on the console which packages to install and calls
 * `onPresetError` once. It is editable only when the value loses nothing under the plain schema
 * (its HTML read back equals the value); otherwise it shows the value read-only, as far as the
 * plain schema can draw it, its toolbar disabled, and reports nothing, so a stored mention, table
 * or picture is never saved away by the next keystroke.
 *
 * **A PLACEHOLDER, A READ-ONLY STATE AND TWO KEYS.** `placeholder` is drawn while the document is
 * empty (one empty text block), from a `data-placeholder` and a `data-empty` attribute the editor
 * sets on the editable area and a rule on that area that draws the first one as the first line's
 * text in `--muted-foreground` on the box's `--background`; neither attribute nor the rule is
 * there without it. `readonly` makes the text not editable (it can still be selected and copied)
 * and disables the toolbar, as the locked state above does; nothing is reported while it holds.
 * `onEscape` and `onSubmit` report Escape and Ctrl+Enter or Cmd+Enter (with `submitKey` `enter`,
 * a plain Enter too) in the editable area.
 *
 * **`format="json"` BINDS THE LIBRARY'S OWN DOCUMENT**, `RichEditorJson` (its `JSONContent`):
 * the value seeds the editor as JSON and every edit reports `getJSON()`, so a node keeps every
 * attribute its schema holds, which HTML may not carry. A value from outside is compared with the
 * document as a structure, read through the schema, never as text: a new object equal to the
 * document (keys in another order, a default attribute left out) changes nothing and leaves the
 * caret where it is. `null` is the empty document. Under `features` the schema holds an attribute
 * more than in HTML on two nodes, so that a stored document keeps it: `orderedList` its
 * `attrs.start` and `codeBlock` its `attrs.language`, whether `features` or `preserve` names the
 * node; a list's `type` is dropped in both. The presets write `mention` (`attrs.id`,
 * `attrs.label`), `image` (`attrs.src`, `attrs.alt`), `table`, `tableRow`, `tableHeader` and
 * `tableCell` (`attrs.colspan`, `attrs.rowspan`) and `mergeField` (`attrs.token`: in JSON a node,
 * never `{{token}}` text, and text that spells one stays text); an upload's block is drawn over
 * the text and never written. A link's `href` and a picture's `src` are drawn only where the
 * schemes above allow them, as for HTML, though the JSON keeps what it was given. The value is
 * read, not validated: an attribute the schema does not define is dropped, and whether a node may
 * stand where it does is not checked. A JSON value the schema cannot read (a node or mark of a
 * preset not given, or one `features` leaves out) is never flattened and never handed to the
 * library: the empty document is drawn in its place, held read-only, the console says so and
 * nothing is reported, until a value the schema reads arrives. `format` is read once, as the
 * schema is. No signature takes the union of the two forms, so a wrapper that forwards a format
 * it does not know draws them in two branches:
 * `format === 'json' ? <RichEditor format="json" …/> : <RichEditor …/>`.
 *
 * **AN EMPTY DOCUMENT IS `''` IN HTML.** While the document is one empty text block (the
 * placeholder's state), the HTML form reports `''`, so an editor typed in and cleared reports what
 * an untouched empty one is given; `'<p></p>'` given back is the same document and re-seeds
 * nothing. An emptied heading or code block is two blocks, because the editor keeps a paragraph
 * after it, and reports its markup (`<h2></h2><p></p>`), so a check for a blank value reads it with
 * `isBlankBody` rather than comparing it with `''`. With `trailingParagraph` false it is one empty
 * text block like any other, and reports `''`. The JSON form always reports a document, never
 * `null`, because what it reports is typed as one: an emptied editor reports its one empty block
 * (`{ type: 'doc', content: [{ type: 'paragraph' }] }` for a paragraph), and `null` given back
 * equals that.
 *
 * **`onValueChange` is the editor's own edits only.** A value arriving from outside re-seeds the
 * document without being reported, so a parent that resets the field is not told what it just
 * wrote; a value equal to the document changes nothing and leaves the caret where it is. A parent
 * that answers an edit with a CHANGED value (a trim, a sanitiser) re-seeds the document, which
 * moves the caret: the editor and the parent then agree about what was written. A parent that
 * writes back late (debounced, or through a store) can write an older value over a newer edit;
 * write back synchronously or not at all. `ref` reaches the running `editor` for a command this
 * toolbar does not carry; what it is used for is outside the `features` allowlist.
 *
 * Attributes and `className` land on the box.
 */
export function RichEditor(props: RichEditorProps<'json'> & { format: 'json' }): JSX.Element;
export function RichEditor(props: RichEditorProps<'html'> & { format?: 'html' }): JSX.Element;
// Two signatures rather than a type parameter, so that `ComponentProps<typeof RichEditor>` is the
// HTML form's props, as it was before `format`: TypeScript reads the last signature there.
export function RichEditor({
    value,
    onValueChange,
    defaultValue,
    format,
    contentAttributes,
    features: featuresProp,
    preserve: preserveProp,
    trailingParagraph = true,
    extensions,
    toolbarActions,
    invalid = false,
    mentions: mentionsProp,
    tables: tablesProp = false,
    mergeFields: mergeFieldsProp,
    upload: uploadProp,
    allowImageSrc: allowImageSrcProp,
    isAllowedLink,
    onPresetError,
    placeholder: placeholderProp,
    readonly = false,
    onEscape,
    onSubmit,
    submitKey = 'mod-enter',
    boldIcon,
    italicIcon,
    underlineIcon,
    bulletListIcon,
    orderedListIcon,
    linkIcon,
    ref,
    className,
    onDragEnter,
    onDragOver,
    onDrop,
    ...rest
}: RichEditorProps<'html'> | RichEditorProps<'json'>): JSX.Element {
    const labels = useFamilyLabels(RICH_EDITOR_LABELS);
    const [linkOpen, setLinkOpen] = useState(false);
    // The target of the link the dialog was opened in, or nothing for a new link.
    const [linkTarget, setLinkTarget] = useState<string>();

    // Read once, at the first render, for the schema and the toolbar alike, so the two never
    // disagree; copied so a list the parent later mutates changes neither. A value that is not a
    // list (untyped data, a configuration read from JSON) is treated as not given, and said so in
    // development.
    const [features] = useState(() => {
        if (Array.isArray(featuresProp)) return [...(featuresProp as readonly RichEditorFeature[])];
        if (featuresProp !== undefined && process.env.NODE_ENV !== 'production') {
            console.warn(
                "Warning: `RichEditor` takes `features` as a list, and draws today's editor for " +
                    'anything else. Give it an array, or leave it out.',
            );
        }
        return undefined;
    });
    // Read once, as `features` is, and treated the same way when it is not a list.
    const [preserve] = useState(() => {
        if (Array.isArray(preserveProp)) return [...(preserveProp as readonly RichEditorFeature[])];
        if (preserveProp !== undefined && process.env.NODE_ENV !== 'production') {
            console.warn(
                'Warning: `RichEditor` takes `preserve` as a list, and keeps nothing beside ' +
                    '`features` for anything else. Give it an array, or leave it out.',
            );
        }
        return undefined;
    });
    const [kitOptions] = useState(() => richEditorKitOptions(features, preserve));
    const [groups] = useState<ToolbarTool[][]>(() =>
        richEditorToolbar(features).map((group) =>
            group.flatMap((token) => {
                const found = TOOLBAR_TOOLS[token];
                return found === undefined ? [] : [found];
            }),
        ),
    );
    const actions = toolbarActions ?? [];
    // The menu an action with `items` opens, loaded by `import()` the first time one is given, so
    // an editor without one bundles none of it and none of the menu family.
    const [ActionMenu, setActionMenu] = useState<
        typeof import('./RichEditorActionMenu').RichEditorActionMenu | undefined
    >(undefined);
    const wantsActionMenu = actions.some(isMenuAction);
    // Set once the menu failed to load, so a further render neither asks again nor says it twice.
    const actionMenuFailed = useRef(false);
    useEffect(() => {
        if (!wantsActionMenu || ActionMenu !== undefined || actionMenuFailed.current) {
            return undefined;
        }
        let live = true;
        void import('./RichEditorActionMenu').then(
            (loaded) => {
                if (live) setActionMenu(() => loaded.RichEditorActionMenu);
            },
            // Its buttons stay drawn and disabled; the reason is named once, as a preset's is.
            (error: unknown) => {
                if (!live || actionMenuFailed.current) return;
                actionMenuFailed.current = true;
                console.error(
                    '`RichEditor` could not load the menu of its toolbar actions with `items`, ' +
                        'and draws their buttons disabled.',
                    error,
                );
            },
        );
        return () => {
            live = false;
        };
    }, [wantsActionMenu, ActionMenu]);
    // Today's six draw on one line; a list or the consumer's buttons may not fit, and the box's
    // `overflow-hidden` would cut what does not.
    const wraps = features !== undefined || actions.length > 0;

    // The four presets, read once as `features` is.
    const [{ mentions, tables, upload, allowImageSrc, mergeFields }] = useState(() => ({
        mentions: mentionsProp,
        tables: tablesProp === true,
        upload: uploadProp,
        allowImageSrc: allowImageSrcProp,
        mergeFields: mergeFieldsProp,
    }));
    const presets =
        mentions !== undefined || tables || upload !== undefined || mergeFields !== undefined;
    /** The presets' run time once it and their libraries have arrived; never when they failed. */
    const [runtime, setRuntime] = useState<PresetRuntime | undefined>();
    // Set when the presets cannot be loaded: today's editor, without their content styles.
    const [failed, setFailed] = useState(false);
    // Set when they failed over a value the plain schema would flatten: nothing edits it.
    const [locked, setLocked] = useState(false);
    // Set while a JSON value the schema cannot read is held: the empty document is drawn in its
    // place and nothing edits it, until a value the schema reads arrives. A ref as well as the
    // state, because the effect below runs in the commit that set it, before it renders; the ref
    // also outlives StrictMode's second build, so the console names it once.
    const [unreadable, setUnreadable] = useState(false);
    const unreadableRef = useRef(false);
    const tablesOn = tables && runtime !== undefined;
    // The toolbar's "Field" menu, once the run time has arrived.
    const fieldsMenuOn =
        mergeFields !== undefined && mergeFields.menu !== false && runtime !== undefined;
    // Nothing edits the text: the presets' failure locked it, its JSON value could not be read,
    // or the caller made it read-only.
    const held = locked || unreadable || readonly;
    // The placeholder, or nothing for none and for an empty string.
    const placeholder =
        placeholderProp === undefined || placeholderProp === '' ? undefined : placeholderProp;
    const presetClass = failed
        ? ''
        : cn(
              mentions !== undefined && RICH_MENTION_RULES,
              tables && TABLE_CONTENT_CLASS,
              upload !== undefined && RICH_IMAGE_RULES,
              mergeFields !== undefined && [RICH_MERGE_FIELD_RULES, MERGE_FIELD_SELECTED_CLASS],
          );

    /** What the polite region says: a mention count, an upload's start, failure and success. */
    const [announcement, setAnnouncement] = useState('');
    const announce = useCallback((text: string) => {
        // Emptied first, so the same words said twice are said twice.
        setAnnouncement('');
        queueMicrotask(() => setAnnouncement(text));
    }, []);

    // The running editor, for the presets' callbacks, which outlive any one render.
    // A plain holder rather than a ref: the callbacks are built once, at the first render, and
    // read it only when they run, after a layout effect below has filled it.
    const [live] = useState(() =>
        holder<{
            running: () => Editor | null;
            labels: RichEditorLabels;
            fields: readonly MergeField[];
            items: RichEditorMentions['items'] | undefined;
            allowed: ((href: string) => boolean) | undefined;
        }>({
            running: () => null,
            labels,
            fields: mergeFieldsProp?.fields ?? [],
            items: mentionsProp?.items,
            allowed: isAllowedLink,
        }),
    );
    /** Whether the caller's rule takes `href`; every target without one. */
    const allowedLink = (href: string) => live.get().allowed?.(href) !== false;
    // The tokens already named on the console for their shape, so each is named once.
    const [badTokens] = useState(() => new Set<string>());
    // The given fields less those whose token could not be read back. Pure, so a render may ask.
    const usable = useCallback(
        (all: readonly MergeField[]): readonly MergeField[] =>
            all.filter((field) => isMergeFieldToken(field.token)),
        [],
    );
    // Each left-out token is named once on the console in development, after the commit that gave
    // it rather than during a render.
    const givenFields = mergeFieldsProp?.fields;
    useEffect(() => {
        if (process.env.NODE_ENV === 'production' || givenFields === undefined) return;
        for (const field of givenFields) {
            if (isMergeFieldToken(field.token) || badTokens.has(field.token)) continue;
            badTokens.add(field.token);
            console.warn(
                `\`RichEditor\` left out the merge field \`${field.token}\`: a token starts ` +
                    'with a letter or `_` and holds letters, digits, `_` and `.`.',
            );
        }
    }, [givenFields, badTokens]);
    // The caller's fields as the last commit gave them, for the presets' callbacks.
    const fieldList = useCallback(() => usable(live.get().fields), [usable, live]);
    // Says that a field was inserted, or that a typed token is not one the list holds.
    const announceField = useCallback(
        (token: string, known: boolean) => {
            const words = live.get().labels;
            const field = fieldList().find((entry) => entry.token === token);
            announce(
                known && field !== undefined
                    ? formatLabel(words.editorMergeFieldInserted, { label: field.label })
                    : formatLabel(words.editorMergeFieldUnknownInserted, { token }),
            );
        },
        [live, fieldList, announce],
    );
    // Draws every chip again from the current list and words; set once the run time arrives.
    const [refresh] = useState(() => holder<(() => void) | undefined>(undefined));
    // Re-reads the editable's attributes, which carry the open list's combobox state.
    const [refreshListAria] = useState(() => () => {
        const current = live.get().running();
        current?.view.dispatch(current.state.tr.setMeta('brixListAria', true));
    });
    const [mentionBridge] = useState(() =>
        mentions === undefined
            ? undefined
            : createMentionBridge(refreshListAria, { answers: true }),
    );
    // The characters that open the field list; none without the preset or with `trigger` off.
    const [fieldTrigger] = useState(() =>
        mergeFields === undefined
            ? undefined
            : mergeFields.trigger === undefined
              ? '{{'
              : mergeFields.trigger === false || mergeFields.trigger === ''
                ? undefined
                : mergeFields.trigger,
    );
    const [fieldBridge] = useState(() =>
        fieldTrigger === undefined ? undefined : createMentionBridge(refreshListAria),
    );
    // Cleared when the trigger's libraries cannot be loaded: the field list is then not drawn.
    const [fieldListOn, setFieldListOn] = useState(fieldBridge !== undefined);
    // Made from the run time once it has arrived, by the load the editor is built with.
    const [uploads] = useState(() => holder<UploadController | undefined>(undefined));
    useEffect(() => () => uploads.get()?.destroy(), [uploads]);
    // Whether a list is open, for the guard that keeps its Escape from a dialog.
    const mentionOpen = useSyncExternalStore(
        mentionBridge?.subscribe ?? noSubscription,
        () => mentionBridge?.state().open ?? false,
        () => false,
    );
    const fieldOpen = useSyncExternalStore(
        fieldBridge?.subscribe ?? noSubscription,
        () => fieldBridge?.state().open ?? false,
        () => false,
    );
    /** Whether the mention list or the field list is open, read when a key arrives. */
    const anyListOpen = () =>
        mentionBridge?.state().open === true || fieldBridge?.state().open === true;

    const { hostRef, editorRef, editor, transactions } = useEditorInstance({
        value,
        defaultValue,
        json: format === 'json',
        onUnreadable: (bad) => {
            if (bad === unreadableRef.current) return;
            unreadableRef.current = bad;
            setUnreadable(bad);
            if (!bad) return;
            console.error(
                '`RichEditor` could not read its JSON value: it holds a node or a mark this ' +
                    'editor does not (a preset not given, or one `features` leaves out). It is ' +
                    'drawn read-only and reports nothing until a value it reads is given.',
            );
        },
        attributes: editableAttributes(contentAttributes, invalid, presetClass, placeholder),
        markEmpty: placeholder !== undefined,
        readonly,
        // Escape and Ctrl/Cmd+Enter (with `submitKey` `enter`, a plain Enter too, except in a code
        // block or a list), reported; true
        // only where the key is the editor's to cancel. Key code 229 is a key an input method holds.
        onKeyDown: (view, event) => {
            if (event.isComposing || view.composing || event.keyCode === 229) return false;
            const listOpen = anyListOpen();
            // A panel with no row takes Escape and leaves Enter to the text, and so to `submit`.
            const choosing = showsRows(mentionBridge) || showsRows(fieldBridge);
            if (event.key === 'Escape') {
                if (!listOpen && !linkOpen) onEscape?.(event);
                return false;
            }
            if (
                event.key === 'Enter' &&
                (event.ctrlKey || event.metaKey) &&
                !event.altKey &&
                !event.shiftKey &&
                !choosing
            ) {
                onSubmit?.(event);
                return true;
            }
            if (
                submitKey === 'enter' &&
                event.key === 'Enter' &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.altKey &&
                !event.shiftKey &&
                !choosing &&
                !enterStaysInBlock(view)
            ) {
                onSubmit?.(event);
                return true;
            }
            if (
                submitKey === 'enter' &&
                event.key === 'Enter' &&
                event.shiftKey &&
                !event.ctrlKey &&
                !event.metaKey &&
                !event.altKey &&
                !choosing &&
                inCodeBlock(view)
            ) {
                // The library's hard break would leave the block; a code block takes the key as a line.
                view.dispatch(view.state.tr.insertText('\n').scrollIntoView());
                return true;
            }
            return false;
        },
        // The signature the caller used ties the callback to the format the value is written in.
        onUpdate: (next) =>
            (onValueChange as ((value: string | RichEditorJson) => void) | undefined)?.(next),
        kitOptions,
        restricted: features !== undefined,
        trailingParagraph,
        allowedLink,
        extensions: extensions ?? [],
        presets: presets
            ? async () => {
                  const loaded = await import('./presetRuntime');
                  // The caller's own node named `image`, one of their extensions' own included.
                  const ownPicture = flattenExtensions([...(extensions ?? [])]).some(
                      (entry) => entry.type === 'node' && entry.name === 'image',
                  );
                  const made =
                      upload === undefined
                          ? undefined
                          : loaded.createUploadController({
                                upload,
                                editor: () => live.get().running() ?? undefined,
                                labels: () => live.get().labels,
                                announce,
                                ...(allowImageSrc === undefined ? {} : { allowImageSrc }),
                                ownPicture,
                            });
                  const result = await loaded.loadPresets(
                      {
                          mentions:
                              mentions === undefined
                                  ? undefined
                                  : {
                                        items: () => live.get().items ?? mentions.items,
                                        trigger: mentions.trigger,
                                    },
                          mentionBridge,
                          tables,
                          upload:
                              made === undefined ? undefined : { plugin: made.plugin, ownPicture },
                          mergeFields:
                              mergeFields === undefined
                                  ? undefined
                                  : {
                                        fields: fieldList,
                                        words: () => ({
                                            name: live.get().labels.mergeFieldName,
                                            unknown: live.get().labels.mergeFieldUnknown,
                                        }),
                                        announce: announceField,
                                        ...(fieldTrigger === undefined || fieldBridge === undefined
                                            ? {}
                                            : { trigger: fieldTrigger, bridge: fieldBridge }),
                                    },
                      },
                      { Extension, Node: EditorNode, InputRule, PasteRule },
                  );
                  const { triggerError } = result;
                  return {
                      extensions: result.extensions,
                      ...(mergeFields === undefined ? {} : { prepare: loaded.prepareMergeFields }),
                      accept: () => {
                          uploads.set(made);
                          refresh.set(result.refreshFields);
                          setRuntime(loaded);
                          if (triggerError !== undefined) {
                              setFieldListOn(false);
                              console.error(
                                  "`RichEditor` could not load the merge fields' typed trigger, " +
                                      'and is drawn without it; the chips and the Field menu ' +
                                      'work. Install @tiptap/suggestion, @tiptap/pm beside the ' +
                                      'editor.',
                                  triggerError,
                              );
                              onPresetError?.(triggerError);
                          }
                      },
                      discard: () => made?.destroy(),
                  };
              }
            : undefined,
        onPresetsFailed: (error, editable) => {
            console.error(
                '`RichEditor` could not load its presets, and is drawn without them' +
                    (editable
                        ? '. '
                        : ', read-only, because its value holds what the editor without them ' +
                          'would drop. ') +
                    `Install ${presetPackages(mentions !== undefined, tables, upload !== undefined, fieldTrigger !== undefined).join(', ')} ` +
                    'beside the editor.',
                error,
            );
            setFailed(true);
            setLocked(!editable);
            onPresetError?.(error);
        },
    });
    useLayoutEffect(() => {
        const before = live.get().items;
        live.set({
            running: () => running(editorRef.current),
            labels,
            fields: mergeFieldsProp?.fields ?? [],
            // The preset outlives a parent that stops giving it, with the last function given.
            items: mentionsProp?.items ?? before,
            allowed: isAllowedLink,
        });
        // Before the browser paints, so no row of the older source is there to be chosen.
        if (live.get().items !== before) mentionBridge?.sourceChanged();
    });
    // The field list and the chip's words, live: every chip is drawn again, and nothing is
    // reported.
    const fieldsKey = JSON.stringify([
        mergeFieldsProp?.fields ?? [],
        labels.mergeFieldName,
        labels.mergeFieldUnknown,
    ]);
    useEffect(() => {
        refresh.get()?.();
    }, [fieldsKey, refresh, runtime]);
    // `readonly`, live both ways, without an update: the parent is told nothing it did not do. A
    // locked editor stays locked, and an unreadable value stays held until a readable one arrives,
    // whose release this effect also applies.
    useEffect(() => {
        const current = running(editorRef.current);
        if (
            current === null ||
            locked ||
            unreadableRef.current ||
            current.isEditable !== readonly
        ) {
            return;
        }
        current.setEditable(!readonly, false);
    }, [readonly, locked, unreadable, editor, editorRef]);
    // One Escape in an open list closes the list, and not a dialog around the editor as well.
    // The dialog answers Escape from a capture-phase listener on the document, which runs before
    // the editor hears the key; one on `window` runs before it. It cancels the key, so the dialog
    // stays, and closes the list itself, because the editor skips a key already cancelled. The
    // cost: while the list is open, a consumer's own handler in the editor sees that Escape
    // already cancelled.
    useEffect(() => {
        const bridge = mentionOpen ? mentionBridge : fieldOpen ? fieldBridge : undefined;
        if (bridge === undefined) return undefined;
        function closeList(event: KeyboardEvent): void {
            const host = hostRef.current;
            if (event.key !== 'Escape' || host === null || !(event.target instanceof Node)) return;
            if (!host.contains(event.target)) return;
            event.preventDefault();
            bridge!.dismiss();
        }
        window.addEventListener('keydown', closeList, { capture: true });
        return () => window.removeEventListener('keydown', closeList, { capture: true });
    }, [mentionOpen, mentionBridge, fieldOpen, fieldBridge, hostRef]);

    // A held Escape repeats, and the repeats after the one that closed the list would close a
    // dialog around the editor next: they are cancelled until the key is let go.
    useEffect(() => {
        if (mentionBridge === undefined && fieldBridge === undefined) return undefined;
        const open = () =>
            mentionBridge?.state().open === true || fieldBridge?.state().open === true;
        let held = false;
        function down(event: KeyboardEvent): void {
            const host = hostRef.current;
            if (event.key !== 'Escape' || host === null || !(event.target instanceof Node)) return;
            if (!host.contains(event.target)) return;
            if (open()) held = true;
            else if (held && event.repeat) event.preventDefault();
            else held = false;
        }
        function up(event: KeyboardEvent): void {
            if (event.key === 'Escape') held = false;
        }
        window.addEventListener('keydown', down, { capture: true });
        window.addEventListener('keyup', up, { capture: true });
        return () => {
            window.removeEventListener('keydown', down, { capture: true });
            window.removeEventListener('keyup', up, { capture: true });
        };
    }, [mentionBridge, fieldBridge, hostRef]);

    // Read at call time, so the handle is stable and never holds a destroyed editor.
    useImperativeHandle(
        ref,
        () => ({
            get editor() {
                return editorRef.current;
            },
            insertText(text: string) {
                const current = running(editorRef.current);
                if (current === null || !current.isEditable || text === '') return;
                current.chain().focus().insertContent({ type: 'text', text }).run();
            },
            insertFiles(files: readonly File[]) {
                if (running(editorRef.current)?.isEditable !== true) return;
                uploads.get()?.insertFiles(files);
            },
            closeSuggestions() {
                mentionBridge?.dismiss();
                fieldBridge?.dismiss();
            },
            insertMergeField(token: string) {
                const current = running(editorRef.current);
                if (
                    mergeFields === undefined ||
                    current === null ||
                    !current.isEditable ||
                    current.schema.nodes.mergeField === undefined ||
                    selectionInCode(current) ||
                    !isMergeFieldToken(token)
                ) {
                    return false;
                }
                const inserted = current
                    .chain()
                    .focus()
                    .insertContent({ type: 'mergeField', attrs: { token } })
                    .run();
                if (inserted) {
                    announceField(
                        token,
                        fieldList().some((field) => field.token === token),
                    );
                }
                return inserted;
            },
        }),
        [editorRef, uploads, mergeFields, announceField, fieldList, mentionBridge, fieldBridge],
    );

    const active = useMemo(() => {
        // Read so the reading is taken again after a transaction, and when the editor arrives.
        void transactions;
        // Asked only where the schema has a link: a list without `link` has no mark to ask about.
        const canLink =
            editor != null &&
            editor.schema.marks.link !== undefined &&
            editor.can().setMark('link');
        return {
            /** Per built-in button, by its test id: whether its mark or node holds the selection. */
            tools: Object.fromEntries(
                groups
                    .flat()
                    .map((tool) => [
                        tool.testId,
                        editor != null && tool.isActive !== undefined
                            ? tool.isActive(editor)
                            : false,
                    ]),
            ) as Record<string, boolean>,
            // False where the mark cannot go at all: a code block, or a selection inside inline
            // code. A link there is refused whatever the target, so the button is not offered.
            canLink,
            // The editor exists but cannot set a link here: the button's accessible description
            // says why (a pointer user sees nothing, a disabled button takes no pointer events).
            // Not while the editor is merely not built yet, and never when enabled.
            linkUnavailable: editor != null && !canLink,
        };
    }, [editor, transactions, groups]);

    /** Per consumer action: `[pressed, disabled]`, `pressed` undefined for a plain button. */
    function actionState(
        action: RichEditorAction | RichEditorMenuAction,
    ): [boolean | undefined, boolean] {
        // Read again on every render, which a transaction causes.
        void transactions;
        return [
            isMenuAction(action) || action.isActive === undefined
                ? undefined
                : editor != null && action.isActive(editor),
            editor != null && (action.isDisabled?.(editor) ?? false),
        ];
    }

    /** A built-in button: the link opens its dialog, every other one runs its command. */
    function press(tool: ToolbarTool): void {
        if (held) return;
        if (tool.run === undefined) {
            const current = running(editorRef.current);
            setLinkTarget(current === null ? undefined : currentLink(current)?.href);
            setLinkOpen(true);
            return;
        }
        const current = running(editorRef.current);
        if (current !== null) tool.run(current);
    }

    /** A consumer's button: `run` with the running editor, and nothing without one. */
    function pressAction(action: RichEditorAction): void {
        if (held) return;
        const current = running(editorRef.current);
        if (current !== null) action.run(current);
    }

    // One tab stop for all the tools, whoever draws them, for as long as the toolbar is there.
    const [toolbar, toolbarRef] = useState<HTMLDivElement | null>(null);
    useEffect(() => (toolbar === null ? undefined : connectToolbar(toolbar)), [toolbar]);

    const glyphs = {
        boldIcon,
        italicIcon,
        underlineIcon,
        bulletListIcon,
        orderedListIcon,
        linkIcon,
    };

    /**
     * The link flow, and the one thing about it that is not obvious: the chain runs when the
     * dialog RETURNS, never before it opens. The selection is the editor's own state and survives
     * the focus moving into the dialog, so the words the reader chose are still chosen while they
     * type the URL — and a cancel leaves the document and the selection exactly as they were.
     *
     * Opened inside a link, it edits that one: the whole link takes the target, not the selected
     * part of it, and its text stays.
     */
    function setLink(url: string): boolean {
        // No `.focus()` in the chain: a refused target leaves the dialog open and the focus in
        // its field. An accepted one closes the dialog, and `returnFocus` puts the caret back.
        // It is refused by the caller's rule or by the link extension, whose own command is asked
        // first, or because the selection is where no link can go (a code block, inline code). The
        // last cannot happen from the toolbar, whose button is disabled there.
        const current = running(editorRef.current);
        if (current == null) return false;
        if (linkTarget === undefined) {
            return allowedLink(url) && current.chain().setLink({ href: url }).run();
        }
        const link = currentLink(current);
        // Nothing is added by saving the target as it was, or once the link itself is gone (the value
        // was replaced behind the dialog).
        if (link === undefined || link.href === url) return true;
        return (
            allowedLink(url) &&
            current.can().setLink({ href: url }) &&
            changeLink(current, link, url)
        );
    }

    /** The dialog's "Remove link": the whole link under the caret goes, and its text stays. */
    function removeLink(): void {
        const current = running(editorRef.current);
        const link = current === null ? undefined : currentLink(current);
        if (current !== null && link !== undefined) changeLink(current, link, null);
    }

    /**
     * The dialog has no trigger of its own to hand the focus back to, so without this it would
     * fall to the element that held it before, or to the page. It goes back into the editor,
     * caret and all, which is where the reader was.
     */
    function returnFocus(event: Event): void {
        event.preventDefault();
        editorRef.current?.commands.focus();
    }

    /**
     * Files dragged over the box or dropped on it, after the library's own listener on the text.
     * The drag is cancelled too, or a browser would not ask the box about the drop and open the
     * file. The drop effect is left alone: an element round the box may take what this editor
     * does not.
     */
    function takeFiles(event: ReactDragEvent<HTMLDivElement>): void {
        const drag = event.nativeEvent;
        if (!dragHasFiles(drag) || claimedDrop(drag) !== null) return;
        const controller = uploads.get();
        const takes = controller != null && running(editorRef.current)?.isEditable === true;
        if (takes) claimDrop(drag, '');
        if (drag.defaultPrevented) return;
        event.preventDefault();
        if (takes && drag.type === 'drop') {
            controller.insertFiles([...(drag.dataTransfer?.files ?? [])]);
        }
    }

    return (
        <div
            {...rest}
            onDragEnter={(event) => {
                onDragEnter?.(event);
                takeFiles(event);
            }}
            onDragOver={(event) => {
                onDragOver?.(event);
                takeFiles(event);
            }}
            onDrop={(event) => {
                onDrop?.(event);
                takeFiles(event);
            }}
            data-slot="rich-editor"
            aria-invalid={invalid ? 'true' : undefined}
            className={cn(
                // The box, and the focus recipe for the whole family: what takes focus is the
                // library's own editable area inside it, so the ring is drawn on `focus-within`.
                // The resting edge is `--muted-foreground`, which is CLAUDE.md's rule for an
                // active text field, rather than the approved mockup's `--input`: that edge is a
                // contrast ratio of at most 1.82 over the ground it is drawn on, under the 3:1
                // an indicator needs, where this one is at least 5.49. `docs/design/README.md`
                // records the deviation and carries every figure, in one place. The invalid
                // edge is the control-state recipe's, at full strength, as `Input` draws it.
                'border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background bg-background overflow-hidden rounded-lg border outline-none focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
                className,
            )}
        >
            {/* The hairline and the separators stay on `--input`, as the mockup draws them: they
                divide two areas inside one box, which is decoration, while the box's own edge is
                an indicator and is held to 3:1. A toolbar with nothing to hold is not drawn. */}
            {groups.length > 0 || actions.length > 0 || tablesOn || fieldsMenuOn ? (
                <div
                    ref={toolbarRef}
                    role="toolbar"
                    aria-label={labels.editorToolbar}
                    data-testid="rich-editor-toolbar"
                    className={cn(
                        'border-input bg-muted/50 flex items-center gap-0.5 border-b px-1.5 py-1',
                        (wraps || tablesOn || fieldsMenuOn) && 'flex-wrap',
                    )}
                >
                    {groups.map((group, index) => (
                        <Fragment key={index}>
                            {index > 0 ? (
                                <span aria-hidden="true" className="bg-input mx-1 h-4 w-px" />
                            ) : null}
                            {group.map((tool) => {
                                const Glyph = tool.icon;
                                const glyph =
                                    tool.iconProp === undefined ? (
                                        <Glyph />
                                    ) : (
                                        nodeOr(glyphs[tool.iconProp], <Glyph />)
                                    );
                                // The link opens a dialog rather than toggling a mark, so it says
                                // so and carries no pressed state; `data-active` there means the
                                // caret is inside a link. Removing formatting reads no state and
                                // carries neither.
                                return tool.run === undefined ? (
                                    <RichEditorTool
                                        key={tool.testId}
                                        className={TOOL_CLASS}
                                        data-testid={`rich-editor-${tool.testId}`}
                                        aria-haspopup="dialog"
                                        data-active={active.tools[tool.testId]}
                                        disabled={
                                            held || (!active.canLink && !active.linkUnavailable)
                                        }
                                        label={tool.label(labels)}
                                        disabledReason={
                                            active.linkUnavailable && !held
                                                ? labels.editorLinkUnavailable
                                                : undefined
                                        }
                                        onClick={() => press(tool)}
                                    >
                                        {glyph}
                                    </RichEditorTool>
                                ) : (
                                    <RichEditorTool
                                        key={tool.testId}
                                        className={TOOL_CLASS}
                                        data-testid={`rich-editor-${tool.testId}`}
                                        data-active={
                                            tool.isActive === undefined
                                                ? undefined
                                                : active.tools[tool.testId]
                                        }
                                        aria-pressed={
                                            tool.toggle ? active.tools[tool.testId] : undefined
                                        }
                                        disabled={held || undefined}
                                        shortcut={editor === null ? undefined : tool.shortcut}
                                        label={tool.label(labels)}
                                        onClick={() => press(tool)}
                                    >
                                        {glyph}
                                    </RichEditorTool>
                                );
                            })}
                        </Fragment>
                    ))}
                    {tablesOn && runtime !== undefined ? (
                        <>
                            {groups.length > 0 ? (
                                <span aria-hidden="true" className="bg-input mx-1 h-4 w-px" />
                            ) : null}
                            <runtime.RichEditorTableMenu
                                editor={readonly ? null : editor}
                                transactions={transactions}
                                toolClass={TOOL_CLASS}
                            />
                        </>
                    ) : null}
                    {fieldsMenuOn && runtime !== undefined ? (
                        <>
                            {groups.length > 0 || tablesOn ? (
                                <span aria-hidden="true" className="bg-input mx-1 h-4 w-px" />
                            ) : null}
                            <runtime.RichEditorFieldMenu
                                editor={held ? null : editor}
                                inCode={editor != null && selectionInCode(editor)}
                                fields={usable(mergeFieldsProp?.fields ?? [])}
                                toolClass={TOOL_CLASS}
                                onInserted={(field) => announceField(field.token, true)}
                            />
                        </>
                    ) : null}
                    {(groups.length > 0 || tablesOn || fieldsMenuOn) && actions.length > 0 ? (
                        <span aria-hidden="true" className="bg-input mx-1 h-4 w-px" />
                    ) : null}
                    {actions.map((action) => {
                        const [pressed, disabled] = actionState(action);
                        if (isMenuAction(action)) {
                            return ActionMenu === undefined ? (
                                // Before its menu has arrived: the same look, disabled.
                                <RichEditorTool
                                    key={action.key}
                                    className={TOOL_CLASS}
                                    data-testid="rich-editor-action"
                                    data-action={action.key}
                                    aria-haspopup="menu"
                                    disabled
                                    label={action.label}
                                >
                                    {action.icon}
                                </RichEditorTool>
                            ) : (
                                <ActionMenu
                                    key={action.key}
                                    action={action}
                                    editor={held ? null : editor}
                                    disabled={held || disabled}
                                    toolClass={TOOL_CLASS}
                                />
                            );
                        }
                        return (
                            <RichEditorTool
                                key={action.key}
                                className={TOOL_CLASS}
                                data-testid="rich-editor-action"
                                data-action={action.key}
                                data-active={pressed}
                                aria-pressed={pressed}
                                disabled={held || disabled}
                                label={action.label}
                                onClick={() => pressAction(action)}
                            >
                                {action.icon}
                            </RichEditorTool>
                        );
                    })}
                </div>
            ) : null}
            {/* The element the library puts its editable area in, as the Vue family's
                `EditorContent` draws it. */}
            <div ref={hostRef} data-testid="rich-editor-content" />
            {editor === null ? null : <RichEditorNodeViews editor={editor} editable={!held} />}
            {mentionBridge === undefined || runtime === undefined ? null : (
                <runtime.RichEditorMentionList bridge={mentionBridge} announce={announce} />
            )}
            {fieldBridge === undefined || !fieldListOn || runtime === undefined ? null : (
                <runtime.RichEditorMentionList
                    bridge={fieldBridge}
                    announce={announce}
                    glyph="field"
                />
            )}
            {presets ? (
                <div role="status" aria-live="polite" className="sr-only">
                    {announcement}
                </div>
            ) : null}
            <RichEditorLinkDialog
                open={linkOpen}
                target={linkTarget}
                onRemove={removeLink}
                onOpenChange={setLinkOpen}
                accept={setLink}
                onCloseAutoFocus={returnFocus}
            />
        </div>
    );
}
