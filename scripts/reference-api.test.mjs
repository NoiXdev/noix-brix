import { after, describe, it } from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { componentApi } from './component-api.mjs';
import {
    REFERENCE_FILE,
    checkReference,
    referenceApi,
    referenceGaps,
    renderReference,
    writeReference,
} from './reference-api.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const fixture = fileURLToPath(new URL('./fixtures/api', import.meta.url));

// The fixture tree is read once: both packages are compiled to read it, which takes seconds.
const components = componentApi(fixture);
const reference = referenceApi(fixture, components);

const group = (pkg, id) => reference[pkg].groups.find((g) => g.id === id);
const entry = (pkg, id, name) => group(pkg, id).entries.find((e) => e.name === name);

const temporary = [];
after(() => {
    for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});
const scratch = (prefix) => {
    const dir = mkdtempSync(join(tmpdir(), prefix));
    temporary.push(dir);
    return dir;
};

/** A copy of the fixture tree the test may change, its tsconfigs pointed back at the workspace. */
function fixtureCopy() {
    const copy = join(scratch('reference-api-'), 'api');
    cpSync(fixture, copy, { recursive: true });
    for (const pkg of ['vue', 'react']) {
        const config = join(copy, 'packages', pkg, 'tsconfig.json');
        writeFileSync(
            config,
            readFileSync(config, 'utf8').replaceAll('../../../../../', `${repoRoot}/`),
        );
    }
    return copy;
}

