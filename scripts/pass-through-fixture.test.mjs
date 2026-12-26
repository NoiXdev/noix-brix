import { after, describe, it } from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import {
    appendFileSync,
    cpSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    DROPS_ATTRIBUTES,
    OWN_PROP,
    OWN_WRITE,
    PROBES,
    TYPE_PROBES,
    checkFixture,
    collisionProblems,
    exportedComponents,
    listProblems,
    passThroughMembers,
    renderFixture,
    typeProbes,
} from './pass-through-fixture.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const cli = fileURLToPath(new URL('./pass-through-fixture.mjs', import.meta.url));
const components = exportedComponents(repoRoot);
const byName = new Map(components.map((component) => [component.name, component]));

const temporary = [];
after(() => {
    for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});

/** A throwaway root holding `files` (path below `packages/vue` to text). */
function tree(files) {
    const root = mkdtempSync(join(tmpdir(), 'pass-through-'));
    temporary.push(root);
    for (const [path, text] of Object.entries(files)) {
        const file = join(root, 'packages', 'vue', path);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, text);
    }
    return root;
}

const packageJson = (exports) => JSON.stringify({ name: 'x', exports });
const run = (root, ...args) =>
    spawnSync(process.execPath, [cli, '--root', root, ...args], { encoding: 'utf8' });

describe('exportedComponents, over the repository', () => {
    it('lists a barrel component under the barrel, with its family and file', () => {
        assert.deepEqual(byName.get('Button'), {
            name: 'Button',
            family: 'button',
            entry: '.',
            file: 'src/components/button/Button.vue',
        });
    });

    it('lists a component a door exports under that door', () => {
        assert.equal(byName.get('BarChart')?.entry, './chart');
        assert.equal(byName.get('BarChart')?.family, 'chart');
        assert.equal(byName.get('CommentComposer')?.entry, './comment-composer');
    });

    it('lists no exported function and no private component', () => {
        assert.equal(byName.has('buttonVariants'), false);
        assert.equal(byName.has('badgeVariants'), false);
        assert.equal(byName.has('AppearanceSegment'), false);
    });

    it('lists exactly the components the API data documents, under the same entries', () => {
        // An independent reading: scripts/component-api.mjs walks the exports its own way, and
        // \`pnpm api:check\` holds its data to the source, so a component this walk misses fails here.
        const dir = join(repoRoot, 'docs', 'api');
        const documented = readdirSync(dir)
            .filter((name) => name.endsWith('.json'))
            .flatMap(
                (name) => JSON.parse(readFileSync(join(dir, name), 'utf8')).vue?.components ?? [],
            )
            .map(({ name, importPath }) => [name, importPath])
            // A component no family owns, the glyphs of the `./icons` door, is documented in the
            // reference data, under its group's import path.
            .concat(
                JSON.parse(
                    readFileSync(join(dir, 'reference', 'functions.json'), 'utf8'),
                ).vue.groups.flatMap((group) =>
                    group.entries
                        .filter((entry) => entry.kind === 'component')
                        .map((entry) => [entry.name, group.importPath]),
                ),
            )
            .sort(([a], [b]) => a.localeCompare(b));
        const walked = components
            .map(({ name, entry }) => [
                name,
                entry === '.' ? '@noix-dev/brix-vue' : `@noix-dev/brix-vue/${entry.slice(2)}`,
            ])
            .sort(([a], [b]) => a.localeCompare(b));
        assert.deepEqual(walked, documented);
    });

    it('lists each name once, sorted by family and then by name', () => {
        assert.equal(byName.size, components.length);
        const sorted = [...components].sort(
            (a, b) => a.family.localeCompare(b.family) || a.name.localeCompare(b.name),
        );
        assert.deepEqual(components, sorted);
    });
});

