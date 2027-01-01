import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// A hand-written total standing beside a generated one. `facts:check` and `theme:check` guard
// the generated side; nothing guarded a sentence that counts, and four record errors in one
// slice came out of that gap: the catalogue's line total went stale the moment someone added a
// comment, the role and pair counts are repeated in prose, and the gate-pair ordinals in
// CLAUDE.md contradicted the block three lines above them.
//
// So this walks the other way: it derives each number from the source that owns it and then
// requires the prose to agree.
//
//   families and lines            <- apps/playground/src/facts.generated.json
//   the internal directories      <- the same file, each directory counted once
//   lib/                          <- the directory itself, newlines in every file
//   roles, pairs and indicators   <- packages/tokens/src/contract.json
//
// WHAT IT CHECKS IS A CLAIM, NOT A NUMBER, and that is the whole design. Each entry below
// carries a regular expression anchored on the words around the figure, and a claim that
// **matches nothing** fails exactly as loudly as one that matches the wrong figure. A check
// that silently passed when a sentence was reworded would be worth less than no check: it
// would read as a guarded number and not be one. When a sentence legitimately moves, move its
// pattern with it — do not delete the entry.
//
// Numbers are written both ways in this repository (`26 families`, `eight entries`), so a
// capture is read as digits, as digits with thousands separators, or as an English word up to
// twenty. Anything else is reported rather than guessed at.
//
// It does not try to find every number in every document. It covers the ones that are
// derivable from a generated file, which is the class the errors came from; a figure that
// nothing generates (a contrast reading, a line number) is not checkable this way and belongs
// to the measurement rules in CLAUDE.md instead.

const FACTS = 'apps/playground/src/facts.generated.json';
const CONTRACT = 'packages/tokens/src/contract.json';
// The contract's keys that hold names a theme binds rather than readability entries.
const NAME_KEYS = ['roles', 'optionalRoles'];
const LIB = 'packages/vue/src/lib';
const SPEC = 'docs/specs/2026-11-25-wave-2-component-catalogue.md';

const WORDS = {
    zero: 0,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    eleven: 11,
    twelve: 12,
    thirteen: 13,
    fourteen: 14,
    fifteen: 15,
    sixteen: 16,
    seventeen: 17,
    eighteen: 18,
    nineteen: 19,
    twenty: 20,
};

/** A capture as a number: `26`, `14,719` or `eight`. `null` when it is none of those. */
export function readNumber(text) {
    const word = WORDS[text.trim().toLowerCase()];
    if (word !== undefined) return word;
    if (/^\d{1,3}(,\d{3})*$/.test(text.trim()) || /^\d+$/.test(text.trim())) {
        return Number(text.trim().replace(/,/g, ''));
    }

    return null;
}

/**
 * Newlines in every file under `dir`, tests included, however deep: the count `family-facts.mjs`
 * makes for a family's directory, so the two read alike. A directory that is not there is 0,
 * which is the case of a fixture tree that has no `lib/` to count.
 */
function countLines(dir) {
    if (!existsSync(dir)) return 0;

    return readdirSync(dir, { withFileTypes: true }).reduce(
        (sum, entry) =>
            sum +
            (entry.isDirectory()
                ? countLines(join(dir, entry.name))
                : readFileSync(join(dir, entry.name), 'utf8').split('\n').length - 1),
        0,
    );
}

/**
 * The figures the generated sources state. `lines` is the sum of each family's own `lines`,
 * which is what `family-facts.mjs` counts and what the spec quotes; the lines of an internal
 * directory a family composes are **not** added in, because that would count one directory
 * once per importer.
 */
