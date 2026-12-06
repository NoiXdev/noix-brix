import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COVERED_INDIRECTLY, componentTestCheck } from './component-test-check.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

/**
 * The exception machinery is driven over a throwaway tree with a list of its own, so that
 * the fixtures do not have to reproduce whatever the real list happens to hold. `NONE` is
 * what every other case passes: the rule itself, with nothing exempt.
 */
const EXEMPT = 'packages/vue/src/components/appearance-picker/AppearanceSegment.vue';
const EXCEPTIONS = {
    [EXEMPT]: {
        coveredBy: 'packages/vue/src/components/appearance-picker/AppearancePicker.test.ts',
        reason: 'private sub-part',
    },
};
const NONE = {};

/**
 * A suite that really covers its component: it imports it and it asserts something. Both
 * halves are what the check looks for, so a fixture that stands for "covered" has to carry
 * both — most of the cases below are about something else entirely.
 */
const BUTTON_SUITE = "import Button from './Button.vue';\nit('mounts', () => {});";
const PICKER_SUITE =
    "import AppearancePicker from './AppearancePicker.vue';\nit('mounts', () => {});";

/** A throwaway tree: `{ 'relative/path': 'contents' }`. Returns its root. */
function tree(files) {
    const root = mkdtempSync(join(tmpdir(), 'component-test-check-'));
    for (const [path, contents] of Object.entries(files)) {
        const full = resolve(root, path);
        mkdirSync(dirname(full), { recursive: true });
        writeFileSync(full, contents);
    }
    return root;
}

const UI = 'packages/vue/src/components';