describe('referenceApi, over the fixture tree', () => {
    it('keeps the keys of the file and of each group and entry in the fixed order of schema 1', () => {
        assert.deepEqual(Object.keys(reference), [
            'schema',
            'title',
            'summary',
            'vue',
            'react',
            'core',
        ]);
        assert.equal(reference.schema, 1);
        assert.equal(reference.title, 'Functions');
        assert.match(reference.summary, /^[A-Z][^.]*\.$/);
        assert.deepEqual(Object.keys(reference.vue), ['package', 'groups']);
        assert.equal(reference.vue.package, '@noix-dev/brix-vue');
        assert.equal(reference.react.package, '@noix-dev/brix-react');
        assert.deepEqual(Object.keys(reference.core), ['package', 'groups']);
        assert.equal(reference.core.package, '@noix-dev/brix-core');
        assert.deepEqual(Object.keys(group('vue', 'labels')), [
            'id',
            'title',
            'family',
            'importPath',
            'entries',
            'types',
        ]);
        assert.deepEqual(Object.keys(entry('vue', 'labels', 'useUiLabels')), [
            'name',
            'kind',
            'signature',
            'value',
            'description',
        ]);
    });

    it('orders the module groups first, in their fixed order, then the families by slug', () => {
        assert.deepEqual(
            reference.vue.groups.map((g) => g.id),
            ['labels', 'update-check', 'part-list', 'tyre-gauge'],
        );
        assert.deepEqual(
            reference.react.groups.map((g) => g.id),
            ['labels', 'part-list'],
        );
    });

    it('lists no component the family files record, and orders the entries by name', () => {
        const names = reference.vue.groups.flatMap((g) => g.entries.map((e) => e.name));
        assert.ok(!names.includes('PartList'));
        assert.ok(!names.includes('BellToggle'));
        assert.deepEqual(
            group('vue', 'part-list').entries.map((e) => e.name),
            ['partCount', 'partSummary', 'shelfOrder'],
        );
    });

    it('titles a module group by its module and a family group by its family file', () => {
        assert.equal(group('vue', 'labels').title, 'Labels');
        assert.equal(group('vue', 'labels').family, null);
        assert.equal(group('vue', 'update-check').title, 'Update check');
        assert.equal(group('vue', 'part-list').title, 'Part list');
        assert.equal(group('vue', 'part-list').family, 'part-list');
    });

    it('lists the types of a module group by name, and none for a family group', () => {
        assert.deepEqual(group('vue', 'labels').types, ['UiLabels']);
        assert.deepEqual(group('vue', 'part-list').types, []);
    });

    it('reads a function: its signature from the checker and its docblock', () => {
        assert.deepEqual(entry('vue', 'labels', 'provideUiLabels'), {
            name: 'provideUiLabels',
            kind: 'function',
            signature: '(labels: Partial<UiLabels>) => void',
            value: null,
            description: "Hands the bench's wording to every component below the caller.",
        });
    });

    it('calls a function named use… a hook', () => {
        assert.equal(entry('vue', 'labels', 'useUiLabels').kind, 'hook');
        assert.equal(entry('react', 'labels', 'useUiLabels').kind, 'hook');
        assert.equal(entry('vue', 'labels', 'useUiLabels').signature, '() => UiLabels');
    });

    it('reads a constant: its type and its literal value', () => {
        assert.deepEqual(entry('vue', 'update-check', 'UPDATE_POLL_MS'), {
            name: 'UPDATE_POLL_MS',
            kind: 'constant',
            signature: 'number',
            value: '300_000',
            description: 'How often the bench looks for a newer build, in milliseconds.',
        });
        assert.equal(group('vue', 'update-check').importPath, '@noix-dev/brix-vue');
    });

    it('calls a non-family export that renders a component', () => {
        const provider = entry('react', 'labels', 'UiLabelsProvider');
        assert.equal(provider.kind, 'component');
        // The checker prints a multi-line destructuring with its trailing comma; it is dropped.
        assert.equal(
            provider.signature,
            '({ ring, children }: { ring?: string; children?: ReactNode; }) => ReactElement',
        );
        assert.equal(
            provider.description,
            "Hands the bench's wording to every component inside it.",
        );
    });

    it('reads a name re-exported from another workspace package at its definition there', () => {
        for (const pkg of ['vue', 'react']) {
            assert.deepEqual(entry(pkg, 'part-list', 'shelfOrder'), {
                name: 'shelfOrder',
                kind: 'function',
                signature: '(parts: string[]) => string[]',
                value: null,
                description: 'Sorts part numbers the way the shelf holds them, lowest first.',
            });
        }
    });

    it('gives a signature over 160 characters as null, keeping the description', () => {
        const summary = entry('vue', 'part-list', 'partSummary');
        assert.equal(summary.signature, null);
        assert.match(summary.description, /^One line per part/);
    });

    it('keeps type parameters in a signature the checker prints', () => {
        assert.equal(
            entry('vue', 'labels', 'labelFor').signature,
            '<K extends keyof UiLabels>(labels: UiLabels, key: K) => UiLabels[K]',
        );
    });

    it('lists a name a subpath door exports under that door', () => {
        assert.equal(entry('vue', 'tyre-gauge', 'pressure').signature, '(bar: number) => number');
        assert.equal(group('vue', 'tyre-gauge').importPath, '@noix-dev/brix-vue/tyre-gauge');
    });

    it('records an export with no docblock with an empty description, and reports it as a gap', () => {
        assert.equal(entry('vue', 'part-list', 'partCount').description, '');
        const gaps = referenceGaps(reference, fixture, components);
        assert.deepEqual(
            gaps.map((line) => line.replace(/: .*/s, '')),
            ['vue part-list partCount', 'react part-list partCount'],
        );
        assert.match(gaps[0], /no description/);
    });
});