export function derive(root) {
    const facts = JSON.parse(readFileSync(resolve(root, FACTS), 'utf8'));
    const contract = JSON.parse(readFileSync(resolve(root, CONTRACT), 'utf8'));
    const families = Object.values(facts);

    // The other side of the line the comment above draws. A family's own `lines` never
    // includes a directory it composes; those directories are counted here instead, each one
    // ONCE however many families import it, and the busiest has well over a dozen importers —
    // stated that way on purpose, because an exact count here is a figure no gate reads and
    // this file exists because of figures no gate reads. The generated
    // file repeats a directory's record under every importer, so the copies are checked
    // against each other rather than trusted: if they ever disagreed, summing whichever came
    // first would hold the prose to a number no reading produced.
    const internal = new Map();
    for (const family of families) {
        for (const [directory, record] of Object.entries(family.composes ?? {})) {
            const seen = internal.get(directory);
            if (seen !== undefined && seen !== record.lines) {
                throw new Error(
                    `facts: internal directory ${directory} is ${seen} lines under one importer and ${record.lines} under another`,
                );
            }
            internal.set(directory, record.lines);
        }
    }

    return {
        families: families.length,
        lines: families.reduce((sum, family) => sum + family.lines, 0),
        internalDirectories: internal.size,
        internalLines: [...internal.values()].reduce((sum, lines) => sum + lines, 0),
        // One figure per directory, keyed by its own name, so that adding a directory adds a
        // figure instead of needing this file edited — and the suite fails until a claim
        // names it.
        ...Object.fromEntries([...internal].map(([name, lines]) => [`internal:${name}`, lines])),
        // `facts` is an object keyed by family name; `roles` and `pairs` are both arrays, of
        // `{ token, modes }` and of pair records. An earlier revision of this comment said
        // `roles` was an object and counted it with `Object.keys`, which gives the right number
        // for an array too — so the code was right and the comment was a claim about a shape
        // nothing had checked. The fixture in the suite builds the real one.
        // `lib/` is public API (`createSessionMonitor`, `createUpdateCheck`) that no family owns
        // and `family-facts.mjs` does not walk, because it only reads `src/components/`. It is
        // not an internal directory in that file's sense, so it is read from the directory
        // itself rather than from the facts, and it is NOT added to `internalLines`.
        lib: countLines(resolve(root, LIB)),
        roles: contract.roles.length,
        pairs: contract.pairs.length,
        // The second kind of entry: an indicator against what surrounds it, at the
        // 3:1 of WCAG 1.4.11. Counted separately from `pairs`, because the two carry
        // different floors and the prose names them apart.
        indicators: contract.indicators.length,
        // HOW MANY KINDS OF READABILITY ENTRY the contract holds, from its own top-level keys.
        // `roles` and `optionalRoles` are left out by name and nothing else is: those two keys
        // are the NAME contract — every theme binds every role, invariant 1, and may bind the
        // optional ones with a fallback — and the size of the first is the `roles` figure
        // above. Every other top-level key is a kind of readability promise, which is the
        // thing the sentence this gates is counting. So adding one adds a kind here and
        // reddens that claim until the sentence names it, which is the point: the sentence
        // said "two kinds" while the contract held three, and the claim anchored on that very
        // sentence read only the word "eleven" and passed over its stale half.
        entryKinds: Object.keys(contract).filter((key) => !NAME_KEYS.includes(key)).length,
    };
}

/**
 * Every sentence that states one of those four. `name` is what the failure prints, `file` is
 * where the sentence lives, `pattern` must capture the figure in group 1, and `figure` names
 * which derived number it has to equal.
 *
 * `times` is how many matches the pattern must have. It is stated rather than left open so
 * that a sentence being duplicated, or one of a pair being edited away, is itself a failure.
 */
