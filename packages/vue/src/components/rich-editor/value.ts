import type { Editor, JSONContent } from '@tiptap/vue-3';

/**
 * The document as the editor library's own JSON (its `JSONContent`): a node with a `type`, and
 * `attrs`, `content`, `marks` and `text` where it has them. The form `format="json"` binds.
 */
export type RichEditorJson = JSONContent;

/** The two forms the editor binds its document in: HTML (the default) or the library's JSON. */
export type RichEditorFormat = 'html' | 'json';

/**
 * What the editor is given in a format: HTML text, or a JSON document. In JSON, `null` is the
 * empty document, so a parent that clears the field after posting can say so.
 */
export type RichEditorValue<F extends RichEditorFormat> = F extends 'json'
    ? RichEditorJson | null
    : string;

/** What the editor reports in a format: HTML text, or the JSON document `getJSON()` writes. */
export type RichEditorEmitted<F extends RichEditorFormat> = F extends 'json'
    ? RichEditorJson
    : string;

/**
 * What the comparison reads of an editor, so that the library's own editor class and this
 * framework's subclass of it are both accepted.
 */
export type JsonEditor = Pick<Editor, 'schema' | 'state' | 'getJSON' | 'getHTML'>;

/** What `isBlank` reads of a document. */
export interface BlankDoc {
    childCount: number;
    firstChild: { isTextblock: boolean; content: { size: number } } | null;
}

/**
 * Whether a document is one empty text block: the state the placeholder is drawn in, and the one
 * the HTML form reports as `''`. A heading or a code block is followed by the paragraph the
 * editor keeps at the end (`trailingParagraph`), so an emptied one is two blocks, and not this.
 */
export function isBlank(doc: BlankDoc): boolean {
    return (
        doc.childCount === 1 &&
        doc.firstChild !== null &&
        doc.firstChild.isTextblock &&
        doc.firstChild.content.size === 0
    );
}

/**
 * The document as HTML, as the editor reports it: `''` while it is one empty text block, so that
 * an editor typed in and cleared says what an untouched empty one says, and the library's own
 * HTML otherwise.
 */
export function htmlOf(editor: Pick<Editor, 'state' | 'getHTML'>): string {
    return isBlank(editor.state.doc) ? '' : editor.getHTML();
}

/**
 * Whether an HTML value is the document already: the HTML the editor reports, or the library's
 * own HTML of it (`'<p></p>'` for an empty paragraph), so that neither echo re-seeds it.
 */
export function sameHtml(value: string, editor: Pick<Editor, 'state' | 'getHTML'>): boolean {
    return value === htmlOf(editor) || value === editor.getHTML();
}

/**
 * Whether a schema reads a JSON value: every node and mark in it is one the schema holds. It is
 * a read, not a validation: an attribute the schema does not define is dropped as it is read, and
 * whether a node's content is allowed where it stands is not checked. `null` and `undefined` (the
 * empty document) are always read.
 */
export function readsJson(
    value: RichEditorJson | null | undefined,
    schema: Editor['schema'],
): boolean {
    if (value === null || value === undefined) return true;
    try {
        schema.nodeFromJSON(value);
        return true;
    } catch {
        return false;
    }
}

/**
 * Whether a JSON value is the editor's document, compared as a structure and never as text: the
 * value is read through the editor's schema (which fills each attribute it leaves out with its
 * default, and drops one it does not define) and compared node by node, so key order and an
 * omitted default do not count. `null` is the empty document the schema makes, one empty
 * paragraph, so two blank paragraphs or an empty list are not it. A value the schema cannot read
 * (a node or a mark it does not hold) is not the document.
 */
export function sameJson(value: RichEditorJson | null | undefined, editor: JsonEditor): boolean {
    if (value === null || value === undefined) {
        const empty = editor.schema.topNodeType.createAndFill();
        return empty !== null && editor.state.doc.eq(empty);
    }
    try {
        return editor.schema.nodeFromJSON(value).eq(editor.state.doc);
    } catch {
        return false;
    }
}
