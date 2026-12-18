import {
    createMergeFieldElement,
    isMergeFieldToken,
    MERGE_FIELD_PATTERN,
    type MergeField,
    type MergeFieldWords,
    formatMergeField,
    wrapMergeFields,
} from '@noix-dev/brix-core';
import type { AnyExtension } from '@tiptap/vue-3';
import type { createMentionBridge, RichEditorMentionItem } from './presets';

/**
 * The merge-field preset at run time, private to the family and reached only through
 * `presetRuntime.ts`, which the editor loads by `import()` when `mergeFields` is given.
 *
 * **THE VALUE IS TEXT.** A field is an inline atom in the document and `{{token}}` in the HTML: the
 * node writes a plain string, never an element, so `getHTML()` holds no `data-type` and a server's
 * allowlist needs nothing new. Reading it back is the other half: every value the editor is seeded
 * with goes through `prepareMergeFields`, which turns each `{{token}}` outside code into the
 * element the node parses, and a paste goes through the paste rule.
 *
 * **NOTHING HERE NEEDS AN OPTIONAL PEER.** The node, its input rule and its paste rule are built
 * from the editor library the family always needs, handed in by the editor (`library`), so a
 * preset that cannot load its typed trigger keeps all of this (decision 6 of the approved page).
 */

/** What the editor hands in: the field list and the chip's words, read when they are drawn. */
export interface MergeFieldInputs {
    /** The fields, read live; tokens of the wrong shape are already left out. */
    fields: () => readonly MergeField[];
    /** The chip's hidden names. */
    words: () => MergeFieldWords;
    /** Says that a field was inserted by typing its closing braces; `known` is whether the list holds it. */
    announce: (token: string, known: boolean) => void;
    /** The characters that open the list under the caret; none for no typed trigger. */
    trigger?: string;
    /** The list's bridge, with the trigger. */
    bridge?: ReturnType<typeof createMentionBridge>;
}

/** The suggestion plugin's factory, as far as the trigger calls it. */
export type SuggestionFactory = (options: Record<string, unknown>) => unknown;

/** The editor library's parts this file builds from, handed in by the editor. */
export interface MergeFieldLibrary {
    Node: { create: (config: Record<string, unknown>) => AnyExtension };
    InputRule: new (config: {
        find: RegExp;
        handler: (props: RuleProps) => void | null;
    }) => unknown;
    PasteRule: new (config: {
        find: RegExp;
        handler: (props: RuleProps) => void | null;
    }) => unknown;
}

/** A ProseMirror node, as far as this file reads it. */
interface PmNode {
    type: unknown;
    attrs: Record<string, unknown>;
}

/** What a rule's handler is given, as far as this file reads it. */
interface RuleProps {
    state: {
        tr: {
            replaceWith(from: number, to: number, node: unknown): unknown;
        };
        doc: {
            resolve(position: number): {
                parent: { type: { spec: { code?: boolean } } };
                marks(): readonly { type: { spec: { code?: boolean } } }[];
            };
        };
    };
    range: { from: number; to: number };
    match: RegExpMatchArray;
}

/** The node type, as far as the rules read it. */
interface NodeType {
    create(attributes: Record<string, unknown>): unknown;
}

/** The running editor, as far as the keys below read and move it. */
interface KeyEditor {
    isEditable: boolean;
    state: {
        selection: {
            empty: boolean;
            $from: {
                pos: number;
                textOffset: number;
                nodeBefore: { type: { name: string }; nodeSize: number } | null;
                nodeAfter: { type: { name: string }; nodeSize: number } | null;
            };
        };
    };
    commands: {
        setTextSelection(position: number): boolean;
        deleteRange(range: { from: number; to: number }): boolean;
    };
    view: { dom: HTMLElement };
}

/**
 * Whether the editor reads right to left. The computed `direction` decides; the nearest `dir`
 * attribute is read only when that is empty (jsdom).
 */
