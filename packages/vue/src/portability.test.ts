import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Every TypeScript module and single-file component under `dir`, paths package-relative. */
function sourceFiles(dir: string): string[] {
    const found: string[] = [];
    for (const entry of readdirSync(resolve(root, dir), { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) found.push(...sourceFiles(path));
        else if (/\.(ts|vue)$/.test(entry.name)) found.push(path);
    }
    return found;
}

const read = (file: string): string => readFileSync(resolve(root, file), 'utf8');

const manifest = JSON.parse(read('package.json')) as { exports: Record<string, string> };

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

    // Without this, a walk that found nothing — a renamed folder, a typo in the glob —
    // would make every loop below pass over an empty list. The count is of components,
    // not of files: this very file is a `.ts` under `src` and would satisfy a bare
    // "found something".
    it('finds the components it is meant to be checking', () => {
        expect(files.filter((file) => file.endsWith('.vue')).length).toBeGreaterThan(0);
    });

    // The one test that protects the whole reason this package exists. An `@/*` alias is
    // a promise only the defining application's bundler keeps, so a package carrying one
    // cannot be installed from anywhere else — it resolves in the repository that owns
    // the alias and nowhere else. Internal imports are relative, always.
    it('has no absolute internal imports left', () => {
        for (const file of files) {
            expect(read(file), file).not.toMatch(/from '@\//);
        }
    });

    // A raw CSS value in a component names the role token (`var(--primary)`), never
    // Tailwind's `--color-primary` alias. Both resolve today — the alias is emitted as
    // soon as anything references it, measured — so this is not a correctness rule but a
    // dependency rule: `inline` is documented as *not* emitting the alias, that
    // behaviour has already moved inside Tailwind 4.x, and a value leaning on it would
    // break on an upgrade with no error to say why. The role token is also what every
    // theme file writes, so the two read alike. Only utility names use the shorthand
    // (`bg-primary`, `text-brand-alt-dark`).
    it('writes raw CSS values against the role tokens, not the inlined colour names', () => {
        for (const file of files) {
            expect(read(file), file).not.toMatch(/var\(\s*--color-/);
        }
    });

    // The two rules below read the components, not the suites: a suite's own prose
    // ("a raw value such as `var(--x)`") would otherwise be scanned as if it were
    // markup. The suites pin the same strings by hand, which is the cross-check.
    const componentFiles = files.filter((file) => !file.endsWith('.test.ts'));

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

    /** Every `shadow-[…]` / `hover:shadow-[…]` arbitrary value in the components. */
    const shadowValues = (): { file: string; value: string }[] =>
        componentFiles.flatMap((file) =>
            [...read(file).matchAll(/(?:[a-z-]+:)*shadow-\[[^\]]+\]/g)].map((match) => ({
                file,
                value: match[0],
            })),
        );

    // A shadow is the one place a component states a colour outside the utility names,
    // and a literal there is invisible to every other test: it renders, it just renders
    // the wrong palette's hue under two of the three themes. Stated once for the whole
    // package rather than per component, because the exact strings are pinned in three
    // different suites and a fourth site would be pinned in none of them.
    it('colours every shadow through a role token, never a literal', () => {
        const shadows = shadowValues();
        expect(shadows.length).toBeGreaterThan(0);
        for (const { file, value } of shadows) {
            if (!/(?:rgba?|hsla?|oklch|oklab|color-mix)\(|#[0-9a-f]{3,8}/i.test(value)) continue;
            expect(value, `${file}: ${value}`).toMatch(/var\(--/);
        }
    });

    // Wave 2 renames roles. A utility or a raw value naming a role that the contract
    // does not define compiles to nothing — Tailwind drops the utility, CSS drops the
    // declaration — so the screen loses a colour and no test says a word. This is the
    // test that makes that sweep safe: every role these components name must be in
    // `contract.json`.
    //
    // The contract is read across the package boundary by path. That is a
    // workspace-only coupling and deliberate: the alternative is a dependency on the
    // tokens package that the components do not otherwise need, and this assertion has
    // no job outside this repository.
    const roleContract = JSON.parse(
        readFileSync(resolve(root, '../tokens/src/contract.json'), 'utf8'),
    ) as { roles: { token: string }[]; optionalRoles: { token: string }[] };
    // The optional roles are named like any role; a raw value of one carries its fallback,
    // which the cases below hold.
    const roles = new Set(
        [...roleContract.roles, ...roleContract.optionalRoles].map((role) => role.token),
    );
    // Derived by the token wiring rather than bound by a theme, so not contract
    // roles — and spelled out here so a typo in one is still a failure.
    const DERIVED = new Set(['--radius-sm', '--radius-md', '--radius-lg', '--radius-xl']);

    /** Every role-shaped name `source` uses. */
    const namedRoles = (source: string): string[] => {
        const named = new Set<string>();
        // Raw values: `var(--x)`.
        for (const match of source.matchAll(/var\((--[\w-]+)\)/g)) named.add(match[1]!);
        // Utility names: the colour utilities of the brand ramp and the state roles.
        const utility =
            /(?:bg|text|border|ring|from|via|to|shadow|outline|decoration|divide|accent|caret|fill|stroke)-(brand(?:-[a-z]+)*|primary(?:-[a-z-]+)*|info(?:-[a-z-]+)*|sequential(?:-[a-z-]+)*)\b/g;
        for (const match of source.matchAll(utility)) named.add(`--${match[1]}`);
        return [...named];
    };

    /** Every role-shaped name `source` uses that the contract does not define. */
    const unknownRoles = (source: string): string[] =>
        namedRoles(source).filter((token) => !DERIVED.has(token) && !roles.has(token));

    it('knows the contract it reads, the optional roles included', () => {
        expect(roles.has('--primary')).toBe(true);
        expect(unknownRoles('class="bg-primary text-brand-nonsense"')).toEqual([
            '--brand-nonsense',
        ]);
        expect(unknownRoles('class="bg-info/10 text-info-on-wash text-info-foreground"')).toEqual(
            [],
        );
        expect(unknownRoles('class="bg-info/10 text-info-onwash"')).toEqual(['--info-onwash']);
        expect(unknownRoles('class="fill-sequential bg-sequential-step"')).toEqual([
            '--sequential-step',
        ]);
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

    describe('the optional roles', () => {
        const contract = JSON.parse(
            readFileSync(resolve(root, '../tokens/src/contract.json'), 'utf8'),
        ) as { optionalRoles: { token: string; fallback: string }[] };
        const fallbacks = new Map(
            contract.optionalRoles.map((role) => [role.token, role.fallback] as const),
        );

        // A role without a `--color-…` alias in the wiring has no short utility: `bg-code-surface`
        // compiles to nothing, and only `bg-(--code-surface)` draws it (issue #360).
        it('writes a role the wiring gives no alias in the long form', () => {
            const wiring = readFileSync(resolve(__dirname, '../../tokens/src/wiring.css'), 'utf8');
            const unwired = [...roles].filter(
                (role) => !wiring.includes(`--color-${role.slice(2)}:`),
            );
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
            expect(fallbacks.get('--info')).toBe('--primary');
            expect(
                bareOptionalRoles(
                    'a:var(--info, var(--primary)) b:var(--info-on-wash, var(--primary-on-wash)) ' +
                        'f:bg-[var(--info,var(--primary))] g:bg-[var(--info,_var(--primary))] ' +
                        'h:var( --info-foreground ,  var( --primary-foreground ) ) ' +
                        'i:var(--destructive-foreground, var(--background)) ' +
                        'k:[fill:color-mix(in_srgb,var(--sequential,var(--primary))_30%,var(--card))] ' +
                        'c:bg-info/10 text-info-on-wash',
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

    /**
     * CLAUDE.md's control-state recipe, read over the whole package rather than family by
     * family. That is the point: the three fades that drifted in one slice — `opacity-40`,
     * `-55`, `-60` — were each in a family whose own suite never mentioned the fade at all,
     * and the halved rings and edges were each pinned by a `toContain` that could not tell
     * `ring-ring` from `ring-ring/50`. Thirteen families are on the recipe today and
     * twenty-eight more will copy it; this is what stops the fourteenth inventing a number.
     */
    describe('the control-state recipe', () => {
        /**
         * The markup of a component, with its prose taken out. These rules describe what a
         * component *draws*, and the comments that explain them quote the very strings being
         * ruled out — the comment above `buttonVariants` names `ring-ring/50` to say never
         * again. Scanning prose as if it were markup would make a comment a defect.
         */
        const markup = (file: string): string =>
            read(file)
                .replace(/\/\*[\s\S]*?\*\//g, ' ')
                .replace(/<!--[\s\S]*?-->/g, ' ')
                .replace(/(^|[\s{(])\/\/[^\n]*/g, '$1 ');

        /** Every whitespace-delimited class token, variant chain and all. */
        const classTokens = (source: string): string[] =>
            source.split(/[\s'"`]+/).filter((token) => token.length > 0);

        /**
         * The class strings of a component, approximately: the runs between quotes. A
         * utility only means something together with the ones beside it — a ring with no
         * gap is a defect, a ring with `ring-inset` is the listbox exception — and the
         * string is the smallest unit that carries that.
         */
        const classStrings = (source: string): string[] => source.split(/['"`]/);

        it('fades every disabled control to opacity-50', () => {
            const fades: { file: string; token: string }[] = [];
            for (const file of componentFiles) {
                const source = markup(file);
                // `disabled:opacity-…`, and the `data-[disabled]:` / `aria-disabled:` forms.
                for (const token of classTokens(source)) {
                    if (/disabled[^\s:]*:opacity-[\d.]+$/.test(token)) fades.push({ file, token });
                }
                // A plain `opacity-…` a component applies only while disabled sits in the
                // same class string as `cursor-not-allowed`.
                for (const string of classStrings(source)) {
                    if (!string.includes('cursor-not-allowed')) continue;
                    for (const match of string.matchAll(/(?:^|\s)(opacity-[\d.]+)/g)) {
                        fades.push({ file, token: match[1]! });
                    }
                }
            }

            // A walk that found nothing would pass every assertion below it.
            expect(fades.length).toBeGreaterThan(8);
            for (const { file, token } of fades) {
                expect(token, `${file}: ${token}`).toMatch(/opacity-50$/);
            }
        });

        it('leaves no focus ring and no invalid edge at half strength', () => {
            // The one halved destructive border is not an invalid edge: it is the danger tone's
            // decorative edge in `stateToneEdgeClasses`, beside an ink the gate holds at 4.5:1.
            // It reads 1.95-2.15 against the page, under the 3:1 a state's edge needs, which is
            // why it is taken out by name, once, from the badge family's index and nowhere else.
            const toneEdge = "danger: 'border-destructive/40',";
            let toneEdges = 0;
            for (const file of componentFiles) {
                let source = markup(file);
                if (file.endsWith('components/badge/index.ts')) {
                    toneEdges = source.split(toneEdge).length - 1;
                    source = source.replace(toneEdge, '');
                }
                // `/50` on the ring was the whole of a button's focus indication at
                // 1.79-3.92 against the page; `/50` on the edge measured 2.34-2.72.
                expect(source, file).not.toMatch(/ring-ring\/\d/);
                expect(source, file).not.toMatch(/border-destructive\/\d/);
                expect(source, file).not.toMatch(/border-ring\/\d/);
            }
            expect(toneEdges).toBe(1);
        });

        it('draws every focus ring on a background gap, or inset inside a list', () => {
            let checked = 0;
            for (const file of componentFiles) {
                for (const string of classStrings(markup(file))) {
                    const tokens = classTokens(string);
                    // A `ring-ring` that is a focus indication: behind a focus variant, or
                    // bare because the component applies it conditionally to a highlighted
                    // row. `aria-expanded:ring-ring` is an open-state hint, not focus — see
                    // the deviation named in CLAUDE.md's recipe section.
                    const rings = tokens.filter((token) => /(^|:)ring-ring$/.test(token));
                    if (!rings.some((token) => !token.includes(':') || token.includes('focus'))) {
                        continue;
                    }
                    checked += 1;

                    // The one exception: a row highlighted inside a scrolling list, where an
                    // outset ring clips at the list's edge and the row's wash is a second cue.
                    if (/\bring-inset\b/.test(string)) {
                        continue;
                    }

                    // Otherwise the recipe's gap, and **both** halves of it. The colour alone
                    // is not a gap: Tailwind's default `--tw-ring-offset-width` is 0, so
                    // `ring-offset-background` without a width draws the ring flush against
                    // the element — exactly the 1.00-against-its-own-fill this gate exists to
                    // stop. The width has to be a non-zero one.
                    expect(
                        /ring-offset-background/.test(string),
                        `${file}: a focus ring with neither a --background gap nor ring-inset`,
                    ).toBe(true);
                    expect(
                        tokens.filter((token) => /(^|:)ring-offset-[1-9]\d*$/.test(token)),
                        `${file}: ring-offset-background with no non-zero ring-offset width`,
                    ).not.toEqual([]);
                }
            }
            expect(checked).toBeGreaterThan(8);
        });

        /**
         * A focus ring is 2px. `ring-3` was the width the halved halo came with, and it is
         * still the width of the *invalid* halo (`aria-invalid:ring-3`), which is why this is
         * stated over focus variants rather than over the word `ring-3`: a thicker focus ring
         * is a different indication from the one the recipe measured, and `Button`'s and
         * `Input`'s own suites were the only places saying so.
         *
         * **One file may REMOVE a ring, and it is named here rather than allowed generally.**
         * `ring-0` is not a width — it is the absence of one, which `cn`'s tailwind-merge needs
         * in order to drop an inherited `focus-within:ring-2`. `CommentComposer` draws the
         * approved record's single box around an editor plus a footer, so it takes `RichEditor`'s
         * box over and the editor gives it up; the ring is not lost, it moves to the composer's
         * root, and `CommentComposer.test.ts` asserts both halves against the merged class list.
         * Allowing `ring-0` everywhere would let any future component strip a control's focus
         * ring with nothing noticing, which is the regression this rule exists to catch (the
         * owner's decision, 2026-12-02).
         *
         * **`ChatComposer` is the second, and the only other.** Its approved page (stage 13, C5)
         * draws `CommentComposer`'s box around a `RichEditor`, so it hands the editor's box and
         * ring over the same way; its class string lives in `chat/chatClasses.ts`, and
         * `ChatComposer.test.ts` asserts the merged list. Each file is held to its one removal.
         */
        const MAY_REMOVE_A_RING = [
            'components/comments/CommentComposer.vue',
            'components/chat/chatClasses.ts',
        ];

        it('gives every focus ring the recipe width, and no other', () => {
            let checked = 0;
            const removals = new Map(MAY_REMOVE_A_RING.map((file) => [file, 0]));
            for (const file of componentFiles) {
                for (const token of classTokens(markup(file))) {
                    const width = /focus[\w-]*:ring-(\d+)$/.exec(token);
                    if (width === null) {
                        continue;
                    }
                    const exempt = MAY_REMOVE_A_RING.find((name) => file.endsWith(name));
                    if (width[1] === '0' && exempt !== undefined) {
                        removals.set(exempt, removals.get(exempt)! + 1);
                        continue;
                    }
                    checked += 1;
                    expect(width[1], `${file}: ${token}`).toBe('2');
                }
            }
            expect(checked).toBeGreaterThan(8);
            // The exemption is held to being USED. A composer that stops handing its box over
            // leaves a carve-out behind that quietly covers the next component in that file.
            for (const [file, count] of removals)
                expect(count, `${file}: the ring exemption is no longer used once`).toBe(1);
        });
    });
});

describe('Tailwind source declaration', () => {
    // Tailwind v4 scans the tree of the application it runs in and stops there, so a
    // class that only a component of this package uses never compiles for a consumer
    // unless the package declares its own sources. The declaration lives here, next to
    // the components, and names them relative to itself: that one path is correct both
    // in this workspace and under `node_modules/@noix-dev/brix-vue`, which is why it cannot sit
    // in the tokens package instead.
    it('declares the component tree relative to the stylesheet itself', () => {
        expect(read('src/styles.css')).toMatch(/@source '\.\/components';/);
    });

    it('points the declaration at a directory that is really there', () => {
        expect(existsSync(resolve(root, 'src/components'))).toBe(true);
    });

    // The declaration above hands a whole directory to the scanner and the suites sit in
    // it, so without this exclusion their fixture classes compile into the stylesheet of
    // whoever imports the file. In this workspace that is the playground; the published
    // tarball leaves the suites out through the package's `files` field, so there this is
    // belt and braces — and it is what keeps the two layouts the same if that changes.
    it('keeps the suites out of a consumer scan', () => {
        expect(read('src/styles.css')).toMatch(/@source not '\.\/components\/\*\*\/\*\.test\.ts';/);
    });

    it('exports the stylesheet, so a consumer can import it at all', () => {
        expect(manifest.exports['./styles.css']).toBe('./src/styles.css');
    });
});
