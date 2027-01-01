import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Every TypeScript module under `dir`, paths package-relative. Suites are in the walk for the
 * import rule, which holds for them too, and out of it for the rules that read what a
 * component draws (see `componentFiles`).
 */
function sourceFiles(dir: string): string[] {
    const found: string[] = [];
    for (const entry of readdirSync(resolve(root, dir), { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) found.push(...sourceFiles(path));
        else if (/\.tsx?$/.test(entry.name)) found.push(path);
    }
    return found;
}

const read = (file: string): string => readFileSync(resolve(root, file), 'utf8');

const manifest = JSON.parse(read('package.json')) as {
    exports: Record<string, string>;
    files: string[];
};

/**
 * Every raw `var()` in `source` that names an optional role without its fallback, whole, as
 * written. An optional role is one a theme may leave unbound, so a raw value has to say what to
 * draw then, and what it says is the fallback the contract names: `var(--info, var(--primary))`.
 * Whitespace and `_` are dropped before comparing, so the spellings a Tailwind arbitrary value
 * needs (`var(--info,var(--primary))`, `var(--info,_var(--primary))`) count as written. A utility
 * needs no such care, because its alias carries the fallback.
 */
function bareOptionalRoles(source: string, fallbacks: Map<string, string>): string[] {
    const found: string[] = [];
    for (const match of source.matchAll(/var\(\s*(--[\w-]+)(?![\w-])/g)) {
        const fallback = fallbacks.get(match[1]!);
        if (fallback === undefined) continue;
        // The whole `var(...)`, its parentheses matched, or the rest of the source if unclosed.
        let depth = 0;
        let end = source.length;
        for (let i = match.index; i < source.length; i++) {
            if (source[i] === '(') depth++;
            if (source[i] === ')' && --depth === 0) {
                end = i + 1;
                break;
            }
        }
        const written = source.slice(match.index, end);
        if (written.replace(/[\s_]/g, '') !== `var(${match[1]},var(${fallback}))`) {
            found.push(written);
        }
    }
    return found;
}

/**
 * Every string literal in `source`, of each quote kind matched on its own, whose class tokens name
 * a solid `--destructive` fill (`bg-destructive` or its faded `bg-destructive/50`, under any
 * variant) beside the page's own ground as an ink (`text-background`, `fill-background` or
 * `stroke-background`, with or without an opacity, under any variant). Each token is trimmed of the
 * punctuation a literal puts round it: split at a comma or a semicolon as at a space, and stripped
 * of a brace, a bracket or a parenthesis at either end. That ink has a name of its own,
 * `--destructive-foreground` (stage 22, D-3 A), so a string that still names `--background` on the
 * fill would stay behind when a theme binds it. A fill and an ink in two literals apart are not
 * caught: `cn('bg-destructive', 'text-background')`.
 */
function solidDestructiveOnBackground(source: string): string[] {
    const literals = [/'[^'\n]*'/g, /"[^"\n]*"/g, /`[^`]*`/g].flatMap(
        (kind) => source.match(kind) ?? [],
    );
    return literals.filter((literal) => {
        const tokens = literal
            .slice(1, -1)
            .split(/[\s,;]+/)
            .map((token) => token.replace(/^[{}()[\]]+|[{}()[\]]+$/g, ''));
        const fill = tokens.some((token) => /^(?:[\w-]+:)*bg-destructive(?:\/50)?$/.test(token));
        const ink = tokens.some((token) =>
            /^(?:[\w-]+:)*(?:text|fill|stroke)-background(?:\/\d+)?$/.test(token),
        );
        return fill && ink;
    });
}

/**
 * Every hex colour `source` writes in a place a colour is drawn from, as the text that leads to
 * it: anywhere inside an arbitrary value (`bg-[#…]`, `bg-[color-mix(in_oklab,#…_8%,white)]`), an
 * SVG `fill` or `stroke` however it is bound (`fill="#…"`, `:fill="'#…'"`, `fill={'#…'}`), a
 * `style` value as a string or an object (`style="color:#…"`, `style={{ color: '#…' }}`,
 * `:style="{ color: '#…' }"`), and a colour property of an object (`color: '#…'`). A reference to
 * an id is not a colour, so a hex-looking id after `url(` is skipped, and an `href="#…"` never
 * matches, because nothing here reads `href`.
 */
function rawHexColours(source: string): string[] {
    const hex = String.raw`(?<!url\(\s*)#[0-9a-f]{3,8}(?![0-9a-z])`;
    const shapes = [
        String.raw`\[[^\]\s]*${hex}`,
        String.raw`\b(?:fill|stroke)\s*[=:]\s*[{"'\`\s]*${hex}`,
        String.raw`\bstyle\s*[=:]\s*(?:"[^"]*|'[^']*|\{[^}]*)${hex}`,
        String.raw`\b(?:color|background(?:-?color)?|backgroundColor|border(?:-?color)?|borderColor|outline(?:-?color)?)\s*:\s*["'\`]?\s*${hex}`,
    ];
    return shapes.flatMap((shape) =>
        [...source.matchAll(new RegExp(shape, 'gi'))].map((match) => match[0]),
    );
}

describe('portability', () => {
    const files = sourceFiles('src');

    // This walks every `.ts` and `.tsx` under `src`, this suite included. The walk is held to
    // a helper and a component that exist; a renamed folder or a bad glob would otherwise make
    // every loop below pass over an empty list.
    it('finds the sources it is meant to be checking', () => {
        expect(files.filter((file) => file.endsWith('labels.tsx')).length).toBe(1);
        expect(files).toContain('src/components/button/Button.tsx');
    });

    // An `@/*` alias is a promise only the defining application's bundler keeps, so a package
    // carrying one cannot be installed from anywhere else. Internal imports are relative.
    it('has no absolute internal imports left', () => {
        for (const file of files) {
            expect(read(file), file).not.toMatch(/from '@\//);
        }
    });

    // A raw CSS value names the role token (`var(--primary)`), never Tailwind's
    // `--color-primary` alias, which is an implementation detail of `@theme inline`.
    it('writes raw CSS values against the role tokens, not the inlined colour names', () => {
        for (const file of files) {
            expect(read(file), file).not.toMatch(/var\(\s*--color-/);
        }
    });

    // A ref is an ordinary prop in React 19, and the peer range is 19.
    it('uses no forwardRef', () => {
        for (const file of files.filter((file) => file !== 'src/portability.test.ts')) {
            expect(read(file), file).not.toMatch(/\bforwardRef\b/);
        }
    });

    // The walk below reads what the shipped components draw; the suites' own prose would be
    // scanned as markup otherwise. The role rule is also run over a fixture below, so the rule
    // itself is known to fire.
    const componentFiles = files.filter(
        (file) => file.startsWith('src/components/') && !/\.test\.tsx?$/.test(file),
    );

    it('finds the components it is meant to be checking', () => {
        expect(componentFiles).toContain('src/components/badge/Badge.tsx');
    });

    // ADR 0036: a component colours through roles, and the QR code's ink and plate are the one
    // exception, because a scanner needs dark on light whatever the theme or mode. So no component
    // outside `qr-code/` writes a hex colour as an arbitrary class value (`bg-[#…]`) or as an SVG
    // `fill` or `stroke`, and `qr-code/` writes exactly its two. The code editor's lint glyph is
    // taken out by name, once: it is a mask image, whose `#000` is read as alpha, never seen.
    // The matcher above is only as wide as the shapes it is known to catch, so it is run over
    // each shape here, and over the ones that are not a colour and must pass.
    it('catches a raw hex colour in every shape a component could draw it in', () => {
        const caught = [
            'bg-[#123456]',
            'bg-[color-mix(in_oklab,#123456_8%,white)]',
            'shadow-[0_0_0_1px_#abc]',
            'fill="#000"',
            `:fill="'#000'"`,
            `fill={'#000'}`,
            'stroke={"#000"}',
            'stroke={`#000`}',
            'style="color:#123"',
            `style={{ color: '#123' }}`,
            `:style="{ color: '#123' }"`,
            `const look = { backgroundColor: '#123456' };`,
        ];
        for (const sample of caught) expect(rawHexColours(sample), sample).not.toEqual([]);
        const passed = [
            'href="#top"',
            'href="#abc"',
            'mask-[url(#abc)]',
            'fill="url(#abc)"',
            'bg-[var(--primary)]',
            'fill="currentColor"',
            `style={{ width: '12px' }}`,
        ];
        for (const sample of passed) expect(rawHexColours(sample), sample).toEqual([]);
    });

    it('writes a hex colour only in the QR code, and there exactly its two', () => {
        const MASK = 'stroke="#000"';
        let masks = 0;
        const fixed = new Set<string>();
        for (const file of componentFiles) {
            let source = read(file);
            if (file.endsWith('code-editor/diagnostics.ts')) {
                masks = source.split(MASK).length - 1;
                source = source.replaceAll(MASK, '');
            }
            if (file.includes('/qr-code/')) {
                for (const match of source.matchAll(/#[0-9a-f]{3,8}(?![0-9a-z])/gi))
                    fixed.add(match[0]);
                continue;
            }
            expect(rawHexColours(source), file).toEqual([]);
        }
        expect(masks).toBe(1);
        expect([...fixed].sort()).toEqual(['#0E1117', '#FFFFFF']);
    });

    const contract = JSON.parse(
        readFileSync(resolve(root, '../tokens/src/contract.json'), 'utf8'),
    ) as {
        roles: { token: string }[];
        optionalRoles: { token: string; fallback: string }[];
    };
    // The optional roles are named like any role; a raw value of one carries its fallback, which
    // the cases below hold.
    const roles = new Set([...contract.roles, ...contract.optionalRoles].map((role) => role.token));
    const fallbacks = new Map(
        contract.optionalRoles.map((role) => [role.token, role.fallback] as const),
    );
    // Derived by the token wiring rather than bound by a theme, so not contract roles.
    const DERIVED = new Set(['--radius-sm', '--radius-md', '--radius-lg', '--radius-xl']);

    // The headless library writes these custom properties on its own elements at runtime
    // (`--radix-popover-content-available-height`); they are not roles a theme binds. A copied
    // class reads them through a `--reka-…` alias the part sets (ADR 0023). Exempt by the
    // prefix and nothing wider: `--radix-` followed by at least one name character.
    const LIBRARY = /^--radix-[\w-]+$/;

    /** Every role-shaped name `source` uses that the contract does not define. */
    /** Every role-shaped name `source` uses. */
    const namedRoles = (source: string): string[] => {
        const named = new Set<string>();
        for (const match of source.matchAll(/var\((--[\w-]+)\)/g)) named.add(match[1]!);
        const utility =
            /(?:bg|text|border|ring|from|via|to|shadow|outline|decoration|divide|accent|caret|fill|stroke)-(brand(?:-[a-z]+)*|primary(?:-[a-z-]+)*|info(?:-[a-z-]+)*|sequential(?:-[a-z-]+)*)\b/g;
        for (const match of source.matchAll(utility)) named.add(`--${match[1]}`);
        return [...named];
    };

    const unknownRoles = (source: string): string[] =>
        namedRoles(source).filter(
            (token) => !DERIVED.has(token) && !LIBRARY.test(token) && !roles.has(token),
        );

    // A utility naming a role that does not exist compiles to nothing, and no test says a
    // word. Every role a component names must be in `contract.json`, which is read across the
    // package boundary by path: a workspace-only coupling, deliberate.
    it('knows the contract it reads', () => {
        expect(roles.has('--primary')).toBe(true);
        expect(unknownRoles('class="bg-primary text-brand-nonsense"')).toEqual([
            '--brand-nonsense',
        ]);
        expect(
            unknownRoles(
                'a:var(--radix-popover-content-available-height) b:var(--radix) c:var(--radix-) d:var(--radixx-foo) e:var(--brand-nonsense)',
            ),
        ).toEqual(['--radix', '--radix-', '--radixx-foo', '--brand-nonsense']);
    });

    it('names only roles the token contract defines', () => {
        // A walk over no file, or one that sees no role name, passes this vacuously.
        expect(componentFiles.length).toBeGreaterThan(0);
        let seen = 0;
        for (const file of componentFiles) {
            const source = read(file);
            seen += namedRoles(source).length;
            expect(unknownRoles(source), file).toEqual([]);
        }
        expect(seen).toBeGreaterThan(0);
    });

    // A role without a `--color-…` alias in the wiring has no short utility: `bg-code-surface`
    // compiles to nothing, and only `bg-(--code-surface)` draws it (issue #360).
    it('writes a role the wiring gives no alias in the long form', () => {
        const wiring = readFileSync(resolve(__dirname, '../../tokens/src/wiring.css'), 'utf8');
        const unwired = [...roles].filter((role) => !wiring.includes(`--color-${role.slice(2)}:`));
        expect(unwired).toContain('--code-surface');
        expect(unwired).not.toContain('--primary');
        const short = new RegExp(
            `(?:bg|text|border|ring|from|via|to|outline|decoration|divide|caret|fill|stroke)-(?:${unwired.map((role) => role.slice(2)).join('|')})(?![\\w-])`,
            'g',
        );
        expect('[&_pre]:bg-code-surface bg-(--code-surface)'.match(short)).toEqual([
            'bg-code-surface',
        ]);
        for (const file of componentFiles) expect(read(file).match(short), file).toBeNull();
    });

    it('knows the optional roles and the fallback each takes', () => {
        expect(unknownRoles('class="bg-info/10 text-info-on-wash text-info-foreground"')).toEqual(
            [],
        );
        expect(unknownRoles('class="bg-info/10 text-info-onwash"')).toEqual(['--info-onwash']);
        expect(unknownRoles('class="fill-sequential bg-sequential-step"')).toEqual([
            '--sequential-step',
        ]);
        expect(
            bareOptionalRoles(
                'a:var(--info, var(--primary)) b:var(--info-on-wash, var(--primary-on-wash)) ' +
                    'f:bg-[var(--info,var(--primary))] g:bg-[var(--info,_var(--primary))] ' +
                    'h:var( --info-foreground ,  var( --primary-foreground ) ) ' +
                    'i:var(--destructive-foreground, var(--background)) ' +
                    'k:[fill:color-mix(in_srgb,var(--sequential,var(--primary))_30%,var(--card))]',
                fallbacks,
            ),
        ).toEqual([]);
        expect(
            bareOptionalRoles(
                'a:var(--info) b:var(--info-foreground) c:var(--info-on-wash, #000) ' +
                    'd:var(--info, var(--primary-on-wash)) e:var(--information) ' +
                    'j:var(--destructive-foreground) l:var(--sequential)',
                fallbacks,
            ),
        ).toEqual([
            'var(--info)',
            'var(--info-foreground)',
            'var(--info-on-wash, #000)',
            'var(--info, var(--primary-on-wash))',
            'var(--destructive-foreground)',
            'var(--sequential)',
        ]);
    });

    it('writes a raw value of an optional role with its fallback', () => {
        for (const file of componentFiles) {
            expect(bareOptionalRoles(read(file), fallbacks), file).toEqual([]);
        }
    });

    it("names the solid destructive fill's ink by its role, never --background", () => {
        const caught: [string, string[]][] = [
            ["a = 'bg-destructive text-background'", ["'bg-destructive text-background'"]],
            [
                "b = 'bg-destructive/50 text-background/50'",
                ["'bg-destructive/50 text-background/50'"],
            ],
            [
                "c = 'bg-destructive/10 hover:bg-destructive hover:text-background'",
                ["'bg-destructive/10 hover:bg-destructive hover:text-background'"],
            ],
            [
                "d = 'bg-destructive stroke-background/80'",
                ["'bg-destructive stroke-background/80'"],
            ],
            ["e = 'bg-destructive fill-background'", ["'bg-destructive fill-background'"]],
            // An apostrophe inside a double-quoted literal does not split it.
            [
                'f = "it\'s bg-destructive text-background"',
                ['"it\'s bg-destructive text-background"'],
            ],
            // Punctuation round a token is trimmed.
            [
                'g = `${x},bg-destructive,(text-background);`',
                ['`${x},bg-destructive,(text-background);`'],
            ],
            ["h = 'bg-destructive text-destructive-foreground'", []],
            ["i = 'bg-foreground text-background'", []],
            ["j = 'fill-destructive fill-background'", []],
            ["k = cn('bg-destructive', 'text-background')", []],
        ];
        for (const [source, found] of caught) {
            expect(solidDestructiveOnBackground(source), source).toEqual(found);
        }
        for (const file of componentFiles) {
            expect(solidDestructiveOnBackground(read(file)), file).toEqual([]);
        }
    });
});

describe('Tailwind source declaration', () => {
    // Tailwind v4 scans the tree of the application it runs in and stops there, so the package
    // declares its own sources, relative to its own stylesheet. See the Vue stylesheet for the
    // full explanation, which is not repeated here.
    it('declares the component tree relative to the stylesheet itself', () => {
        expect(read('src/styles.css')).toMatch(/@source '\.\/components';/);
    });

    it('points the declaration at a directory that is really there', () => {
        expect(existsSync(resolve(root, 'src/components'))).toBe(true);
    });

    it('keeps the suites out of a consumer scan, for both suite extensions', () => {
        const css = read('src/styles.css');
        expect(css).toMatch(/@source not '\.\/components\/\*\*\/\*\.test\.ts';/);
        expect(css).toMatch(/@source not '\.\/components\/\*\*\/\*\.test\.tsx';/);
    });

    it('exports the stylesheet, so a consumer can import it at all', () => {
        expect(manifest.exports['./styles.css']).toBe('./src/styles.css');
    });

    it('leaves both suite extensions out of the tarball', () => {
        expect(manifest.files).toEqual(
            expect.arrayContaining(['src', '!src/**/*.test.ts', '!src/**/*.test.tsx']),
        );
    });

    // `src/test/` holds what the suites share (the DOM shims the primitives need under jsdom),
    // which is test support and not part of the package.
    it('leaves the suites’ shared support out of the tarball', () => {
        expect(manifest.files).toContain('!src/test/**');
    });
});
