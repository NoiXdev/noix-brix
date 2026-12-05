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
