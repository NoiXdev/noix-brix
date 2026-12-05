import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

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
// file a test differ, and they live in one table, `FRAMEWORKS`. The React tree may hold no
// family yet, and that is valid: its file is then `{}`. The Vue tree holding none is an error,
// as it always was. `scripts/parity-check.mjs` compares the two files.
//
// WHICH DIRECTORIES ARE FAMILIES: a directory under `packages/<framework>/src/components/` is a
// family exactly when the PUBLIC SURFACE reaches into it, by either of its two doors —
// the package's `src/index.ts` exports from it, or an entry in the package's `exports` map
// points into it. An internal directory (`icon/`, ADR 0013) is excluded by both, without a
// list to maintain.
//
// The second door is ADR 0014: the nine families behind a door leave the barrel for
// `@noix-dev/brix-vue/<family>`. Five of them import an optional peer themselves — `chart`,
// `code-editor`, `date-picker`, `image-crop-dialog`, `rich-editor` — and the other four reach
// one through a family that does: `comments` through `rich-editor`, `date-range-picker` and
// `date-time-picker` through `date-picker`, `image-upload` through `image-crop-dialog`. The
// names are written out because the split is what rots: this sentence said "seven carry an
// optional peer, the eighth imports a family that does" when there were eight doors and the
// true split of those eight was five and three — so the total was not the only figure wrong,
// and a count nobody can check against a list is a count nobody checks.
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
// `packages/tokens/src/index.css`. Only those become utilities, so counting from the contract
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
        mayBeEmpty: false,
    },
    react: {
        facts: 'apps/playground-react/src/facts.generated.json',
        components: 'packages/react/src/components',
        barrel: 'packages/react/src/index.ts',
        manifest: 'packages/react/package.json',
        ignoredDeps: new Set(['react', 'react-dom']),
        testSuffixes: ['.test.ts', '.test.tsx'],
        mayBeEmpty: true,
    },
};

const framework_ = (name) => {
    const config = FRAMEWORKS[name];
    if (config === undefined) {
        throw new Error(`unknown framework "${name}": expected one of ${Object.keys(FRAMEWORKS)}`);
    }
    return config;
};

const TOKENS_CSS = 'packages/tokens/src/index.css';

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

/** Comment text is prose, and a barrel's notes name the very paths this reads. */
function stripComments(source) {
    return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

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
        /(?:(?<![:\w$.])from\s*|\bimport\s*\(?\s*)(['"])([^'"]+)\1/g,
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
 * Comments are prose: `//` and block comments in TypeScript, `<!-- -->` in a template.
 * A comment saying "not bg-white" must not count as a binding.
 */
const withoutComments = (source) => stripComments(source).replace(/<!--[\s\S]*?-->/g, ' ');

/** Count role and fixed-palette colour utilities in one source file. */
function colourUtilities(raw, roles) {
    let role = 0;
    let fixed = 0;
    // Arbitrary values first: they hold spaces-free text with parentheses and commas the
    // tokenizer below would tear apart, and they are the one place a literal hides.
    const source = withoutComments(raw).replace(ARBITRARY, (_, value) => {
        if (COLOUR_LITERAL.test(withoutThemedMixes(value))) fixed++;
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
        if (roles.has(name)) role++;
        else if (FIXED.test(name)) fixed++;
    }
    return { roles: role, fixed };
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
    const names = familyNames(root, config);
    if (names.length === 0) {
        if (config.mayBeEmpty) return {};
        throw new Error(
            `found no families: neither ${config.barrel} nor ${config.manifest}'s exports reach ./components/`,
        );
    }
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
