import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { __unstable__loadDesignSystem, compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import { loadStylesheet, NO_PREFLIGHT_ENTRY, srcDir, tailwindDir } from './tailwind';

/**
 * `shadow.css` restates, as plain declarations, the initial value of every custom property
 * Tailwind registers with `@property`, because a shadow root ignores a registration made in its
 * own stylesheet. The file is kept by hand and this suite is what holds it to the installed
 * Tailwind: the names and values are read from the fallback block Tailwind itself emits in
 * `@layer properties` when it compiles every class it knows.
 */

/**
 * Classes that register a property no class of `getClassList()` does. The list holds only the
 * named classes Tailwind can enumerate, so a property only an arbitrary value registers is
 * missed without one of these.
 */
const EXTRA_CLASSES = [
    // `--tw-content`: only a `content-[…]` value registers it, and every one of those is arbitrary.
    "before:content-['x']",
];

/**
 * `--tw-…` names Tailwind's own code writes that are not registered properties, each with what
 * it is. The scan reads the names `dist/lib.mjs` writes as double-quoted literals, and a literal
 * name that is neither registered nor here fails the suite, so a new Tailwind version with a new
 * literal name is decided on rather than missed. It does not see a name built in a template
 * literal (`--tw-translate-${axis}`, `--tw-mask-${side}-from-color` and the like): those are
 * covered only by the compile over `getClassList()` and `EXTRA_CLASSES`. A property with such a
 * name that only an arbitrary class registers would be missed by both; in Tailwind 4.3.5 every
 * name those templates build is registered by a listed class.
 */
const NOT_REGISTERED: Record<string, string> = {
    '--tw-sort': 'an internal sort key on a utility, removed before any output',
    '--tw-container-component': 'the value of `--tw-sort` that orders the `container` utility',
    '--tw-mask-linear-stops': 'set by a mask utility on its element, never left unset',
    '--tw-mask-radial-stops': 'set by a mask utility on its element, never left unset',
    '--tw-mask-conic-stops': 'set by a mask utility on its element, never left unset',
};

/** The body of the block that opens at `open` (an index at or before its `{`), braces matched. */
function blockAt(css: string, open: number): { body: string; end: number } {
    const start = css.indexOf('{', open);
    let depth = 0;
    for (let i = start; i < css.length; i++) {
        if (css[i] === '{') depth++;
        if (css[i] === '}' && --depth === 0) return { body: css.slice(start + 1, i), end: i + 1 };
    }
    throw new Error('a block is not closed');
}

/** `name: value` pairs of a declaration list holding custom properties only. */
function declarations(body: string): Map<string, string> {
    const out = new Map<string, string>();
    for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
        out.set(match[1]!, match[2]!.trim());
    }
    return out;
}

let cache: Promise<Map<string, string>> | undefined;

/** Every property the installed Tailwind registers under this package's wiring, with its value. */
function registered(): Promise<Map<string, string>> {
    cache ??= (async () => {
        const options = { base: srcDir, loadStylesheet };
        const system = await __unstable__loadDesignSystem(NO_PREFLIGHT_ENTRY, options);
        const classes = system.getClassList().map(([name]) => name);
        const compiler = await compile(NO_PREFLIGHT_ENTRY, options);
        const css = compiler.build([...classes, ...EXTRA_CLASSES]);
        const at = css.indexOf('@layer properties {');
        expect(at, 'the build has a @layer properties fallback block').toBeGreaterThanOrEqual(0);
        const fallback = declarations(blockAt(css, at).body);
        // The fallback block and the registrations must name the same properties, or the block
        // is not the list it is taken to be.
        const names = [...css.matchAll(/@property\s+(--[\w-]+)/g)].map((match) => match[1]!);
        expect([...fallback.keys()].sort()).toEqual([...new Set(names)].sort());
        return fallback;
    })();
    return cache;
}

const withoutComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');
const shadow = withoutComments(readFileSync(resolve(srcDir, 'shadow.css'), 'utf8'));

/** The top-level statements and blocks of `shadow.css`, in order. */
function topLevel(css: string): { prelude: string; body: string | null }[] {
    const out: { prelude: string; body: string | null }[] = [];
    let i = 0;
    while (i < css.length) {
        const brace = css.indexOf('{', i);
        const semi = css.indexOf(';', i);
        if (brace < 0 && semi < 0) {
            if (css.slice(i).trim()) out.push({ prelude: css.slice(i).trim(), body: null });
            break;
        }
        if (semi >= 0 && (brace < 0 || semi < brace)) {
            out.push({ prelude: css.slice(i, semi).trim(), body: null });
            i = semi + 1;
        } else {
            const { body, end } = blockAt(css, brace);
            out.push({ prelude: css.slice(i, brace).trim(), body });
            i = end;
        }
    }
    return out;
}

const statements = topLevel(shadow);
const layerBody = (name: string): string => {
    const found = statements.filter((s) => s.prelude === `@layer ${name}` && s.body !== null);
    expect(found, `shadow.css has one @layer ${name} block`).toHaveLength(1);
    return found[0]!.body!;
};

/** The one rule inside a layer block: its selectors and its body. */
function onlyRule(body: string): { selectors: string[]; body: string } {
    const rules = topLevel(body);
    expect(rules, 'the layer holds one rule').toHaveLength(1);
    return {
        selectors: rules[0]!.prelude.split(',').map((s) => s.trim()),
        body: rules[0]!.body ?? '',
    };
}

const declared = declarations(onlyRule(layerBody('properties')).body);

const squash = (text: string): string => text.replace(/\s+/g, ' ').trim();

