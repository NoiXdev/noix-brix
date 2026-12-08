import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { afterEach, describe, expect, it } from 'vitest';
import { SYNTAX_GROUPS, SYNTAX_ROLES, syntaxHighlighting } from './syntaxTheme';

/**
 * The style the editor paints with is a GENERATED STYLESHEET, so this suite reads the rules the
 * library produced rather than the spec handed to it. That is the one measurement that can tell
 * a role string going in verbatim from one the library parsed, normalised or dropped — and the
 * whole design of this family rests on the first of those.
 *
 * The sheet is mounted by the view's constructor, so a view is built to get at it. What the sheet
 * CANNOT say is what a browser then paints: jsdom does not substitute `var()` anywhere. The
 * painted colours are read on the playground's page.
 */

const views: EditorView[] = [];

/** Every colour rule in the document, in sheet order. */
function colourRules(): string[] {
    const rules: string[] = [];
    for (const sheet of [...document.styleSheets]) {
        for (const rule of [...sheet.cssRules]) {
            if (rule.cssText.includes('color: var(')) rules.push(rule.cssText);
        }
    }
    return rules;
}

/** Build a view, which is what mounts the style's generated sheet into the document. */
function mountStyle(roles?: Parameters<typeof syntaxHighlighting>[0]): void {
    views.push(
        new EditorView({
            state: EditorState.create({ doc: 'x', extensions: [syntaxHighlighting(roles)] }),
            parent: document.body,
        }),
    );
}

/**
 * The declarations naming a role under `prefix`, in sheet order and without their generated class
 * names.
 *
 * Reading by prefix rather than by what one call added, because the sheets ACCUMULATE: the library
 * mounts a style module into the document and never takes it out, so destroying a view leaves its
 * rules behind, and a later mount can have them re-inserted ahead of the earlier ones. Both were
 * measured — slicing by index returned the previous case's eight — so each case below mounts a
 * palette no other case uses, and reads its own by name.
 */