describe('the lists', () => {
    it('put every exported component in the committed fixture or in DROPS_ATTRIBUTES', () => {
        // No third place: a component nobody has typed has nowhere to wait.
        const fixture = readFileSync(
            join(repoRoot, 'packages', 'vue', 'typecheck', 'PassThroughEvery.vue'),
            'utf8',
        );
        const dropped = new Set(DROPS_ATTRIBUTES.map(({ name }) => name));
        const missing = components
            .map(({ name }) => name)
            .filter(
                (name) =>
                    !dropped.has(name) && !fixture.includes(`<${name} v-bind="need(${name})"`),
            );
        assert.deepEqual(missing, []);
    });

    it('hold the DROPS_ATTRIBUTES and OWN_WRITE rows by name and no OWN_PROP row yet', () => {
        assert.deepEqual(
            DROPS_ATTRIBUTES.map(({ name }) => name),
            ['Select', 'MenuRoot', 'MenuSub'],
        );
        assert.deepEqual([...OWN_PROP], []);
        assert.deepEqual(
            OWN_WRITE.map(({ name, attribute }) => `${name}#${attribute}`),
            ['NavItem#title', 'SessionDialogs#title'],
        );
    });

    it('are frozen, and so is every row', () => {
        assert.ok(Object.isFrozen(DROPS_ATTRIBUTES));
        assert.ok(Object.isFrozen(OWN_PROP));
        assert.ok(Object.isFrozen(OWN_WRITE));
        for (const row of [...DROPS_ATTRIBUTES, ...OWN_PROP, ...OWN_WRITE]) {
            assert.ok(Object.isFrozen(row));
        }
    });

    it('are sound against the exports', () => {
        assert.deepEqual(listProblems(components), []);
    });
});

describe('exportedComponents, over a throwaway package', () => {
    const vue = '<template><div /></template>\n';

    it('follows a list and a star re-export to a .vue default export', () => {
        const root = tree({
            'package.json': packageJson({ '.': './src/index.ts', './styles.css': './src/s.css' }),
            'src/index.ts':
                "export { A, helper } from './components/a';\nexport * from './components/b';\n",
            'src/components/a/index.ts':
                "export { default as A } from './A.vue';\nexport const helper = 1;\n",
            'src/components/a/A.vue': vue,
            'src/components/b/index.ts': "export { default as B } from './B.vue';\n",
            'src/components/b/B.vue': vue,
        });
        assert.deepEqual(
            exportedComponents(root).map(({ name, family }) => [name, family]),
            [
                ['A', 'a'],
                ['B', 'b'],
            ],
        );
    });

    it('gives a name the barrel and a door both export to the barrel', () => {
        const root = tree({
            'package.json': packageJson({
                '.': './src/index.ts',
                './a': './src/components/a/index.ts',
            }),
            'src/index.ts': "export { A } from './components/a';\n",
            'src/components/a/index.ts': "export { default as A } from './A.vue';\n",
            'src/components/a/A.vue': vue,
        });
        assert.deepEqual(
            exportedComponents(root).map(({ entry }) => entry),
            ['.'],
        );
    });

    for (const [shape, text] of [
        ['a list with no from', "import A from './A.vue';\nexport { A };\n"],
        ['a default export', "import A from './A.vue';\nexport default A;\n"],
        ['a component declared in place', 'export const Wheel = defineComponent({});\n'],
    ]) {
        it(`throws on ${shape}, rather than missing the component`, () => {
            const root = tree({
                'package.json': packageJson({ '.': './src/index.ts' }),
                'src/index.ts': "export * from './components/a';\n",
                'src/components/a/index.ts': text,
                'src/components/a/A.vue': vue,
            });
            assert.throws(() => exportedComponents(root), /an export the walk cannot read/);
        });
    }

    it('throws on an exports target it cannot read', () => {
        const root = tree({
            'package.json': packageJson({ '.': './src/index.ts', './a': { import: './a.ts' } }),
            'src/index.ts': '',
        });
        assert.throws(
            () => exportedComponents(root),
            /exports\['\.\/a'\]: a target the walk cannot read/,
        );
    });

    it('throws on a relative re-export it cannot resolve', () => {
        const root = tree({
            'package.json': packageJson({ '.': './src/index.ts' }),
            'src/index.ts': "export * from './gone';\n",
        });
        assert.throws(() => exportedComponents(root), /cannot read the re-exported module/);
    });
});

