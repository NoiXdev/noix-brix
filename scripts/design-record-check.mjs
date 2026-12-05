import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// The approved design records under docs/design/ are standalone HTML pages: inline <style>,
// inline <script>, and copies of the shipped token CSS linked from docs/design/tokens/. They
// are approval documents, and nothing else reads them: Prettier ignores them, ESLint reads no
// file type in that folder, and the test suites never open them. A rename of a global DOM
// attribute therefore breaks them silently, a theme switcher that clicks and changes nothing.
// This gate is the only thing that notices. It runs two independent checks per record.
//
// Check 1, stale copy. Every stylesheet a record links from docs/design/tokens/ must be
// byte-identical to its shipped counterpart: density.css against packages/tokens/src/density.css,
// <name>.css against packages/tokens/src/themes/<name>.css. Identity is a fact about bytes, so
// it holds whatever names either side uses, which is what catches a copy edited by one byte
// while both sides still agree on every attribute name.
//
// Check 2, unkeyed write. The set of governed attributes a record WRITES must be a subset of the
// set its linked stylesheets KEY on. One direction only: a record may link a stylesheet whose
// attributes it never writes, so the other direction would false-flag. For a governed name only
// the LINKED stylesheets count as keying: a record's own inline <style> may satisfy an ungoverned
// name, never a governed one. Otherwise a record that regresses to a legacy spelling as a whole,
// its inline <style> selectors and its writes together, would key its own write and pass, while
// the linked theme stylesheets (which key on the namespaced names only) bind no token role.
//
// Check 2 is scoped to GOVERNED_ATTRIBUTES, not to every data-* attribute. The records write
// per-record JavaScript hooks that no CSS keys on, by design (data-theme-btn, data-theme-pick,
// data-chars-for, data-measure), so a gate over every data-* name is red on all 13 records of a
// correct tree. The set holds the five namespaced names and the five legacy spellings. Keeping
// the legacy spellings is what makes a rename provable: a record still writing `data-theme`
// after the stylesheets moved to `data-brix-theme` is governed, keyed by nothing, and reported.
// This constant is also where a future sixth global attribute gets registered.
//
// The reach of this gate, stated so nobody leans on it for more. It is a governed-NAME checker,
// not a typo checker: an invented namespaced name (`data-brix-themex`) is written, keyed by
// nothing, and not governed, so it passes. It does not flag unknown data-* names, on purpose,
// because that would fire on data-slot, data-testid and data-axis throughout the records. Check 2
// is one-directional: a record that STOPS writing an attribute, or whose <html data-brix-theme>
// default is deleted, renders unthemed and the gate stays green.
//
// What counts as a write, and the switcher idioms the 13 records use today. A later reader
// extending the parser needs this list, so it was made by reading every record, not from memory:
//   1. root.setAttribute('<name>', value) and root.removeAttribute('<name>'), with the name a
//      string literal: crop-variants, index, slice-e, slice-f, slice-h, wave-3-layout(.de).
//   2. root.dataset.<camel> = value and reads of it: comments(.de), wave-2-shell (theme only),
//      wave-3-addendum, wave-3-centred-widths.
//   3. The name chosen by a ternary between two string literals and then passed to
//      setAttribute/removeAttribute as a variable (`var a = k === 'td' ?
//      'data-brix-table-density' : 'data-brix-page-density'`): crop-variants, index, slice-f.
//      Read by treating any governed name appearing as a literal anywhere in a script, comments
//      excluded, as a write.
//   4. root.dataset[attr] and `delete root.dataset[attr]` with attr a bare identifier handed in by
//      seven inline handlers: wave-2-shell only. No static reader can see those sites, and no
//      record needs exempting for them: check 2 reports only names that enter the written set,
//      and it is one-directional, so a write nobody can see cannot produce a finding. The
//      record's readable writes (<html data-brix-theme>, root.dataset.brixTheme) are checked
//      like any.
//   5. A <link rel=stylesheet disabled> toggled by id so only one theme sheet is live, next to
//      idiom 2: wave-3-addendum. It writes no attribute of its own, the links are read as
//      linked stylesheets whether disabled or not.
//   6. No runtime switcher at all: wave-2-warning-swatch renders three themes by two modes as
//      static panes through `data-brix-theme="${theme}"` in a template string and writes nothing
//      to the root. Its writes come from static markup (the <html> tag and the template string).
//   7. Static markup attributes, including bare valueless ones (a div carrying the bare
//      data-brix-page-shape attribute in index) and the <html data-brix-theme="..."> default
//      every record carries.
//   8. Display strings that spell a name inside a script (`'data-brix-theme="' + state.theme +
//      '"'` in the state readout of crop-variants, index, slice-e, slice-f, slice-h, and, as a
//      template literal, wave-3-centred-widths): counted as writes by idiom 3's rule, which is
//      the safe direction, a stale readout after a rename is reported.
// Prose in element text (<code>data-brix-accent</code> in wave-3-layout) is not a write.

