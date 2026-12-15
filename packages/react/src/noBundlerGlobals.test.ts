import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * brix ships source, not a build (ADR 0002), so nothing it ships may lean on one bundler: no
 * `import.meta`, no constant a bundler injects, no `vite:` virtual module. Application state
 * enters a component by props (ADR 0017). This walks every shipped source file of this package
 * (`.ts`, `.tsx` and `.css`, tests excluded) and names the file and the token it found. The
 * Vue package's suite of the same name walks core and tokens as well; those are walked there.
 *
 * The text is scanned raw, comments included, for the reason the Vue suite gives. A prose
 * mention of a forbidden token is allow-listed below by exact file and token; none exists yet.
 */
const here = dirname(fileURLToPath(import.meta.url));
const packages = resolve(here, '../..');
const forbidden = ['import.meta', '__APP_BUILD__', 'vite:'];

/** `file contains token` lines that are prose in a comment, not a use. Each is exact. */
const PROSE_MENTIONS = new Set<string>([]);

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
        const shipped = /\.(ts|tsx|css)$/.test(name) && !/\.test\.tsx?$/.test(name);

        return shipped ? [path] : [];
    });
}

describe('shipped source and the bundler', () => {
    it('reads files to check', () => {
        // A walk that found nothing would pass below, so it is held to a component and the
        // stylesheet that must be in it.
        const found = sources(here).map((path) => path.slice(here.length + 1));
        expect(found).toContain(join('components', 'button', 'Button.tsx'));
        expect(found).toContain('styles.css');
    });

    it('sees a use of import.meta after a string that looks like a comment opener', () => {
        const fixture = "const glob = '**/*.tsx'; const x = import.meta.env; /* closing */";
        expect(findings('fixture.ts', fixture)).toEqual(['fixture.ts contains import.meta']);
    });

    it('names no bundler global, no import.meta and no vite: module', () => {
        const found = sources(here)
            .flatMap((file) => findings(relative(packages, file), readFileSync(file, 'utf8')))
            .filter((line) => !PROSE_MENTIONS.has(line));
        expect(found).toEqual([]);
    });

    it('keeps no allow-list entry that no longer matches anything', () => {
        const live = new Set(
            sources(here).flatMap((file) =>
                findings(relative(packages, file), readFileSync(file, 'utf8')),
            ),
        );
        expect([...PROSE_MENTIONS].filter((line) => !live.has(line))).toEqual([]);
    });
});

/**
 * A development warning reads `process.env.NODE_ENV`, which the consumer's bundler replaces. The
 * type of `process` is Node's, and a consumer's program need not have Node's types (a browser
 * application's usually has not), where reading the global is "Cannot find name 'process'" in the
 * package's own files. So a shipped file that reads it declares it itself, at module scope, which
 * leaves the emitted code as it was: the rule the Vue package's suite of the same name holds there.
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
    /** The shipped files: `src/test/` is left out of the tarball with the suites. */
    const shipped = (): string[] =>
        sources(here).filter((file) => !file.startsWith(join(here, 'test') + '/'));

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
        const found = shipped()
            .filter((file) => THROUGH_GLOBAL.test(code(readFileSync(file, 'utf8'))))
            .map((file) => relative(packages, file));
        expect(found).toEqual([]);
    });

    it('finds the files that read it', () => {
        const count = shipped().filter((f) => reads(readFileSync(f, 'utf8'))).length;
        expect(count, 'a file that starts or stops reading it moves this count').toBe(34);
    });

    it('declares `process` in every shipped file that reads it', () => {
        const missing = shipped()
            .filter((file) => {
                const text = readFileSync(file, 'utf8');
                return reads(text) && !DECLARED.test(text);
            })
            .map((file) => relative(packages, file));
        expect(missing).toEqual([]);
    });
});