/**
 * The rules of a block, with any `@supports` around them unwrapped, as one list of selectors
 * per rule and one `condition | declaration` line per declaration. Tailwind writes a conditional
 * declaration nested inside its rule and `shadow.css` writes the rule inside the condition, so
 * both shapes give the same lines.
 */
function flatten(
    css: string,
    condition = '',
    selectors: string[] | null = null,
): { rules: string[][]; lines: string[] } {
    const rules: string[][] = [];
    const lines: string[] = [];
    for (const item of topLevel(css)) {
        if (item.body === null) {
            lines.push(`${condition} | ${squash(item.prelude)}`);
            continue;
        }
        const prelude = squash(item.prelude);
        const inner = prelude.startsWith('@supports')
            ? flatten(item.body, prelude, selectors)
            : flatten(
                  item.body,
                  condition,
                  prelude.split(',').map((s) => s.trim()),
              );
        if (!prelude.startsWith('@supports')) rules.push(prelude.split(',').map((s) => s.trim()));
        rules.push(...inner.rules);
        lines.push(...inner.lines);
    }
    return { rules, lines };
}

/** What `base.css`'s `*` rule compiles to under the wiring, as `flatten` lines. */
async function compiledBaseRule(): Promise<string[]> {
    const entry = `${NO_PREFLIGHT_ENTRY}@import './base.css';\n`;
    const css = (await compile(entry, { base: srcDir, loadStylesheet })).build([]);
    const universal: string[] = [];
    for (const match of css.matchAll(/^@layer base \{/gm)) {
        for (const item of topLevel(blockAt(css, match.index).body)) {
            if (item.body !== null && squash(item.prelude) === '*') universal.push(item.body);
        }
    }
    expect(universal, "the compiled base layer holds one '*' rule").toHaveLength(1);
    return flatten(universal[0]!).lines;
}

describe('shadow.css', () => {
    it('reads more than a hundred registered properties, so the cases below are not vacuous', async () => {
        expect((await registered()).size).toBeGreaterThan(100);
    });

    it('declares every registered property', async () => {
        const missing = [...(await registered()).keys()].filter((name) => !declared.has(name));
        expect(missing, 'registered but not declared in shadow.css').toEqual([]);
    });

    it('declares no property that is not registered', async () => {
        const known = await registered();
        const stale = [...declared.keys()].filter((name) => !known.has(name));
        expect(stale, 'declared in shadow.css but not registered').toEqual([]);
    });

    it("declares each property at the fallback block's value", async () => {
        const differing = [...(await registered())]
            .filter(([name, value]) => declared.has(name) && declared.get(name) !== value)
            .map(([name, value]) => `${name}: ${declared.get(name)} (Tailwind writes ${value})`);
        expect(differing).toEqual([]);
    });

    it('accounts for every literal --tw- name in Tailwind as registered or as named here', async () => {
        const known = await registered();
        const lib = readFileSync(resolve(tailwindDir, 'dist/lib.mjs'), 'utf8');
        const names = new Set([...lib.matchAll(/"(--tw-[a-z0-9-]+)"/g)].map((match) => match[1]!));
        expect(names.size, 'Tailwind writes --tw- names').toBeGreaterThan(100);
        const undecided = [...names].filter(
            (name) => !known.has(name) && !(name in NOT_REGISTERED),
        );
        expect(undecided, 'neither registered nor in NOT_REGISTERED').toEqual([]);
        const wrong = Object.keys(NOT_REGISTERED).filter(
            (name) => known.has(name) || !names.has(name),
        );
        expect(wrong, 'in NOT_REGISTERED but registered, or no longer in Tailwind').toEqual([]);
    });

    it('opens with the layer order and puts every declaration in one of its two layers', () => {
        expect(statements[0]).toEqual({
            prelude: '@layer properties, theme, base, components, utilities',
            body: null,
        });
        expect(statements.slice(1).map((s) => s.prelude)).toEqual([
            '@layer properties',
            '@layer base',
        ]);
        expect(statements.slice(1).every((s) => s.body !== null)).toBe(true);
    });

    it('gives the properties to the host and the base rule to the shadow tree only', () => {
        expect(onlyRule(layerBody('properties')).selectors).toContain(':host');
        const { rules } = flatten(layerBody('base'));
        expect(rules.length, 'the base layer holds rules').toBeGreaterThan(0);
        for (const selectors of rules) {
            expect(selectors).toEqual([
                '*',
                '::before',
                '::after',
                '::backdrop',
                '::file-selector-button',
            ]);
        }
    });

    it("restates what base.css's '*' rule compiles to, condition by condition", async () => {
        const restated = flatten(layerBody('base')).lines.sort();
        expect(restated).toEqual((await compiledBaseRule()).sort());
    });

    it('states the layer order for an entry that imports it first and states none itself', async () => {
        // The entry a shadow root's stylesheet is compiled from: no layer statement of its own,
        // so the order in the output is the one `shadow.css` states. Tailwind always opens its
        // output with `@layer properties;`, so the names after that one are what this measures.
        const entry = [
            "@import './shadow.css';",
            "@import 'tailwindcss/theme' layer(theme);",
            "@import 'tailwindcss/utilities' layer(utilities);",
            "@import './wiring.css';",
        ].join('\n');
        const css = (await compile(entry, { base: srcDir, loadStylesheet })).build(['ring-2']);
        const order: string[] = [];
        for (const match of css.matchAll(/^@layer\s+([\w\s,-]+?)\s*[;{]/gm)) {
            for (const name of match[1]!.split(',').map((s) => s.trim())) {
                if (!order.includes(name)) order.push(name);
            }
        }
        expect(order).toEqual(['properties', 'theme', 'base', 'components', 'utilities']);
    });

    it('is an export', () => {
        expect((pkg.exports as Record<string, string>)['./shadow.css']).toBe('./src/shadow.css');
    });
});
