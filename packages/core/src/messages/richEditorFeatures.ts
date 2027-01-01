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
 *
 * WHAT A PRESERVE LIST IS. Beside a feature list, a second list of the same tokens that the
 * schema keeps and nothing authors: a stored value's headings, quotes, struck or code text are
 * read, drawn and written back unchanged, with no button, no keyboard shortcut, no typed rule
 * and no paste rule to add more, and a link kept only this way is neither made from a typed URL
 * nor from a pasted one. What the schema reads it still reads, so copying, pasting and dragging
 * content that already carries it keep it, and the list keymap works inside a stored list.
 * Without a feature list it adds nothing, because the whole kit is there already.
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
    /**
     * What a preserve list keeps beside the feature list, for reading only: the kit extensions,
     * the heading levels and whether the link are in the schema with nothing that authors them
     * (no shortcut, no typed or paste rule, no autolink). Present only when a preserve list was
     * taken, so a call without one returns what it did before.
     */
    preserved?: { kit: string[]; headingLevels: number[]; link: boolean };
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
 *
 * `preserve` names what the schema keeps beside `features` and the toolbar does not draw
 * (`richEditorToolbar` reads `features` alone): the kit is built from the two lists together,
 * heading levels and the link included, and `preserved` says what the preserve list alone
 * brought in, which the editor keeps for reading only. It changes nothing without a feature
 * list, and a value that is not a list counts as none.
 */
export function richEditorKitOptions(
    features?: readonly RichEditorFeature[],
    preserve?: readonly RichEditorFeature[],
): RichEditorKitOptions {
    if (!Array.isArray(features)) return { kit: { link: false }, link: true };
    const given = known(features);
    const named = known(Array.isArray(preserve) ? [...features, ...preserve] : features);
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
    const options: RichEditorKitOptions = { kit, link: named.has('link') };
    if (!Array.isArray(preserve)) return options;
    const only = (token: RichEditorFeature) => named.has(token) && !given.has(token);
    options.preserved = {
        kit: ONE_TO_ONE.filter(only),
        headingLevels: HEADINGS.flatMap((token, index) => (only(token) ? [index + 1] : [])),
        link: only('link'),
    };
    return options;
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