describe('listProblems', () => {
    const none = { drops: [], ownProp: [], ownWrite: [] };

    it('fails a DROPS_ATTRIBUTES name that is no longer exported', () => {
        const drops = [{ name: 'Gone', reason: 'a fragment root' }];
        assert.deepEqual(listProblems(components, { ...none, drops }), [
            'not exported: Gone (DROPS_ATTRIBUTES)',
        ]);
    });

    it('fails a name twice in DROPS_ATTRIBUTES, and a drop with no reason', () => {
        assert.deepEqual(
            listProblems(components, {
                ...none,
                drops: [
                    { name: 'Card', reason: 'a fragment root' },
                    { name: 'Card', reason: 'a fragment root' },
                    { name: 'Box', reason: '' },
                ],
            }),
            ['twice in DROPS_ATTRIBUTES: Card', 'no reason: Box (DROPS_ATTRIBUTES)'],
        );
    });

    it('fails an OWN_PROP row for another attribute, or for a skipped component', () => {
        assert.deepEqual(
            listProblems(components, {
                ...none,
                drops: [{ name: 'Card', reason: 'a fragment root' }],
                ownProp: [
                    { name: 'Button', attribute: 'click' },
                    { name: 'Card', attribute: 'id' },
                ],
            }),
            [
                "OWN_PROP takes id or title, not 'click': Button",
                'in both DROPS_ATTRIBUTES and OWN_PROP: Card',
            ],
        );
    });
});

describe('listProblems on OWN_WRITE', () => {
    const none = { drops: [], ownProp: [], ownWrite: [] };

    it('fails a row for another attribute, with no reason, twice, or beside another list', () => {
        assert.deepEqual(
            listProblems(components, {
                ...none,
                drops: [{ name: 'Card', reason: 'a fragment root' }],
                ownProp: [{ name: 'Button', attribute: 'title' }],
                ownWrite: [
                    { name: 'Gone', attribute: 'title', reason: 'written over' },
                    { name: 'Badge', attribute: 'click', reason: 'written over' },
                    { name: 'Input', attribute: 'id', reason: '' },
                    { name: 'Button', attribute: 'title', reason: 'written over' },
                    { name: 'Card', attribute: 'id', reason: 'written over' },
                ],
            }),
            [
                'not exported: Gone (OWN_WRITE)',
                "OWN_WRITE takes id or title, not 'click': Badge",
                'no reason: Input (OWN_WRITE)',
                'in OWN_PROP and OWN_WRITE, or twice: Button',
                'in both DROPS_ATTRIBUTES and OWN_WRITE: Card',
            ],
        );
    });
});

describe('passThroughMembers', () => {
    it('reads each member after the comment, without comments or the joining &', () => {
        const source = [
            '<script setup lang="ts">',
            'const props = withDefaults(',
            '    defineProps<',
            '        { label?: string } & /* @vue-ignore */ LinkPassThrough &',
            "            // the button's own keys",
            "            /* @vue-ignore */ Pick<ButtonPassThrough, 'disabled' | 'name'>",
            '    >(),',
            '    {},',
            ');',
            '</script>',
        ].join('\n');
        assert.deepEqual(passThroughMembers(source), [
            'LinkPassThrough',
            "Pick<ButtonPassThrough, 'disabled' | 'name'>",
        ]);
    });

    it("reads an icon's alias, and nothing where defineProps takes no member", () => {
        assert.deepEqual(passThroughMembers('defineProps<IconPassThrough>();'), [
            'IconPassThrough',
        ]);
        assert.deepEqual(passThroughMembers('defineProps<{ label: string }>();'), []);
        assert.deepEqual(passThroughMembers('<template><div /></template>'), []);
    });
});