describe('componentTestCheck', () => {
    it('passes a component with a test of its own', () => {
        const root = tree({
            [`${UI}/button/Button.vue`]: '<template><button /></template>',
            [`${UI}/button/Button.test.ts`]: BUTTON_SUITE,
        });
        assert.deepEqual(componentTestCheck(root, NONE), []);
    });

    it('reports a component with no test', () => {
        const root = tree({
            [`${UI}/button/Button.vue`]: '<template><button /></template>',
            [`${UI}/button/Button.test.ts`]: BUTTON_SUITE,
            [`${UI}/chip/Chip.vue`]: '<template><span /></template>',
        });
        const problems = componentTestCheck(root, NONE);
        assert.deepEqual(
            problems.map((problem) => problem.file),
            [`${UI}/chip/Chip.vue`],
        );
        assert.match(problems[0].problem, /Chip\.test\.ts/);
    });

    it('accepts a part a suite in the same directory imports by path', () => {
        const root = tree({
            [`${UI}/card/Card.vue`]: '<template><div /></template>',
            [`${UI}/card/CardTitle.vue`]: '<template><h3 /></template>',
            [`${UI}/card/Card.test.ts`]: [
                "import Card from './Card.vue';",
                "import CardTitle from './CardTitle.vue';",
                "it('mounts the set', () => {});",
            ].join('\n'),
        });
        assert.deepEqual(componentTestCheck(root, NONE), []);
    });

    it('does not accept a part named in a comment without its path', () => {
        const root = tree({
            [`${UI}/card/Card.vue`]: '<template><div /></template>',
            [`${UI}/card/CardTitle.vue`]: '<template><h3 /></template>',
            [`${UI}/card/Card.test.ts`]:
                "import Card from './Card.vue';\nit('mounts', () => {});\n// CardTitle is covered elsewhere",
        });
        assert.deepEqual(
            componentTestCheck(root, NONE).map((problem) => problem.file),
            [`${UI}/card/CardTitle.vue`],
        );
    });

    it('does not accept a part whose own path is only mentioned in a comment', () => {
        const root = tree({
            [`${UI}/card/Card.vue`]: '<template><div /></template>',
            [`${UI}/card/CardTitle.vue`]: '<template><h3 /></template>',
            // The path, spelled exactly as an import spells it, in a comment. A substring
            // search over the file is satisfied by this and proves nothing at all.
            [`${UI}/card/Card.test.ts`]:
                "import Card from './Card.vue';\nit('mounts', () => {});\n// the title lives in ./CardTitle.vue and is covered there",
        });
        assert.deepEqual(
            componentTestCheck(root, NONE).map((problem) => problem.file),
            [`${UI}/card/CardTitle.vue`],
        );
    });

    it('accepts the import forms a suite can be written in', () => {
        const root = tree({
            [`${UI}/card/Card.vue`]: '<template><div /></template>',
            [`${UI}/card/CardTitle.vue`]: '<template><h3 /></template>',
            [`${UI}/card/CardFooter.vue`]: '<template><div /></template>',
            [`${UI}/card/CardAction.vue`]: '<template><div /></template>',
            [`${UI}/card/Card.test.ts`]: [
                "import Card from './Card.vue';",
                // Double quotes, a named import broken over lines, and a side-effect
                // import: all real imports, none of them the one shape in use today.
                'import CardTitle from "./CardTitle.vue";',
                'import {',
                '    props,',
                "} from './CardFooter.vue';",
                "import './CardAction.vue';",
                "it('mounts', () => {});",
            ].join('\n'),
        });
        assert.deepEqual(componentTestCheck(root, NONE), []);
    });

    it('does not accept a sibling suite with no test in it', () => {
        const root = tree({
            [`${UI}/button/Button.vue`]: '<template><button /></template>',
            // The file is there and the import is real; nothing is asserted. This is what
            // an abandoned `Chip.test.ts` looked like, and it used to count as a test.
            [`${UI}/button/Button.test.ts`]: "import Button from './Button.vue';\n",
        });
        const problems = componentTestCheck(root, NONE);
        assert.deepEqual(
            problems.map((problem) => problem.file),
            [`${UI}/button/Button.vue`],
        );
        assert.match(problems[0].problem, /declares no test/);
    });

    it('counts it.each but not a suite whose only cases are skipped', () => {
        const withEach = tree({
            [`${UI}/button/Button.vue`]: '<template><button /></template>',
            [`${UI}/button/Button.test.ts`]:
                "import Button from './Button.vue';\nit.each([1, 2])('sizes', () => {});",
        });
        assert.deepEqual(componentTestCheck(withEach, NONE), []);

        const allSkipped = tree({
            [`${UI}/button/Button.vue`]: '<template><button /></template>',
            [`${UI}/button/Button.test.ts`]:
                "import Button from './Button.vue';\nit.skip('mounts', () => {});\nit.todo('the rest');",
        });
        assert.match(componentTestCheck(allSkipped, NONE)[0].problem, /declares no test/);
    });

    it('does not accept an empty suite as cover for a part it imports', () => {
        const root = tree({
            [`${UI}/card/Card.vue`]: '<template><div /></template>',
            [`${UI}/card/CardTitle.vue`]: '<template><h3 /></template>',
            [`${UI}/card/Card.test.ts`]:
                "import Card from './Card.vue';\nimport CardTitle from './CardTitle.vue';",
        });
        assert.deepEqual(
            componentTestCheck(root, NONE)
                .map((problem) => problem.file)
                .sort(),
            [`${UI}/card/Card.vue`, `${UI}/card/CardTitle.vue`],
        );
    });

    it('lets a declared exception stand when its covering suite is there', () => {
        const root = tree({
            [EXEMPT]: '<template><div /></template>',
            [`${UI}/appearance-picker/AppearancePicker.vue`]: '<template><div /></template>',
            [`${UI}/appearance-picker/AppearancePicker.test.ts`]: PICKER_SUITE,
            'packages/vue/src/index.ts': "export { AppearancePicker } from './components';",
        });
        assert.deepEqual(componentTestCheck(root, EXCEPTIONS), []);
    });

    it('withdraws the exception when the package exports the part', () => {
        const root = tree({
            [EXEMPT]: '<template><div /></template>',
            [`${UI}/appearance-picker/AppearancePicker.vue`]: '<template><div /></template>',
            [`${UI}/appearance-picker/AppearancePicker.test.ts`]: PICKER_SUITE,
            'packages/vue/src/index.ts':
                "export { AppearancePicker, AppearanceSegment } from './components';",
        });
        assert.deepEqual(
            componentTestCheck(root, EXCEPTIONS).map((problem) =>
                problem.problem.includes('public API'),
            ),
            [true],
        );
    });

    it('withdraws the exception when the barrel exports the part over several lines', () => {
        const root = tree({
            [EXEMPT]: '<template><div /></template>',
            [`${UI}/appearance-picker/AppearancePicker.vue`]: '<template><div /></template>',
            [`${UI}/appearance-picker/AppearancePicker.test.ts`]: PICKER_SUITE,
            // The shape the real barrel uses once a list outgrows one line, and the shape
            // an export-statement match has to keep accepting: the name sits on a line of
            // its own, with the `export` keyword three lines above it.
            'packages/vue/src/index.ts': [
                'export {',
                '    AppearancePicker,',
                '    AppearanceSegment,',
                "} from './components/appearance-picker';",
            ].join('\n'),
        });
        assert.deepEqual(
            componentTestCheck(root, EXCEPTIONS).map((problem) =>
                problem.problem.includes('public API'),
            ),
            [true],
        );
    });

    it('does not withdraw the exception for a name only a comment in the barrel mentions', () => {
        const root = tree({
            [EXEMPT]: '<template><div /></template>',
            [`${UI}/appearance-picker/AppearancePicker.vue`]: '<template><div /></template>',
            [`${UI}/appearance-picker/AppearancePicker.test.ts`]: PICKER_SUITE,
            // The real barrel opens with a note of exactly this shape — a sentence about
            // what it deliberately does NOT re-export. A substring search over the file is
            // satisfied by the sentence that says the opposite of what it is checking, and
            // the real note is one word away from being about this component.
            'packages/vue/src/index.ts': [
                '// `AppearanceSegment` is deliberately not re-exported: it describes the props',
                '// of a private child component, which a consumer cannot construct.',
                "export { AppearancePicker } from './components/appearance-picker';",
            ].join('\n'),
        });
        assert.deepEqual(componentTestCheck(root, EXCEPTIONS), []);
    });

    it('does not withdraw the exception for a name in a block comment or an import', () => {
        const root = tree({
            [EXEMPT]: '<template><div /></template>',
            [`${UI}/appearance-picker/AppearancePicker.vue`]: '<template><div /></template>',
            [`${UI}/appearance-picker/AppearancePicker.test.ts`]: PICKER_SUITE,
            // A JSDoc block and a real import statement. Importing a part in order to wrap
            // it is not exporting it, and neither is writing about it.
            'packages/vue/src/index.ts': [
                '/**',
                ' * `AppearanceSegment` stays private; see the picker.',
                ' */',
                "import AppearanceSegment from './components/appearance-picker/AppearanceSegment.vue';",
                "export { AppearancePicker } from './components/appearance-picker';",
                'void AppearanceSegment;',
            ].join('\n'),
        });
        assert.deepEqual(componentTestCheck(root, EXCEPTIONS), []);
    });

    it('reports an exception whose covering suite has moved', () => {
        const root = tree({
            [EXEMPT]: '<template><div /></template>',
            [`${UI}/appearance-picker/AppearancePicker.vue`]: '<template><div /></template>',
            [`${UI}/appearance-picker/Picker.test.ts`]: PICKER_SUITE,
        });
        const problems = componentTestCheck(root, EXCEPTIONS);
        assert.deepEqual(
            problems.map((problem) => problem.file),
            [EXEMPT],
        );
        assert.match(problems[0].problem, /is not there/);
    });

    it('reports an exception that no longer names a file', () => {
        const root = tree({
            [`${UI}/button/Button.vue`]: '<template><button /></template>',
            [`${UI}/button/Button.test.ts`]: BUTTON_SUITE,
        });
        assert.deepEqual(componentTestCheck(root, EXCEPTIONS), [
            { file: EXEMPT, problem: 'is listed as exempt but does not exist' },
        ]);
    });

    describe('a React component', () => {
        const REACT = 'packages/react/src/components';
        const BADGE_SUITE = "import { Badge } from './Badge';\nit('mounts', () => {});";
        const vueBase = {
            [`${UI}/button/Button.vue`]: '<template><button /></template>',
            [`${UI}/button/Button.test.ts`]: BUTTON_SUITE,
        };

        it('needs a suite, and says which one', () => {
            const root = tree({
                ...vueBase,
                [`${REACT}/badge/Badge.tsx`]: 'export const Badge = () => null;',
            });
            const problems = componentTestCheck(root, NONE);
            assert.equal(problems.length, 1);
            assert.equal(problems[0].file, `${REACT}/badge/Badge.tsx`);
            assert.match(problems[0].problem, /Badge\.test\.tsx/);
        });

        it('passes with a suite of its own that declares a case', () => {
            const root = tree({
                ...vueBase,
                [`${REACT}/badge/Badge.tsx`]: 'export const Badge = () => null;',
                [`${REACT}/badge/Badge.test.tsx`]: BADGE_SUITE,
            });
            assert.deepEqual(componentTestCheck(root, NONE), []);
        });

        it('passes with a suite that imports it under another name', () => {
            const root = tree({
                ...vueBase,
                [`${REACT}/card/Card.tsx`]: 'export const Card = () => null;',
                [`${REACT}/card/Composition.test.tsx`]:
                    "import { Card } from './Card';\nit('composes', () => {});",
            });
            assert.deepEqual(componentTestCheck(root, NONE), []);
        });

        it('does not take a prefix of another name for an import of it', () => {
            const root = tree({
                ...vueBase,
                [`${REACT}/card/Card.tsx`]: 'export const Card = () => null;',
                [`${REACT}/card/CardTitle.test.tsx`]:
                    "import { CardTitle } from './CardTitle';\nit('x', () => {});",
            });
            assert.equal(componentTestCheck(root, NONE).length, 1);
        });

        it('does not accept an empty suite', () => {
            const root = tree({
                ...vueBase,
                [`${REACT}/badge/Badge.tsx`]: 'export const Badge = () => null;',
                [`${REACT}/badge/Badge.test.tsx`]: "import { Badge } from './Badge';\n",
            });
            assert.match(componentTestCheck(root, NONE)[0].problem, /declares no test/);
        });

        it('leaves index.ts, variants.ts and a lower-case file alone, and a suite is no component', () => {
            const root = tree({
                ...vueBase,
                [`${REACT}/badge/Badge.tsx`]: 'export const Badge = () => null;',
                [`${REACT}/badge/Badge.test.tsx`]: BADGE_SUITE,
                [`${REACT}/badge/index.ts`]: "export { Badge } from './Badge';",
                [`${REACT}/badge/variants.ts`]: 'export const variants = {};',
                [`${REACT}/badge/helpers.tsx`]: 'export const h = () => null;',
            });
            assert.deepEqual(componentTestCheck(root, NONE), []);
        });

        it('ignores a .tsx outside packages/react/src/components', () => {
            const root = tree({
                ...vueBase,
                'packages/react/src/Labels.tsx': 'export const L = () => null;',
                'apps/playground-react/src/components/Demo.tsx': 'export const D = () => null;',
            });
            assert.deepEqual(componentTestCheck(root, NONE), []);
        });

        it('holds a Vue file to the same rule as before when a React tree is present', () => {
            const root = tree({
                [`${UI}/chip/Chip.vue`]: '<template><span /></template>',
                [`${REACT}/badge/Badge.tsx`]: 'export const Badge = () => null;',
                [`${REACT}/badge/Badge.test.tsx`]: BADGE_SUITE,
            });
            assert.deepEqual(
                componentTestCheck(root, NONE).map((p) => p.file),
                [`${UI}/chip/Chip.vue`],
            );
        });
    });

    it('ignores single-file components outside a package component tree', () => {
        const root = tree({
            [`${UI}/button/Button.vue`]: '<template><button /></template>',
            [`${UI}/button/Button.test.ts`]: BUTTON_SUITE,
            'apps/playground/src/components/DemoBlock.vue': '<template><div /></template>',
            'apps/playground/src/views/OverviewView.vue': '<template><div /></template>',
            'packages/vue/src/lib/Helper.vue': '<template><div /></template>',
        });
        assert.deepEqual(componentTestCheck(root, NONE), []);
    });

    it('fails rather than passes when it finds no components', () => {
        const root = tree({ 'README.md': '# nothing to check' });
        assert.deepEqual(componentTestCheck(root, NONE), [
            { file: '.', problem: 'found no components at all — has the tree moved?' },
        ]);
    });

    // The real list, over the real tree: the entries below are checked here and nowhere
    // else, so a stale one fails in CI rather than in a reviewer's head.
    it('holds for this repository as it stands, with the real exception list', () => {
        assert.deepEqual(componentTestCheck(repoRoot), []);
        // The list by name rather than by length: `<= 2` would have let it double before
        // anything failed. Adding an exception now means editing this line too, which is
        // the point at which someone has to read the reason for it.
        assert.deepEqual(Object.keys(COVERED_INDIRECTLY), [
            EXEMPT,
            'packages/react/src/components/appearance-picker/AppearanceSegment.tsx',
        ]);
    });
});
