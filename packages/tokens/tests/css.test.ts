import { describe, expect, it } from 'vitest';
import { declaredBy, declaredIn, normalise, rawDeclarations, splitTopLevel } from '../src/css';

/**
 * The reader in css.ts is the whole of the evidence behind the contract and the frozen
 * values: if it says a token is bound when it is not, or hands a value back unresolved,
 * every test built on it passes while the stylesheet is wrong. The themes added later
 * have no frozen fixture and rest on this gate alone, so its refusals are tested here.
 */
describe('normalise', () => {
    it('drops comments and collapses whitespace', () => {
        expect(normalise('a {\n  /* note\n     over lines */\n  b: 1;\n}')).toBe('a { b: 1; }');
    });
});

describe('splitTopLevel', () => {
    it('splits on commas outside brackets and keeps the ones inside', () => {
        expect(splitTopLevel("a[x='1'], :is(b, c) d, e")).toEqual(["a[x='1']", ':is(b, c) d', 'e']);
    });
});

describe('at-rule nesting', () => {
    const css = `
        [data-theme='x'] { --background: #fff; }
        @media (min-width: 640px) {
            [data-theme='x'] { --foreground: #000; }
        }
    `;

    it('sees a token the selector binds unconditionally', () => {
        expect(declaredIn(css, "[data-theme='x']", '--background')).toBe(true);
    });

    /**
     * The failure this exists for: a role declared only inside a media query is unbound
     * at every other width, so a theme that looks complete is not. The reader records the
     * at-rules a block sits in rather than flattening them away, and a conditional
     * declaration does not count as bound.
     */
    it('does not count a token bound only inside a media query', () => {
        expect(declaredIn(css, "[data-theme='x']", '--foreground')).toBe(false);
        expect(rawDeclarations(css, "[data-theme='x']")).toEqual({ '--background': '#fff' });
        expect(declaredBy(css, "[data-theme='x']")).toEqual({ '--background': '#fff' });
    });

    it('reads an at-rule that holds declarations of its own', () => {
        expect(
            rawDeclarations(
                '@theme inline { --color-background: var(--background); }',
                '@theme inline',
            ),
        ).toEqual({ '--color-background': 'var(--background)' });
    });
});

describe('selector spellings', () => {
    const wanted = "[data-brix-theme='x']";

    it('reads the attribute with either quote or none', () => {
        for (const spelling of [
            "[data-brix-theme='x']",
            '[data-brix-theme="x"]',
            '[data-brix-theme=x]',
            "[ data-brix-theme = 'x' ]",
        ]) {
            expect(rawDeclarations(`${spelling} { --a: 1; }`, wanted), spelling).toEqual({
                '--a': '1',
            });
        }
    });

    it('reads the compound with the class in front as the one with it behind', () => {
        const css = ".dark[data-brix-theme='x'] { --a: 1; }";
        expect(rawDeclarations(css, "[data-brix-theme='x'].dark")).toEqual({ '--a': '1' });
        expect(
            rawDeclarations("[data-brix-theme='x'].dark { --a: 1; }", ".dark[data-brix-theme='x']"),
        ).toEqual({ '--a': '1' });
        // A descendant is not a compound.
        expect(rawDeclarations(css, ".dark [data-brix-theme='x']")).toEqual({});
    });

    it('treats @layer as unconditional and every other at-rule as conditional', () => {
        const layered = `@layer base { ${wanted} { --a: 1; } }`;
        expect(rawDeclarations(layered, wanted)).toEqual({ '--a': '1' });
        expect(rawDeclarations(`@layer a { @layer b { ${wanted} { --a: 1; } } }`, wanted)).toEqual({
            '--a': '1',
        });
        for (const rule of [
            '@media (min-width: 1px)',
            '@supports (color: red)',
            '@container (min-width: 1px)',
        ]) {
            expect(rawDeclarations(`${rule} { ${wanted} { --a: 1; } }`, wanted), rule).toEqual({});
        }
        // A layer inside a condition is still conditional.
        expect(
            rawDeclarations(`@media print { @layer a { ${wanted} { --a: 1; } } }`, wanted),
        ).toEqual({});
    });
});

describe('resolving references', () => {
    it('follows a chain of references to a literal', () => {
        const css =
            "[data-theme='x'] { --brand: #0d4f4f; --primary: var(--brand); --ring: var(--primary); }";
        expect(declaredBy(css, "[data-theme='x']")['--ring']).toBe('#0d4f4f');
    });

    it('resolves a reference the rule does not rebind against what it inherits', () => {
        const css = "[data-accent='a'] { --ink: var(--muted-foreground); }";
        expect(declaredBy(css, "[data-accent='a']", { '--muted-foreground': '#737373' })).toEqual({
            '--ink': '#737373',
        });
    });

    it('refuses a reference nothing declares, naming the token', () => {
        const css = "[data-theme='x'] { --primary: var(--brand); }";
        expect(() => declaredBy(css, "[data-theme='x']")).toThrow(/--brand is referenced/);
    });

    it('refuses a circular reference, naming the cycle', () => {
        const css = "[data-theme='x'] { --a: var(--b); --b: var(--a); }";
        expect(() => declaredBy(css, "[data-theme='x']")).toThrow(/circular reference/);
    });

    /**
     * The failure this exists for: `var(--x, fallback)` has two possible values and which
     * one wins is not decidable from the text, so passing it through would put raw CSS
     * into a value comparison and freeze a guess.
     */
    it('refuses a two-argument var(), naming the token it guards', () => {
        const css = "[data-theme='x'] { --primary: var(--brand, #0d4f4f); }";
        expect(() => declaredBy(css, "[data-theme='x']")).toThrow(
            /--primary resolves through var\(--brand, …\) with a fallback/,
        );
    });

    it('refuses a fallback even when the guarded token is declared', () => {
        const css = "[data-theme='x'] { --brand: #0d4f4f; --primary: var(--brand, #fff); }";
        expect(() => declaredBy(css, "[data-theme='x']")).toThrow(/with a fallback/);
    });
});