describe('typeProbes', () => {
    it('holds the types it knows and the keys it probes for each, by name', () => {
        assert.deepEqual(
            Object.fromEntries(
                Object.entries(TYPE_PROBES).map(([type, probes]) => [
                    type,
                    probes.map(({ attribute }) => attribute),
                ]),
            ),
            {
                ElementPassThrough: [],
                ButtonPassThrough: ['type', 'disabled', 'target'],
                PlainButtonPassThrough: ['type', 'disabled'],
                FieldPassThrough: ['name', 'autocomplete'],
                CellPassThrough: ['colspan'],
                SvgPassThrough: ['viewBox'],
                IconPassThrough: ['viewBox'],
                PopoverContentPassThrough: ['collisionPadding'],
                DialogPassThrough: ['portalTarget'],
                LinkPassThrough: ['target'],
            },
        );
        assert.ok(Object.isFrozen(TYPE_PROBES));
    });

    for (const type of Object.keys(TYPE_PROBES)) {
        it(`gives ${type} its own probes`, () => {
            assert.deepEqual(typeProbes('Wheel', [type]), [...TYPE_PROBES[type]]);
        });
    }

    it('leaves out a key an Omit takes out, and keeps only the keys a Pick keeps', () => {
        const attributes = (members) =>
            typeProbes('Wheel', members).map(({ attribute }) => attribute);
        assert.deepEqual(attributes(["Omit<ButtonPassThrough, 'id' | 'disabled'>"]), [
            'type',
            'target',
        ]);
        assert.deepEqual(attributes(["Omit<PlainButtonPassThrough, 'type'>"]), ['disabled']);
        assert.deepEqual(attributes(["Omit< FieldPassThrough, 'name' | 'autocomplete' >"]), []);
        assert.deepEqual(attributes(["Pick<FieldPassThrough, 'name' | 'form'>"]), ['name']);
        assert.deepEqual(attributes(["Omit< FieldPassThrough, | 'type' | 'autocomplete' >"]), [
            'name',
        ]);
        assert.deepEqual(
            attributes(['LinkPassThrough', "Pick<ButtonPassThrough, 'disabled' | 'name'>"]),
            ['target', 'disabled'],
        );
    });

    it('fails by name on a type it does not know, a shape it cannot read, and no member', () => {
        assert.throws(
            () => typeProbes('Wheel', ['SpokePassThrough']),
            /^Error: Wheel: a pass-through type the fixture does not know: SpokePassThrough$/,
        );
        assert.throws(
            () => typeProbes('Wheel', ['Partial<ElementPassThrough>']),
            /Wheel: a pass-through type the fixture does not know: Partial<ElementPassThrough>/,
        );
        assert.throws(
            () => typeProbes('Wheel', []),
            /Wheel: no pass-through type in its defineProps/,
        );
    });
});