describe('referenceApi, over core', () => {
    it("gives core one group per module its barrel re-exports, in the barrel's order", () => {
        assert.deepEqual(
            reference.core.groups.map((g) => g.id),
            ['shelf', 'wheel-size'],
        );
    });

    it('derives a group id in kebab case and a title in sentence case from the module name', () => {
        const wheel = group('core', 'wheel-size');
        assert.equal(wheel.title, 'Wheel size');
        assert.equal(wheel.family, null);
        assert.equal(wheel.importPath, '@noix-dev/brix-core');
    });

    it('reads a core entry at its declaration, and orders the entries by name', () => {
        assert.deepEqual(entry('core', 'wheel-size', 'isWheelSize'), {
            name: 'isWheelSize',
            kind: 'function',
            signature: '(value: number) => value is WheelSize',
            value: null,
            description: 'Whether a bead seat diameter is one the bench stocks rims for.',
        });
        assert.deepEqual(
            group('core', 'wheel-size').entries.map((e) => e.name),
            ['isWheelSize', 'WHEEL_SIZES'],
        );
        assert.equal(entry('core', 'wheel-size', 'WHEEL_SIZES').kind, 'constant');
    });

    it("lists a core module's types by name, an interface and a type alias alike", () => {
        assert.deepEqual(group('core', 'wheel-size').types, ['RimOrder', 'WheelSize']);
    });

    it('keeps a name a component package re-exports from core under both', () => {
        assert.ok(entry('core', 'shelf', 'shelfOrder'));
        assert.ok(entry('vue', 'part-list', 'shelfOrder'));
        assert.ok(entry('react', 'part-list', 'shelfOrder'));
    });

    it('fails a core entry whose description is blank', () => {
        const blank = structuredClone(reference);
        const wheel = blank.core.groups.find((g) => g.id === 'wheel-size');
        wheel.entries.find((e) => e.name === 'isWheelSize').description = '';
        const gaps = referenceGaps(blank, fixture, components);
        assert.ok(
            gaps.some((line) => line.startsWith('core wheel-size isWheelSize: no description')),
            gaps.join('\n'),
        );
    });

    it('refuses a core barrel line that is not `export * from` a module', () => {
        const copy = fixtureCopy();
        const barrel = join(copy, 'packages/core/src/index.ts');
        writeFileSync(
            barrel,
            `${readFileSync(barrel, 'utf8')}export { WHEEL_SIZES as SIZES } from './wheelSize';\n`,
        );
        assert.throws(() => referenceApi(copy, componentApi(copy)), /only `export \* from/);
    });

    it('folds a module under labels/ into the one Labels group', () => {
        const copy = fixtureCopy();
        const src = join(copy, 'packages/core/src');
        mkdirSync(join(src, 'labels'));
        writeFileSync(
            join(src, 'labels.ts'),
            '/** Says what a rim is called. */\nexport const RIM_LABEL = "Rim";\n',
        );
        writeFileSync(
            join(src, 'labels/spokes.ts'),
            '/** Says what a spoke is called. */\nexport const SPOKE_LABEL = "Spoke";\n' +
                'export interface SpokeLabels {\n    spoke: string;\n}\n',
        );
        const barrel = join(src, 'index.ts');
        writeFileSync(
            barrel,
            `${readFileSync(barrel, 'utf8')}export * from './labels';\n` +
                `export * from './labels/spokes';\n`,
        );
        const api = referenceApi(copy, componentApi(copy));
        assert.deepEqual(
            api.core.groups.map((g) => g.id),
            ['shelf', 'wheel-size', 'labels'],
        );
        const labels = api.core.groups.find((g) => g.id === 'labels');
        assert.equal(labels.title, 'Labels');
        assert.deepEqual(
            labels.entries.map((e) => e.name),
            ['RIM_LABEL', 'SPOKE_LABEL'],
        );
        assert.deepEqual(labels.types, ['SpokeLabels']);
    });

    it('reads a kebab-case module under labels/, as a family directory is named', () => {
        const copy = fixtureCopy();
        const src = join(copy, 'packages/core/src');
        mkdirSync(join(src, 'labels'));
        writeFileSync(
            join(src, 'labels/wheel-truing.ts'),
            '/** Says what truing a wheel is called. */\nexport const TRUING_LABEL = "Truing";\n',
        );
        const barrel = join(src, 'index.ts');
        writeFileSync(
            barrel,
            `${readFileSync(barrel, 'utf8')}export * from './labels/wheel-truing';\n`,
        );
        const api = referenceApi(copy, componentApi(copy));
        const labels = api.core.groups.find((g) => g.id === 'labels');
        assert.deepEqual(
            labels.entries.map((e) => e.name),
            ['TRUING_LABEL'],
        );
    });

    it('names the group of a module in a topic folder after the module', () => {
        const copy = fixtureCopy();
        const src = join(copy, 'packages/core/src');
        mkdirSync(join(src, 'calendar'));
        writeFileSync(
            join(src, 'calendar/openingHours.ts'),
            '/** When the workshop opens. */\nexport const OPENS = 9;\n',
        );
        const barrel = join(src, 'index.ts');
        writeFileSync(
            barrel,
            `${readFileSync(barrel, 'utf8')}export * from './calendar/openingHours';\n`,
        );
        const group = referenceApi(copy, componentApi(copy)).core.groups.at(-1);
        assert.deepEqual([group.id, group.title], ['opening-hours', 'Opening hours']);
    });

    it('refuses a core barrel line onto a directory no group takes', () => {
        const copy = fixtureCopy();
        const src = join(copy, 'packages/core/src');
        mkdirSync(join(src, 'rims'));
        writeFileSync(join(src, 'rims/size.ts'), 'export const RIM = 1;\n');
        const barrel = join(src, 'index.ts');
        writeFileSync(barrel, `${readFileSync(barrel, 'utf8')}export * from './rims/size';\n`);
        assert.throws(() => referenceApi(copy, componentApi(copy)), /only `export \* from/);
    });

    it('refuses a core door onto a module the barrel does not re-export whole', () => {
        const copy = fixtureCopy();
        writeFileSync(join(copy, 'packages/core/src/spokes.ts'), 'export const SPOKES = 32;\n');
        const manifest = join(copy, 'packages/core/package.json');
        const data = JSON.parse(readFileSync(manifest, 'utf8'));
        data.exports['./spokes'] = './src/spokes.ts';
        writeFileSync(manifest, JSON.stringify(data));
        assert.throws(() => referenceApi(copy, componentApi(copy)), /the door \.\/spokes/);
    });
});

