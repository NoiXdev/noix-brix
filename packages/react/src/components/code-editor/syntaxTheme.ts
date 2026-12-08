import type { Extension } from '@codemirror/state';
import type { Tag } from '@lezer/highlight';
import { HighlightStyle, syntaxHighlighting as highlightWith } from '@codemirror/language';
import { tags } from '@lezer/highlight';

/**
 * The eight syntax roles, in the order the token contract declares them. The contract gates
 * exactly these — 4.5:1 against `--code-surface` and 0.08 ΔEok apart under four simulated
 * visions — so a ninth group of marks has no role to default to.
 *
 * They leave through the family's door so an application that renders an editor can colour a
 * legend, a diff or a token chip to match it without retyping the eight names one package out.
 *
 * **That is a narrower claim than `SERIES_ROLES` makes, and the difference is the door, not this
 * module.** `SERIES_ROLES` reaches nothing but a workspace package, so a consumer can read the
 * five names with no charting library installed. Anything imported from `@noix-dev/brix-react/code-editor`
 * arrives through an entry point that also exports `syntaxHighlighting`, which reaches
 * `@codemirror/language` — so the names come with the editor's optional peers whatever module
 * they are declared in, and moving them to a library-free file of their own would not change it.
 * A consumer who wants them without an editor has no door here, and inventing one would be new
 * public API that ADR 0014 reserves for a family carrying an optional peer.
 */
export const SYNTAX_ROLES = [
    '--syntax-tag',
    '--syntax-attribute',
    '--syntax-string',
    '--syntax-keyword',
    '--syntax-number',
    '--syntax-comment',
    '--syntax-meta',
    '--syntax-invalid',
] as const;

/**
 * Eight role names, one per entry of `SYNTAX_ROLES` and in that order. Each is a custom-property
 * name, so a bare colour written where a name belongs is a compile error and not `var(#fff)`.
 */
export type SyntaxRoleNames = readonly [
    tag: `--${string}`,
    attribute: `--${string}`,
    string: `--${string}`,
    keyword: `--${string}`,
    number: `--${string}`,
    comment: `--${string}`,
    meta: `--${string}`,
    invalid: `--${string}`,
];

export interface SyntaxGroup {
    /** The Lezer tags a grammar hands over for this group of marks. */
    readonly tags: readonly Tag[];
    /** Which entry of `SYNTAX_ROLES` paints them. */
    readonly role: (typeof SYNTAX_ROLES)[number];
    /** Set only where the group carries a second cue beside its colour. */
    readonly fontStyle?: 'italic';
}

/**
 * The eight groups of marks, each with the tags a grammar reports for it. A group's position is
 * its position in `SYNTAX_ROLES`, which is what lets a caller hand over its own eight names.
 *
 * A tag carries its children with it: `tags.keyword` also paints a grammar's
 * `definitionKeyword` or `controlKeyword`, because those are defined with it as their parent.
 */
export const SYNTAX_GROUPS: readonly SyntaxGroup[] = [
    { role: '--syntax-tag', tags: [tags.tagName, tags.angleBracket] },
    { role: '--syntax-attribute', tags: [tags.attributeName] },
    { role: '--syntax-string', tags: [tags.attributeValue, tags.string] },
    { role: '--syntax-keyword', tags: [tags.propertyName, tags.keyword] },
    { role: '--syntax-number', tags: [tags.number, tags.atom, tags.unit] },
    // The one group that recedes: it is held to the lowest contrast band of the eight, and the
    // italic is the second cue that keeps it tellable from the colours around it.
    { role: '--syntax-comment', tags: [tags.comment], fontStyle: 'italic' },
    { role: '--syntax-meta', tags: [tags.meta, tags.processingInstruction] },
    { role: '--syntax-invalid', tags: [tags.invalid] },
];

/**
 * The highlight style the editor paints with: one rule per group, each colour handed over as the
 * string `var(--syntax-…)` rather than as a value.
 *
 * That is the whole reason this family needs no colour maths and no subscription. The library
 * GENERATES A STYLESHEET from these rules, so the custom property goes into it verbatim and the
 * cascade resolves it on the rendered token — a theme change, a mode change or an accent change
 * repaints the editor with nothing told about it. A chart's canvas cannot take a colour from CSS
 * and so has to read each role and convert it (`chart/chartColor.ts`); this is the opposite case,
 * and copying that machinery here would be machinery for a problem this family does not have.
 *
 * `roles` names the eight custom properties, in `SYNTAX_ROLES` order, so an application with a
 * palette of its own can paint with its own names.
 */
export function syntaxHighlighting(roles: SyntaxRoleNames = SYNTAX_ROLES): Extension {
    if (roles.length !== SYNTAX_GROUPS.length) {
        // The tuple type says this already; the check is for a caller whose toolchain does not.
        // A short list would paint one group `var(undefined)`, which is a token that silently
        // looks like plain code rather than an error anybody sees.
        throw new Error(
            `the syntax theme takes ${SYNTAX_GROUPS.length} role names, one per group, ` +
                `and was given ${roles.length}`,
        );
    }
    const style = HighlightStyle.define(
        SYNTAX_GROUPS.map((group, index) => ({
            tag: group.tags,
            color: `var(${roles[index]})`,
            ...(group.fontStyle === undefined ? {} : { fontStyle: group.fontStyle }),
        })),
    );
    return highlightWith(style);
}