export const CLAIMS = [
    {
        name: 'CLAUDE.md, invariant 1 heading: the role count',
        file: 'CLAUDE.md',
        pattern: /declares all (\d+) roles/g,
        figure: 'roles',
        times: 1,
    },
    {
        name: 'CLAUDE.md, invariant 1: the role count in the contract',
        file: 'CLAUDE.md',
        pattern: /contract\.json` lists (\d+) roles/g,
        figure: 'roles',
        times: 1,
    },
    {
        name: 'CLAUDE.md, invariant 6: the roles a wrong theme name unbinds',
        file: 'CLAUDE.md',
        pattern: /all (\d+) roles are unbound at once/g,
        figure: 'roles',
        times: 1,
    },
    // The same number is stated in seven more places, and all seven went stale the moment
    // slice G added five roles — while the three CLAUDE.md sentences above passed, because a
    // gate that measures one file is a gate for that file and not for the number. The ADR
    // index row is in this list because `docs/decisions/README.md` states that a row says
    // what the thing is **now**, which makes it a derived figure like any other; ADR 0003's
    // own title keeps its historical count by that same rule and is deliberately absent.
    {
        name: 'the ADR index row: the role count, which the row states as of now',
        file: 'docs/decisions/README.md',
        pattern: /The token contract: (\d+) roles/g,
        figure: 'roles',
        times: 1,
    },
    {
        name: 'the ADR index: the worked example of a row describing the system now',
        file: 'docs/decisions/README.md',
        pattern: /says (\d+) roles while the file it points at/g,
        figure: 'roles',
        times: 1,
    },
    {
        name: 'initThemeName: the roles an unshipped theme name unbinds',
        file: 'packages/core/src/appearance/appearance.ts',
        pattern: /all (\d+) roles at once/g,
        figure: 'roles',
        times: 1,
    },
    {
        name: 'the appearance suite: the failure the fallback case closes',
        file: 'packages/core/src/appearance/appearance.test.ts',
        pattern: /all (\d+) roles are unbound at once/g,
        figure: 'roles',
        times: 1,
    },
    {
        name: 'the tokens README: the size of the contract it opens with',
        file: 'packages/tokens/README.md',
        pattern: /a contract of (\d+) role tokens/g,
        figure: 'roles',
        times: 1,
    },
    {
        name: "the playground's entry: why initAppearance is passed the theme list",
        file: 'apps/playground/src/main.ts',
        pattern: /unbind all (\d+) roles at once/g,
        figure: 'roles',
        times: 1,
    },
    {
        name: 'the playground theme list: what a stale stored name would unbind',
        file: 'apps/playground/src/themes.ts',
        pattern: /unbinding all (\d+) roles/g,
        figure: 'roles',
        times: 1,
    },
    {
        // The sentence's other half, and the reason this entry exists at all: the two claims
        // below are anchored on this same sentence and read only its figures, so the sentence
        // could go on saying "two kinds" while the contract held three and both of them passed.
        name: 'CLAUDE.md, invariant 3: how many kinds of entry the contract holds',
        file: 'CLAUDE.md',
        pattern: /It holds \*\*([a-z]+)\*\* kinds of entry/g,
        figure: 'entryKinds',
        times: 1,
    },
    {
        name: 'CLAUDE.md, invariant 3: the size of the pairs list',
        file: 'CLAUDE.md',
        pattern: /kinds of entry — \*\*([a-z0-9]+)\*\*\n?`pairs`/g,
        figure: 'pairs',
        times: 1,
    },
    {
        name: 'CLAUDE.md, invariant 3: the size of the indicators list',
        file: 'CLAUDE.md',
        pattern: /\*\*([a-z0-9]+)\*\* `indicators`/g,
        figure: 'indicators',
        times: 1,
    },
    {
        name: 'CLAUDE.md, invariant 3: the pairs the gate measures',
        file: 'CLAUDE.md',
        pattern: /the gate measures ([a-z0-9]+) pairings/g,
        figure: 'pairs',
        times: 1,
    },
    {
        name: 'CLAUDE.md, invariant 3: a gate of that many entries',
        file: 'CLAUDE.md',
        pattern: /between a gate with ([a-z0-9]+) entries/g,
        figure: 'pairs',
        times: 1,
    },
    {
        // The gate reached only CLAUDE.md and the spec, and the playground is written by hand
        // too: its overview block said "The two gated pairs" while the contract held eight,
        // unguarded, because a .vue file was outside this list. A prose count is a prose
        // count wherever it lives.
        name: 'the playground overview: the size of the pairs list',
        file: 'apps/playground/src/views/OverviewView.vue',
        pattern: /holds ([a-z0-9]+) text-on-ground pairs/g,
        figure: 'pairs',
        times: 1,
    },
    {
        name: 'the playground overview: the size of the indicators list',
        file: 'apps/playground/src/views/OverviewView.vue',
        pattern: /and ([a-z0-9]+) indicators, two of them text/g,
        figure: 'indicators',
        times: 1,
    },
    {
        name: 'the spec: what exists today',
        file: SPEC,
        pattern: /brix: (\d+) families, [\d,]+ lines/g,
        figure: 'families',
        times: 1,
    },
    {
        name: 'the spec: the line total of what exists today',
        file: SPEC,
        pattern: /brix: \d+ families, ([\d,]+) lines/g,
        figure: 'lines',
        times: 1,
    },
    {
        name: 'the spec: the shipped count in the totals line',
        file: SPEC,
        pattern: /Shipped: (\d+)\./g,
        figure: 'families',
        times: 1,
    },
    {
        // The seventh counted place in that same sentence, and the one that went stale while the
        // two headline figures beside it were updated. The equality it states is already held by
        // `catalogue.test.ts` ("shipped entries number the families that have generated facts"),
        // so the prose was wrong about a figure a test was enforcing — which is the gap this gate
        // exists to close. Neither pattern above anchors on the parenthetical, so both stepped
        // over it.
        name: 'the spec: the parenthetical count of families with generated facts',
        file: SPEC,
        pattern: /have generated facts \((\d+)\)/g,
        figure: 'families',
        times: 1,
    },
    // The five that went stale four times in three days, three lines under a gated total.
    // The captures end on a digit rather than running as `[\d,]+`: the spec lists the three
    // directories separated by commas, and a greedy run swallowed the separator. The gate
    // reported "745," as unreadable rather than guessing at it, which is the behaviour the
    // readNumber contract promises and the reason this was caught in one run.
    {
        name: 'the spec: the lines in the internal directories',
        file: SPEC,
        pattern: /Beside them, ([\d,]+) lines in the/g,
        figure: 'internalLines',
        times: 1,
    },
    {
        name: 'the spec: how many internal directories there are',
        file: SPEC,
        pattern: /lines in the ([a-z]+) internal director(?:y|ies)/g,
        figure: 'internalDirectories',
        times: 1,
    },
    {
        name: 'the spec: the lines in icon/',
        file: SPEC,
        pattern: /`icon\/` ([\d,]*\d)/g,
        figure: 'internal:icon',
        times: 1,
    },
    {
        name: 'the spec: the lines in lib/',
        file: SPEC,
        pattern:
            /`lib\/` is a further directory no family owns[\s\S]{0,400}?([\d,]*\d) lines in `packages\/vue\/src\/lib\/`/g,
        figure: 'lib',
        times: 1,
    },
    // Deliberately absent: a figure that records a past measurement (an acceptance walk over N
    // families, a size "after slice B"). It cannot be derived from the current tree, so this gate
    // does not bind it, and a future claim of that kind does not belong here either.
    //
    // Also deliberately absent, and the sharper case: the spec states a family count THREE more
    // times, and all three are about the upstream library rather than about brix. They read
    // identically today — both sides happen to stand at the same number — so a reader checking
    // this list against the document will find them and want to add them. They must not be
    // added. `facts.generated.json` measures this repository only, so gating them would bind a
    // sentence about another library to a number nothing measures about it, and the first slice
    // that ships a family would redden the gate on those sentences. The "fix" then looks like
    // writing brix's count into a claim about upstream, which is worse than the figure being
    // ungated: it would make the document wrong while the gate reported it guarded.
];

export function derivedNumbersCheck(root, claims = CLAIMS) {
    const derived = derive(root);
    const problems = [];
    const read = new Map();

    for (const claim of claims) {
        if (!read.has(claim.file)) {
            read.set(claim.file, readFileSync(resolve(root, claim.file), 'utf8'));
        }
        const text = read.get(claim.file);
        const expected = derived[claim.figure];
        const found = [...text.matchAll(claim.pattern)];

        if (found.length !== claim.times) {
            problems.push({
                name: claim.name,
                problem: `matched ${found.length} time(s) in ${claim.file}, expected ${claim.times}. The sentence moved or was reworded; move the pattern with it rather than deleting the entry.`,
            });
            continue;
        }

        for (const match of found) {
            const stated = readNumber(match[1]);
            if (stated === null) {
                problems.push({
                    name: claim.name,
                    problem: `says "${match[1]}", which is neither a number nor a word this check reads`,
                });
            } else if (stated !== expected) {
                problems.push({
                    name: claim.name,
                    problem: `says ${stated}, and ${claim.figure} is ${expected}`,
                });
            }
        }
    }

    return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const root = process.argv[2] ?? process.cwd();
    const problems = derivedNumbersCheck(root);
    for (const { name, problem } of problems) console.error(`${name}  ${problem}`);
    if (problems.length > 0) {
        console.error(`numbers:check found ${problems.length} problem(s)`);
        process.exit(1);
    }
    console.log('numbers:check clean');
}