function readsRtl(element: HTMLElement): boolean {
    const computed = element.ownerDocument.defaultView?.getComputedStyle(element).direction ?? '';
    const dir = computed === '' ? element.closest('[dir]')?.getAttribute('dir') : computed;
    return dir === 'rtl';
}

/** The chip beside an empty selection, in `direction`, with where it starts; none when there is none. */
function chipBeside(
    editor: KeyEditor,
    direction: -1 | 1,
): { from: number; to: number } | undefined {
    const { selection } = editor.state;
    if (!selection.empty || !editor.isEditable) return undefined;
    const { $from } = selection;
    if ($from.textOffset !== 0) return undefined;
    const node = direction < 0 ? $from.nodeBefore : $from.nodeAfter;
    if (node?.type.name !== 'mergeField') return undefined;
    return direction < 0
        ? { from: $from.pos - node.nodeSize, to: $from.pos }
        : { from: $from.pos, to: $from.pos + node.nodeSize };
}

/** A serializer, as far as `writeAsText` reads and wraps it. */
interface Serializer {
    serializeNodeInner(node: PmNode, options: { document?: Document }): globalThis.Node;
}

/** A schema's cache, where the library keeps the serializer it builds once. */
interface SchemaCache {
    cached: Record<string, unknown>;
}

/**
 * Makes the schema's serializer write a merge field as the text `{{token}}`. A node's DOM spec
 * cannot be a text node (the library reads a string there as a tag name), so the serializer the
 * library caches on the schema, which `getHTML()` and a copy both use, is wrapped as it is stored:
 * a merge field becomes a text node, every other node goes through unchanged, and the marks
 * around a field are still drawn round it. `serializeNodeInner` is the library's internal
 * method; this family's suites pin the value and a copy, so a release that renames it fails them.
 */
function writeAsText(schema: SchemaCache): void {
    const wrap = (value: unknown): unknown => {
        const serializer = value as Serializer | undefined;
        if (serializer === undefined || serializer === null) return value;
        const inner = serializer.serializeNodeInner.bind(serializer);
        serializer.serializeNodeInner = (node, options) =>
            (node.type as { name?: string }).name === 'mergeField'
                ? (options.document ?? document).createTextNode(
                      formatMergeField(String(node.attrs.token ?? '')),
                  )
                : inner(node, options);
        return serializer;
    };
    let held = wrap(schema.cached.domSerializer);
    Object.defineProperty(schema.cached, 'domSerializer', {
        configurable: true,
        enumerable: true,
        get: () => held,
        set: (value: unknown) => {
            held = wrap(value);
        },
    });
}

/** A token at the end of the typed text, as the closing brace is typed. */
const TYPED = new RegExp(`${MERGE_FIELD_PATTERN.source}$`);

/**
 * Whether a token that starts at `from` is in a code block or under inline code, where it stays
 * text. Read one position in, so the marks are the token's own text's.
 */
function inCode(doc: RuleProps['state']['doc'], from: number): boolean {
    const resolved = doc.resolve(from + 1);
    return (
        resolved.parent.type.spec.code === true ||
        resolved.marks().some((mark) => mark.type.spec.code === true)
    );
}

/** The element the node parses a stored token from: no class, no text. */
function bareChip(document: Document, token: string): HTMLSpanElement {
    const chip = document.createElement('span');
    chip.setAttribute('data-type', 'merge-field');
    chip.setAttribute('data-token', token);
    return chip;
}

/**
 * Turns every `{{token}}` of an HTML value, outside code, into the element the node parses, so a
 * stored or re-seeded value is drawn with chips. The editor compares the raw value, never this,
 * with its own HTML.
 */
export function prepareMergeFields(html: string): string {
    if (!html.includes('{{') || typeof document === 'undefined') return html;
    const template = document.createElement('template');
    template.innerHTML = html;
    return wrapMergeFields(template.content, (token) => bareChip(document, token)) === 0
        ? html
        : template.innerHTML;
}

