import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLAIMS, derive, derivedNumbersCheck, readNumber } from './derived-numbers-check.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

/**
 * A throwaway tree with the two generated files and whatever prose a case needs. The real
 * documents are long and move every slice; driving the check over a tree of its own is what
 * lets these cases be about the rule rather than about today's wording.
 */
function tree(files) {
    const root = mkdtempSync(join(tmpdir(), 'numbers-'));
    for (const [path, body] of Object.entries(files)) {
        const file = resolve(root, path);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, body);
    }

    return root;
}

const facts = (families) =>
    JSON.stringify(
        Object.fromEntries(
            families.map((lines, index) => [
                `family-${index}`,
                { lines, files: 1, roles: 0, fixed: 0, tests: 1, deps: [], composes: {} },
            ]),
        ),
    );

/**
 * `roles`, `pairs` and `indicators` are all **arrays** in `contract.json`, and the fixture
 * builds them that way so the gate is exercised against the shape it really reads. An earlier
 * revision built `roles` as an object: `Object.keys` counts either, so every case passed while
 * nothing met the real file — a fixture that agrees with a comment rather than with the source.
 *
 * The entries carry the fields the real ones carry, `modes` and the register's trio included.
 * The gate only counts them, so a bare `{}` would pass every case here — and would also pass
 * if someone later taught the gate to read a field, which is the drift this fixture exists to
 * stop.
 */
const contract = (roles, pairs, indicators) =>
    JSON.stringify({
        roles: Array.from({ length: roles }, (_, i) => ({
            token: `--role-${i}`,
            modes: ['light', 'dark'],
        })),
        // Names a theme may bind with a fallback, which is not a kind of readability entry.
        optionalRoles: [{ token: '--optional-0', fallback: '--role-0' }],
        // The third kind of entry, and not a count: one `series` object, whatever it holds.
        // It is in the fixture because `entryKinds` is read off the contract's own top-level
        // keys, so a fixture without it would make every case here count two kinds while the
        // real file holds three.
        series: { tokens: ['--series-1', '--series-2'], against: '--b', minDistance: 0.09 },
        pairs: Array.from({ length: pairs }, () => ({
            text: '--a',
            on: '--b',
            over: '--c',
            mix: 0.1,
            modes: { dark: { mix: 0.2 } },
            min: 4.5,
        })),
        indicators: Array.from({ length: indicators }, () => ({
            ink: '--a',
            against: '--b',
            over: '--c',
            alpha: 0.1,
            min: 3,
            site: 'a component, somewhere',
            enforced: false,
            why: 'a reason long enough to be a reason rather than a word',
            recorded: [1.2, 1.3],
        })),
    });

const GENERATED = {
    'apps/playground/src/facts.generated.json': facts([100, 200, 300]),
    'packages/tokens/src/contract.json': contract(4, 2, 3),
};

const ONE = [
    {
        name: 'the claim',
        file: 'doc.md',
        pattern: /holds (\S+) entries/g,
        figure: 'pairs',
        times: 1,
    },
];

describe('readNumber', () => {
    it('reads digits, thousands separators and English words up to twenty', () => {
        assert.equal(readNumber('26'), 26);
        assert.equal(readNumber('14,719'), 14719);
        assert.equal(readNumber(' eight '), 8);
        assert.equal(readNumber('TWENTY'), 20);
    });

    it('refuses anything else rather than guessing', () => {
        assert.equal(readNumber('a few'), null);
        assert.equal(readNumber('twenty-six'), null);
        assert.equal(readNumber('1,23'), null);
        assert.equal(readNumber(''), null);
    });
});

