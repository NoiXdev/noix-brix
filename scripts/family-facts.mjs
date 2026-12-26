import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { classTokens } from './class-tokens.mjs';
import { stripComments, withoutComments } from './source-comments.mjs';

// The facts bar on each playground page (and, for the React tree, the same figures beside it): where a family came from, how big it is, what it
// drags in, how many role utilities it binds, how many fixed-palette colours it has left, and
// how many test files it has. Typed by hand these rot the day after; generated from the source
// they cannot. `pnpm facts` writes `apps/playground/src/facts.generated.json`, and
// `pnpm facts:check` (and the suite) regenerates into memory and fails on any difference.
//
// TWO FRAMEWORKS, ONE COUNTING. `familyFacts(root, framework)` reads the Vue tree
// (`packages/vue`, `.vue` and `.ts` files, writing `apps/playground/src/facts.generated.json`)
// or the React tree (`packages/react`, `.ts` and `.tsx` files, writing
// `apps/playground-react/src/facts.generated.json`). Everything below is the same for both:
// what a family is, what a role is, how a class is tokenised. Only the paths, the package
// names `deps` leaves out (`vue`; `react`, `react-dom`, and so on) and the suffixes that make a
// file a test differ, and they live in one table, `FRAMEWORKS`. A tree that holds no family
// is an error for both frameworks: a walk that found nothing must not read as a pass.
// `scripts/parity-check.mjs` compares the two trees through `familySignatures`, which is
// built from the same walk but reads more than the counts below.
//
// WHICH DIRECTORIES ARE FAMILIES: a directory under `packages/<framework>/src/components/` is a
// family exactly when the PUBLIC SURFACE reaches into it, by either of its two doors —
// the package's `src/index.ts` exports from it, or an entry in the package's `exports` map
// points into it. An internal directory (`icon/`, ADR 0013) is excluded by both, without a
// list to maintain.
//
// The second door is ADR 0014: the eighteen Vue families behind a door leave the barrel for
// `@noix-dev/brix-vue/<family>`. Seven of them import an optional peer themselves — `chart`,
// `code-editor`, `date-picker`, `image-crop-dialog`, `location-map`, `qr-code`, `rich-editor` —
// and the other eleven reach one through a family that does: `comments` through `rich-editor`,
// `point-map` through `location-map`, `calendar-view`, `gantt-chart`, `month-navigator`,
// `date-range-picker`, `date-time-picker`, `recurrence-field` and `rule-builder` through
// `date-picker`, `workflow-builder` through `rule-builder`, and `image-upload` through
// `image-crop-dialog` (`chat` keeps its family in the barrel and puts one module behind a door). The
// names are written out because the split is what rots: this sentence said "seven carry an
// optional peer, the eighth imports a family that does" when there were eight doors and the
// true split of those eight was five and three — so the total was not the only figure wrong,
// and a count nobody can check against a list is a count nobody checks.
//
// The React package takes the same doors under the same names, `@noix-dev/brix-react/<family>`
// (ADR 0014's amendment of 2026-12-08), so its exports map is read the same way: the crop dialog
// and the image upload are families there because their subpaths point into them, with the
// barrel exporting neither. Which React families are doors is that map's to say, never a count
// written here.
//
// Reading the barrel alone would have made `chart` invisible to this generator on the day it
// lands, and `FamilyPage` throws `No generated facts for "chart"` rather than rendering
// without a facts bar — two artefacts of one slice, both laid as ground for the ports,
// disagreeing about what a family is.
//
// WHAT AN INTERNAL DIRECTORY'S FACTS BELONG TO. A directory the public surface does not reach
// (`icon/`) is not a family, so a count per family directory attributes its roles to
// nobody: when the menu (then internal) moved out of `split-button`, that family reported
// `roles: 0` while its page drew a themed panel. The rule is that an internal directory's
// facts are attributed to the families that import it, as a SEPARATE entry (`composes`) and
// never merged into the family's own count. A merge would count the same lines once per
// importer wherever anything sums them, and a second entry says what a family owns and what it
// composes. An import is followed through internal directories (a family that composes one
// internal directory also composes the ones that directory imports), by non-test files only: a
// suite importing a directory does not make the
// family compose it. A family importing another family is not composition, and that now costs
// something: once an internal directory is published its relation to the families that draw it
// vanishes from `composes`, so their bars omit its roles and dependencies. A slice is owed.
//
// WHICH NAMES ARE ROLES: the `--color-<x>: var(--<x>)` entries of the `@theme inline` block in
// `packages/tokens/src/wiring.css`. Only those become utilities, so counting from the contract
// would look for classes that cannot exist (`bg-progress-high`).
//
// WHAT IS COUNTED, and what is not:
//   - `roles` and `fixed` are occurrences of a colour utility in a family's NON-test files. A
//     test file asserts classes rather than binding them. A token is split on whitespace and
//     quotes, then variants (`dark:`, `hover:`), the important marker and an opacity suffix
//     are peeled off, and what is left must be `<colour prefix>-<name>`. So a class built by
//     string concatenation is invisible, which the house style does not do.
//   - `deps` are bare package names imported by non-test files, subpaths stripped, the
//     framework itself excluded. A test's own tooling (`vitest`) is not something the component
//     drags in.
//   - `files` and `lines` cover everything in the directory, tests included, so the figures
//     match `wc -l` on it. `tests` counts `*.test.ts` (and `*.test.tsx` for React).
//   - `source` is "brix" unless `SOURCES` says otherwise. The ported forms, "upstream · <path>"
//     and "sibling · <path>", belong in that map when the first family is ported.