describe('the icons door, a module that owns what it re-exports', () => {
    it('lists the glyphs of an internal directory under the door, as components with their docblocks', () => {
        const copy = fixtureCopy();
        for (const [pkg, line] of [
            ['vue', "export { default as IconSpoke } from './components/icon/IconSpoke.vue';\n"],
            ['react', "export { IconSpoke } from './components/icon/IconSpoke';\n"],
        ]) {
            writeFileSync(join(copy, `packages/${pkg}/src/icons.ts`), line);
            const manifest = join(copy, `packages/${pkg}/package.json`);
            const data = JSON.parse(readFileSync(manifest, 'utf8'));
            data.exports['./icons'] = './src/icons.ts';
            writeFileSync(manifest, JSON.stringify(data, null, 2));
        }
        const copied = componentApi(copy);
        // The directory stays no family: the door is outside `components/`.
        assert.equal(copied.icon, undefined);
        const api = referenceApi(copy, copied);
        for (const pkg of ['vue', 'react']) {
            const icons = api[pkg].groups.find((g) => g.id === 'icons');
            assert.equal(icons.title, 'Icons');
            assert.equal(icons.family, null);
            assert.equal(icons.importPath, `@noix-dev/brix-${pkg}/icons`);
            assert.deepEqual(
                icons.entries.map(({ name, kind, description }) => ({ name, kind, description })),
                [{ name: 'IconSpoke', kind: 'component', description: 'An internal glyph.' }],
            );
        }
        // The fixture's own gaps (an undocumented `partCount`) stay; the glyph adds none.
        assert.deepEqual(
            referenceGaps(api, copy, copied).filter((line) => line.includes('IconSpoke')),
            [],
        );
    });
});