/**
 * The merge field node with its view, its input rule and its paste rule. `refresh` draws every
 * chip on screen again from the current list and words.
 */
export function mergeFieldNode(
    library: MergeFieldLibrary,
    inputs: MergeFieldInputs,
): { extension: AnyExtension; refresh(): void } {
    /** Every chip on screen, with the token it draws. */
    const views = new Map<HTMLElement, string>();

    const known = (token: string) => inputs.fields().some((field) => field.token === token);

    /** Draws `dom` as the chip of `token`, in place. */
    function draw(dom: HTMLElement, token: string): void {
        const next = createMergeFieldElement(
            dom.ownerDocument,
            token,
            inputs.fields(),
            inputs.words(),
        );
        // Only the chip's own `data-*` attributes are replaced: what the library writes on a
        // selected chip (its `ProseMirror-selectednode` class, `draggable`) has to outlive a
        // refresh, or its ring goes.
        for (const name of dom.getAttributeNames()) {
            if (name.startsWith('data-') && !next.hasAttribute(name)) dom.removeAttribute(name);
        }
        for (const name of next.getAttributeNames()) {
            dom.setAttribute(name, next.getAttribute(name) ?? '');
        }
        dom.setAttribute('contenteditable', 'false');
        dom.replaceChildren(...next.childNodes);
        views.set(dom, token);
    }

    const extension = library.Node.create({
        name: 'mergeField',
        group: 'inline',
        inline: true,
        atom: true,
        selectable: true,
        draggable: false,
        addAttributes() {
            return {
                token: {
                    default: null,
                    parseHTML: (element: HTMLElement) => element.getAttribute('data-token'),
                    // Written by `renderHTML` below as text; never an attribute of an element.
                    renderHTML: () => ({}),
                },
            };
        },
        parseHTML() {
            return [
                {
                    tag: 'span[data-type="merge-field"][data-token]',
                    // Ahead of the kit's marks, which could otherwise read the span first.
                    priority: 100,
                    getAttrs: (element: HTMLElement) =>
                        isMergeFieldToken(element.getAttribute('data-token') ?? '') ? null : false,
                },
            ];
        },
        // The serializer writes `{{token}}` (`writeAsText`); this element, which the node parses
        // back, is only a fallback for a serializer built some other way.
        renderHTML({ node }: { node: PmNode }) {
            return [
                'span',
                { 'data-type': 'merge-field', 'data-token': String(node.attrs.token ?? '') },
            ];
        },
        onBeforeCreate(this: { editor: { schema: SchemaCache } }) {
            writeAsText(this.editor.schema);
        },
        renderText({ node }: { node: PmNode }) {
            return formatMergeField(String(node.attrs.token ?? ''));
        },
        addNodeView() {
            return ({ node }: { node: PmNode }) => {
                const dom = document.createElement('span');
                draw(dom, String(node.attrs.token ?? ''));
                return {
                    dom,
                    update(next: PmNode) {
                        if (next.type !== node.type) return false;
                        const token = String(next.attrs.token ?? '');
                        if (views.get(dom) !== token) draw(dom, token);
                        return true;
                    },
                    destroy() {
                        views.delete(dom);
                    },
                };
            };
        },
        // One press steps over a chip and one press removes it whole, as a character would; the
        // library would select it first. Shift with an arrow is left to the library.
        addKeyboardShortcuts(this: { editor: KeyEditor }) {
            const editor = this.editor;
            const step = (direction: -1 | 1) => {
                const chip = chipBeside(editor, direction);
                return chip !== undefined
                    ? editor.commands.setTextSelection(direction < 0 ? chip.from : chip.to)
                    : false;
            };
            const remove = (direction: -1 | 1) => {
                const chip = chipBeside(editor, direction);
                return chip !== undefined ? editor.commands.deleteRange(chip) : false;
            };
            // An arrow steps over the chip on its own side of the screen: under a right-to-left
            // reading direction ArrowLeft moves forward in the document.
            const visual = (side: -1 | 1) =>
                step(readsRtl(editor.view.dom) ? (-side as -1 | 1) : side);
            return {
                ArrowLeft: () => visual(-1),
                ArrowRight: () => visual(1),
                Backspace: () => remove(-1),
                Delete: () => remove(1),
            };
        },
        addInputRules(this: { type: NodeType }) {
            const type = this.type;
            return [
                new library.InputRule({
                    find: TYPED,
                    handler: ({ state, range, match }) => {
                        const token = match[1] ?? '';
                        // The library skips code itself; asked again here, whatever it does.
                        if (inCode(state.doc, range.from)) return null;
                        state.tr.replaceWith(range.from, range.to, type.create({ token }));
                        inputs.announce(token, known(token));
                    },
                }),
            ];
        },
        addPasteRules(this: { type: NodeType }) {
            const type = this.type;
            return [
                new library.PasteRule({
                    find: new RegExp(MERGE_FIELD_PATTERN.source, 'g'),
                    handler: ({ state, range, match }) => {
                        if (inCode(state.doc, range.from)) return;
                        state.tr.replaceWith(
                            range.from,
                            range.to,
                            type.create({ token: match[1] ?? '' }),
                        );
                    },
                }),
            ];
        },
    });

    return {
        extension,
        refresh() {
            for (const [dom, token] of views) draw(dom, token);
        },
    };
}

