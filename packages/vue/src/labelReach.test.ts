import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * A component reads its family's own labels (`useFamilyLabels` over a family's `…_LABELS`), never
 * the whole table, so a bundle carries only the words of the families it draws. This walks every
 * shipped source file of this package (`.ts` and `.vue`, tests excluded) and fails on a module
 * other than `labels.ts` that names `useUiLabels`, `mergeUiLabels` or `DEFAULT_UI_LABELS` in code.
 * The barrel's re-export of `useUiLabels` from `./labels` is the one further exception: it is the
 * application's door to the whole table. A playground page is an application and is not walked.
 *
 * Comments are taken out first, so prose that names one of the three is not a use. The lexer
 * knows quoted strings and template literals, so a string such as '**\/*.vue' does not open a
 * comment that would hide code after it; a quoted string ends at its line's end, so an apostrophe
 * in a template's text cannot swallow the lines below it.
 */
const src = dirname(fileURLToPath(import.meta.url));
const WHOLE = ['useUiLabels', 'mergeUiLabels', 'DEFAULT_UI_LABELS'];

/** The shipped source files below `dir`, by their path relative to `src`. */
function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return sources(path);
        const shipped =
            (name.endsWith('.ts') || name.endsWith('.vue')) && !name.endsWith('.test.ts');

        return shipped ? [relative(src, path)] : [];
    });
}

/** `text` with its line, block and markup comments taken out; strings are kept. */
function code(text: string): string {
    let out = '';
    let i = 0;
    while (i < text.length) {
        const two = text.slice(i, i + 2);
        if (two === '//') {
            const end = text.indexOf('\n', i);
            i = end === -1 ? text.length : end;
        } else if (two === '/*') {
            const end = text.indexOf('*/', i + 2);
            i = end === -1 ? text.length : end + 2;
        } else if (text.startsWith('<!--', i)) {
            const end = text.indexOf('-->', i + 4);
            i = end === -1 ? text.length : end + 3;
        } else if (text[i] === "'" || text[i] === '"' || text[i] === '`') {
            const quote = text[i]!;
            let j = i + 1;
            while (j < text.length && text[j] !== quote && (quote === '`' || text[j] !== '\n')) {
                j += text[j] === '\\' ? 2 : 1;
            }
            out += text.slice(i, j + 1);
            i = j + 1;
        } else {
            out += text[i];
            i += 1;
        }
    }
    return out;
}

/** The names of the whole table `file` uses in code, each as `file: name`. */
function findings(file: string, text: string): string[] {
    let body = code(text);
    if (file === 'index.ts') {
        body = body.replace(
            /(export\s*\{[^}]*)\buseUiLabels\b([^}]*\}\s*from\s*['"]\.\/labels['"])/,
            '$1$2',
        );
    }
    return WHOLE.filter((name) => new RegExp(`\\b${name}\\b`).test(body)).map(
        (name) => `${file}: ${name}`,
    );
}

describe('the reach of the whole table of labels', () => {
    it('reads files to check', () => {
        const files = sources(src);
        expect(files.length).toBeGreaterThan(50);
        expect(files).toContain('labels.ts');
        expect(files).toContain('components/toast/ToastHost.vue');
    });

    it('passes over a comment, and sees a use after a string that looks like a comment opener', () => {
        expect(findings('x.ts', '// reads them through `useUiLabels()`\nconst a = 1;')).toEqual([]);
        expect(findings('x.vue', '<!-- useUiLabels -->\n/** DEFAULT_UI_LABELS */')).toEqual([]);
        expect(findings('x.ts', "const glob = '**/*.vue'; const l = useUiLabels();")).toEqual([
            'x.ts: useUiLabels',
        ]);
        expect(findings('x.vue', "<p>it's</p>\n<script>\nmergeUiLabels({});\n</script>")).toEqual([
            'x.vue: mergeUiLabels',
        ]);
    });

    it('allows the barrel its re-export of useUiLabels, and nothing else', () => {
        const barrel = "export { createUiLabels, useUiLabels } from './labels';";
        expect(findings('index.ts', barrel)).toEqual([]);
        expect(findings('lib/x.ts', barrel)).toEqual(['lib/x.ts: useUiLabels']);
        expect(findings('index.ts', "export { DEFAULT_UI_LABELS } from './labels';")).toEqual([
            'index.ts: DEFAULT_UI_LABELS',
        ]);
    });

    it('is named in code by no module but labels.ts and the barrel’s re-export', () => {
        const offenders = sources(src)
            .filter((file) => file !== 'labels.ts')
            .flatMap((file) => findings(file, readFileSync(join(src, file), 'utf8')));

        expect(offenders).toEqual([]);
    });
});
