/** A document node, as far as a comment reads one: the editor library's JSON, by its shape. */
export interface BodyNode {
    type?: string;
    text?: string;
    content?: readonly BodyNode[];
}

/** What the editor's schema says of a node, by its name; nothing for one it does not have. */
export type NodeKinds = Readonly<Record<string, { isAtom: boolean } | undefined>>;

/**
 * The editor's own nodes that show a reader nothing while they hold nothing. `hardBreak` and
 * `horizontalRule` never hold anything: an HTML body of a line break or a rule is blank too.
 */
const EMPTY_KINDS = new Set([
    'doc',
    'paragraph',
    'heading',
    'blockquote',
    'codeBlock',
    'bulletList',
    'orderedList',
    'listItem',
    'table',
    'tableRow',
    'tableHeader',
    'tableCell',
    'hardBreak',
    'horizontalRule',
]);

/** Everything that occupies no visible width, as `isBlankBody` reads it. */
const BLANK_CHARS = /[\s\p{Cf}]/gu;

/**
 * Whether a JSON body holds nothing a reader would see: `isBlankBody`'s question, asked of a
 * document. Text that is not only space is something, and so is a node that holds nothing because
 * it is the thing itself: a picture, a mention, a merge field, or a node of the consumer's own.
 * `kinds` tells an atom of theirs from an empty box of theirs; without it (before the editor is
 * built) such a node counts as something, so that nothing a person put in is refused.
 */
export function isBlankDocument(node: BodyNode | null | undefined, kinds?: NodeKinds): boolean {
    if (node === null || node === undefined) return true;
    if (node.type === 'text') return (node.text ?? '').replace(BLANK_CHARS, '') === '';
    if (node.content !== undefined && node.content.length > 0) {
        return node.content.every((child) => isBlankDocument(child, kinds));
    }
    const type = node.type ?? '';
    return EMPTY_KINDS.has(type) || kinds?.[type]?.isAtom === false;
}

/** The text a JSON body holds, every node's joined: what its `limit` counts. */
export function documentText(node: BodyNode | null | undefined): string {
    if (node === null || node === undefined) return '';
    return (node.text ?? '') + (node.content ?? []).map(documentText).join('');
}

/**
 * Whether two bodies say the same: one string, or two documents of one structure, whatever the
 * order of their keys. A parent that builds an equal document anew on every render has not
 * changed the draft.
 */
export function sameBody(one: unknown, other: unknown): boolean {
    if (Object.is(one, other)) return true;
    if (typeof one !== 'object' || typeof other !== 'object' || one === null || other === null) {
        return false;
    }
    if (Array.isArray(one) !== Array.isArray(other)) return false;
    const [a, b] = [one as Record<string, unknown>, other as Record<string, unknown>];
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) =>
        sameBody(a[key], b[key]),
    );
}