/**
 * What differs between the two trees. `ignoredDeps` are package names an import may name
 * without the family dragging anything in: the framework a component is written for.
 */
const FRAMEWORKS = {
    vue: {
        facts: 'apps/playground/src/facts.generated.json',
        components: 'packages/vue/src/components',
        barrel: 'packages/vue/src/index.ts',
        manifest: 'packages/vue/package.json',
        ignoredDeps: new Set(['vue']),
        testSuffixes: ['.test.ts'],
        sourceSuffixes: ['.vue', '.ts'],
        mayBeEmpty: false,
    },
    react: {
        facts: 'apps/playground-react/src/facts.generated.json',
        components: 'packages/react/src/components',
        barrel: 'packages/react/src/index.ts',
        manifest: 'packages/react/package.json',
        ignoredDeps: new Set(['react', 'react-dom']),
        testSuffixes: ['.test.ts', '.test.tsx'],
        sourceSuffixes: ['.ts', '.tsx'],
        mayBeEmpty: false,
    },
};

const framework_ = (name) => {
    const config = FRAMEWORKS[name];
    if (config === undefined) {
        throw new Error(`unknown framework "${name}": expected one of ${Object.keys(FRAMEWORKS)}`);
    }
    return config;
};

const TOKENS_CSS = 'packages/tokens/src/wiring.css';

/** @type {Record<string, string>} family -> "upstream · <path>" | "sibling · <path>" */
const SOURCES = {};

/** Tailwind utility prefixes that take a colour. `ring-offset` is matched before `ring`. */
const COLOUR_PREFIXES = [
    'ring-offset',
    'bg',
    'text',
    'border',
    'ring',
    'outline',
    'fill',
    'stroke',
    'divide',
    'from',
    'via',
    'to',
    'decoration',
    'accent',
    'caret',
    'shadow',
    'placeholder',
];

const HUES =
    'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const FIXED = new RegExp(`^(?:white|black|(?:${HUES})(?:-\\d+)?)$`);

const read = (path) => readFileSync(path, 'utf8');

/** Every target in an `exports` map, through conditions and fallback arrays alike. */
function* exportTargets(node) {
    if (typeof node === 'string') yield node;
    else if (Array.isArray(node)) for (const entry of node) yield* exportTargets(entry);
    else if (node !== null && typeof node === 'object')
        for (const entry of Object.values(node)) yield* exportTargets(entry);
}