/** What a suggestion hands its `command` and its `allow`, as far as the trigger reads it. */
interface TriggerProps {
    editor: {
        isEditable: boolean;
        chain(): {
            focus(): {
                insertContentAt(
                    range: { from: number; to: number },
                    content: unknown,
                ): { run(): boolean };
            };
        };
    };
    state: RuleProps['state'];
    range: { from: number; to: number };
    props: { id: string; label: string };
}

/**
 * The typed trigger: while `trigger` and a query are typed outside code, the list under the
 * caret offers the fields whose label or token holds the query, ignoring case, in the list's
 * order. Choosing one replaces the trigger and the query with its chip and says so. It opens
 * after any character, not only after a space (`allowedPrefixes: null`), so `(frame {{` opens it.
 */
export function mergeFieldTrigger(
    library: { Extension: { create: (config: Record<string, unknown>) => AnyExtension } },
    Suggestion: SuggestionFactory,
    pluginKey: unknown,
    inputs: MergeFieldInputs & { trigger: string; bridge: ReturnType<typeof createMentionBridge> },
    options: { decorationClass: string; middleware: readonly unknown[] },
): AnyExtension {
    const { fields, announce, trigger, bridge } = inputs;
    return library.Extension.create({
        name: 'brixMergeFieldTrigger',
        addProseMirrorPlugins(this: { editor: unknown }) {
            return [
                Suggestion({
                    editor: this.editor,
                    char: trigger,
                    pluginKey,
                    allowedPrefixes: null,
                    decorationClass: options.decorationClass,
                    items: ({ query }: { query: string }): RichEditorMentionItem[] => {
                        const wanted = query.toLowerCase();
                        return fields()
                            .filter(
                                (field) =>
                                    field.label.toLowerCase().includes(wanted) ||
                                    field.token.toLowerCase().includes(wanted),
                            )
                            .map((field) => ({
                                id: field.token,
                                label: field.label,
                                secondary: formatMergeField(field.token),
                            }));
                    },
                    command: ({ editor, range, props }: TriggerProps) => {
                        editor
                            .chain()
                            .focus()
                            .insertContentAt(range, {
                                type: 'mergeField',
                                attrs: { token: props.id },
                            })
                            .run();
                        announce(
                            props.id,
                            fields().some((field) => field.token === props.id),
                        );
                    },
                    allow: ({ editor, state, range }: TriggerProps) =>
                        editor.isEditable && !inCode(state.doc, range.from),
                    render: bridge.renderer,
                    floatingUi: { middleware: [...options.middleware] },
                }),
            ];
        },
    });
}
