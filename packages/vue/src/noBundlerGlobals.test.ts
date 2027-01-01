import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * brix ships source, not a build (ADR 0002), so nothing it ships may lean on one bundler: no
 * `import.meta`, no constant a bundler injects, no `vite:` virtual module. Application state
 * enters a component by props (ADR 0017). This walks every shipped source file in the ui,
 * core and tokens packages, tests excluded, and names the file and the token it found.
 *
 * The text is scanned raw, comments included. Stripping comments first would need a lexer that
 * knows string literals: a string such as '**\/*.vue' opens a pseudo-comment and hides a real
 * `import.meta` after it. So prose that names a forbidden token to explain why it is refused is
 * allow-listed below, by exact file and token. A new comment that mentions one fails here, and
 * that is the point: it becomes a deliberate entry, not an accident.
 */
const here = dirname(fileURLToPath(import.meta.url));
const packages = resolve(here, '../..');
const roots = [here, resolve(packages, 'core/src'), resolve(packages, 'tokens/src')];
const forbidden = ['import.meta', '__APP_BUILD__', 'vite:'];

/** `file contains token` lines that are prose in a comment, not a use. Each is exact. */
const PROSE_MENTIONS = new Set([
    'vue/src/components/dialog/Dialog.vue contains import.meta',
    'core/src/appearance/appearance.ts contains import.meta',
]);

/** Every forbidden token `text` contains, named with `file`. */
function findings(file: string, text: string): string[] {
    return forbidden
        .filter((token) => text.includes(token))
        .map((token) => `${file} contains ${token}`);
}

function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return sources(path);
        const shipped =
            (name.endsWith('.ts') || name.endsWith('.vue')) && !name.endsWith('.test.ts');

        return shipped ? [path] : [];
    });
}

describe('shipped source and the bundler', () => {
    it('reads files to check', () => {
        expect(roots.flatMap(sources).length).toBeGreaterThan(50);
    });

    it('sees a use of import.meta after a string that looks like a comment opener', () => {
        const fixture = "const glob = '**/*.vue'; const x = import.meta.env; /* closing */";
        expect(findings('fixture.ts', fixture)).toEqual(['fixture.ts contains import.meta']);
    });

    it('names no bundler global, no import.meta and no vite: module', () => {
        const found = roots
            .flatMap((root) => sources(root))
            .flatMap((file) => findings(relative(packages, file), readFileSync(file, 'utf8')))
            .filter((line) => !PROSE_MENTIONS.has(line));
        expect(found).toEqual([]);
    });

    it('keeps no allow-list entry that no longer matches anything', () => {
        const live = new Set(
            roots
                .flatMap((root) => sources(root))
                .flatMap((file) => findings(relative(packages, file), readFileSync(file, 'utf8'))),
        );
        expect([...PROSE_MENTIONS].filter((line) => !live.has(line))).toEqual([]);
    });
});

/**
 * A development warning reads `process.env.NODE_ENV`, which the consumer's bundler replaces. The
 * type of `process` is Node's, and a consumer's program need not have Node's types (a browser
 * application's usually has not), where reading the global is "Cannot find name 'process'" in the
 * package's own files (ADR 0037). So a shipped file that reads it declares it itself, at module
 * scope, which leaves the emitted code as it was.
 */
describe('shipped source and Node’s types', () => {
    const DECLARED = /^declare const process: \{ env: \{ NODE_ENV\?: string \} \};$/m;
    /**
     * A read of the global, in any spelling: `process.env`, `process?.env`, `process['env']`,
     * `typeof process`. A member named `process` (`job.process`) is not the global.
     */
    const READ = /(?<![.\w$])process\s*(?:\?\.|\.|\[)|\btypeof\s+process\b/;
    /** A read through the global object, which the module-scope declaration does not type. */
    const THROUGH_GLOBAL =
        /\b(?:globalThis|window|self)\s*(?:\?\.|\.)\s*process\b|\b(?:globalThis|window|self)\s*(?:\?\.)?\[\s*['"`]process['"`]\s*\]/;
    const reads = (text: string): boolean => READ.test(code(text));
    /** The text without its comments, line and block, which is enough for these two names. */
    const code = (text: string): string =>
        text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

    it('sees every spelling of a read, and not a member of that name', () => {
        for (const text of [
            "if (process.env.NODE_ENV !== 'production') warn();",
            'const mode = process?.env?.NODE_ENV;',
            "const mode = process['env'].NODE_ENV;",
            "if (typeof process !== 'undefined') warn();",
        ]) {
            expect(reads(text), text).toBe(true);
        }
        expect(reads('job.process.start();\n// process.env is read elsewhere')).toBe(false);
        for (const text of [
            'const mode = globalThis.process.env.NODE_ENV;',
            'const mode = globalThis?.process?.env;',
            "const mode = globalThis['process'].env;",
        ]) {
            expect(THROUGH_GLOBAL.test(text), text).toBe(true);
        }
    });

    it('reads no `process` through the global object', () => {
        const found = roots
            .flatMap(sources)
            .filter((file) => THROUGH_GLOBAL.test(code(readFileSync(file, 'utf8'))))
            .map((file) => relative(packages, file));
        expect(found).toEqual([]);
    });

    it('finds the files that read it', () => {
        const count = roots.flatMap(sources).filter((f) => reads(readFileSync(f, 'utf8'))).length;
        expect(count, 'a file that starts or stops reading it moves this count').toBe(47);
    });

    it('declares `process` in every shipped file that reads it', () => {
        const missing = roots
            .flatMap((root) => sources(root))
            .filter((file) => {
                const text = readFileSync(file, 'utf8');
                return reads(text) && !DECLARED.test(text);
            })
            .map((file) => relative(packages, file));
        expect(missing).toEqual([]);
    });
});
