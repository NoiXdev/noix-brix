<script lang="ts">
// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };
</script>

<script setup lang="ts" generic="F extends RichEditorFormat = 'html'">
import {
    formatLabel,
    isMergeFieldToken,
    type MergeField,
    type RichEditorFeature,
    RICH_EDITOR_LABELS,
    richEditorKitOptions,
    richEditorToolbar,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import {
    type AnyExtension,
    Editor,
    EditorContent,
    Extension,
    getSchema,
    InputRule,
    Node as EditorNode,
    PasteRule,
} from '@tiptap/vue-3';
import type { HTMLAttributes } from 'vue';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import {
    RICH_CONTENT_RULES,
    RICH_IMAGE_RULES,
    RICH_MENTION_RULES,
    RICH_MERGE_FIELD_RULES,
} from '../prose/contentRules';
import { isMenuAction, type RichEditorAction, type RichEditorMenuAction } from './action';
import { editorKit, roundTrips } from './kit';
import type { ElementPassThrough } from '../../lib/passThrough';
import RichEditorLinkDialog from './RichEditorLinkDialog.vue';
import {
    createMentionBridge,
    type RichEditorMentions,
    type RichEditorMergeFields,
    type RichEditorUpload,
} from './presets';
import type { UploadController } from './richEditorUpload';
import { TOOLBAR_TOOLS, type ToolbarTool } from './toolbar';
import {
    type RichEditorEmitted,
    type RichEditorFormat,
    type JsonEditor,
    type RichEditorJson,
    type RichEditorValue,
    htmlOf,
    isBlank,
    readsJson,
    sameHtml,
    sameJson,
} from './value';

/** What the presets' run time module holds; reached by `import()` only. */
type PresetRuntime = typeof import('./presetRuntime');

/**
 * A rich text editor: six actions on a toolbar over an editable area, two-way bound to
 * `modelValue` as HTML, or with `format="json"` as the editor library's JSON document.
 *
 * **THE DOOR.** This family carries the editor library as optional peer dependencies, so it is
 * not on the root barrel (ADR 0014): import it from `@noix-dev/brix-vue/rich-editor`, and install
 * `@tiptap/vue-3`, `@tiptap/starter-kit` and `@tiptap/extension-link` beside it. A consumer who
 * never renders an editor installs none of them.
 *
 * **THE SCHEMA IS THE KIT'S**, with its bundled link turned off in favour of the configured one
 * below (`rel="noreferrer noopener"`, `target="_blank"`). The toolbar reaches six of what the
 * kit brings; the rest of the schema — headings, quotes, inline code, rules — arrives by paste
 * and by stored HTML, which is why the content styles below cover more than six.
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
 * **WHAT THE HTML CAN CARRY**, so that a server's allowlist can be written from it. Every mode
 * writes `p` and `br`, which are always in the schema, and drops every `style`, `id` and `on*`
 * attribute and every element the schema does not hold. Restricted (`features` given): the elements
 * the list and `preserve` name (`strong`, `em`, `u`, `s`, `code`, `h1`-`h6`, `ul`, `ol`, `li`,
 * `blockquote`, `pre > code`, `hr`, `a`) and no attribute but a link's: `a[href]`, with the fixed
 * `target="_blank"` and `rel="noreferrer noopener"`. A pasted or seeded link's own `target`, `rel`,
 * `class` and `title`, a list's `start` and `type` and a code block's language class are not kept.
 * Not restricted: every element above, and the kit's attributes as the library parses them:
 * `a[href,target,rel,class,title]` (the fixed pair only where the content names none),
 * `ol[start,type]` and `pre > code[class="language-…"]`.
 *
 * **COLOUR.** Every colour here is a role or a share of one, and the content styles are brix's
 * own: the ported source named a typography plugin that was installed nowhere, so its lists had
 * no markers and its headings were the size of body text. They are written as descendant
 * variants on the editable area, the way `table/Table.vue` styles the elements it does not
 * render itself, because the element that will carry them is created by the library.
 *
 * **Known limit: the editor is built on mount, so a server renders the box and the toolbar and
 * no editable area.** That is the guard the chart and the code editor keep, here in the
 * library's own idiom (`useEditor` builds in `onMounted` for the same reason): nothing
 * constructs an editor where there is no DOM to own. The library would refuse to MOUNT one
 * anyway — measured, it checks for a document itself — so the markup cannot show whether this
 * guard holds, and the suite counts constructions instead. A server-rendered page will log
 * a hydration mismatch when the client adds the editable area, and a consumer who minds should
 * wrap this in a client-only boundary. Server rendering is not otherwise supported.
 *
 * **FOUR PRESETS, EACH OPT-IN AND READ ONCE.** `mentions` opens a list under the caret while
 * its trigger is typed and inserts an atom (`<span data-type="mention" data-id data-label>`),
 * drawn in the info tone; `tables` adds a "Table" menu to the toolbar and the table's content
 * styles; `upload` takes pasted and dropped files (and `insertFiles`) through the caller's
 * callback, with a block in the text while it runs and once it has failed; `mergeFields` draws
 * each `{{token}}` as a chip that shows its field's label and is stepped over and deleted as one
 * character, while the value holds plain `{{token}}` text: no new element or attribute reaches the
 * HTML, so the promise below is unchanged with it. Each loads its
 * libraries with `import()` only when given (`presetRuntime.ts`, which this file reaches by
 * `import()` too, with the list and the table menu), so the editor is then built once they have
 * arrived rather than on mount. A consumer who gives none installs none of them under Vite, and
 * bundles none of that code but the bridge in `presets.ts`; a bundler that resolves every
 * `import()` specifier needs them installed or external all the same (ADR 0014). The nodes they add keep only the attributes `presetRuntime.ts` names, with or
 * without `features`: `span[data-type="mention"][data-id][data-label]`, `img[src][alt]` with the
 * link's schemes, `table > tbody > tr > (th|td)[colspan][rowspan]`.
 *
 * **A PRESET THAT CANNOT BE LOADED NEVER FLATTENS THE VALUE.** While the presets load there is no
 * editable area, and nothing is emitted. When a library is not installed (or fails to load), the
 * editor is built without the presets, says on the console which packages to install and emits
 * `preset-error` once with the reason; it never fails to appear. It is editable only when the
 * value loses nothing under the plain schema (its HTML read back equals the value); otherwise it
 * shows the value read-only, as far as the plain schema can draw it, its toolbar disabled, and
 * emits nothing, so a stored mention, table or picture is never saved away by the next keystroke.
 *
 * **A PLACEHOLDER, A READ-ONLY STATE AND TWO KEYS.** `placeholder` is drawn while the document is
 * empty (one empty text block), from a `data-placeholder` and a `data-empty` attribute the editor
 * sets on the editable area and a rule on that area that draws the first one as the first line's
 * text in `--muted-foreground` on the box's `--background`; neither attribute nor the rule is
 * there without it. `readonly` makes the text not editable (it can still be selected and copied)
 * and disables the toolbar, as the locked state above does; nothing is emitted while it holds.
 * `escape` and `submit` report Escape and Ctrl+Enter or Cmd+Enter (with `submitKey` `enter`, a
 * plain Enter too) in the editable area.
 *
 * **`format="json"` BINDS THE LIBRARY'S OWN DOCUMENT**, `RichEditorJson` (its `JSONContent`):
 * the value seeds the editor as JSON and every edit emits `getJSON()`, so a node keeps every
 * attribute its schema holds, which HTML may not carry. A value from outside is compared with the
 * document as a structure, read through the schema, never as text: a new object equal to the
 * document (keys in another order, a default attribute left out) changes nothing and leaves the
 * caret where it is. `null` is the empty document. The presets write `mention` (`attrs.id`,
 * `attrs.label`), `image` (`attrs.src`, `attrs.alt`), `table`, `tableRow`, `tableHeader` and
 * `tableCell` (`attrs.colspan`, `attrs.rowspan`) and `mergeField` (`attrs.token`: in JSON a node,
 * never `{{token}}` text, and text that spells one stays text); an upload's block is drawn over
 * the text and never written. A link's `href` and a picture's `src` are drawn only where the
 * schemes above allow them, as for HTML, though the JSON keeps what it was given. The value is
 * read, not validated: an attribute the schema does not define is dropped, and whether a node may
 * stand where it does is not checked. A JSON value the schema cannot read (a node or mark of a
 * preset not given, or one `features` leaves out) is never flattened and never handed to the
 * library: the empty document is drawn in its place, held read-only, the console says so and
 * nothing is emitted, until a value the schema reads arrives. `format` is read once, as the
 * schema is.
 *
 * **AN EMPTY DOCUMENT IS `''` IN HTML.** While the document is one empty text block (the
 * placeholder's state), the HTML form reports `''`, so an editor typed in and cleared reports what
 * an untouched empty one is given; `'<p></p>'` given back is the same document and re-seeds
 * nothing. An emptied heading or code block is two blocks, because the editor keeps a paragraph
 * after it, and reports its markup (`<h2></h2><p></p>`), so a check for a blank value reads it with
 * `isBlankBody` rather than comparing it with `''`. The JSON form always reports a document, never
 * `null`, because what it reports is typed as one: an emptied editor reports its one empty block
 * (`{ type: 'doc', content: [{ type: 'paragraph' }] }` for a paragraph), and `null` given back
 * equals that.
 *
 * **`update:modelValue` is the editor's own edits only.** A value arriving from outside re-seeds
 * the document with `emitUpdate: false`, so a parent that resets the field is not told what it
 * just wrote. `editor` is exposed for a consumer that needs a command this toolbar does not
 * carry; what it is used for is outside the `features` allowlist.
 *
 * @slot bold-icon - - The bold button's glyph.
 * @slot italic-icon - - The italic button's glyph.
 * @slot underline-icon - - The underline button's glyph.
 * @slot bullet-list-icon - - The bullet-list button's glyph.
 * @slot ordered-list-icon - - The numbered-list button's glyph.
 * @slot link-icon - - The link button's glyph.
 */

const props = defineProps<
    {
        /**
         * The document: HTML (`''` for the empty document, which is also what an emptied editor
         * reports), or with `format="json"` the library's JSON (`null` for the empty document).
         */
        modelValue: RichEditorValue<F>;
        /**
         * The form `modelValue` is bound in: `html` (the default) or `json`, the library's own
         * document, which keeps every attribute of every node. Read once, when the component is
         * created; remount with a `key` to bind the other.
         */
        format?: F;
        /**
         * Attributes for the editable area itself — the element the library creates, which no
         * template here can reach. It is how a field names the control: `id`, `aria-label`,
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
         * Read once, when the component is created: the schema of a running editor cannot change,
         * so a later change does nothing. Remount with a `key` to build another. A seeded value is
         * not reported back, so the first edit's HTML is the first to show formatting the list
         * dropped; `preserve` keeps what a stored value carries.
         */
        features?: readonly RichEditorFeature[];
        /**
         * The marks and nodes the schema keeps beside `features` for reading only, so a stored
         * value's headings, quotes, struck or code text are drawn and written back unchanged by its
         * first edit, while nothing authors more: what only this list names has no button, no
         * keyboard shortcut, no typed rule and no paste rule, and a link it alone keeps is made
         * from no typed or pasted URL. Copying, pasting and dragging content that already carries
         * it keep it, because the schema reads it, and Enter and Tab still work inside a stored
         * list. It keeps only the attributes a restricted editor keeps. The same tokens as
         * `features`; `clearFormatting`, a button only, is ignored. Without `features` it changes
         * nothing, because the whole kit is there. Read once, as `features` is.
         */
        preserve?: readonly RichEditorFeature[];
        /**
         * The consumer's own editor extensions, added after the kit and the link. Read once, when
         * the editor is built. They are outside the `features` allowlist, as the exposed `editor`
         * is: an extension can add back a node the list left out, and the running editor can do
         * anything. `features` bounds the kit, not what a consumer adds to it. To replace one of the kit's (a code block with highlighting, a link
         * with other attributes), leave the kit's out of `features` and pass your own: two
         * extensions of one name are the library's warning, not this family's error. What they
         * render is yours to style; the content styles cover the kit's nodes only.
         */
        extensions?: readonly AnyExtension[];
        /**
         * The consumer's own toolbar buttons, drawn after the built-in ones behind one separator, in
         * array order, with the toolbar's look. Live. A press calls `run` with the running editor and
         * does not focus it first: an action that wants the caret back chains `.focus()` itself.
         * `isActive` makes the button a toggle; `isDisabled` disables it. Both are read again after
         * every transaction. An action with `items` (`RichEditorMenuAction`) opens a menu of its own
         * rows instead of running, and its module is loaded the first time one is given.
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
         * text typed after it, and Enter, Tab or a press inserts one as an atom. Read once.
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
         * becomes an image, any other file a link named by the file. Read once.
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
         * Drawn as the first line's text while the document is empty, in `--muted-foreground`. Live.
         * The editable area carries it as `data-placeholder` and, while the document is one empty
         * text block, `data-empty`; neither is set without it. It is not the area's accessible name:
         * name the control through `contentAttributes` or a field's label.
         */
        placeholder?: string;
        /**
         * The text cannot be edited but can be selected and copied; the toolbar is disabled, as the
         * editor's locked state disables it, and nothing is emitted: no `update:modelValue`, no
         * `escape`, no `submit` (the library hands no key to an area that is not editable). Live, both
         * ways. A value the presets' failure locked stays locked whatever this says.
         */
        readonly?: boolean;
        /**
         * The key that sends. `mod-enter` (the default): Ctrl+Enter or Cmd+Enter, and a plain Enter
         * breaks the paragraph. `enter`: a plain Enter sends as well, except in a code block (a new
         * line) or a list (a new item, and on an empty item, leaving the list), Shift+Enter breaks
         * the line (in a code block, a new line in the block), and Ctrl+Enter or Cmd+Enter still
         * sends; a code block is left by pressing Enter three times at its end. Either way, not
         * during a composition and not while the mention list is open. Live.
         */
        submitKey?: 'mod-enter' | 'enter';
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ ElementPassThrough
>();

const emit = defineEmits<{
    /** Called with the document after every edit: HTML, or with `format="json"` its JSON. */
    (e: 'update:modelValue', value: RichEditorEmitted<F>): void;
    /**
     * A preset's library could not be loaded: the editor is drawn without the presets. Emitted
     * once, with the reason. The editor is then editable only when the value loses nothing
     * without them; a value that holds a mention, a table or a picture is shown read-only, and
     * nothing is emitted for it. Remount (a `key`) to load again.
     */
    (e: 'preset-error', error: unknown): void;
    /**
     * Escape in the editable area, while neither the mention list nor the link dialog is open
     * (each takes its own Escape), and only for a key nobody has cancelled. The editor does not
     * cancel it itself, so whatever surrounds it hears it as well. **Order against a surrounding
     * `Dialog`: the editor first.** The dialog answers Escape from a listener on the document,
     * which the key reaches after the editable area, so this is emitted and then the dialog
     * closes; call `preventDefault()` on the event here and the dialog stays open, because it
     * closes only on a key nobody cancelled (both measured in `RichEditor.states.test.ts`). The
     * React family's dialog hears the key first and cancels it, so there the editor reports
     * nothing inside a dialog (`docs/residuals.md`). Not during a composition, and not while
     * `readonly`.
     */
    (e: 'escape', event: KeyboardEvent): void;
    /**
     * Ctrl+Enter or Cmd+Enter (without Alt or Shift) in the editable area, and with `submitKey`
     * `enter` a plain Enter too, except in a code block or a list, where it stays a new line or
     * a new item: the key is cancelled and nothing is inserted. Otherwise a plain Enter is
     * unchanged. Not during a composition, not while the mention list is open (its Enter
     * inserts the active option), and not while `readonly`.
     */
    (e: 'submit', event: KeyboardEvent): void;
}>();

const labels = useFamilyLabels(RICH_EDITOR_LABELS);

/**
 * What the editable area draws: its own box, then the content rules a viewer reads too
 * (`../prose/contentRules.ts`, which says what each covers).
 *
 * It is one string on one element because that element is the library's, handed over through
 * `editorProps`: there is no component here to put a class on, and a `<style>` block would need
 * `:deep()` and would lose the role utilities' own dark-mode flip.
 */
const CONTENT_CLASS = [
    // The area itself. No outline of its own: the box below rings for the whole family.
    'min-h-14 px-3 py-2 text-base outline-none md:text-sm',
    RICH_CONTENT_RULES,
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
 * A selected merge field chip: a 2px `--primary` ring with no offset and no gap, because a gap
 * would cover the letters beside it. A state, not focus (the box rings for focus), and the
 * editor's own: the class the library paints on a selected node is never written into the value.
 */
const MERGE_FIELD_SELECTED_CLASS =
    '[&_[data-type=merge-field].ProseMirror-selectednode]:ring-2 [&_[data-type=merge-field].ProseMirror-selectednode]:ring-primary';

// Shallow on purpose: the editor is a large object that drives its own view, and a deep ref
// would make Vue walk it on every transaction.
const editor = shallowRef<Editor | undefined>();

// Bumped on every transaction so the toolbar's active state re-renders: the editor instance is
// not reactive, and `isActive` is a reading of its current state rather than a value.
const transactions = ref(0);

const linkOpen = ref(false);

// Set when the presets failed over a value the plain schema would flatten: nothing edits it.
const locked = ref(false);

// Set while a JSON value holds a node or a mark the schema does not: nothing edits the empty
// document drawn in its place. Cleared by the next value the schema reads.
const unreadable = ref(false);

/**
 * Nothing edits the text: the presets' failure locked it, its JSON value could not be read, or the
 * caller made it read-only.
 */
const held = computed(() => locked.value || unreadable.value || props.readonly === true);

/**
 * What the editable area carries: the family's content styles, and whatever the consumer needs
 * on the control itself. Their `class` is merged in rather than over, so the two cannot be
 * traded for one another by accident.
 */
function editableAttributes(): Record<string, string> {
    const { class: consumerClass, ...rest } = props.contentAttributes ?? {};
    const placeholder = placeholderText();
    return {
        ...rest,
        ...(props.invalid ? { 'aria-invalid': 'true' } : {}),
        ...(placeholder === undefined ? {} : { 'data-placeholder': placeholder }),
        class: cn(
            CONTENT_CLASS,
            placeholder !== undefined && PLACEHOLDER_CLASS,
            presetClass,
            consumerClass,
        ),
    };
}

/** The placeholder, or nothing for none and for an empty string. */
function placeholderText(): string | undefined {
    return props.placeholder === undefined || props.placeholder === ''
        ? undefined
        : props.placeholder;
}

/**
 * What the editable area is handed, whole: `setOptions` replaces `editorProps` rather than merging
 * it, so every call hands both the attributes and the key handler. The attributes are read again
 * on every state, which is how `data-empty` follows the document.
 */
function editorProps() {
    const attributes = editableAttributes();
    return {
        attributes: (state: { doc: Parameters<typeof isBlank>[0] }) =>
            placeholderText() !== undefined && isBlank(state.doc)
                ? { ...attributes, 'data-empty': '' }
                : attributes,
        handleKeyDown: (view: KeyView, event: KeyboardEvent) => reportKey(view, event),
    };
}

/**
 * What the key handler reads of the editor's view: a composition and where the caret is, and the
 * transaction that writes a code block's new line.
 */
interface KeyView {
    composing: boolean;
    state: {
        selection: { $from: { depth: number; node(depth: number): { type: { name: string } } } };
        tr: { insertText(text: string): { scrollIntoView(): unknown } };
    };
    dispatch(transaction: unknown): void;
}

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

/**
 * Escape and Ctrl/Cmd+Enter (with `submitKey` `enter`, a plain Enter too, except in a code block
 * or a list), reported; true only where the key is the editor's to cancel. With `submitKey`
 * `enter`, Shift+Enter in a code block writes a new line in it. Key code 229 is a key an input
 * method holds.
 */
function reportKey(view: KeyView, event: KeyboardEvent): boolean {
    if (event.isComposing || view.composing || event.keyCode === 229) return false;
    const listOpen = anyListOpen();
    if (event.key === 'Escape') {
        if (!listOpen && !linkOpen.value) emit('escape', event);
        return false;
    }
    if (
        event.key === 'Enter' &&
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        !listOpen
    ) {
        emit('submit', event);
        return true;
    }
    if (
        props.submitKey === 'enter' &&
        event.key === 'Enter' &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !event.shiftKey &&
        !listOpen &&
        !enterStaysInBlock(view)
    ) {
        emit('submit', event);
        return true;
    }
    if (
        props.submitKey === 'enter' &&
        event.key === 'Enter' &&
        event.shiftKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        !listOpen &&
        inCodeBlock(view)
    ) {
        // The library's hard break would leave the block; a code block takes the key as a line.
        view.dispatch(view.state.tr.insertText('\n').scrollIntoView());
        return true;
    }
    return false;
}

// Read once, here, for the schema and the toolbar alike, so the two never disagree; copied so a
// list the parent later mutates changes neither. A value that is not a list (untyped data, a
// configuration read from JSON) is treated as not given, and said so in development.
const features = Array.isArray(props.features) ? [...props.features] : undefined;
if (
    props.features !== undefined &&
    !Array.isArray(props.features) &&
    process.env.NODE_ENV !== 'production'
) {
    console.warn(
        "Warning: `RichEditor` takes `features` as a list, and draws today's editor for " +
            'anything else. Give it an array, or leave it out.',
    );
}
// Read once, as `features` is, and treated the same way when it is not a list.
const preserve = Array.isArray(props.preserve) ? [...props.preserve] : undefined;
if (
    props.preserve !== undefined &&
    !Array.isArray(props.preserve) &&
    process.env.NODE_ENV !== 'production'
) {
    console.warn(
        'Warning: `RichEditor` takes `preserve` as a list, and keeps nothing beside `features` for ' +
            'anything else. Give it an array, or leave it out.',
    );
}
const kitOptions = richEditorKitOptions(features, preserve);

// Read once, as the schema is: a running editor bound in one form is not handed the other.
const json = props.format === 'json';

/** The document as the bound form writes it: `''` for an empty one in HTML (`htmlOf`). */
function written(current: JsonEditor): RichEditorEmitted<F> {
    return (json ? current.getJSON() : htmlOf(current)) as RichEditorEmitted<F>;
}

/**
 * The value as the editor is seeded with it: HTML through the merge fields, JSON as it is, and
 * the empty document in place of a JSON value the schema does not read, which never reaches the
 * library.
 */
function seed(value: RichEditorValue<F>, readable: boolean): string | RichEditorJson | null {
    if (!json) return prepare(value as string);
    return readable ? (value as RichEditorJson | null) : null;
}

/**
 * Whether a value is the document already: the same HTML (`''` or the library's own for an empty
 * one, `sameHtml`), or the same JSON structure.
 */
function holds(value: RichEditorValue<F>, current: JsonEditor): boolean {
    return json
        ? sameJson(value as RichEditorJson | null, current)
        : sameHtml(value as string, current);
}

/**
 * Holds the editor read-only while its JSON value could not be read, and says so once each time
 * it starts, so that the empty document drawn in its place is never emitted over it. A value read
 * cleanly lets it go: the editor is editable again unless the presets' failure or `readonly`
 * holds it.
 */
function holdUnread(current: Editor, bad: boolean): void {
    if (!json) return;
    if (bad) {
        current.setEditable(false, false);
        if (unreadable.value) return;
        unreadable.value = true;
        console.error(
            '`RichEditor` could not read its JSON value: it holds a node or a mark this editor ' +
                'does not (a preset not given, or one `features` leaves out). It is drawn ' +
                'read-only and emits nothing until a value it reads is given.',
        );
        return;
    }
    if (!unreadable.value) return;
    unreadable.value = false;
    if (!locked.value && props.readonly !== true) current.setEditable(true, false);
}

// The four presets, read once as `features` is.
const mentions = props.mentions;
const tables = props.tables === true;
const upload = props.upload;
const allowImageSrc = props.allowImageSrc;
const mergeFields = props.mergeFields;
const presets =
    mentions !== undefined || tables || upload !== undefined || mergeFields !== undefined;
// Cleared when the presets cannot be loaded, before today's editor is built.
let presetClass = cn(
    mentions !== undefined && RICH_MENTION_RULES,
    tables && TABLE_CONTENT_CLASS,
    upload !== undefined && RICH_IMAGE_RULES,
    mergeFields !== undefined && [RICH_MERGE_FIELD_RULES, MERGE_FIELD_SELECTED_CLASS],
);

/** The tokens already named on the console for their shape, so each is named once. */
const badTokens = new Set<string>();

/**
 * The caller's fields, read live, less those whose token could not be read back: each of those is
 * named once on the console in development.
 */
function fieldList(): readonly MergeField[] {
    const all = props.mergeFields?.fields ?? [];
    return all.filter((field) => {
        if (isMergeFieldToken(field.token)) return true;
        if (process.env.NODE_ENV !== 'production' && !badTokens.has(field.token)) {
            badTokens.add(field.token);
            console.warn(
                `\`RichEditor\` left out the merge field \`${field.token}\`: a token starts with a ` +
                    'letter or `_` and holds letters, digits, `_` and `.`.',
            );
        }
        return false;
    });
}

/** The chip's hidden names, from the label contract. */
const fieldWords = () => ({
    name: labels.value.mergeFieldName,
    unknown: labels.value.mergeFieldUnknown,
});

/** Says that a field was inserted, or that a typed token is not one the list holds. */
function announceField(token: string, known: boolean): void {
    const field = fieldList().find((entry) => entry.token === token);
    announce(
        known && field !== undefined
            ? formatLabel(labels.value.editorMergeFieldInserted, { label: field.label })
            : formatLabel(labels.value.editorMergeFieldUnknownInserted, { token }),
    );
}

/** Turns stored `{{token}}` text into chips once the merge-field run time has arrived. */
let prepare: (html: string) => string = (html) => html;
/** Draws every chip again from the current list and words. */
let refreshFields: (() => void) | undefined;

/** The presets' run time once it and their libraries have arrived; never when they failed. */
const runtime = shallowRef<PresetRuntime | undefined>();
/** Whether the table menu is drawn: given, and its run time has arrived. */
const tablesOn = computed(() => tables && runtime.value !== undefined);
// The toolbar's "Field" menu, once the run time has arrived.
const fieldsMenuOn = computed(
    () => mergeFields !== undefined && mergeFields.menu !== false && runtime.value !== undefined,
);

/** What the polite region says: a mention count, an upload's start, failure and success. */
const announcement = ref('');
function announce(text: string): void {
    // Emptied first, so the same words said twice are said twice.
    announcement.value = '';
    queueMicrotask(() => {
        announcement.value = text;
    });
}

/** Re-reads the editable's attributes, which carry the open list's combobox state. */
function refreshListAria(): void {
    const current = running();
    current?.view.dispatch(current.state.tr.setMeta('brixListAria', true));
}
const mentionBridge = mentions === undefined ? undefined : createMentionBridge(refreshListAria);
/** The characters that open the field list; none without the preset or with `trigger` off. */
const fieldTrigger =
    mergeFields === undefined
        ? undefined
        : mergeFields.trigger === undefined
          ? '{{'
          : mergeFields.trigger === false || mergeFields.trigger === ''
            ? undefined
            : mergeFields.trigger;
const fieldBridge = fieldTrigger === undefined ? undefined : createMentionBridge(refreshListAria);
// Cleared when the trigger's libraries cannot be loaded: the field list is then not drawn.
const fieldListOn = ref(fieldBridge !== undefined);
/** Whether the mention list or the field list is open. */
const anyListOpen = () =>
    mentionBridge?.state().open === true || fieldBridge?.state().open === true;
// Made from the run time once it has arrived.
let uploads: UploadController | undefined;

/** The toolbar's groups, each a list of the built-in buttons it draws. */
const groups: ToolbarTool[][] = richEditorToolbar(features).map((group) =>
    group.flatMap((token) => {
        const found = TOOLBAR_TOOLS[token];
        return found === undefined ? [] : [found];
    }),
);

const actions = computed(() => props.toolbarActions ?? []);

// The menu an action with `items` opens, loaded by `import()` the first time one is given, so an
// editor without one bundles none of it and none of the menu family.
let actionMenuFailed = false;
const actionMenu = shallowRef<typeof import('./RichEditorActionMenu.vue').default | undefined>();
watch(
    () => actions.value.some(isMenuAction),
    (wanted) => {
        if (!wanted || actionMenu.value !== undefined || actionMenuFailed) return;
        void import('./RichEditorActionMenu.vue').then(
            (loaded) => {
                if (!unmounted) actionMenu.value = loaded.default;
            },
            // Its buttons stay drawn and disabled; the reason is named once, as a preset's is.
            (error: unknown) => {
                if (unmounted || actionMenuFailed) return;
                actionMenuFailed = true;
                console.error(
                    '`RichEditor` could not load the menu of its toolbar actions with `items`, ' +
                        'and draws their buttons disabled.',
                    error,
                );
            },
        );
    },
    { immediate: true },
);

// Today's six draw on one line; a list or the consumer's buttons may not fit, and the box's
// `overflow-hidden` would cut what does not.
const wraps = computed(() => features !== undefined || actions.value.length > 0);

let unmounted = false;

/**
 * Builds the editor from the kit, the presets' extensions and the consumer's own, and says
 * whether its schema read the value (always, for HTML).
 */
function build(added: readonly AnyExtension[], editable = true): boolean {
    const extensions = [
        ...editorKit(kitOptions, features !== undefined),
        ...added,
        // Read once, as the schema is.
        ...(props.extensions ?? []),
    ];
    // Read here rather than at setup, so a value that arrived in between is the one seeded.
    const value = props.modelValue;
    const readable = !json || readsJson(value as RichEditorJson | null, getSchema(extensions));
    editor.value = new Editor({
        content: seed(value, readable),
        extensions,
        editable: editable && props.readonly !== true,
        editorProps: editorProps(),
        // An editor held read-only is never reported, whatever ran a command on it.
        onUpdate: ({ editor: changed }) => {
            if (changed.isEditable) emit('update:modelValue', written(changed));
        },
        onTransaction: () => {
            transactions.value += 1;
        },
    });
    return readable;
}

onMounted(() => {
    // No preset: today's editor, built at once. A preset: built once its libraries arrive, and
    // not at all if the component is gone by then.
    if (!presets) {
        const readable = build([]);
        if (editor.value !== undefined) holdUnread(editor.value, !readable);
        return;
    }
    void loadRuntime();
});

/** The packages each given preset needs, for the console line a failed load writes. */
function presetPackages(): string[] {
    return [
        ...(mentions === undefined ? [] : ['@tiptap/extension-mention', '@tiptap/suggestion']),
        ...(tables ? ['@tiptap/extension-table'] : []),
        ...(upload === undefined ? [] : ['@tiptap/extension-image']),
        ...(mentions !== undefined || upload !== undefined || fieldTrigger !== undefined
            ? ['@tiptap/pm']
            : []),
        ...(mentions === undefined && fieldTrigger !== undefined ? ['@tiptap/suggestion'] : []),
    ];
}

/** Loads the presets' run time and their libraries, then builds; builds today's editor on failure. */
async function loadRuntime(): Promise<void> {
    let loaded: PresetRuntime;
    let added: AnyExtension[];
    try {
        loaded = await import('./presetRuntime');
        const made =
            upload === undefined
                ? undefined
                : loaded.createUploadController({
                      upload,
                      editor: () => running(),
                      labels: () => labels.value,
                      announce,
                      ...(allowImageSrc === undefined ? {} : { allowImageSrc }),
                  });
        const result = await loaded.loadPresets(
            {
                mentions,
                mentionBridge,
                tables,
                upload: made === undefined ? undefined : { plugin: made.plugin },
                mergeFields:
                    mergeFields === undefined
                        ? undefined
                        : {
                              fields: fieldList,
                              words: fieldWords,
                              announce: announceField,
                              ...(fieldTrigger === undefined || fieldBridge === undefined
                                  ? {}
                                  : { trigger: fieldTrigger, bridge: fieldBridge }),
                          },
            },
            { Extension, Node: EditorNode, InputRule, PasteRule },
        );
        added = result.extensions;
        refreshFields = result.refreshFields;
        if (result.triggerError !== undefined && !unmounted) {
            fieldListOn.value = false;
            console.error(
                "`RichEditor` could not load the merge fields' typed trigger, and is drawn " +
                    'without it; the chips and the Field menu work. Install @tiptap/suggestion, ' +
                    '@tiptap/pm beside the editor.',
                result.triggerError,
            );
            emit('preset-error', result.triggerError);
        }
        if (mergeFields !== undefined) prepare = loaded.prepareMergeFields;
        uploads = made;
    } catch (error) {
        if (unmounted) return;
        // Read-only first, and made editable only over a value the plain schema keeps whole,
        // without an update: the parent is told nothing it did not do.
        presetClass = '';
        build([], false);
        const plain = editor.value;
        const editable =
            plain !== undefined &&
            (json
                ? sameJson(props.modelValue as RichEditorJson | null, plain)
                : roundTrips(props.modelValue as string, plain));
        if (editable && props.readonly !== true) plain.setEditable(true, false);
        locked.value = !editable;
        console.error(
            '`RichEditor` could not load its presets, and is drawn without them' +
                (editable
                    ? '. '
                    : ', read-only, because its value holds what the editor without them would ' +
                      'drop. ') +
                `Install ${presetPackages().join(', ')} beside the editor.`,
            error,
        );
        emit('preset-error', error);
        return;
    }
    if (unmounted) {
        uploads?.destroy();
        return;
    }
    runtime.value = loaded;
    const readable = build(added);
    if (editor.value !== undefined) holdUnread(editor.value, !readable);
}

// Whether the selection sits in code, where no chip goes: the Field menu is disabled there.
const caretInCode = computed(() => {
    void transactions.value;
    const current = editor.value;
    return current !== undefined && selectionInCode(current);
});

const active = computed(() => {
    // Read so the computed is invalidated by a transaction, and by the editor arriving.
    void transactions.value;
    const current = editor.value;
    // Asked only where the schema has a link: a list without `link` has no mark to ask about.
    const canLink =
        current !== undefined &&
        current.schema.marks.link !== undefined &&
        current.can().setMark('link');
    return {
        /** Per built-in button, by its test id: whether its mark or node holds the selection. */
        tools: Object.fromEntries(
            groups
                .flat()
                .map((tool) => [
                    tool.testId,
                    current !== undefined && tool.isActive !== undefined
                        ? tool.isActive(current)
                        : false,
                ]),
        ) as Record<string, boolean>,
        /** Per consumer action, by its key: `[pressed, disabled]`, `pressed` undefined for a button. */
        actions: Object.fromEntries(
            actions.value.map((action) => [
                action.key,
                [
                    isMenuAction(action) || action.isActive === undefined
                        ? undefined
                        : current !== undefined && action.isActive(current),
                    current !== undefined && (action.isDisabled?.(current) ?? false),
                ],
            ]),
        ) as Record<string, [boolean | undefined, boolean]>,
        // False where the mark cannot go at all: a code block, or a selection inside inline code.
        // A link there is refused whatever the target, so the button is not offered.
        canLink,
        // The editor exists but cannot set a link here: the button's accessible description says
        // why (a pointer user sees nothing, a disabled button takes no pointer events). Not while
        // the editor is merely not built yet, and never when the button is enabled.
        linkUnavailable: current !== undefined && !canLink,
    };
});

/**
 * A value from outside — a document loaded, a parent resetting the field after posting —
 * re-seeds the document. `emitUpdate: false`, because the parent already knows what it wrote.
 * `CodeEditor` chose the opposite: its re-seed is a document change like any other and is echoed
 * back out through its update listener. Each is a decision, not an oversight.
 *
 * **The comparison is the whole of the loop guard, and it has three outcomes rather than two.**
 * `update:modelValue` fires on every keystroke, and a `v-model` writes back what it heard:
 *
 * - an **identical** echo stops here, and this comparison is the whole of what stops it. It is
 *   the ordinary case — every keystroke under a plain `v-model` — and it is not harmless to let
 *   through: `setContent` replaces the document even when the new content equals the old, and
 *   ProseMirror then maps the selection to the END of the replacement, so the caret jumps out of
 *   the middle of a word (measured, and `RichEditor.test.ts` holds it). No flag of the kind the
 *   code editor keeps is needed for it: there the value is plain text and the comparison has the
 *   same shape, here the HTML the editor produced is the HTML it is handed back;
 * - a **changed** echo — a parent that trims, sanitises or normalises — wins, deliberately. It
 *   re-seeds the document and moves the caret, which is visible and is the honest outcome: the
 *   alternative is an editor and a model that disagree about what was written. `CodeEditor`
 *   takes that alternative on purpose and suppresses a changed write-back for the length of a
 *   keystroke, so the caret stays where it was; the two files weigh the same trade differently;
 * - a **late** echo loses an edit, and nothing here can tell: a parent that debounces, or round
 *   trips through a store, can write value N back after the editor has reached N+1, and the
 *   re-seed then discards the newer keystroke. A flag would not catch it either — by then the
 *   emit it would have guarded is long over. A consumer whose write-back is asynchronous should
 *   hold the value in the parent and write it back synchronously, or not at all.
 */
watch(
    () => props.modelValue,
    (value) => {
        const current = editor.value;
        if (!current) return;
        if (holds(value, current)) {
            // The document already (an unreadable value's empty stand-in, given `null`): nothing
            // to seed, but a hold ends all the same.
            holdUnread(current, false);
            return;
        }
        const readable = !json || readsJson(value as RichEditorJson | null, current.schema);
        current.commands.setContent(seed(value, readable), { emitUpdate: false });
        holdUnread(current, !readable);
    },
);

// The field list and the chip's words, live: every chip is drawn again, and nothing is emitted.
watch(
    () =>
        JSON.stringify([
            props.mergeFields?.fields ?? [],
            labels.value.mergeFieldName,
            labels.value.mergeFieldUnknown,
        ]),
    () => refreshFields?.(),
);

// Live, so a field that renames its control mid-life is obeyed. The getter is the serialised
// attributes rather than the object: a parent that rebuilds the literal on every render — which
// is what `FormField`'s slot does on every keystroke — would otherwise reconfigure the running
// editor on each one.
watch(
    () =>
        JSON.stringify([
            props.contentAttributes ?? {},
            props.invalid === true,
            placeholderText() ?? null,
        ]),
    () => editor.value?.setOptions({ editorProps: editorProps() }),
);

// Live, both ways, without an update: the parent is told nothing it did not do. A locked editor
// stays locked, and an unreadable value stays held until a readable one arrives.
watch(
    () => props.readonly === true,
    (readonly) => {
        const current = running();
        if (current !== undefined && !locked.value && !unreadable.value) {
            current.setEditable(!readonly, false);
        }
    },
);

/**
 * A held Escape repeats, and the repeats after the one that closed a list (the mention's or the
 * field's) would close a
 * dialog around the editor next: they are cancelled until the key is let go. The list's own
 * Escape is the suggestion plugin's, which cancels it before the dialog hears it.
 */
let escapeHeld = false;
function holdEscape(event: KeyboardEvent): void {
    const host = editor.value?.view.dom.parentElement;
    const listed = mentionBridge !== undefined || fieldBridge !== undefined;
    if (event.key !== 'Escape' || !listed || !(event.target instanceof Node)) return;
    if (host == null || !host.contains(event.target)) return;
    if (anyListOpen()) escapeHeld = true;
    else if (escapeHeld && event.repeat) event.preventDefault();
    else escapeHeld = false;
}
function releaseEscape(event: KeyboardEvent): void {
    if (event.key === 'Escape') escapeHeld = false;
}
if (mentionBridge !== undefined || fieldBridge !== undefined) {
    onMounted(() => {
        window.addEventListener('keydown', holdEscape, { capture: true });
        window.addEventListener('keyup', releaseEscape, { capture: true });
    });
    onBeforeUnmount(() => {
        window.removeEventListener('keydown', holdEscape, { capture: true });
        window.removeEventListener('keyup', releaseEscape, { capture: true });
    });
}

onBeforeUnmount(() => {
    unmounted = true;
    uploads?.destroy();
    editor.value?.destroy();
    editor.value = undefined;
});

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

/** The running editor, or nothing before it is built and once it is destroyed. */
function running(): Editor | undefined {
    const current = editor.value;
    return current === undefined || current.isDestroyed ? undefined : current;
}

/** A built-in button: the link opens its dialog, every other one runs its command. */
function press(tool: ToolbarTool): void {
    if (held.value) return;
    if (tool.run === undefined) {
        linkOpen.value = true;
        return;
    }
    const current = running();
    if (current !== undefined) tool.run(current);
}

/** A consumer's button: `run` with the running editor, and nothing without one. */
function pressAction(action: RichEditorAction | RichEditorMenuAction): void {
    if (held.value || isMenuAction(action)) return;
    const current = running();
    if (current !== undefined) action.run(current);
}

/**
 * Inserts `text` over the selection as plain text — never parsed as HTML — leaves the caret
 * after it and focuses the editor. An empty string does nothing, so it does not delete the
 * selection either; so does a call before the editor is built or after it is destroyed.
 */
function insertText(text: string): void {
    const current = running();
    if (current === undefined || !current.isEditable || text === '') return;
    current.chain().focus().insertContent({ type: 'text', text }).run();
}

/**
 * The link flow, and the one thing about it that is not obvious: the chain runs when the dialog
 * RETURNS, never before it opens. The selection is the editor's own state and survives the
 * focus moving into the dialog, so the words the reader chose are still chosen while they type
 * the URL — and a cancel leaves the document and the selection exactly as they were. A command
 * run on the way out instead would have to put the selection back.
 */
function setLink(url: string): boolean {
    // No `.focus()` in the chain: a refused target leaves the dialog open and the focus in its
    // field. An accepted one closes the dialog, and `returnFocus` below puts the caret back.
    // `run()` is false for two reasons: the link extension refuses the target (a script URL,
    // say), or the selection is where no link can go (a code block, inline code). The second
    // cannot happen from the toolbar, whose button is disabled there; the dialog itself holds
    // no list of schemes of its own.
    return editor.value?.chain().setLink({ href: url }).run() ?? false;
}

/**
 * The dialog has no trigger of its own for reka to hand the focus back to, so without this it
 * would fall to the page. It goes back into the editor, caret and all, which is where the reader
 * was — and `Dialog`'s own event is the place to do it, before reka moves anything.
 */
function returnFocus(event: Event): void {
    event.preventDefault();
    editor.value?.commands.focus();
}

/**
 * Uploads files to the caret, as a paste would: a consumer's own toolbar action with a file input
 * reaches the upload this way from the keyboard. Does nothing without `upload`, before the editor
 * is built and once it is destroyed.
 */
function insertFiles(files: readonly File[]): void {
    if (running()?.isEditable !== true) return;
    uploads?.insertFiles(files);
}

/**
 * Inserts a merge field's chip for `token` over the selection, leaves the caret after it, focuses
 * the editor and announces it, as the menu does; a token the list does not hold is inserted as an
 * unknown chip. Returns whether it inserted the chip. Refuses, and returns `false`, for a token of
 * the wrong shape, without `mergeFields`, before its run time has arrived, while the editor is not
 * editable, while the selection sits in code, and before it is built or once destroyed.
 */
function insertMergeField(token: string): boolean {
    const current = running();
    if (
        mergeFields === undefined ||
        current === undefined ||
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
}

defineExpose({ editor, insertText, insertFiles, insertMergeField });
</script>

<template>
    <div
        data-slot="rich-editor"
        :aria-invalid="props.invalid ? 'true' : undefined"
        :class="
            cn(
                // The box, and the focus recipe for the whole family: what takes focus is the
                // library's own editable area inside it, so the ring is drawn on `focus-within`.
                // The resting edge is `--muted-foreground`, which is CLAUDE.md's rule for an
                // active text field, rather than the approved mockup's `--input`: that edge is a
                // contrast ratio of at most 1.82 over the ground it is drawn on, under the 3:1
                // an indicator needs, where this one is at least 5.49. `docs/design/README.md`
                // records the deviation and carries every figure, in one place. The invalid
                // edge is the control-state recipe's, at full strength, as `Input` draws it.
                'border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background bg-background overflow-hidden rounded-lg border outline-none focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
                props.class,
            )
        "
    >
        <!-- The hairline and the separators stay on `--input`, as the mockup draws them: they
             divide two areas inside one box, which is decoration, while the box's own edge is an
             indicator and is held to 3:1. A toolbar with nothing to hold is not drawn. -->
        <div
            v-if="groups.length > 0 || actions.length > 0 || tablesOn || fieldsMenuOn"
            role="group"
            :aria-label="labels.editorToolbar"
            data-testid="rich-editor-toolbar"
            :class="
                cn(
                    'border-input bg-muted/50 flex items-center gap-0.5 border-b px-1.5 py-1',
                    (wraps || tablesOn || fieldsMenuOn) && 'flex-wrap',
                )
            "
        >
            <template v-for="(group, index) in groups" :key="index">
                <span v-if="index > 0" aria-hidden="true" class="bg-input mx-1 h-4 w-px" />
                <template v-for="tool in group" :key="tool.testId">
                    <!-- The link opens a dialog rather than toggling a mark, so it says so and
                         carries no pressed state; `data-active` there means the caret is inside a
                         link. Removing formatting reads no state and carries neither. -->
                    <Button
                        v-if="tool.run === undefined"
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        :class="TOOL_CLASS"
                        :data-testid="`rich-editor-${tool.testId}`"
                        aria-haspopup="dialog"
                        :data-active="active.tools[tool.testId]"
                        :disabled="held || !active.canLink"
                        :aria-label="tool.label(labels)"
                        :title="active.linkUnavailable ? labels.editorLinkUnavailable : undefined"
                        @click="press(tool)"
                    >
                        <slot :name="tool.slot"><component :is="tool.icon" /></slot>
                    </Button>
                    <Button
                        v-else
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        :class="TOOL_CLASS"
                        :data-testid="`rich-editor-${tool.testId}`"
                        :data-active="
                            tool.isActive === undefined ? undefined : active.tools[tool.testId]
                        "
                        :aria-pressed="tool.toggle ? active.tools[tool.testId] : undefined"
                        :disabled="held || undefined"
                        :aria-label="tool.label(labels)"
                        @click="press(tool)"
                    >
                        <slot v-if="tool.slot !== undefined" :name="tool.slot"
                            ><component :is="tool.icon"
                        /></slot>
                        <component :is="tool.icon" v-else />
                    </Button>
                </template>
            </template>
            <template v-if="tablesOn && runtime">
                <span v-if="groups.length > 0" aria-hidden="true" class="bg-input mx-1 h-4 w-px" />
                <component
                    :is="runtime.RichEditorTableMenu"
                    :editor="props.readonly === true ? undefined : editor"
                    :transactions="transactions"
                    :tool-class="TOOL_CLASS"
                />
            </template>
            <template v-if="fieldsMenuOn && runtime">
                <span
                    v-if="groups.length > 0 || tablesOn"
                    aria-hidden="true"
                    class="bg-input mx-1 h-4 w-px"
                />
                <component
                    :is="runtime.RichEditorFieldMenu"
                    :editor="held ? undefined : editor"
                    :in-code="caretInCode"
                    :fields="fieldList()"
                    :tool-class="TOOL_CLASS"
                    @inserted="(field: MergeField) => announceField(field.token, true)"
                />
            </template>
            <span
                v-if="(groups.length > 0 || tablesOn || fieldsMenuOn) && actions.length > 0"
                aria-hidden="true"
                class="bg-input mx-1 h-4 w-px"
            />
            <template v-for="action in actions" :key="action.key">
                <component
                    :is="actionMenu"
                    v-if="isMenuAction(action) && actionMenu"
                    :action="action"
                    :editor="held ? undefined : editor"
                    :transactions="transactions"
                    :disabled="held || (active.actions[action.key]?.[1] ?? false)"
                    :tool-class="TOOL_CLASS"
                />
                <!-- An action with `items` before its menu has arrived: the same look, disabled. -->
                <Button
                    v-else-if="isMenuAction(action)"
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    :class="TOOL_CLASS"
                    data-testid="rich-editor-action"
                    :data-action="action.key"
                    aria-haspopup="menu"
                    disabled
                    :aria-label="action.label"
                >
                    <component :is="action.icon" />
                </Button>
                <Button
                    v-else
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    :class="TOOL_CLASS"
                    data-testid="rich-editor-action"
                    :data-action="action.key"
                    :data-active="active.actions[action.key]?.[0]"
                    :aria-pressed="active.actions[action.key]?.[0]"
                    :disabled="held || (active.actions[action.key]?.[1] ?? false)"
                    :aria-label="action.label"
                    @click="pressAction(action)"
                >
                    <component :is="action.icon" />
                </Button>
            </template>
        </div>
        <EditorContent data-testid="rich-editor-content" :editor="editor" />
        <component
            :is="runtime.RichEditorMentionList"
            v-if="mentionBridge && runtime"
            :bridge="mentionBridge"
            :announce="announce"
        />
        <component
            :is="runtime.RichEditorMentionList"
            v-if="fieldBridge && fieldListOn && runtime"
            :bridge="fieldBridge"
            :announce="announce"
            glyph="field"
        />
        <div v-if="presets" role="status" aria-live="polite" class="sr-only">
            {{ announcement }}
        </div>
        <RichEditorLinkDialog
            v-model:open="linkOpen"
            :accept="setLink"
            @close-auto-focus="returnFocus"
        />
    </div>
</template>
