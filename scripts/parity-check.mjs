import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The React package is a port of the Vue one, family by family, and a port that drifts is a
// design system with two looks. This compares the two generated facts files
// (`apps/playground/src/facts.generated.json` and
// `apps/playground-react/src/facts.generated.json`, see `family-facts.mjs`) and fails when a
// ported family no longer matches its twin.
//
// WHY COUNTS AND NOT STRINGS. The two trees are written in two syntaxes (`class="…"` against
// `className={…}`, a template against JSX), so a comparison of the class text would flag every
// honest difference of form and learn nothing. What cannot differ without the port being wrong
// is how many role utilities a family binds (`roles`) and how many fixed-palette colours it
// still has (`fixed`): a missing `bg-primary` is a surface that no longer follows the theme,
// and an extra `bg-white` is one that never will. Those two figures are counted the same way
// for both frameworks, which is the only reason they can be compared.
//
// WHAT FAILS, AND WHAT DOES NOT:
//   - `missing`: a Vue family with no React twin yet. That is progress still to make, not a
//     failure; it is printed (`ported N of M`) so the count is visible, and exits 0.
//   - `unknown`: a React family with no Vue twin. The port has nothing to be compared with,
//     which is a mistake in a name or a family invented on the wrong side. Fails.
//   - `mismatched`: a ported family whose `roles` or `fixed` differs. Fails.
//
// EXCEPTIONS are keyed by family, each naming ONE field and why it may differ. The list is
// empty on purpose and pinned by name in the suite: a legitimate difference (a utility the
// Vue template spells in a form the tokenizer does not see, say) is a visible edit with a
// reason, never a loosened comparison.

const FIELDS = ['roles', 'fixed'];
const VUE_FACTS = 'apps/playground/src/facts.generated.json';
const REACT_FACTS = 'apps/playground-react/src/facts.generated.json';

/** @type {Record<string, { field: 'roles' | 'fixed'; why: string }>} */
export const EXCEPTIONS = {};

/**
 * @param {Record<string, { roles: number; fixed: number }>} vueFacts
 * @param {Record<string, { roles: number; fixed: number }>} reactFacts
 * @param {Record<string, { field: string; why: string }>} exceptions
 * @returns {{ missing: string[]; unknown: string[]; mismatched: { family: string; field: 'roles' | 'fixed'; vue: number; react: number }[] }}
 */
export function parity(vueFacts, reactFacts, exceptions = EXCEPTIONS) {
    const missing = [];
    const unknown = Object.keys(reactFacts)
        .filter((family) => !(family in vueFacts))
        .sort();
    const mismatched = [];
    for (const family of Object.keys(vueFacts).sort()) {
        if (!(family in reactFacts)) {
            missing.push(family);
            continue;
        }
        for (const field of FIELDS) {
            if (exceptions[family]?.field === field) continue;
            const vue = vueFacts[family][field];
            const react = reactFacts[family][field];
            if (vue !== react) mismatched.push({ family, field, vue, react });
        }
    }
    return { missing, unknown, mismatched };
}

/** Reads both committed facts files under `root` and compares them. */
export function parityCheck(root, exceptions = EXCEPTIONS) {
    const read = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'));
    return parity(read(VUE_FACTS), read(REACT_FACTS), exceptions);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const root = process.argv[2] ?? process.cwd();
    const vueTotal = Object.keys(JSON.parse(readFileSync(resolve(root, VUE_FACTS), 'utf8'))).length;
    const { missing, unknown, mismatched } = parityCheck(root);
    console.log(`ported ${vueTotal - missing.length} of ${vueTotal}`);
    if (missing.length > 0) console.log(`not ported yet: ${missing.join(', ')}`);
    for (const family of unknown) {
        console.error(`${family}: a React family with no Vue twin`);
    }
    for (const { family, field, vue, react } of mismatched) {
        console.error(`${family}: ${field} is ${vue} in Vue and ${react} in React`);
    }
    if (unknown.length > 0 || mismatched.length > 0) {
        console.error('parity:check found a difference');
        process.exit(1);
    }
}
