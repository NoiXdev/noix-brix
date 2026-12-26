import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXCEPTIONS, doorNames, iconsParity, parity, parityCheck } from './parity-check.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

const sig = (tokens = [], slots = [], exports = []) => ({ tokens, slots, exports });

describe('parity', () => {
    it('treats a family not ported yet as progress, not a failure', () => {
        const r = parity({ badge: sig(), card: sig() }, { other: sig() }, {});
        assert.deepEqual(r.missing, ['badge', 'card']);
        assert.deepEqual(r.mismatched, []);
        assert.deepEqual(r.stale, []);
    });

    it('fails a swapped role with equal counts and names both tokens', () => {
        const r = parity(
            { badge: sig(['bg-primary', 'text-muted']) },
            { badge: sig(['bg-primary', 'text-card']) },
            {},
        );
        assert.deepEqual(r.mismatched, [
            { family: 'badge', field: 'tokens', onlyVue: ['text-muted'], onlyReact: ['text-card'] },
        ]);
    });

    it('fails an opacity suffix that differs', () => {
        const r = parity(
            { button: sig(['hover:bg-primary/20']) },
            { button: sig(['hover:bg-primary/30']) },
            {},
        );
        assert.deepEqual(r.mismatched[0].onlyVue, ['hover:bg-primary/20']);
        assert.deepEqual(r.mismatched[0].onlyReact, ['hover:bg-primary/30']);
    });

    it('counts a repeated token as many times as it is written', () => {
        const r = parity(
            { badge: sig(['bg-primary', 'bg-primary']) },
            { badge: sig(['bg-primary']) },
            {},
        );
        assert.deepEqual(r.mismatched[0].onlyVue, ['bg-primary']);
        assert.deepEqual(r.mismatched[0].onlyReact, []);
    });

    it('fails a missing data-slot and a missing exported name', () => {
        const r = parity(
            { card: sig([], ['card', 'card-title'], ['Card', 'CardTitle']) },
            { card: sig([], ['card'], ['Card']) },
            {},
        );
        assert.deepEqual(
            r.mismatched.map((m) => [m.field, m.onlyVue, m.onlyReact]),
            [
                ['slots', ['card-title'], []],
                ['exports', ['CardTitle'], []],
            ],
        );
    });

    it('passes the same tokens in a different order', () => {
        const r = parity(
            { badge: sig(['a', 'b'], ['x', 'y'], ['P', 'Q']) },
            { badge: sig(['b', 'a'], ['y', 'x'], ['Q', 'P']) },
            {},
        );
        assert.deepEqual(r, { missing: [], unknown: [], mismatched: [], stale: [] });
    });

    it('calls a React family with no Vue twin unknown', () => {
        assert.deepEqual(parity({ a: sig() }, { gadget: sig() }, {}).unknown, ['gadget']);
    });

    it('lets a pinned exception silence exactly its field', () => {
        const vue = { badge: sig(['a'], ['s']) };
        const react = { badge: sig(['b'], ['t']) };
        const r = parity(vue, react, { badge: { field: 'slots', why: 'a reason' } });
        assert.deepEqual(
            r.mismatched.map((m) => m.field),
            ['tokens'],
        );
        assert.deepEqual(r.stale, []);
    });

    it('reports an exception for a family that matches anyway as stale', () => {
        const r = parity(
            { badge: sig(['a']) },
            { badge: sig(['a']) },
            { badge: { field: 'tokens', why: 'a reason' } },
        );
        assert.deepEqual(r.stale, ['badge']);
    });

    it('reports an exception for a family that does not exist as stale', () => {
        const r = parity(
            { badge: sig() },
            { badge: sig() },
            { ghost: { field: 'tokens', why: 'a reason' } },
        );
        assert.deepEqual(r.stale, ['ghost']);
    });

    it('reports the families alphabetically, fields in the order tokens, slots, exports', () => {
        const vue = { b: sig(['x'], ['x'], ['x']), a: sig(['x'], ['x'], ['x']) };
        const react = { b: sig(), a: sig() };
        assert.deepEqual(
            parity(vue, react, {}).mismatched.map((m) => `${m.family}.${m.field}`),
            ['a.tokens', 'a.slots', 'a.exports', 'b.tokens', 'b.slots', 'b.exports'],
        );
    });
});