describe('referenceGaps: an export documented nowhere', () => {
    it('fails a runtime export that is neither a recorded component nor a reference entry', () => {
        const copy = fixtureCopy();
        writeFileSync(
            join(copy, 'packages/vue/src/lib/spokes.ts'),
            '/** How many spokes a wheel takes. */\nexport const SPOKES = 32;\n',
        );
        const barrel = join(copy, 'packages/vue/src/index.ts');
        writeFileSync(
            barrel,
            `${readFileSync(barrel, 'utf8')}export { SPOKES } from './lib/spokes';\n`,
        );
        const copied = componentApi(copy);
        const gaps = referenceGaps(referenceApi(copy, copied), copy, copied);
        assert.ok(
            gaps.some((line) =>
                /^vue SPOKES: .*@noix-dev\/brix-vue.*documented nowhere/.test(line),
            ),
            gaps.join('\n'),
        );
    });

    it('fails a runtime export of a subpath door that is documented nowhere', () => {
        const copy = fixtureCopy();
        writeFileSync(
            join(copy, 'packages/vue/src/lib/spokes.ts'),
            '/** How many spokes a wheel takes. */\nexport const SPOKES = 32;\n',
        );
        const door = join(copy, 'packages/vue/src/components/tyre-gauge/index.ts');
        writeFileSync(
            door,
            `${readFileSync(door, 'utf8')}export { SPOKES } from '../../lib/spokes';\n`,
        );
        const copied = componentApi(copy);
        const gaps = referenceGaps(referenceApi(copy, copied), copy, copied);
        assert.ok(
            gaps.some((line) =>
                /^vue SPOKES: exported by @noix-dev\/brix-vue\/tyre-gauge .*documented nowhere/.test(
                    line,
                ),
            ),
            gaps.join('\n'),
        );
    });

    it('fails an entry whose description is blank, even when the data was handed in', () => {
        const blank = structuredClone(reference);
        const labels = blank.vue.groups.find((g) => g.id === 'labels');
        labels.entries.find((e) => e.name === 'provideUiLabels').description = '  ';
        const gaps = referenceGaps(blank, fixture, components);
        assert.ok(
            gaps.some((line) => line.startsWith('vue labels provideUiLabels: no description')),
        );
    });
});

describe('writeReference and checkReference', () => {
    it('writes one file one directory down, and passes on what it wrote', async () => {
        const out = scratch('reference-api-out-');
        await writeReference(fixture, out, reference);
        assert.ok(existsSync(join(out, REFERENCE_FILE)));
        assert.equal(REFERENCE_FILE, 'reference/functions.json');
        assert.deepEqual(await checkReference(fixture, out, reference), []);
    });

    it('names a stale file and a missing one', async () => {
        const out = scratch('reference-api-out-');
        assert.match((await checkReference(fixture, out, reference)).join('\n'), /missing/);
        await writeReference(fixture, out, reference);
        const file = join(out, REFERENCE_FILE);
        writeFileSync(file, readFileSync(file, 'utf8').replace('Hands the', 'Gives the'));
        assert.match((await checkReference(fixture, out, reference)).join('\n'), /stale/);
    });

    it('renders Prettier JSON with a trailing newline, the same bytes twice', async () => {
        const first = await renderReference(reference, fixture);
        assert.ok(first.endsWith('}\n'));
        // A copy of the family data misses the per-object cache: a second, independent reading.
        const again = referenceApi(fixture, structuredClone(components));
        assert.notEqual(again, reference);
        assert.equal(await renderReference(again, fixture), first);
    });
});

describe('the command line', () => {
    const cli = fileURLToPath(new URL('./component-api.mjs', import.meta.url));
    const run = (root, ...args) =>
        spawnSync(process.execPath, [cli, '--root', root, ...args], { encoding: 'utf8' });

    it('writes the reference beside the families and fails the check on its gaps', () => {
        const out = scratch('reference-api-cli-');
        const written = run(fixture, '--out', out);
        assert.ok(existsSync(join(out, REFERENCE_FILE)));
        assert.match(written.stdout, /vue part-list partCount: no description/);
        const checked = run(fixture, '--check', '--out', out);
        assert.equal(checked.status, 1);
        assert.match(checked.stderr, /vue part-list partCount: no description/);
        assert.doesNotMatch(checked.stderr, /functions\.json is (?:stale|missing)/);
        rmSync(join(out, REFERENCE_FILE));
        assert.match(run(fixture, '--check', '--out', out).stderr, /functions\.json is missing/);
    });
});