describe('collisionProblems', () => {
    it('is clean over the repository: every collision is omitted', () => {
        assert.deepEqual(collisionProblems(repoRoot), []);
    });

    it('names an own prop and an emit that the type carries, and passes an Omit of them', () => {
        const vue = (props, emits) =>
            [
                '<script setup lang="ts">',
                "import type { ElementPassThrough } from '../../lib/passThrough';",
                `defineProps<{ title?: string; tone?: string } & /* @vue-ignore */ ${props}>();`,
                `defineEmits<{ ${emits} }>();`,
                '</script>',
                '<template><div /></template>',
                '',
            ].join('\n');
        const root = tree({
            'package.json': packageJson({ '.': './src/index.ts' }),
            'src/index.ts': '',
            'src/lib/passThrough.ts': readFileSync(
                join(repoRoot, 'packages', 'vue', 'src', 'lib', 'passThrough.ts'),
                'utf8',
            ),
            'src/components/a/Plain.vue': vue('ElementPassThrough', 'click: []; pick: []'),
            'src/components/a/Omitted.vue': vue(
                "Omit<ElementPassThrough, 'title' | 'onClick'>",
                'click: []',
            ),
        });
        // The pass-through module's own imports (`vue`, core) resolve from the repository.
        symlinkSync(
            join(repoRoot, 'packages', 'vue', 'node_modules'),
            join(root, 'packages', 'vue', 'node_modules'),
        );
        assert.deepEqual(collisionProblems(root), [
            "a/Plain.vue: own prop 'title' is a key of ElementPassThrough",
            "a/Plain.vue: emit 'click' is a key of ElementPassThrough",
        ]);
    });

    /** A throwaway package holding `components` (path below `src/components/` to script text). */
    function scripts(components) {
        const files = {
            'package.json': packageJson({ '.': './src/index.ts' }),
            'src/index.ts': '',
            'src/lib/passThrough.ts': readFileSync(
                join(repoRoot, 'packages', 'vue', 'src', 'lib', 'passThrough.ts'),
                'utf8',
            ),
        };
        for (const [path, script] of Object.entries(components)) {
            files[`src/components/${path}`] = [
                '<script setup lang="ts">',
                "import type { ElementPassThrough } from '../../lib/passThrough';",
                ...script,
                '</script>',
                '<template><div /></template>',
                '',
            ].join('\n');
        }
        const root = tree(files);
        symlinkSync(
            join(repoRoot, 'packages', 'vue', 'node_modules'),
            join(root, 'packages', 'vue', 'node_modules'),
        );
        return root;
    }

    it('reads the emits of a component with a model beside defineEmits', () => {
        // Compiled, the two are `_mergeModels([...], [...])`, not a plain array.
        const root = scripts({
            'a/Modelled.vue': [
                'defineProps<{ tone?: string } & /* @vue-ignore */ ElementPassThrough>();',
                'defineModel<string>();',
                'defineEmits<{ focus: []; pick: [] }>();',
            ],
        });
        assert.deepEqual(collisionProblems(root), [
            "a/Modelled.vue: emit 'focus' is a key of ElementPassThrough",
        ]);
    });

    it('reads the emits a runtime array declares', () => {
        const root = scripts({
            'a/Listed.vue': [
                'defineProps<{ tone?: string } & /* @vue-ignore */ ElementPassThrough>();',
                "defineEmits(['click', 'pick']);",
            ],
        });
        assert.deepEqual(collisionProblems(root), [
            "a/Listed.vue: emit 'click' is a key of ElementPassThrough",
        ]);
    });

    it('fails by name on a pass-through member behind a local alias', () => {
        const root = scripts({
            'a/Aliased.vue': [
                'type Props = { tone?: string } & /* @vue-ignore */ ElementPassThrough;',
                'defineProps<Props>();',
            ],
        });
        assert.throws(
            () => collisionProblems(root),
            /^Error: a\/Aliased\.vue: a pass-through member behind a local alias/,
        );
    });
});

