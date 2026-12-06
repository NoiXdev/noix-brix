import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Every component ships a test. The rule is a house rule rather than a
// preference, and a house rule that only exists in prose lasts until the first
// deadline — so this is the check.
//
// WHAT COUNTS AS A COMPONENT: a `.vue` file under
// `packages/<name>/src/components/`, or a `.tsx` file under
// `packages/react/src/components/` whose name starts with a capital letter and which is not
// itself a suite. The capital is the React convention for a component: `index.ts`,
// `variants.ts` and a lower-case helper `.tsx` are parts of something else, and a `.test.tsx`
// is the cover, not the thing covered. The React file is held to the same rules as a `.vue`
// one, and nothing below was loosened for it: its suite is `<Name>.test.tsx` (or `.test.ts`),
// or any suite in the directory that imports `./<Name>` (a `.tsx` or `.js` ending allowed).
// That is the scope on purpose:
//
//   - `packages/*` is what gets published. A component a consumer can mount is
//     the thing whose behaviour has to be pinned, because it is the thing that
//     cannot be fixed in place afterwards.
//   - `apps/*` is deliberately out of scope. The playground is private, is never
//     published, and exists to be looked at; its one automated promise is that
//     every route resolves (`apps/playground/src/routes.test.ts`). Pinning the
//     markup of a demo page would make every visual edit a test edit, and the
//     demo is the one place where looking at the screen IS the check.
//   - a `.vue` file outside `src/components/` in a package is not a component
//     but a part of something else; there are none today, and if one appears the
//     question is why it is not in `components/`.
//
// WHAT COUNTS AS A TEST: a `*.test.ts` (for React also `*.test.tsx`) in the same directory that
// declares at least one case and either is named `<Name>.test.ts` or imports `./<Name>.vue`.
// The second form is how the card set is covered: `Card.test.ts` imports all
// seven parts and mounts them together, which is the only way the composition
// means anything.
//
// Both halves of that are deliberate, and both were holes first. A suite named
// after the component but holding no case is a filename, not a promise — an
// empty `Chip.test.ts` used to satisfy this check. And "imports it" is matched
// as an import, not as a substring: a comment saying `./CardTitle.vue` is
// covered elsewhere used to count as covering it.
//
// These are regular expressions and not the TypeScript parser, so the exact
// shape of what they see is worth knowing rather than apologising for. Measured,
// by driving this module over throwaway trees:
//
//   as an import, ACCEPTED: `import X from './X.vue'`, either quote style;
//   `import type { P } from './X.vue'`; a side-effect `import './X.vue'`; a
//   named list broken over lines (the `} from` continuation); a bare `from` on
//   a continuation line; and — the honest false positives — an import on its
//   own line inside a `/* … */` block or inside a template literal.
//   REJECTED: a `//` line comment, even one quoting a whole import statement; a
//   `*`-prefixed line in a JSDoc block; the path in prose; an import written as
//   a one-line string; `export { … } from './X.vue'`; a dynamic
//   `import('./X.vue')`, assigned or not; `vi.mock()`; `require()`.
//
//   as an export (the exception guard below), ACCEPTED: any identifier inside
//   an `export { … }` clause, with or without a `from`, on one line or spread
//   over several, `X as Y` and `default as X` included — a part re-exported
//   under another name is still public API; and a declaration such as
//   `export const X` or `export type X`. REJECTED: the name in a `//` or
//   `/* … */` comment, which is what the barrel's own note about its private
//   props types is, and the name in an `import` statement. NOT SEEN AT ALL:
//   `export * from './components/…'`, which names nothing to match.
//
//   as a case, COUNTS: `it(`, `test(`, `it.each(`, `it.concurrent(` — and the
//   false positives `it(` inside a comment or inside a string, `describe('it
//   (x)')` among them. DOES NOT COUNT: a suite whose only cases are `it.skip`
//   or `it.todo`, since nothing in it runs, and a suite with neither.
//
// Closing the false positives means the TypeScript AST, which is a dependency
// this script does not have and a cost its own suite would pay. The ones that
// remain all require someone to write a real import or a real `it(` and then
// bury it in a comment or a string, which is a different act from forgetting a
// test.
//
// EXCEPTIONS are listed below, by path, each with the suite that covers it and
// the reason. They are checked, not trusted: an exception whose file or whose
// covering suite has moved is an error, and so is an exception for a component
// the package exports — a part that is public API does not get to be covered
// "through" something else.

/**
 * Components exercised by another component's suite rather than by one of their own.
 * Keep this list as short as it can be: every entry is a file nobody checks again.
 *
 * Exported so the suite can drive the exception machinery over a throwaway tree with a
 * list of its own; the check uses this one unless it is handed another.
 */
