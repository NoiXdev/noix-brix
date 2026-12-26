import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { familySignatures, unreachedDirectories } from './family-facts.mjs';

// The React package is a port of the Vue one, family by family, and a port that drifts is a
// design system with two looks. This reads both component trees (`family-facts.mjs`,
// `familySignatures`) and fails when a ported family no longer matches its twin.
//
// WHAT IS COMPARED is what a port cannot change, though the two trees are written in two
// syntaxes (`class="…"` against `className={…}`, a template against JSX):
//   - `tokens`: EVERY utility a family writes in a class position (`scripts/class-tokens.mjs`
//     says which), as written: variants, `!`, opacity suffix and arbitrary values kept, as a
//     multiset. A dropped `focus-visible:ring-2`, `ring-offset-2`, `ring-inset`,
//     `disabled:opacity-50`, `z-50` or `px-3` fails with every colour unchanged; so does a
//     swapped role, `hover:bg-primary/20` against `/30`, an extra `bg-white`, and
//     `dark:hover:x` against `hover:dark:x`. Order within the family is not compared: the two
//     syntaxes order a class string differently for no reason of design.
//   - `slots`: the literal `data-slot` values. A part that lost its slot loses the selectors
//     (and the density rules) that reach it.
//   - `exports`: the names the family's `index.ts` exports, types included. A consumer who
//     knows one package imports the same names from the other.
//
// WHAT FAILS, AND WHAT DOES NOT:
//   - `missing`: a Vue family with no React twin yet. That is progress still to make, not a
//     failure; it is printed (`ported N of M`) so the count is visible, and exits 0.
//   - `unknown`: a React family with no Vue twin. The port has nothing to be compared with,
//     which is a mistake in a name or a family invented on the wrong side. Fails.
//   - `mismatched`: a ported family whose `tokens`, `slots` or `exports` differ. Fails, and
//     names what each side has alone.
//   - `stale`: an exception for a family that does not exist, or whose field matches anyway.
//     Fails: an exception nobody needs is a hole nobody sees.
//   - `unexported`: a React directory with an `index.ts` that the React barrel and exports
//     map do not reach while its Vue twin is a family: the port exists and nobody can import
//     it. Fails. The same directory with no Vue twin at all is `unknown`; one that is internal
//     on the Vue side too (`icon`) is not a family on either side and passes.
//   - A React tree with no family at all is an error (`familySignatures` throws), never a pass.
//   - `icons`: the names the two `./icons` doors (`src/icons.ts`) export differ, or one package
//     has the door and the other does not. The glyphs are no family, so nothing above compares
//     them, and the door promises one set in both packages (ADR 0013's amendment of
//     2026-12-26). Fails, and names what each side has alone. A tree with neither door passes.
//
// LIMITS. The comparison is per family, not per part: two branches swapped, or a `data-slot`
// dropped from one of two parts that share its value, passes. A `data-slot` written as a
// literal, or as an expression holding string literals (`{a ? 'x' : 'y'}`), is compared; one
// read from a variable (`data-slot={slot}`) has no literal to read and is not seen. A class is
// read where a class position names it, and a constant or function of the family's own
// directory is read where it is used; a string reached any other way (another directory's
// constant, a property, a call result, a call's arguments, concatenation) is not seen.
//
// EXCEPTIONS are keyed by family, each naming ONE field and why it may differ. The list is
// empty on purpose and pinned by name in the suite: a legitimate difference (a utility the
// Vue template spells in a form the tokenizer does not see, say) is a visible edit with a
// reason, never a loosened comparison.

const FIELDS = ['tokens', 'slots', 'exports'];

/** @type {Record<string, { field: 'tokens' | 'slots' | 'exports'; why: string }>} */
export const EXCEPTIONS = {};

/** What each side holds alone, as multisets: `[1, 1]` against `[1]` leaves one `1` on the left. */
function multisetDifference(left, right) {
    const remaining = new Map();
    for (const item of right) remaining.set(item, (remaining.get(item) ?? 0) + 1);
    const only = [];
    for (const item of left) {
        const count = remaining.get(item) ?? 0;
        if (count > 0) remaining.set(item, count - 1);
        else only.push(item);
    }
    return only.sort();
}

/**
 * @typedef {{ tokens: string[]; slots: string[]; exports: string[] }} Signature
 * @param {Record<string, Signature>} vue
 * @param {Record<string, Signature>} react
 * @param {Record<string, { field: string; why: string }>} exceptions
 * @returns {{ missing: string[]; unknown: string[]; mismatched: { family: string; field: 'tokens' | 'slots' | 'exports'; onlyVue: string[]; onlyReact: string[] }[]; stale: string[] }}
 */