function declarationsFor(prefix: string): string[] {
    return colourRules()
        .filter((rule) => rule.includes(`var(${prefix}`))
        .map((rule) => rule.replace(/^[^{]*\{\s*/, '').replace(/\s*\}$/, ''));
}

afterEach(() => views.splice(0).forEach((view) => view.destroy()));

describe('syntaxHighlighting', () => {
    // Every declaration is read, which is also what pins the italic: it is on the comment's rule
    // and the other seven carry nothing but their colour.
    it('writes each role into the generated sheet verbatim, never a resolved colour', () => {
        mountStyle();

        expect(declarationsFor('--syntax-')).toEqual([
            'color: var(--syntax-tag);',
            'color: var(--syntax-attribute);',
            'color: var(--syntax-string);',
            'color: var(--syntax-keyword);',
            'color: var(--syntax-number);',
            'color: var(--syntax-comment); font-style: italic;',
            'color: var(--syntax-meta);',
            'color: var(--syntax-invalid);',
        ]);
    });

    it('paints with the role names it is given, so a consumer can bring its own palette', () => {
        const own = [
            '--ink-1',
            '--ink-2',
            '--ink-3',
            '--ink-4',
            '--ink-5',
            '--ink-6',
            '--ink-7',
            '--ink-8',
        ] as const;

        mountStyle(own);

        expect(declarationsFor('--ink-')).toEqual([
            'color: var(--ink-1);',
            'color: var(--ink-2);',
            'color: var(--ink-3);',
            'color: var(--ink-4);',
            'color: var(--ink-5);',
            'color: var(--ink-6); font-style: italic;',
            'color: var(--ink-7);',
            'color: var(--ink-8);',
        ]);
    });

    // A short list would paint one group `var(undefined)` — a mark that silently looks like plain
    // code. The tuple type says so for a TypeScript caller; this is for one whose toolchain does
    // not, and the message names the two counts rather than failing somewhere later.
    it('refuses a list that is not one name per group', () => {
        expect(() => syntaxHighlighting(['--a', '--b'] as never)).toThrow(/8 role names/);
    });
});

// Checked by the typecheck gate and not by the test run: an `@ts-expect-error` that stops
// matching — because the names went back to `string` — is itself a compile error.
describe('SyntaxRoleNames', () => {
    it('does not accept a colour where a custom-property name belongs', () => {
        const take = (): unknown =>
            // @ts-expect-error — a colour is not a `--name`, and `var(#fff)` paints nothing
            syntaxHighlighting(['#fff', '#eee', '#ddd', '#ccc', '#bbb', '#aaa', '#999', '#888']);

        expect(take).toBeTypeOf('function');
    });
});

describe('SYNTAX_GROUPS', () => {
    it('covers every tag the eight groups are for, each exactly once', () => {
        const covered = SYNTAX_GROUPS.flatMap((group) =>
            group.tags.map((tag) => [tag, group.role] as const),
        );

        expect(new Map(covered)).toEqual(
            new Map([
                [tags.tagName, '--syntax-tag'],
                [tags.angleBracket, '--syntax-tag'],
                [tags.attributeName, '--syntax-attribute'],
                [tags.attributeValue, '--syntax-string'],
                [tags.string, '--syntax-string'],
                [tags.propertyName, '--syntax-keyword'],
                [tags.keyword, '--syntax-keyword'],
                [tags.number, '--syntax-number'],
                [tags.atom, '--syntax-number'],
                [tags.unit, '--syntax-number'],
                [tags.comment, '--syntax-comment'],
                [tags.meta, '--syntax-meta'],
                [tags.processingInstruction, '--syntax-meta'],
                [tags.invalid, '--syntax-invalid'],
            ]),
        );
        // A tag in two groups would make the map above smaller than the list it came from, and
        // whichever group lost would be silently unpainted.
        expect(covered.length).toBe(14);
    });

    it('names no role outside SYNTAX_ROLES, and leaves none of them unused', () => {
        const named = SYNTAX_GROUPS.map((group) => group.role);

        expect(named.filter((role) => !SYNTAX_ROLES.includes(role))).toEqual([]);
        expect(named).toEqual([...SYNTAX_ROLES]);
    });
});

/*
 * `SYNTAX_ROLES` is a hand-written copy of the contract's syntax roles, which live in another
 * package, and the contract is read from disk because the tokens package does not export it. The
 * check runs BOTH ways on purpose: a token the contract declares that this list omits would be a
 * role no editor ever paints, and a name in this list that no theme is held to declare would
 * resolve to nothing and leave the mark in the colour it inherited — a mark that silently looks
 * like plain code.
 *
 * `contract.json`'s `roles` is what `pnpm theme:check` holds every theme to, in both modes, which
 * is the chain that makes "declared by every theme" true: this suite checks the name is in the
 * contract, and that gate checks every theme binds it.
 */
describe('against the token contract', () => {
    const contract = JSON.parse(
        readFileSync(
            resolve(
                dirname(fileURLToPath(import.meta.url)),
                '../../../../tokens/src/contract.json',
            ),
            'utf8',
        ),
    ) as { roles: { token: string }[]; syntax: { tokens: string[]; against: string } };
    const declared = contract.roles
        .map((role) => role.token)
        .filter((token) => token.startsWith('--syntax-'));

    it('finds the syntax roles it is meant to compare', () => {
        expect(declared.length).toBeGreaterThan(0);
        expect(contract.syntax.tokens.length).toBeGreaterThan(0);
    });

    it('lists no role the contract does not declare', () => {
        expect(SYNTAX_ROLES.filter((role) => !declared.includes(role))).toEqual([]);
        expect(SYNTAX_ROLES.filter((role) => !contract.syntax.tokens.includes(role))).toEqual([]);
    });

    it('omits no role the contract declares, and keeps its order', () => {
        expect(declared.filter((role) => !SYNTAX_ROLES.includes(role as never))).toEqual([]);
        expect([...SYNTAX_ROLES]).toEqual(contract.syntax.tokens);
    });

    // The surface and the ink are roles too, and the chrome names them, so the same gate has to
    // reach them: the component would otherwise paint `var(--code-surface)` against a contract
    // that had renamed it. The third chrome role, `--code-selection`, is not asserted here: it is
    // held by the contract's `indicators` entry and by the exact-contract test of the fixture.
    it('declares the surface and the ink the chrome paints with', () => {
        const roles = contract.roles.map((role) => role.token);

        expect(roles).toContain('--code-surface');
        expect(roles).toContain('--code-foreground');
        expect(contract.syntax.against).toBe('--code-surface');
    });
});