export const COVERED_INDIRECTLY = {
    'packages/vue/src/components/appearance-picker/AppearanceSegment.vue': {
        coveredBy: 'packages/vue/src/components/appearance-picker/AppearancePicker.test.ts',
        // A private sub-part with no reason to exist alone: it renders one segmented group
        // from a `group` object the picker builds, and the picker owns every piece of state
        // it shows. Its own suite would have to construct that object by hand, which is
        // fixture code asserting fixture code; the picker's suite drives it through the
        // public component, which is how a consumer reaches it too. Not exported from
        // `src/index.ts`, and the check below enforces that.
        reason: 'private sub-part, driven through AppearancePicker',
    },
    // The React twin of the entry above, for the same reason: the picker's suite drives the
    // segment through the public component, and the React barrel does not export it.
    'packages/react/src/components/appearance-picker/AppearanceSegment.tsx': {
        coveredBy: 'packages/react/src/components/appearance-picker/AppearancePicker.test.tsx',
        reason: 'private sub-part, driven through AppearancePicker',
    },
};

/** Paths (POSIX, relative to the walked root) never searched for components. */
const SKIP_NAMES = new Set(['node_modules', 'dist', 'coverage', '.git', '.turbo']);

/** Only these shapes are a component tree; see the note above. */
const VUE_COMPONENT = /^packages\/[^/]+\/src\/components\/.+\.vue$/;
const REACT_COMPONENT = /^packages\/react\/src\/components\/(?:.+\/)?[A-Z][^/]*(?<!\.test)\.tsx$/;
const isComponent = (file) => VUE_COMPONENT.test(file) || REACT_COMPONENT.test(file);

/** `Badge.tsx` -> `Badge`; `Button.vue` -> `Button`. */
const componentName = (file) => basename(file).replace(/\.(?:vue|tsx)$/, '');

/** The suffixes a suite for this component may carry. */
const suiteSuffixes = (file) => (file.endsWith('.tsx') ? ['.test.tsx', '.test.ts'] : ['.test.ts']);

const posix = (path) => path.split(sep).join('/');

function* walk(root, dir = root) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (SKIP_NAMES.has(entry.name)) continue;
        const full = join(dir, entry.name);
        if (entry.isDirectory()) yield* walk(root, full);
        else if (entry.isFile()) yield full;
    }
}

const read = (path) => readFileSync(path, 'utf8');

/** The package root of a component path, e.g. `packages/vue`. */
const packageOf = (file) => file.split('/').slice(0, 2).join('/');

/** Everything a regular expression has to be told not to read as syntax. */
const quoteRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Does this suite declare a case? `it.each` and `it.concurrent` count; a suite whose
 * cases are all `it.skip` or `it.todo` does not, because nothing in it runs. The header
 * above lists what else this matches, including the shapes it should not.
 */
