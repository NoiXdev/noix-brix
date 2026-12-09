/**
 * The rich editor's feature model, shared by the Vue and the React family. It is framework-free
 * and imports nothing of the editor library: it says which of the kit's extensions a feature
 * list keeps and which toolbar buttons it draws, and each package maps a token to its glyph, its
 * label and its command.
 *
 * WHAT A LIST IS. Given, it is an allowlist over the schema and the toolbar together: a mark or a
 * node it does not name is not in the schema, so its button is not drawn, its shortcut does
 * nothing and pasted or seeded HTML that carries it is parsed without it. The schema's spine
 * (the document, paragraphs, text, hard breaks, undo history, the drop and gap cursors and the
 * trailing node) is never named and never switched off. Not given, it is today's editor: the
 * kit's whole schema and the six buttons in three groups.
 */

/** One feature of the rich editor's schema or toolbar. */
export type RichEditorFeature =
    | 'bold'
    | 'italic'
    | 'underline'
    | 'strike'
    | 'code'
    | 'heading1'
    | 'heading2'
    | 'heading3'
    | 'heading4'
    | 'heading5'
    | 'heading6'
    | 'bulletList'
    | 'orderedList'
    | 'blockquote'
    | 'codeBlock'
    | 'horizontalRule'
    | 'link'
    | 'clearFormatting';

/** What the editor builds from a feature list. */
export interface RichEditorKitOptions {
    /** Per kit extension name: `false`, or its options (`heading: { levels: [2, 3] }`). */
    kit: Record<string, false | Record<string, unknown>>;
    /** Whether the configured link extension is added. */
    link: boolean;
}

const HEADINGS = [
    'heading1',
    'heading2',
    'heading3',
    'heading4',
    'heading5',
    'heading6',
] as const satisfies readonly RichEditorFeature[];

/**
 * The toolbar's groups, in order. `horizontalRule` is schema only and in none of them: no
 * button inserts a rule.
 */
const TOOLBAR_GROUPS: readonly (readonly RichEditorFeature[])[] = [
    ['bold', 'italic', 'underline', 'strike', 'code'],
    HEADINGS,
    ['bulletList', 'orderedList', 'blockquote', 'codeBlock'],
    ['link'],
    ['clearFormatting'],
];

/** Today's toolbar, drawn when no list is given. */
const DEFAULT_TOOLBAR: readonly (readonly RichEditorFeature[])[] = [
    ['bold', 'italic', 'underline'],
    ['bulletList', 'orderedList'],
    ['link'],
];

/** The kit's optional extensions that are named one to one by a feature token. */
const ONE_TO_ONE = [
    'bold',
    'italic',
    'underline',
    'strike',
    'code',
    'bulletList',
    'orderedList',
    'blockquote',
    'codeBlock',
    'horizontalRule',
] as const satisfies readonly RichEditorFeature[];

/** The list as a set of the tokens it names that this model knows: repeats and unknowns go. */
function known(features: readonly RichEditorFeature[]): Set<RichEditorFeature> {
    const all = new Set<RichEditorFeature>(TOOLBAR_GROUPS.flat());
    all.add('horizontalRule');
    return new Set(features.filter((token) => all.has(token)));
}

/**
 * The options the rich editor hands the kit, and whether it adds its configured link. Not given:
 * the whole kit with its bundled link off and the configured link on, which is today's editor.
 * Given: every optional kit extension the list does not name is `false`; the list item and its
 * keymap stay while either list is named; headings keep exactly the levels named, and are off
 * with none; the configured link is added only when `link` is named. An unknown token is ignored
 * and a repeated one counts once. A value that is not a list (untyped data) counts as not given.
 */
export function richEditorKitOptions(
    features?: readonly RichEditorFeature[],
): RichEditorKitOptions {
    if (!Array.isArray(features)) return { kit: { link: false }, link: true };
    const named = known(features);
    const kit: Record<string, false | Record<string, unknown>> = { link: false };
    for (const token of ONE_TO_ONE) {
        if (!named.has(token)) kit[token] = false;
    }
    if (!named.has('bulletList') && !named.has('orderedList')) {
        kit.listItem = false;
        kit.listKeymap = false;
    }
    const levels = HEADINGS.flatMap((token, index) => (named.has(token) ? [index + 1] : []));
    kit.heading = levels.length === 0 ? false : { levels };
    return { kit, link: named.has('link') };
}

/**
 * The toolbar a feature list draws, as groups of tokens: a separator stands between two groups,
 * and a group the list leaves empty is not drawn. Not given: today's three groups. The order is
 * fixed, whatever order the list has; an unknown token is ignored, a repeated one counts once and
 * `horizontalRule` never draws a button. A value that is not a list counts as not given.
 */
export function richEditorToolbar(features?: readonly RichEditorFeature[]): RichEditorFeature[][] {
    if (!Array.isArray(features)) return DEFAULT_TOOLBAR.map((group) => [...group]);
    const named = known(features);
    return TOOLBAR_GROUPS.map((group) => group.filter((token) => named.has(token))).filter(
        (group) => group.length > 0,
    );
}