describe('derive', () => {
    it('sums each family’s own lines and counts the roles and the pairs', () => {
        const root = tree(GENERATED);
        assert.deepEqual(derive(root), {
            families: 3,
            lines: 600,
            // The fixture's families compose nothing, so these are the empty case. They are
            // asserted rather than left out: this is a complete-shape assertion, and a figure
            // appearing here unnoticed would be a figure no claim holds.
            internalDirectories: 0,
            internalLines: 0,
            // No `lib/` in the fixture tree, so nothing to count.
            lib: 0,
            roles: 4,
            pairs: 2,
            indicators: 3,
            // `series`, `pairs` and `indicators`: the contract's top-level keys less `roles` and
            // `optionalRoles`.
            entryKinds: 3,
        });
    });

    it('does not add a composed directory’s lines in, which would count it once per importer', () => {
        const root = tree({
            ...GENERATED,
            'apps/playground/src/facts.generated.json': JSON.stringify({
                a: { lines: 10, composes: { menu: { lines: 500 } } },
                b: { lines: 20, composes: { menu: { lines: 500 } } },
            }),
        });
        assert.equal(derive(root).lines, 30);
    });

    // The other half of the same rule. A composed directory is counted ONCE for the internal
    // total however many families import it, and each directory also gets a figure of its own,
    // because the spec names them one by one and those three numbers went stale four times in
    // three days while nothing read them.
    it('counts each internal directory once and totals them apart from the families', () => {
        const root = tree({
            ...GENERATED,
            'apps/playground/src/facts.generated.json': JSON.stringify({
                a: { lines: 10, composes: { menu: { lines: 500 }, icon: { lines: 700 } } },
                b: { lines: 20, composes: { menu: { lines: 500 } } },
            }),
        });
        const derived = derive(root);
        assert.equal(derived.internalLines, 1200);
        assert.equal(derived.internalDirectories, 2);
        assert.equal(derived['internal:menu'], 500);
        assert.equal(derived['internal:icon'], 700);
    });

    // `lib/` is read from the directory, not from the facts: newlines in every file, tests
    // included and nested folders too, and kept apart from the internal-directory total.
    it('counts the lines in lib/ itself and keeps them out of the internal total', () => {
        const root = tree({
            ...GENERATED,
            'packages/vue/src/lib/a.ts': 'one\ntwo\nthree\n',
            'packages/vue/src/lib/a.test.ts': 'one\ntwo\n',
            'packages/vue/src/lib/deep/b.ts': 'x\n',
        });
        const derived = derive(root);
        assert.equal(derived.lib, 6);
        assert.equal(derived.internalLines, 0);
    });

    // If the generated file ever disagreed with itself about one directory, summing would pick
    // whichever importer came first and the gate would then hold the prose to a number no
    // reading produced. Refusing is the only honest answer.
    it('refuses a directory whose line count differs between its importers', () => {
        const root = tree({
            ...GENERATED,
            'apps/playground/src/facts.generated.json': JSON.stringify({
                a: { lines: 10, composes: { menu: { lines: 500 } } },
                b: { lines: 20, composes: { menu: { lines: 501 } } },
            }),
        });
        assert.throws(() => derive(root), /menu/);
    });
});