/** Families: every `./components/<dir>` the barrel exports from or a subpath points into. */
function familyNames(root, config) {
    const barrel = resolve(root, config.barrel);
    const names = new Set();
    if (existsSync(barrel)) {
        for (const [, , name] of stripComments(read(barrel)).matchAll(
            /\bexport\b[^;]*?\bfrom\s*(['"])\.\/components\/([^/'"]+)(?:\/[^'"]*)?\1/g,
        )) {
            names.add(name);
        }
    }
    const manifest = resolve(root, config.manifest);
    if (existsSync(manifest)) {
        for (const target of exportTargets(JSON.parse(read(manifest)).exports ?? {})) {
            // `[^/*]` leaves a pattern such as `./src/components/*/index.ts` alone: `*` is
            // not a directory, and a family named from it would be a family that cannot exist.
            const match = /^\.\/src\/components\/([^/*]+)(?:\/|$)/.exec(target);
            if (match) names.add(match[1]);
        }
    }
    return [...names];
}

/**
 * The families of one tree. A tree that yields none is an error for both frameworks: a walk
 * that found nothing would otherwise read as a clean pass, and the one place that matters is
 * the comparison of the two trees. `mayBeEmpty` lets a tree opt out; neither does today.
 */
function foundFamilies(root, config) {
    const names = familyNames(root, config);
    if (names.length === 0 && !config.mayBeEmpty) {
        throw new Error(
            `found no families: neither ${config.barrel} nor ${config.manifest}'s exports reach ./components/`,
        );
    }
    return names;
}

/** The names `@theme inline` can turn into utilities. */
function roleNames(root) {
    const css = read(resolve(root, TOKENS_CSS));
    const block = css.match(/@theme\s+inline\s*\{([\s\S]*?)\n\}/);
    const names = new Set();
    for (const [, name] of (block?.[1] ?? '').matchAll(/--color-([\w-]+)\s*:\s*var\(/g)) {
        names.add(name);
    }
    if (names.size === 0) {
        throw new Error(`found no role utilities in the @theme inline block of ${TOKENS_CSS}`);
    }
    return names;
}

function* files(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) yield* files(full);
        else if (entry.isFile()) yield full;
    }
}

/**
 * Bare package names a source file imports, statically or through `import('…')`: scope kept,
 * subpath dropped, the framework's own names (`ignored`) left out.
 */
function importedPackages(source, ignored) {
    const found = new Set();
    for (const [, , spec] of withoutComments(source).matchAll(
        /(?:(?<![:\w$.-])from\s*|\bimport\s*\(?\s*)(['"])([^'"]+)\1/g,
    )) {
        if (spec.startsWith('.') || spec.startsWith('/')) continue;
        const parts = spec.split('/');
        const name = spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
        if (!ignored.has(name)) found.add(name);
    }
    return found;
}

/** Index of the `)` closing the `(` at `open`, or -1. */
function closingParen(text, open) {
    let depth = 0;
    for (let i = open; i < text.length; i++) {
        if (text[i] === '(') depth++;
        else if (text[i] === ')' && --depth === 0) return i;
    }
    return -1;
}

/**
 * Drops every `color-mix(...)` that has a `var(--…)` operand. Such a mix follows the theme,
 * so a `black` or `#fff` beside the variable is a mix endpoint and not a hardcoded colour.
 * This is the one exception to "a literal inside an arbitrary value counts". A mix of two
 * literals has no role in it and stays.
 */
function withoutThemedMixes(value) {
    let out = value;
    for (let at = out.indexOf('color-mix('); at !== -1; at = out.indexOf('color-mix(', at + 1)) {
        const open = at + 'color-mix'.length;
        const close = closingParen(out, open);
        if (close === -1) break;
        const inner = out.slice(open + 1, close);
        if (inner.includes('var(--')) {
            out = out.slice(0, at) + out.slice(close + 1);
            at = -1;
        }
    }
    return out;
}

const COLOUR_LITERAL =
    /#[0-9a-f]{3,8}(?![\w-])|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|(?<![\w-])(?:white|black)(?![\w-])/i;

/** An arbitrary-value colour utility: `<prefix>-[…]`, variants and `!` before it. */
const ARBITRARY = new RegExp(`(?<![\\w-])(?:${COLOUR_PREFIXES.join('|')})-\\[([^\\]\\s]*)\\]`, 'g');

/**
 * Count role and fixed-palette colour utilities in one source file, and list each one as it is
 * written (variants, `!` and opacity suffix kept) so a port can be compared token by token.
 * @returns {{ roles: number, fixed: number, tokens: string[] }}
 */
function colourUtilities(raw, roles) {
    let role = 0;
    let fixed = 0;
    const tokens = [];
    // Arbitrary values first: they hold spaces-free text with parentheses and commas the
    // tokenizer below would tear apart, and they are the one place a literal hides. The word
    // they sit in, variants and all, is what is listed.
    const source = withoutComments(raw).replace(ARBITRARY, (match, value, offset, whole) => {
        const literal = COLOUR_LITERAL.test(withoutThemedMixes(value));
        if (literal) fixed++;
        // The count above is what the facts files hold. The list below is wider: an arbitrary
        // value that names a role (`bg-[var(--primary)]`, a themed `color-mix`) is a binding
        // the port must keep, though it is neither a role utility nor a fixed colour.
        if (literal || COLOUR_LITERAL.test(value) || value.includes('var(--')) {
            const start = whole.slice(0, offset).search(/[^\s'"`]*$/);
            const end = offset + match.length;
            const tail = whole.slice(end).search(/[\s'"`]/);
            tokens.push(whole.slice(start, tail === -1 ? whole.length : end + tail));
        }
        return ' ';
    });
    for (const word of source.split(/[\s'"`<>{}(),;=]+/)) {
        // Peel variants (`dark:`, `hover:`, `aria-invalid:`), `!` and an opacity suffix.
        const token = word
            .split(':')
            .pop()
            .replace(/^!/, '')
            .replace(/\/[\w.[\]%]+$/, '');
        const prefix = COLOUR_PREFIXES.find((p) => token.startsWith(`${p}-`));
        if (prefix === undefined) continue;
        const name = token.slice(prefix.length + 1);
        if (roles.has(name)) {
            role++;
            tokens.push(word);
        } else if (FIXED.test(name)) {
            fixed++;
            tokens.push(word);
        }
    }
    return { roles: role, fixed, tokens };
}

/** Directories under `components/`, whether or not the public surface reaches them. */
function allDirectories(root, config) {
    const base = resolve(root, config.components);
    if (!existsSync(base)) return [];
    return readdirSync(base, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
}

/** The sibling directories a source file imports: `../<dir>` and `../<dir>/<anything>`. */
function siblingImports(source) {
    const found = new Set();
    for (const [, , name] of withoutComments(source).matchAll(
        /(?:\bfrom\s*|\bimport\s*)(['"])\.\.\/([^/'"]+)(?:\/[^'"]*)?\1/g,
    )) {
        found.add(name);
    }
    return found;
}

/** Everything one directory holds: its own figures, and which siblings its code imports. */
function directoryFacts(dir, roles, config) {
    const facts = { files: 0, lines: 0, tests: 0, roles: 0, fixed: 0 };
    const deps = new Set();
    const siblings = new Set();
    for (const file of files(dir)) {
        const text = read(file);
        facts.files++;
        facts.lines += text.split('\n').length - 1;
        if (config.testSuffixes.some((suffix) => file.endsWith(suffix))) {
            facts.tests++;
            continue;
        }
        for (const dep of importedPackages(text, config.ignoredDeps)) deps.add(dep);
        for (const sibling of siblingImports(text)) siblings.add(sibling);
        const counted = colourUtilities(text, roles);
        facts.roles += counted.roles;
        facts.fixed += counted.fixed;
    }
    return { facts, deps: [...deps].sort(), siblings };
}

/**
 * @typedef {{ files: number, lines: number, tests: number, roles: number, fixed: number, deps: string[] }} Composed
 * @typedef {{ source: string, files: number, lines: number, deps: string[], roles: number, fixed: number, tests: number, composes: Record<string, Composed> }} Facts
 * @param {string} root
 * @param {'vue' | 'react'} [framework]
 * @returns {Record<string, Facts>}
 */
export function familyFacts(root, framework = 'vue') {
    const config = framework_(framework);
    const names = foundFamilies(root, config);
    if (names.length === 0) return {};
    const roles = roleNames(root);
    const families = new Set(names);
    const internal = allDirectories(root, config).filter((name) => !families.has(name));
    const read_ = (name) => directoryFacts(resolve(root, config.components, name), roles, config);
    const inner = Object.fromEntries(internal.map((name) => [name, read_(name)]));

    /** The internal directories a set of imports reaches, through other internal directories. */
    const reach = (siblings) => {
        const reached = new Set();
        const queue = [...siblings].filter((name) => name in inner);
        while (queue.length > 0) {
            const name = queue.pop();
            if (reached.has(name)) continue;
            reached.add(name);
            for (const next of inner[name].siblings) if (next in inner) queue.push(next);
        }
        return reached;
    };

    const result = {};
    for (const name of names.sort()) {
        const own = read_(name);
        const composes = {};
        for (const dir of [...reach(own.siblings)].sort()) {
            composes[dir] = { ...inner[dir].facts, deps: inner[dir].deps };
        }
        result[name] = {
            source: SOURCES[name] ?? 'brix',
            ...own.facts,
            deps: own.deps,
            composes,
        };
    }
    return result;
}

/**
 * The literal `data-slot` values of one source file: `data-slot="x"`, `:data-slot="'x'"`,
 * `data-slot={'x'}` and an object key `'data-slot': 'x'`. A CSS selector (`[data-slot='x']`)
 * is a reference to a slot, not a declaration of one, and is left out.
 */
function slotValues(source) {
    const found = [];
    const text = withoutComments(source);
    for (const [, value] of text.matchAll(
        /(?<!\[)data-slot['"]?\s*[=:]\s*[{"']*['"`]([\w-]+)['"`]/g,
    )) {
        found.push(value);
    }
    // An expression (`data-slot={a ? 'x' : 'y'}`, `:data-slot="a ? 'x' : 'y'"`): every string
    // literal inside it. A name read from a variable has no literal and is not seen.
    const literals = (expression) => {
        for (const [, a, b] of expression.matchAll(/'([\w-]+)'|`([\w-]+)`/g)) found.push(a ?? b);
    };
    for (const [, expression] of text.matchAll(/(?:^|[\s:])data-slot\s*=\s*"([^"]*)"/g)) {
        if (/^\s*[\w-]+\s*$/.test(expression)) continue;
        literals(expression);
    }
    for (const at of text.matchAll(/(?<![\w-])data-slot\s*=\s*\{/g)) {
        const open = at.index + at[0].length - 1;
        let depth = 0;
        let close = open;
        for (; close < text.length; close++) {
            if (text[close] === '{') depth++;
            else if (text[close] === '}' && --depth === 0) break;
        }
        literals(text.slice(open + 1, close));
    }
    return found;
}

/**
 * The names a family's `index.ts` exports, types included: `export const X`, `export type X`,
 * `export { X }`, `export { default as X } from './X.vue'`, `export type { X } from`. The name
 * is what a consumer imports, so `a as b` is `b`.
 */
function exportedNames(source, family) {
    const text = stripComments(source);
    if (/\bexport\s*\*/.test(text)) {
        throw new Error(
            `${family}: a family index may not \`export *\`: its names cannot be listed`,
        );
    }
    const names = new Set();
    for (const [, name] of text.matchAll(
        /\bexport\s+(?:declare\s+)?(?:const\s+enum|const|let|var|function\*?|async\s+function|class|abstract\s+class|enum|interface|type)\s+([A-Za-z_$][\w$]*)/g,
    )) {
        names.add(name);
    }
    for (const [, list] of text.matchAll(/\bexport\s+(?:type\s+)?\{([^}]*)\}/g)) {
        for (const item of list.split(',')) {
            const name = item
                .trim()
                .replace(/^type\s+/, '')
                .split(/\s+as\s+/)
                .pop();
            if (name !== '' && name !== 'default') names.add(name);
        }
    }
    return [...names].sort();
}

/**
 * What a port cannot change, per family: every class utility as written (a sorted multiset),
 * the `data-slot` values (sorted, unique) and the names the family's `index.ts` exports. The
 * counts the facts files hold are a coarser view of the same walk.
 * @typedef {{ tokens: string[], slots: string[], exports: string[] }} Signature
 * @param {string} root
 * @param {'vue' | 'react'} framework
 * @returns {Record<string, Signature>}
 */
export function familySignatures(root, framework) {
    const config = framework_(framework);
    const names = foundFamilies(root, config);
    if (names.length === 0) return {};
    const result = {};
    for (const name of names.sort()) {
        const dir = resolve(root, config.components, name);
        const sources = [];
        const slots = new Set();
        for (const file of files(dir)) {
            if (config.testSuffixes.some((suffix) => file.endsWith(suffix))) continue;
            if (!config.sourceSuffixes.some((suffix) => file.endsWith(suffix))) continue;
            const text = read(file);
            sources.push({ path: file, text });
            for (const slot of slotValues(text)) slots.add(slot);
        }
        const index = join(dir, 'index.ts');
        result[name] = {
            tokens: classTokens(sources),
            slots: [...slots].sort(),
            exports: existsSync(index) ? exportedNames(read(index), name) : [],
        };
    }
    return result;
}

/**
 * Directories with an `index.ts` that the public surface does not reach, and the names of
 * every directory under `components/` (the internal ones included), so a caller can tell a
 * forgotten export from a directory that is internal by design.
 * @returns {{ unreached: string[], directories: string[] }}
 */
export function unreachedDirectories(root, framework) {
    const config = framework_(framework);
    const families = new Set(familyNames(root, config));
    const directories = allDirectories(root, config).sort();
    const unreached = directories.filter(
        (name) =>
            !families.has(name) && existsSync(resolve(root, config.components, name, 'index.ts')),
    );
    return { unreached, directories };
}

const sortKeys = (value) =>
    Array.isArray(value)
        ? value.map(sortKeys)
        : value !== null && typeof value === 'object'
          ? Object.fromEntries(
                Object.keys(value)
                    .sort()
                    .map((key) => [key, sortKeys(value[key])]),
            )
          : value;

/** The committed text: keys sorted, then Prettier's own output so `format:check` is clean. */
export async function renderFacts(facts, framework = 'vue') {
    const path = fileURLToPath(new URL(`../${framework_(framework).facts}`, import.meta.url));
    const options = (await resolveConfig(path)) ?? {};
    return format(JSON.stringify(sortKeys(facts)), { ...options, filepath: path });
}

/** A line diff of two texts, `-` for the committed file and `+` for what the tree says. */
function lineDiff(committed, generated) {
    const a = committed.split('\n');
    const b = generated.split('\n');
    const lcs = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) {
        for (let j = b.length - 1; j >= 0; j--) {
            lcs[i][j] =
                a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
        }
    }
    const out = [];
    let i = 0;
    let j = 0;
    while (i < a.length || j < b.length) {
        if (i < a.length && j < b.length && a[i] === b[j]) {
            i++;
            j++;
        } else if (j >= b.length || (i < a.length && lcs[i + 1][j] >= lcs[i][j + 1]))
            out.push(`- ${a[i++]}`);
        else out.push(`+ ${b[j++]}`);
    }
    return out.join('\n');
}

/**
 * Regenerates into memory and compares with the committed file. Never writes.
 * @param {string} root
 * @param {'vue' | 'react'} [framework]
 * @returns {Promise<string[]>} empty when the committed file is current
 */
export async function checkFacts(root, framework = 'vue') {
    const factsPath = framework_(framework).facts;
    const generated = await renderFacts(familyFacts(root, framework), framework);
    const path = resolve(root, factsPath);
    const committed = existsSync(path) ? read(path) : '';
    if (committed === generated) return [];
    return [
        `${factsPath} is stale: it does not match the source. Run \`pnpm facts\` and commit it.\n` +
            lineDiff(committed, generated),
    ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
    const flag = process.argv.indexOf('--framework');
    const chosen = flag === -1 ? Object.keys(FRAMEWORKS) : [process.argv[flag + 1]];
    if (process.argv.includes('--check')) {
        let failed = false;
        for (const framework of chosen) {
            const problems = await checkFacts(root, framework);
            for (const problem of problems) console.error(problem);
            if (problems.length > 0) failed = true;
            else console.log(`facts:check clean (${framework})`);
        }
        if (failed) process.exit(1);
    } else {
        for (const framework of chosen) {
            const path = framework_(framework).facts;
            writeFileSync(
                resolve(root, path),
                await renderFacts(familyFacts(root, framework), framework),
            );
            console.log(`wrote ${path}`);
        }
    }
}