export const GOVERNED_ATTRIBUTES = new Set([
    'data-brix-theme',
    'data-brix-table-density',
    'data-brix-page-density',
    'data-brix-page-shape',
    'data-brix-accent',
    'data-theme',
    'data-density',
    'data-page-density',
    'data-page-shape',
    'data-accent',
]);

const posix = (path) => path.split(sep).join('/');
const kebab = (camel) => camel.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const stripScriptComments = (js) =>
    js.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\'"`])\/\/[^\n]*/g, '$1');

const blocks = (html, tag) =>
    [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'gi'))].map((m) => m[1]);

const stripCssComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Attribute names a stylesheet selects on: `[data-x]`, `[data-x=...]`, `[data-x~=...]`. */
function keyedNames(css) {
    const names = new Set();
    for (const m of stripCssComments(css).matchAll(/\[\s*(data-[a-z0-9-]+)\s*[\]=~|^$*]/g)) {
        names.add(m[1]);
    }
    return names;
}

/** Governed attribute names the record writes, by every idiom listed in the docblock. */
function writtenNames(html) {
    const scripts = stripScriptComments(blocks(html, 'script').join('\n'));
    const markup = html
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
    const written = new Set();
    for (const tag of markup.matchAll(/<[a-zA-Z][^>]*>/g)) {
        for (const m of tag[0].matchAll(/[\s"'](data-[a-z0-9-]+)(?=[\s=/>])/g)) written.add(m[1]);
    }
    for (const m of scripts.matchAll(/(?<![\w-])(data-[a-z0-9-]+)(?![\w-])/g)) written.add(m[1]);
    for (const m of scripts.matchAll(/\bdataset(?:\.(\w+)|\[\s*['"]([\w-]+)['"]\s*\])/g)) {
        written.add(`data-${kebab(m[1] ?? m[2])}`);
    }
    return new Set([...written].filter((name) => GOVERNED_ATTRIBUTES.has(name)));
}

/** Local stylesheet hrefs of a record, query and fragment stripped. */
function stylesheetHrefs(html) {
    const hrefs = [];
    for (const link of html.matchAll(/<link\b[^>]*>/gi)) {
        if (!/\brel\s*=\s*["']?stylesheet\b/i.test(link[0])) continue;
        const href = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(link[0]);
        const value = href?.[1] ?? href?.[2] ?? href?.[3];
        if (!value || /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) continue;
        hrefs.push(value.replace(/[?#].*$/, ''));
    }
    return hrefs;
}

/** The shipped file a copy under docs/design/tokens/ must equal. */
const shippedCounterpart = (root, name) =>
    name === 'density.css'
        ? join(root, 'packages/tokens/src/density.css')
        : join(root, 'packages/tokens/src/themes', name);

/**
 * @param {string} root repository root; both sides of check 1 are derived from it
 * @returns {{ record: string; kind: 'stale-copy' | 'unkeyed-write' | 'missing-stylesheet';
 *   detail: string }[]}
 */
export function designRecordCheck(root) {
    const designDir = join(root, 'docs/design');
    const tokensDir = join(designDir, 'tokens');
    const findings = [];
    const records = readdirSync(designDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
        .map((entry) => entry.name)
        .sort();

    for (const name of records) {
        const record = posix(relative(root, join(designDir, name)));
        const html = readFileSync(join(designDir, name), 'utf8');
        // Inline <style> may satisfy an ungoverned name only; governed names need a linked sheet.
        const keyed = new Set(
            [...keyedNames(blocks(html, 'style').join('\n'))].filter(
                (key) => !GOVERNED_ATTRIBUTES.has(key),
            ),
        );

        for (const href of stylesheetHrefs(html)) {
            const path = resolve(designDir, href);
            if (!existsSync(path)) {
                findings.push({
                    record,
                    kind: 'missing-stylesheet',
                    detail: `${href} resolves to no file`,
                });
                continue;
            }
            const css = readFileSync(path);
            for (const key of keyedNames(css.toString('utf8'))) keyed.add(key);
            if (dirname(path) !== tokensDir) continue;
            const shipped = shippedCounterpart(root, path.slice(tokensDir.length + 1));
            if (!existsSync(shipped)) {
                findings.push({
                    record,
                    kind: 'stale-copy',
                    detail: `${href} has no shipped counterpart at ${posix(relative(root, shipped))}`,
                });
            } else if (!css.equals(readFileSync(shipped))) {
                findings.push({
                    record,
                    kind: 'stale-copy',
                    detail: `${href} differs from ${posix(relative(root, shipped))}`,
                });
            }
        }

        for (const attr of [...writtenNames(html)].sort()) {
            if (keyed.has(attr)) continue;
            findings.push({
                record,
                kind: 'unkeyed-write',
                detail: `writes ${attr}, which no linked stylesheet keys on`,
            });
        }
    }
    return findings;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const root = process.argv[2] ?? process.cwd();
    const findings = designRecordCheck(root);
    for (const { record, kind, detail } of findings) console.error(`${record}  ${kind}: ${detail}`);
    if (findings.length > 0) {
        console.error(`records:check found ${findings.length} problem(s)`);
        process.exit(1);
    }
    console.log('records:check clean');
}
