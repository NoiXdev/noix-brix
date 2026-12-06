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

    const contract = JSON.parse(
        readFileSync(resolve(root, '../tokens/src/contract.json'), 'utf8'),
    ) as { roles: { token: string }[] };
    const roles = new Set(contract.roles.map((role) => role.token));
    // Derived by the token wiring rather than bound by a theme, so not contract roles.
    const DERIVED = new Set(['--radius-sm', '--radius-md', '--radius-lg', '--radius-xl']);

    // The headless library writes these custom properties on its own elements at runtime
    // (`--radix-popover-content-available-height`); they are not roles a theme binds. A copied
    // class reads them through a `--reka-…` alias the part sets (ADR 0023). Exempt by the
    // prefix and nothing wider: `--radix-` followed by at least one name character.
    const LIBRARY = /^--radix-[\w-]+$/;

    /** Every role-shaped name `source` uses that the contract does not define. */
    const unknownRoles = (source: string): string[] => {
        const named = new Set<string>();
        for (const match of source.matchAll(/var\((--[\w-]+)\)/g)) named.add(match[1]!);
        const utility =
            /(?:bg|text|border|ring|from|via|to|shadow|outline|decoration|divide|accent|caret|fill|stroke)-(brand(?:-[a-z]+)*|primary(?:-[a-z-]+)*)\b/g;
        for (const match of source.matchAll(utility)) named.add(`--${match[1]}`);

        return [...named].filter(
            (token) => !DERIVED.has(token) && !LIBRARY.test(token) && !roles.has(token),
        );
    };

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
        for (const file of componentFiles) {
            expect(unknownRoles(read(file)), file).toEqual([]);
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