describe('renderFixture', () => {
    it('writes the four probes for every component not listed, less a row that leaves one out', async () => {
        const text = await renderFixture(repoRoot);
        const listed = new Set(DROPS_ATTRIBUTES.map(({ name }) => name));
        const left = new Set(
            [...OWN_PROP, ...OWN_WRITE].map(({ name, attribute }) => `${name}#${attribute}`),
        );
        for (const { name } of components) {
            for (const { attribute, text: probe } of PROBES) {
                const line = `<${name} v-bind="need(${name})" ${probe} />`;
                const kept = !listed.has(name) && !left.has(`${name}#${attribute}`);
                assert.equal(text.includes(line), kept, `${name} ${probe}`);
            }
        }
    });

    it("writes each component's type probes after the four, less what it omits", async () => {
        const text = await renderFixture(repoRoot);
        const has = (name, probe) => text.includes(`<${name} v-bind="need(${name})" ${probe} />`);
        assert.ok(has('Input', 'name="x"'));
        assert.ok(has('Input', 'autocomplete="off"'));
        assert.ok(has('TableCell', ':colspan="2"'));
        assert.ok(has('Tooltip', ':collision-padding="8"'));
        assert.ok(has('ConfirmDialog', ':portal-target="null"'));
        assert.ok(has('StatTile', 'target="_blank"'));
        assert.ok(has('Button', 'type="button"'));
        assert.ok(has('Button', ':disabled="true"'));
        // `Switch` omits its own `disabled`, and `DialogSurface` the dialog's `portalTarget`.
        assert.ok(has('Switch', 'type="button"'));
        assert.equal(has('Switch', ':disabled="true"'), false);
        assert.equal(has('DialogSurface', ':portal-target="null"'), false);
        // `Card` takes the element's type, which has no probe of its own.
        assert.equal(text.match(/<Card v-bind="need\(Card\)"/g)?.length, PROBES.length);
    });

    it('fails the run by name on a component whose type it does not know', () => {
        const root = tree({
            'package.json': packageJson({ '.': './src/index.ts' }),
            'src/index.ts': "export { default as Wheel } from './components/wheel/Wheel.vue';\n",
            'src/components/wheel/Wheel.vue': [
                '<script setup lang="ts">',
                'defineProps<{ size?: number } & /* @vue-ignore */ SpokePassThrough>();',
                '</script>',
                '<template><div /></template>',
                '',
            ].join('\n'),
        });
        const result = run(root, '--check');
        assert.equal(result.status, 1);
        assert.match(
            result.stderr,
            /Wheel: a pass-through type the fixture does not know: SpokePassThrough/,
        );
    });

    it('fails the run by name on a component whose type is behind a local alias', () => {
        const root = tree({
            'package.json': packageJson({ '.': './src/index.ts' }),
            'src/index.ts': "export { default as Wheel } from './components/wheel/Wheel.vue';\n",
            'src/components/wheel/Wheel.vue': [
                '<script setup lang="ts">',
                'type Props = { size?: number } & /* @vue-ignore */ ElementPassThrough;',
                'defineProps<Props>();',
                '</script>',
                '<template><div /></template>',
                '',
            ].join('\n'),
        });
        const result = run(root, '--check');
        assert.equal(result.status, 1);
        assert.match(result.stderr, /Wheel: a pass-through member behind a local alias/);
    });

    it('imports a door component from its door', async () => {
        const text = await renderFixture(repoRoot);
        assert.match(
            text,
            /import \{[^}]*\bBarChart\b[^}]*\} from '\.\.\/src\/components\/chart\/index';/,
        );
    });

    it('leaves out the one probe an OWN_WRITE row names', async () => {
        const text = await renderFixture(repoRoot, {
            ownWrite: [{ name: 'Button', attribute: 'id', reason: 'written over' }],
        });
        assert.equal(text.includes('<Button v-bind="need(Button)" id="x" />'), false);
        assert.equal(text.includes('<Button v-bind="need(Button)" title="x" />'), true);
    });

    it('leaves out the one probe an OWN_PROP row names', async () => {
        const text = await renderFixture(repoRoot, {
            ownProp: [{ name: 'Button', attribute: 'title' }],
        });
        assert.equal(text.includes('<Button v-bind="need(Button)" title="x" />'), false);
        assert.equal(text.includes('<Button v-bind="need(Button)" id="x" />'), true);
    });
});

describe('checkFixture', () => {
    it('is clean over the repository', async () => {
        assert.deepEqual(await checkFixture(repoRoot), []);
    });

    it('fails a committed fixture that differs from a fresh generation', async () => {
        // A row of its own: `Box` loses the four probe lines the file holds for it, whatever the
        // list holds today, empty included.
        const drops = [...DROPS_ATTRIBUTES, { name: 'Box', reason: 'a row for this case only' }];
        assert.deepEqual(await checkFixture(repoRoot, { drops }), [
            'stale: packages/vue/typecheck/PassThroughEvery.vue',
        ]);
    });

    it('exits 1 from the command line on a stale fixture, and 0 once it is written', () => {
        const root = mkdtempSync(join(tmpdir(), 'pass-through-'));
        temporary.push(root);
        for (const path of ['package.json', 'src', 'typecheck/PassThroughEvery.vue']) {
            cpSync(join(repoRoot, 'packages', 'vue', path), join(root, 'packages', 'vue', path), {
                recursive: true,
            });
        }
        const fixture = join(root, 'packages', 'vue', 'typecheck', 'PassThroughEvery.vue');
        appendFileSync(fixture, '\n');
        const stale = run(root, '--check');
        assert.equal(stale.status, 1);
        assert.match(stale.stderr, /stale: packages\/vue\/typecheck\/PassThroughEvery\.vue/);
        assert.equal(run(root).status, 0);
        assert.equal(run(root, '--check').status, 0);
    });

    it('exits 0 from the command line on a clean tree', () => {
        const result = spawnSync(process.execPath, [cli, '--check'], { encoding: 'utf8' });
        assert.equal(result.status, 0, result.stderr);
        assert.match(result.stdout, /passthrough:check clean/);
    });
});