describe('derivedNumbersCheck', () => {
    it('passes a document whose figure agrees with the generated source', () => {
        const root = tree({ ...GENERATED, 'doc.md': 'That list holds two entries today.' });
        assert.deepEqual(derivedNumbersCheck(root, ONE), []);
    });

    it('fails a figure that disagrees, naming both numbers', () => {
        const root = tree({ ...GENERATED, 'doc.md': 'That list holds eight entries today.' });
        const problems = derivedNumbersCheck(root, ONE);
        assert.equal(problems.length, 1);
        assert.match(problems[0].problem, /says 8, and pairs is 2/);
    });

    // The point of the whole check: a reworded sentence has to fail, or the check reads as a
    // guarded number while guarding nothing.
    it('fails a claim that matches nothing at all', () => {
        const root = tree({ ...GENERATED, 'doc.md': 'The list is two long.' });
        const problems = derivedNumbersCheck(root, ONE);
        assert.equal(problems.length, 1);
        assert.match(problems[0].problem, /matched 0 time\(s\)/);
    });

    it('fails a claim that matches more often than it says it does', () => {
        const root = tree({
            ...GENERATED,
            'doc.md': 'That list holds two entries today.\nThat list holds two entries today.',
        });
        const problems = derivedNumbersCheck(root, ONE);
        assert.equal(problems.length, 1);
        assert.match(problems[0].problem, /matched 2 time\(s\)/);
    });

    it('reports a capture it cannot read rather than passing it', () => {
        const root = tree({ ...GENERATED, 'doc.md': 'That list holds several entries today.' });
        const problems = derivedNumbersCheck(root, ONE);
        assert.equal(problems.length, 1);
        assert.match(problems[0].problem, /neither a number nor a word/);
    });

    it('is clean over this repository, with the claims it really ships', () => {
        assert.deepEqual(derivedNumbersCheck(repoRoot), []);
    });

    // The gate's own blind spot, closed. A second internal directory would appear in the
    // generated file with no sentence anywhere stating its size and no claim naming it, and
    // every case above would still pass — which is exactly how the existing figures went
    // stale while the family total three lines up was gated. This fails until a claim names it.
    it('names every internal directory the real facts file carries', () => {
        const facts = JSON.parse(
            readFileSync(resolve(repoRoot, 'apps/playground/src/facts.generated.json'), 'utf8'),
        );
        const present = new Set();
        for (const family of Object.values(facts)) {
            for (const directory of Object.keys(family.composes ?? {})) present.add(directory);
        }
        const gated = new Set(
            CLAIMS.map((claim) => claim.figure)
                .filter((figure) => figure.startsWith('internal:'))
                .map((figure) => figure.slice('internal:'.length)),
        );
        assert.deepEqual([...present].sort(), [...gated].sort());
    });

    // The complete set, by name: dropping any claim, or re-adding one that records a past
    // measurement, changes this list and fails here. Adding a live claim means adding it below.
    it('ships exactly the claims it is meant to ship', () => {
        assert.deepEqual(
            CLAIMS.map((claim) => claim.name),
            [
                'CLAUDE.md, invariant 1 heading: the role count',
                'CLAUDE.md, invariant 1: the role count in the contract',
                'CLAUDE.md, invariant 6: the roles a wrong theme name unbinds',
                'the ADR index row: the role count, which the row states as of now',
                'the ADR index: the worked example of a row describing the system now',
                'initThemeName: the roles an unshipped theme name unbinds',
                'the appearance suite: the failure the fallback case closes',
                'the tokens README: the size of the contract it opens with',
                "the playground's entry: why initAppearance is passed the theme list",
                'the playground theme list: what a stale stored name would unbind',
                'CLAUDE.md, invariant 3: how many kinds of entry the contract holds',
                'CLAUDE.md, invariant 3: the size of the pairs list',
                'CLAUDE.md, invariant 3: the size of the indicators list',
                'CLAUDE.md, invariant 3: the pairs the gate measures',
                'CLAUDE.md, invariant 3: a gate of that many entries',
                'the playground overview: the size of the pairs list',
                'the playground overview: the size of the indicators list',
                'the spec: what exists today',
                'the spec: the line total of what exists today',
                'the spec: the shipped count in the totals line',
                'the spec: the parenthetical count of families with generated facts',
                'the spec: the lines in the internal directories',
                'the spec: how many internal directories there are',
                'the spec: the lines in icon/',
                'the spec: the lines in lib/',
            ],
        );
    });

    // Every claim has to be anchored on words, not just on a bare number: a pattern of `(\d+)`
    // alone would match the first number in the file and pass by accident.
    it('ships claims that are anchored on the sentence around the figure', () => {
        assert.ok(CLAIMS.length > 0);
        for (const claim of CLAIMS) {
            const source = claim.pattern.source;
            assert.ok(
                source.replace(/\(\[?[\\a-z,\d+*\]-]*\)?/gi, '').trim().length > 6,
                `${claim.name}: ${source} has too little text around its capture`,
            );
            // Read from `derive` rather than listed here: a hand-kept list of figure names
            // is the same shape of defect this whole gate exists to catch, and it would have
            // to be edited every time a figure is added — which is when it would be wrong.
            assert.ok(
                Object.keys(derive(repoRoot)).includes(claim.figure),
                `${claim.name}: no figure named ${claim.figure}`,
            );
            assert.ok(claim.pattern.flags.includes('g'), `${claim.name}: needs the g flag`);
        }
    });
});