describe('parityCheck, over a throwaway tree', () => {
    const tokens = {
        'packages/tokens/src/wiring.css':
            '@theme inline {\n    --color-primary: var(--primary);\n}\n',
    };
    const vue = {
        'packages/vue/src/index.ts': "export { Chip } from './components/chip';\n",
        'packages/vue/src/components/chip/index.ts':
            "export { default as Chip } from './Chip.vue';\n",
        'packages/vue/src/components/chip/Chip.vue':
            '<template><i data-slot="chip" class="bg-primary" /></template>\n',
    };
    const react = (extra = '') => ({
        'packages/react/src/index.ts': "export { Chip } from './components/chip';\n",
        'packages/react/src/components/chip/index.ts': "export { Chip } from './Chip';\n",
        'packages/react/src/components/chip/Chip.tsx': `export const Chip = () => <i data-slot="chip" className="bg-primary ${extra}" />;\n`,
    });
    function tree(files) {
        const root = mkdtempSync(join(tmpdir(), 'parity-check-'));
        for (const [path, contents] of Object.entries(files)) {
            const full = resolve(root, path);
            mkdirSync(dirname(full), { recursive: true });
            writeFileSync(full, contents);
        }
        return root;
    }

    it('passes twins that agree', () => {
        const r = parityCheck(tree({ ...tokens, ...vue, ...react() }), {});
        assert.deepEqual(r, {
            missing: [],
            unknown: [],
            mismatched: [],
            stale: [],
            unexported: [],
            icons: null,
        });
    });

    it('fails an extra token on the React side', () => {
        const r = parityCheck(tree({ ...tokens, ...vue, ...react('bg-white') }), {});
        assert.deepEqual(r.mismatched[0].onlyReact, ['bg-white']);
    });

    it('fails a role swapped inside an arbitrary value', () => {
        const withArbitrary = (role) => ({
            ...react(),
            'packages/react/src/components/chip/Chip.tsx': `export const Chip = () => <i data-slot="chip" className="bg-primary bg-[var(--${role})] shadow-[0_1px_color-mix(in_srgb,var(--${role})_50%,transparent)]" />;\n`,
        });
        const base = {
            ...tokens,
            ...vue,
            'packages/vue/src/components/chip/Chip.vue':
                '<template><i data-slot="chip" class="bg-primary bg-[var(--primary)] shadow-[0_1px_color-mix(in_srgb,var(--primary)_50%,transparent)]" /></template>\n',
        };
        assert.deepEqual(
            parityCheck(tree({ ...base, ...withArbitrary('primary') }), {}).mismatched,
            [],
        );
        const r = parityCheck(tree({ ...base, ...withArbitrary('card') }), {});
        assert.deepEqual(r.mismatched[0].field, 'tokens');
        assert.deepEqual(r.mismatched[0].onlyVue, [
            'bg-[var(--primary)]',
            'shadow-[0_1px_color-mix(in_srgb,var(--primary)_50%,transparent)]',
        ]);
    });

    describe('every utility, not only the colours', () => {
        const chip = (classes) => ({
            'packages/react/src/index.ts': "export { Chip } from './components/chip';\n",
            'packages/react/src/components/chip/index.ts': "export { Chip } from './Chip';\n",
            'packages/react/src/components/chip/Chip.tsx': `export const Chip = () => <i data-slot="chip" className="${classes}" />;\n`,
        });
        const twin = (classes) => ({
            ...tokens,
            'packages/vue/src/index.ts': "export { Chip } from './components/chip';\n",
            'packages/vue/src/components/chip/index.ts':
                "export { default as Chip } from './Chip.vue';\n",
            'packages/vue/src/components/chip/Chip.vue': `<template><i data-slot="chip" class="${classes}" /></template>\n`,
        });
        const RECIPE =
            'bg-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ring-inset disabled:opacity-50 z-50 px-3';

        for (const dropped of [
            'focus-visible:ring-2',
            'focus-visible:ring-offset-2',
            'ring-inset',
            'disabled:opacity-50',
            'z-50',
            'px-3',
        ]) {
            it(`fails a port that drops ${dropped} with every colour unchanged`, () => {
                const kept = RECIPE.split(' ')
                    .filter((token) => token !== dropped)
                    .join(' ');
                const r = parityCheck(tree({ ...twin(RECIPE), ...chip(kept) }), {});
                assert.equal(r.mismatched.length, 1);
                assert.equal(r.mismatched[0].field, 'tokens');
                assert.deepEqual(r.mismatched[0].onlyVue, [dropped]);
                assert.deepEqual(r.mismatched[0].onlyReact, []);
            });
        }

        it('passes a family equal in every utility, in any order', () => {
            const reversed = RECIPE.split(' ').reverse().join(' ');
            const r = parityCheck(tree({ ...twin(RECIPE), ...chip(reversed) }), {});
            assert.deepEqual(r.mismatched, []);
        });

        it('fails a variant order that differs: as written means as written', () => {
            const r = parityCheck(
                tree({ ...twin('dark:hover:underline'), ...chip('hover:dark:underline') }),
                {},
            );
            assert.deepEqual(r.mismatched[0].onlyVue, ['dark:hover:underline']);
            assert.deepEqual(r.mismatched[0].onlyReact, ['hover:dark:underline']);
        });

        it('passes a string hoisted into a constant on one side only, when the render is equal', () => {
            const hoisted = {
                ...chip('bg-primary'),
                'packages/react/src/components/chip/Chip.tsx':
                    "const EDGE = 'ring-inset px-3';\nexport const Chip = () => <i data-slot=\"chip\" className={cn('bg-primary', EDGE)} />;\n",
            };
            const r = parityCheck(tree({ ...twin('bg-primary ring-inset px-3'), ...hoisted }), {});
            assert.deepEqual(r.mismatched, []);
        });

        it('fails a hoisted constant that lost a utility on the way', () => {
            const hoisted = {
                ...chip('bg-primary'),
                'packages/react/src/components/chip/Chip.tsx':
                    "const EDGE = 'ring-inset';\nexport const Chip = () => <i data-slot=\"chip\" className={cn('bg-primary', EDGE)} />;\n",
            };
            const r = parityCheck(tree({ ...twin('bg-primary ring-inset px-3'), ...hoisted }), {});
            assert.deepEqual(r.mismatched[0].onlyVue, ['px-3']);
        });

        it('does not take a word in a comment, a test id or an aria string for a utility', () => {
            const vueSide = {
                ...twin('bg-primary'),
                'packages/vue/src/components/chip/Chip.vue':
                    '<template><i data-slot="chip" data-testid="bg-white px-3" aria-label="z-50 ring-inset" class="bg-primary" /></template>\n<script setup lang="ts">\n// disabled:opacity-50 in a comment\nconst note = "focus-visible:ring-2";\n</script>\n',
            };
            const reactSide = {
                ...chip('bg-primary'),
                'packages/react/src/components/chip/Chip.tsx':
                    '// ring-offset-2 in a comment\nexport const Chip = () => <i data-slot="chip" data-testid="mt-9" aria-label="z-10 opacity-25" className="bg-primary" />;\n',
            };
            assert.deepEqual(parityCheck(tree({ ...vueSide, ...reactSide }), {}).mismatched, []);
        });
    });

    it('compares string literals inside a data-slot expression', () => {
        const slots = (a, b) => ({
            ...react(),
            'packages/react/src/components/chip/Chip.tsx': `export const Chip = ({ on }) => <i data-slot={on ? '${a}' : '${b}'} className="bg-primary" />;\n`,
        });
        const base = {
            ...tokens,
            ...vue,
            'packages/vue/src/components/chip/Chip.vue':
                '<template><i :data-slot="on ? \'one\' : \'two\'" class="bg-primary" /></template>\n',
        };
        assert.deepEqual(parityCheck(tree({ ...base, ...slots('one', 'two') }), {}).mismatched, []);
        const r = parityCheck(tree({ ...base, ...slots('one', 'three') }), {});
        assert.deepEqual(r.mismatched[0].onlyVue, ['two']);
        assert.deepEqual(r.mismatched[0].onlyReact, ['three']);
    });

    it('does not see a data-slot read from a variable (the stated limit)', () => {
        const r = parityCheck(
            tree({
                ...tokens,
                ...vue,
                'packages/react/src/index.ts': "export { Chip } from './components/chip';\n",
                'packages/react/src/components/chip/index.ts': "export { Chip } from './Chip';\n",
                'packages/react/src/components/chip/Chip.tsx':
                    'export const Chip = ({ slot }) => <i data-slot={slot} className="bg-primary" />;\n',
            }),
            {},
        );
        assert.deepEqual(r.mismatched[0].onlyVue, ['chip']);
    });

    it('ignores files that are not source in a signature', () => {
        const r = parityCheck(
            tree({
                ...tokens,
                ...vue,
                ...react(),
                'packages/react/src/components/chip/Chip.md': 'bg-white data-slot="x"\n',
                'packages/vue/src/components/chip/notes.snap': 'bg-black\n',
            }),
            {},
        );
        assert.deepEqual(r.mismatched, []);
    });

    it('fails a React directory with no Vue twin and no reach, but not one internal on both sides', () => {
        const stray = {
            'packages/react/src/components/widget/index.ts': 'export const widget = 1;\n',
        };
        const internal = {
            'packages/react/src/components/icon/index.ts': 'export const icon = 1;\n',
            'packages/vue/src/components/icon/index.ts': 'export const icon = 1;\n',
        };
        const r = parityCheck(tree({ ...tokens, ...vue, ...react(), ...stray, ...internal }), {});
        assert.deepEqual(r.unknown, ['widget']);
        assert.deepEqual(r.unexported, []);
    });

    it('fails a ported directory the React barrel does not export, and says so', () => {
        const files = { ...tokens, ...vue, ...react() };
        files['packages/react/src/components/other/index.ts'] = 'export const o = 1;\n';
        files['packages/react/src/components/other/Other.tsx'] = 'export const o = 1;\n';
        files['packages/vue/src/index.ts'] =
            "export { Chip } from './components/chip';\nexport { Other } from './components/other';\n";
        files['packages/vue/src/components/other/index.ts'] = 'export const Other = 1;\n';
        const r = parityCheck(tree(files), {});
        assert.deepEqual(r.unexported, ['other']);
        assert.deepEqual(r.unknown, []);
    });

    describe('the icons doors', () => {
        const door = (names) =>
            `/** A door. */\nexport {\n    ${names.join(',\n    ')},\n} from './components/icon';\n`;
        const doors = (vueNames, reactNames) => ({
            ...(vueNames ? { 'packages/vue/src/icons.ts': door(vueNames) } : {}),
            ...(reactNames ? { 'packages/react/src/icons.ts': door(reactNames) } : {}),
        });

        it('reads the names a door exports, aliases by their exported name', () => {
            const root = tree({
                'packages/vue/src/icons.ts':
                    "// export { NotAName } from 'x';\nexport { SpokeIcon, Rim as RimIcon } from './components/icon';\nimport type {} from './attributes';\n",
            });
            assert.deepEqual(doorNames(resolve(root, 'packages/vue/src/icons.ts')), [
                'RimIcon',
                'SpokeIcon',
            ]);
        });

        it('passes a tree with neither door, and two doors that agree', () => {
            assert.equal(iconsParity(tree({ ...tokens })), null);
            const r = parityCheck(
                tree({ ...tokens, ...vue, ...react(), ...doors(['SpokeIcon'], ['SpokeIcon']) }),
                {},
            );
            assert.equal(r.icons, null);
        });

        it('fails a glyph exported on one side only, naming it', () => {
            const r = parityCheck(
                tree({
                    ...tokens,
                    ...vue,
                    ...react(),
                    ...doors(['RimIcon', 'SpokeIcon'], ['SpokeIcon']),
                }),
                {},
            );
            assert.deepEqual(r.icons, { absent: null, onlyVue: ['RimIcon'], onlyReact: [] });
        });

        it('fails a door that exists in one package only', () => {
            const r = parityCheck(
                tree({ ...tokens, ...vue, ...react(), ...doors(null, ['SpokeIcon']) }),
                {},
            );
            assert.deepEqual(r.icons, { absent: 'vue', onlyVue: [], onlyReact: ['SpokeIcon'] });
        });
    });

    it('fails an empty React tree instead of passing it', () => {
        const root = tree({ ...tokens, ...vue, 'packages/react/src/index.ts': 'export {};\n' });
        assert.throws(() => parityCheck(root, {}), /no famil/i);
    });
});

describe('parityCheck, over this repository', () => {
    it('holds as the trees stand', () => {
        const r = parityCheck(repoRoot);
        assert.deepEqual(r.unknown, []);
        assert.deepEqual(r.mismatched, []);
        assert.deepEqual(r.stale, []);
        assert.equal(r.icons, null);
        assert.ok(doorNames(resolve(repoRoot, 'packages/vue/src/icons.ts')).length > 70);
    });

    it('has no exceptions, pinned by name', () => {
        assert.deepEqual(Object.keys(EXCEPTIONS), []);
    });
});
