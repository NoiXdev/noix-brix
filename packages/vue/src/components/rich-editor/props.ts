// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { RichEditorAction, RichEditorMenuAction } from './action';
import type { RichEditorMentions, RichEditorMergeFields, RichEditorUpload } from './presets';
import type { RichEditorFormat, RichEditorValue } from './value';
import type { RichEditorFeature } from '@noix-dev/brix-core';
import type { AnyExtension } from '@tiptap/vue-3';
import type { HTMLAttributes } from 'vue';

export interface RichEditorProps<F extends RichEditorFormat = 'html'> {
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
     * the editor is built. They are outside the `features` allowlist, as the exposed `editor`
     * is: an extension can add back a node the list left out, and the running editor can do
     * anything. `features` bounds the kit, not what a consumer adds to it. To replace one of the kit's (a code block with highlighting, a link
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
}