const DECLARES_A_TEST = /(?<![.\w$])(?:it|test)(?!\.(?:skip|todo)\b)(?:\.[\w$]+)*\s*\(/;

/**
 * Does this suite import `./<name>` (`.vue` for a Vue component, with an optional `.tsx` or
 * `.js` ending for a React one)? Anchored at the start of a line and
 * required to open with `import` or `from`, which is the shape of a statement
 * and not of prose. The header above lists every shape this does and does not
 * accept, measured rather than assumed — read it before loosening this.
 */
function importsPath(suite, name, react) {
    const path = react
        ? `${quoteRegExp(`./${name}`)}(?:\\.(?:tsx|js))?`
        : quoteRegExp(`./${name}.vue`);
    return new RegExp(String.raw`^\s*(?:import|\}?\s*from)\s[^\n]*?(['"])${path}\1`, 'm').test(
        suite,
    );
}

/**
 * Comment text is prose and not syntax, and the guard below reads the one file most likely
 * to contain prose about exactly the names it is matching: a barrel's own note saying what
 * it deliberately does NOT export. Block comments go first so that a `//` inside one is
 * already gone; the `[^:]` guard keeps `https://` out of it.
 */
function stripComments(source) {
    return source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

/**
 * Does the barrel EXPORT `name`? Matched as an export statement rather than as a substring
 * of the file, for the same reason `importsPath` is: a comment naming the part — and the
 * real barrel opens with one, about the two props types it keeps private — satisfies a
 * substring search and proves nothing. An import does not count either; importing a part in
 * order to wrap it is how it stays private.
 *
 * Two shapes are accepted. An `export { … }` clause, with or without a `from` and over any
 * number of lines, where any identifier inside the braces is the name: `X as Y` and
 * `default as X` both count, because a part re-exported under another name is still public
 * API. And a declaration — `export const X`, `export type X`, `export function X` and the
 * rest — which a barrel of re-exports does not use today but a hand-written one would.
 *
 * Three shapes this cannot see, each of which the substring form caught by accident, through
 * the path in the `from` clause rather than through the export. `export * from
 * './components/appearance-picker'` makes the part public without naming it anywhere.
 * `export type { X } from './X.vue'` is a type-only re-export, which the `export {` match
 * above does not reach across the `type` keyword. And `export { default as Other } from
 * './X.vue'` leaves no identifier in the braces that spells the part, so the alias note
 * above reaches only the aliases that still contain its own name. No barrel in the
 * repository writes any of the three, and the exceptions are few enough to read; closing
 * the second one is a regex change plus a test, so it is wave-2 work, not a comment.
 */
function exportsName(barrel, name) {
    const source = stripComments(barrel);
    const word = new RegExp(String.raw`(?<![.\w$])${quoteRegExp(name)}(?![\w$])`);

    for (const [, clause] of source.matchAll(/\bexport\s*\{([^}]*)\}/g)) {
        if (word.test(clause)) return true;
    }

    return new RegExp(
        String.raw`\bexport\s+(?:default\s+)?(?:const|let|var|function|class|type|interface|enum)\s+${quoteRegExp(name)}(?![\w$])`,
    ).test(source);
}

/**
 * Why `file` has no cover, or `undefined` when it has: a suite in its own directory that
 * declares a case and either carries its name or imports it. A suite that names the
 * component but declares nothing gets its own message, because "add a test beside it"
 * would be wrong advice for a file that is already there.
 * @param {string} root absolute path the scan started at
 * @param {string} file component path, POSIX, relative to `root`
 * @returns {string | undefined}
 */
function coverProblem(root, file) {
    const name = componentName(file);
    const react = file.endsWith('.tsx');
    const suffixes = suiteSuffixes(file);
    const dir = dirname(file);
    const empty = [];

    for (const entry of readdirSync(resolve(root, dir), { withFileTypes: true })) {
        if (!entry.isFile() || !suffixes.some((suffix) => entry.name.endsWith(suffix))) continue;
        const suite = read(resolve(root, dir, entry.name));
        const named = suffixes.some((suffix) => entry.name === `${name}${suffix}`);
        if (!named && !importsPath(suite, name, react)) continue;
        if (DECLARES_A_TEST.test(suite)) return undefined;
        empty.push(entry.name);
    }

    if (empty.length > 0) {
        return `${empty.sort().join(' and ')} declares no test — a suite with no case in it covers nothing`;
    }
    return `no test: add ${name}.test${react ? '.tsx' : '.ts'} beside it, or import it from a suite in the same directory`;
}

/**
 * Checks every component under `root` for a test.
 * @param {string} root
 * @param {Record<string, { coveredBy: string; reason: string }>} exceptions
 * @returns {{ file: string; problem: string }[]} empty when the rule holds
 */
export function componentTestCheck(root, exceptions = COVERED_INDIRECTLY) {
    const problems = [];
    const components = [...walk(root)]
        .map((path) => posix(relative(root, path)))
        .filter(isComponent)
        .sort();

    // A scan that found nothing passes every loop below. A renamed directory is the
    // likeliest cause, and it would turn this check off without touching it.
    if (components.length === 0) {
        return [{ file: '.', problem: 'found no components at all — has the tree moved?' }];
    }

    for (const file of components) {
        const exception = exceptions[file];
        if (exception === undefined) {
            const problem = coverProblem(root, file);
            if (problem !== undefined) problems.push({ file, problem });
            continue;
        }

        // The exception's own conditions. Each one of these failing means the entry has
        // stopped being true, which is worse than having no entry: it reads as a checked
        // promise and is not one.
        if (!existsSync(resolve(root, exception.coveredBy))) {
            problems.push({
                file,
                problem: `is exempt as "${exception.reason}", but ${exception.coveredBy} is not there`,
            });
        }
        const barrel = resolve(root, packageOf(file), 'src/index.ts');
        const name = componentName(file);
        if (existsSync(barrel) && exportsName(read(barrel), name)) {
            problems.push({
                file,
                problem: `is exempt as "${exception.reason}", but ${packageOf(file)}/src/index.ts exports it — public API needs its own suite`,
            });
        }
    }

    for (const file of Object.keys(exceptions)) {
        if (!existsSync(resolve(root, file))) {
            problems.push({ file, problem: 'is listed as exempt but does not exist' });
        }
    }

    return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const root = process.argv[2] ?? process.cwd();
    const problems = componentTestCheck(root);
    for (const { file, problem } of problems) console.error(`${file}  ${problem}`);
    if (problems.length > 0) {
        console.error(`components:check found ${problems.length} problem(s)`);
        process.exit(1);
    }
    console.log('components:check clean');
}
