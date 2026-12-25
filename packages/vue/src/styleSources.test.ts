import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';
import * as chartReadout from './lib/chartReadout';

/*
 * A class compiles for a consumer only if a file the stylesheet's `@source` declarations reach
 * writes it, because the consumer's Tailwind never scans `node_modules`. A class string kept in a
 * private module outside `./components` is invisible to that scan, and nothing fails: the
 * playground scans the whole package, so the class compiles here and drops out of a consumer's
 * stylesheet. This suite asks Tailwind for the declared sources and walks the files they reach,
 * less the negated ones, with a plain directory walk and a matcher for the two glob shapes the
 * stylesheet writes (`**` and `*`).
 */

const root = resolve(__dirname);
const MODULE = resolve(root, 'lib/chartReadout.ts');

/** A glob of `**` and `*` segments as a pattern over a path relative to its base. */
function globPattern(glob: string): RegExp {
    const body = glob
        .replace(/^\.\//, '')
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*\*\//g, '@@')
        .replace(/\*/g, '[^/]*')
        .replace(/@@/g, '(?:.*/)?');
    return new RegExp(`^${body}$`);
}

function walk(directory: string): string[] {
    return readdirSync(directory, { recursive: true, encoding: 'utf8' })
        .map((entry) => join(directory, entry))
        .filter((path) => statSync(path).isFile());
}

async function sourceFiles(): Promise<string[]> {
    const css = readFileSync(resolve(root, 'styles.css'), 'utf8');
    const { sources } = await compile(css, {
        base: root,
        loadStylesheet: async (id) => ({ path: id, content: '', base: root }),
    });
    const posix = (base: string, path: string) => relative(base, path).split(sep).join('/');
    const negated = sources.filter((source) => source.negated);
    const files = new Set<string>();
    for (const source of sources.filter((entry) => !entry.negated)) {
        const path = resolve(source.base, source.pattern);
        const found = statSync(path, { throwIfNoEntry: false });
        if (!found) continue;
        for (const file of found.isDirectory() ? walk(path) : [path]) {
            const hidden = negated.some((entry) =>
                globPattern(entry.pattern).test(posix(entry.base, file)),
            );
            if (!hidden) files.add(file);
        }
    }
    return [...files];
}

const tokens = (Object.values(chartReadout) as unknown[])
    .filter((value): value is string => typeof value === 'string')
    .flatMap((value) => value.split(/\s+/).filter(Boolean));

describe('the stylesheet reaches every shared class string', () => {
    it('names lib/chartReadout.ts among its sources, and leaves the suites out', async () => {
        const files = await sourceFiles();
        expect(files).toContain(MODULE);
        expect(files.filter((file) => /\.test\.tsx?$/.test(file))).toEqual([]);
    });

    it('needs that declaration: the module writes classes no other scanned file does', async () => {
        const others = (await sourceFiles())
            .filter((file) => file !== MODULE)
            .map((file) => readFileSync(file, 'utf8'))
            .join('\n');
        expect(tokens.length).toBeGreaterThan(0);
        expect(tokens.filter((token) => !others.includes(token))).toEqual(
            expect.arrayContaining(['min-w-[170px]', 'stroke-ring']),
        );
    });
});