export function parity(vue, react, exceptions = EXCEPTIONS) {
    const missing = [];
    const unknown = Object.keys(react)
        .filter((family) => !(family in vue))
        .sort();
    const mismatched = [];
    const excepted = new Set();
    for (const family of Object.keys(vue).sort()) {
        if (!(family in react)) {
            missing.push(family);
            continue;
        }
        for (const field of FIELDS) {
            const onlyVue = multisetDifference(vue[family][field], react[family][field]);
            const onlyReact = multisetDifference(react[family][field], vue[family][field]);
            if (onlyVue.length === 0 && onlyReact.length === 0) continue;
            if (exceptions[family]?.field === field) {
                excepted.add(family);
                continue;
            }
            mismatched.push({ family, field, onlyVue, onlyReact });
        }
    }
    const stale = Object.keys(exceptions)
        .filter((family) => !excepted.has(family))
        .sort();
    return { missing, unknown, mismatched, stale };
}

/**
 * The names a door module exports, read from its `export { … } from '…'` statements, sorted.
 * `null` when the file does not exist.
 */
export function doorNames(file) {
    if (!existsSync(file)) return null;
    const source = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
    const names = [];
    for (const [, list] of source.matchAll(/export\s*\{([^}]*)\}\s*from/g)) {
        for (const part of list.split(',')) {
            const name = part
                .trim()
                .split(/\s+as\s+/)
                .pop();
            if (name) names.push(name);
        }
    }
    return names.sort();
}

/** Compares the two `./icons` doors under `root`: `null` when they agree. */
export function iconsParity(root) {
    const vue = doorNames(resolve(root, 'packages/vue/src/icons.ts'));
    const react = doorNames(resolve(root, 'packages/react/src/icons.ts'));
    if (vue === null && react === null) return null;
    const onlyVue = (vue ?? []).filter((name) => !(react ?? []).includes(name));
    const onlyReact = (react ?? []).filter((name) => !(vue ?? []).includes(name));
    const absent = vue === null ? 'vue' : react === null ? 'react' : null;
    if (absent === null && onlyVue.length === 0 && onlyReact.length === 0) return null;
    return { absent, onlyVue, onlyReact };
}

/** Reads both component trees under `root` and compares them. */
export function parityCheck(root, exceptions = EXCEPTIONS) {
    const vue = familySignatures(root, 'vue');
    const result = parity(vue, familySignatures(root, 'react'), exceptions);
    const react = unreachedDirectories(root, 'react').unreached;
    const vueDirectories = new Set(unreachedDirectories(root, 'vue').directories);
    const unexported = react.filter((name) => name in vue);
    const unknown = react.filter((name) => !(name in vue) && !vueDirectories.has(name));
    return {
        ...result,
        unknown: [...result.unknown, ...unknown].sort(),
        unexported,
        icons: iconsParity(root),
    };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const root = process.argv[2] ?? process.cwd();
    const vueTotal = Object.keys(familySignatures(resolve(root), 'vue')).length;
    const { missing, unknown, mismatched, stale, unexported, icons } = parityCheck(root);
    console.log(`ported ${vueTotal - missing.length} of ${vueTotal}`);
    if (missing.length > 0) console.log(`not ported yet: ${missing.join(', ')}`);
    for (const family of unknown) {
        console.error(`${family}: a React family with no Vue twin`);
    }
    for (const { family, field, onlyVue, onlyReact } of mismatched) {
        console.error(
            `${family}: ${field} differ; only in Vue: [${onlyVue.join(', ')}]; only in React: [${onlyReact.join(', ')}]`,
        );
    }
    for (const family of unexported) {
        console.error(
            `${family}: a React family that is not exported from the barrel or exports map`,
        );
    }
    for (const family of stale) {
        console.error(
            `${family}: an exception that excuses nothing (no such family, or no difference)`,
        );
    }
    if (icons !== null) {
        const side = icons.absent === null ? '' : ` (no door in ${icons.absent})`;
        console.error(
            `icons: the two doors differ${side}; only in Vue: [${icons.onlyVue.join(', ')}]; only in React: [${icons.onlyReact.join(', ')}]`,
        );
    }
    if (
        unknown.length > 0 ||
        unexported.length > 0 ||
        mismatched.length > 0 ||
        stale.length > 0 ||
        icons !== null
    ) {
        console.error('parity:check found a difference');
        process.exit(1);
    }
}
