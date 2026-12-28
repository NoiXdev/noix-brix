import { after, describe, it } from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    checkApi,
    componentApi,
    docsGaps,
    emptyDescriptions,
    exampleGaps,
    MAX_EXAMPLE_LINES,
    missingComponentDescriptions,
    missingSummaries,
    moduleExports,
    orderProps,
    playgroundTable,
    renderFamily,
    runtimeDefaults,
    writeApi,
} from './component-api.mjs';
import { referenceApi, referenceGaps } from './reference-api.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const fixture = fileURLToPath(new URL('./fixtures/api', import.meta.url));

// The fixture tree is read once: both packages are compiled to read it, which takes seconds.
const api = componentApi(fixture);
const bell = api['bell-toggle'];
const vueBell = bell.vue.components[0];
const reactBell = bell.react.components[0];
const prop = (component, name) => component.props.find((p) => p.name === name);

/** Every temporary directory the suite makes, removed when it ends. */
const temporary = [];
after(() => {
    for (const dir of temporary) rmSync(dir, { recursive: true, force: true });
});
const scratch = (prefix) => {
    const dir = mkdtempSync(join(tmpdir(), prefix));
    temporary.push(dir);
    return dir;
};

/** A copy of the fixture tree the test may change. */
function fixtureCopy() {
    const parent = scratch('component-api-');
    const copy = join(parent, 'api');
    cpSync(fixture, copy, { recursive: true });
    // The fixture's tsconfigs reach the workspace's own type packages by a relative path.
    for (const pkg of ['vue', 'react']) {
        const config = join(copy, 'packages', pkg, 'tsconfig.json');
        writeFileSync(
            config,
            readFileSync(config, 'utf8').replaceAll('../../../../../', `${repoRoot}/`),
        );
    }
    return copy;
}

describe('componentApi, over the fixture tree', () => {
    it('writes a file per family the public surface reaches, and none for an internal directory', () => {
        assert.deepEqual(Object.keys(api), [
            'bell-toggle',
            'part-list',
            'tyre-gauge',
            'wheel-parts',
        ]);
    });

    it('keeps the keys of a family in the fixed order of schema 1', () => {
        assert.deepEqual(Object.keys(bell), [
            'schema',
            'family',
            'title',
            'group',
            'summary',
            'playground',
            'vue',
            'react',
        ]);
        assert.equal(bell.schema, 1);
        assert.deepEqual(Object.keys(vueBell), [
            'name',
            'importPath',
            'peers',
            'description',
            'domTarget',
            'props',
            'models',
            'events',
            'slots',
            'exposed',
        ]);
        assert.deepEqual(Object.keys(vueBell.props[0]), [
            'name',
            'type',
            'required',
            'default',
            'description',
            'kind',
            'source',
        ]);
    });

    it('takes the title and the group from the playground catalogue', () => {
        assert.equal(bell.title, 'Bell toggle');
        assert.equal(bell.group, 'Bench');
    });

    it('falls back to the main component name and "Other" for a family with no catalogue entry', () => {
        assert.equal(api['tyre-gauge'].title, 'TyreGauge');
        assert.equal(api['tyre-gauge'].group, 'Other');
    });

    it("takes the summary from the docblock at the top of the family's Vue index.ts", () => {
        assert.equal(bell.summary, 'A bell for the bench: it rings when a repair job is done.');
    });

    it('takes the summary from the eponymous component when the index has no docblock', () => {
        assert.equal(
            api['part-list'].summary,
            'The parts on the shelf for one repair job, one per line.',
        );
    });

    it('leaves the summary empty rather than take another component, and lists the family', () => {
        assert.equal(api['wheel-parts'].summary, '');
        assert.notEqual(api['wheel-parts'].vue.components[0].description, '');
        assert.deepEqual(missingSummaries(api), ['wheel-parts']);
    });

    it('describes a component with the first paragraph of its docblock, without its tags', () => {
        assert.equal(
            vueBell.description,
            'A bell on the workshop bench that rings when a repair job is done. It stays quiet while the job is open.',
        );
        assert.equal(reactBell.description, vueBell.description);
    });

    it('reads where other attributes land from a @domTarget tag, and null without one', () => {
        assert.equal(vueBell.domTarget, '<button>');
        assert.equal(reactBell.domTarget, '<button>');
        assert.equal(api['part-list'].vue.components[0].domTarget, null);
    });

    it('names the package, the import path and the exported types', () => {
        assert.equal(bell.vue.package, '@noix-dev/brix-vue');
        assert.equal(bell.vue.importPath, '@noix-dev/brix-vue');
        assert.deepEqual(bell.vue.peers, []);
        assert.deepEqual(bell.vue.types, ['BellTone']);
        assert.equal(bell.react.package, '@noix-dev/brix-react');
        assert.deepEqual(bell.react.types, ['BellTone']);
    });

    it('lists only exported components: a private part and a plain function are not components', () => {
        assert.deepEqual(
            bell.vue.components.map((c) => c.name),
            ['BellToggle'],
        );
        assert.deepEqual(
            bell.react.components.map((c) => c.name),
            ['BellToggle'],
        );
        assert.deepEqual(
            api['part-list'].vue.components.map((c) => c.name),
            ['PartList'],
        );
    });

    it('reads a Vue prop: type as declared, required, default as written, description', () => {
        assert.deepEqual(prop(vueBell, 'modelValue'), {
            name: 'modelValue',
            type: 'boolean',
            required: true,
            default: null,
            description: 'Whether the bell is on.',
            kind: 'prop',
            source: 'brix',
        });
        assert.deepEqual(prop(vueBell, 'tone'), {
            name: 'tone',
            type: "'brass' | 'steel'",
            required: false,
            default: "'brass'",
            description: 'The metal the bell is cast in.',
            kind: 'prop',
            source: 'brix',
        });
        assert.equal(prop(vueBell, 'label').description, '');
        assert.equal(prop(vueBell, 'label').required, true);
    });

    it('keeps Vue props in declaration order and leaves the class attribute out', () => {
        assert.deepEqual(
            vueBell.props.map((p) => p.name),
            ['as', 'asChild', 'modelValue', 'tone', 'label', 'muted', 'open', 'weight', 'size'],
        );
    });

    it('leaves out a DOM attribute a Vue component types for a strict template check', () => {
        // `type` and `onClick` are declared by Vue's DOM attribute types, `title` and `onKeydown`
        // by brix's narrow restatement of them; none of the four is a prop of the family's own.
        const names = vueBell.props.map((p) => p.name);
        for (const name of ['type', 'onClick', 'title', 'onKeydown']) {
            assert.equal(names.includes(name), false, name);
        }
    });

    it("orders an engine's props by name, ahead of the family's own in declaration order", () => {
        // The checker's order of inherited props moves when a family is added to the program,
        // so the same source gave two orders; the written order must not depend on it.
        const of = (name, source) => ({ name, source });
        const props = [
            of('tone', 'brix'),
            of('asChild', 'reka-ui'),
            of('label', 'brix'),
            of('as', 'reka-ui'),
            of('align', 'radix-ui'),
        ];
        assert.deepEqual(
            orderProps(props).map((p) => p.name),
            ['align', 'as', 'asChild', 'tone', 'label'],
        );
        assert.deepEqual(
            orderProps([...props].reverse()).map((p) => p.name),
            ['align', 'as', 'asChild', 'label', 'tone'],
        );
        assert.equal(props[0].name, 'tone', 'the input is left as it was');
    });

    it('takes a docblock that stands alone, not the one heading a helper', () => {
        assert.equal(
            api['tyre-gauge'].vue.components[0].description,
            "Shows a tyre's pressure in bar.",
        );
    });

    it('marks an engine prop with its package and drops the package wording', () => {
        assert.equal(prop(vueBell, 'asChild').source, 'reka-ui');
        assert.equal(prop(vueBell, 'asChild').description, '');
        assert.equal(prop(reactBell, 'sideOffset').source, 'radix-ui');
        assert.equal(prop(reactBell, 'sideOffset').description, '');
        assert.equal(prop(reactBell, 'tone').source, 'brix');
    });

    it("gives an optional brix boolean with no declared default Vue's own default, false", () => {
        assert.equal(prop(vueBell, 'muted').default, 'false');
        assert.equal(prop(vueBell, 'modelValue').default, null);
    });

    it('never casts an engine boolean: what the compiled engine declares, else null', () => {
        const [gauge, valve] = api['tyre-gauge'].vue.components;
        // reka's Primitive declares `asChild` with no default, and SelectRoot `defaultOpen`.
        assert.equal(prop(vueBell, 'asChild').default, null);
        assert.equal(prop(gauge, 'defaultOpen').default, null);
        // Declared in PopperContentProps, whose compiled props are a `mergeDefaults(…)` call.
        assert.equal(prop(gauge, 'avoidCollisions').source, 'reka-ui');
        assert.equal(prop(gauge, 'avoidCollisions').default, 'true');
        // The rendered DropdownMenuSubContent forwards to MenuSubContent, which declares `true`;
        // PopperContent, the interface's owner, declares `false` and does not win.
        assert.equal(valve.name, 'TyreValve');
        assert.equal(prop(valve, 'prioritizePosition').default, 'true');
    });

    it('records a default declared as undefined, by the component or by its engine', () => {
        assert.equal(prop(vueBell, 'open').default, 'undefined');
        const gauge = api['tyre-gauge'].vue.components[0];
        assert.equal(prop(gauge, 'open').source, 'reka-ui');
        assert.equal(prop(gauge, 'open').default, 'undefined'); // reka: `default: void 0`
    });

    it("prints an engine prop's type as the checker reads it, on one line, without the wrapper", () => {
        const escape = prop(reactBell, 'onEscapeKeyDown');
        assert.equal(escape.type, '(event: KeyboardEvent) => void');
        assert.equal(escape.kind, 'callback');
        assert.equal(escape.source, 'radix-ui');
    });

    it("keeps an engine prop's declared type when it is short and plain", () => {
        assert.equal(prop(reactBell, 'placeholder').type, 'React.ReactNode');
        // `FocusScopeProps['onMountAutoFocus']` names a type a reader cannot resolve.
        assert.equal(prop(reactBell, 'onOpenAutoFocus').type, '(event: Event) => void');
        assert.equal(prop(reactBell, 'placeholder').source, 'radix-ui');
    });

    it('does not take a tool directive or a work note for a description', () => {
        assert.equal(prop(vueBell, 'weight').description, '');
        assert.equal(prop(vueBell, 'size').description, '');
    });

    it('lists what a component exposes: Vue defineExpose, React a ref handle', () => {
        assert.deepEqual(vueBell.exposed, [
            {
                name: 'ring',
                type: '() => void',
                description: 'Rings the bell once, as a press would.',
            },
        ]);
        assert.deepEqual(reactBell.exposed, [
            {
                name: 'ring',
                type: '() => void',
                description: 'Rings the bell once, as a press would.',
            },
        ]);
        assert.deepEqual(api['part-list'].vue.components[0].exposed, []);
    });

    it('reads a prop typed by a choice of words as the words, with the default', () => {
        const cap = api['tyre-gauge'].vue.components.find((c) => c.name === 'TyreCap');
        assert.equal(prop(cap, 'unit').type, "'bar' | 'psi'");
        assert.equal(prop(cap, 'unit').default, "'bar'");
        const tally = api['part-list'].react.components.find((c) => c.name === 'PartTally');
        assert.equal(prop(tally, 'unit').type, "'pieces' | 'boxes'");
        assert.equal(prop(tally, 'unit').default, "'pieces'");
    });

    it('documents overloads from the last signature, the defaults from the implementation', () => {
        const tally = api['part-list'].react.components.find((c) => c.name === 'PartTally');
        assert.equal(tally.description, 'Counts the parts of one kind on the shelf.');
        assert.equal(prop(tally, 'unit').required, false);
        assert.equal(prop(tally, 'count').type, "U extends 'boxes' ? string : number");
        assert.equal(prop(tally, 'size').default, '1');
    });

    it("reads a generic Vue component's defineExpose from its script, which the checker drops", () => {
        const cap = api['tyre-gauge'].vue.components.find((c) => c.name === 'TyreCap');
        assert.deepEqual(cap.exposed, [
            {
                name: 'reading',
                type: 'number | undefined',
                description: "The cap's last reading, in its unit.",
            },
            {
                name: 'close',
                type: '(force: number) => boolean',
                description: 'Screws the cap back on.',
            },
        ]);
    });

    it('reads @slot tags: a computed slot name added, a declared slot given its description', () => {
        assert.deepEqual(api['part-list'].vue.components[0].slots, [
            { name: 'default', props: '', description: 'The rows a caller draws itself.' },
            {
                name: 'row:<part>',
                props: '{ part: string }',
                description: 'One line of the list, per part.',
            },
        ]);
    });

    it('reads a default from a destructured defineProps', () => {
        assert.equal(prop(api['tyre-gauge'].vue.components[0], 'bar').default, '3');
    });

    it('names a v-model, an event with its payload and a slot with its slot props', () => {
        assert.deepEqual(vueBell.models, ['v-model']);
        assert.deepEqual(vueBell.events, [
            {
                name: 'update:modelValue',
                payload: 'value: boolean',
                description: '',
                source: 'brix',
            },
            {
                name: 'ring',
                payload: 'count: number',
                description: 'Rung once per press, with the count so far.',
                source: 'brix',
            },
        ]);
        assert.deepEqual(vueBell.slots, [
            {
                name: 'default',
                props: '{ ringing: boolean }',
                description: 'What the bell shows beside its label.',
            },
        ]);
    });

    it('gives a defineModel event a sentence naming its model, and the model keeps its comment', () => {
        const gauge = api['tyre-gauge'].vue.components[0];
        const event = (name) => gauge.events.find((e) => e.name === name);
        assert.deepEqual(event('update:inflating'), {
            name: 'update:inflating',
            payload: 'value: boolean',
            description: 'Emitted with the new value when `inflating` changes.',
            source: 'brix',
        });
        assert.equal(prop(gauge, 'inflating').description, 'Whether the pump is running.');
        assert.equal(
            event('update:deflating').description,
            'Emitted with the new value when `deflating` changes.',
        );
        assert.equal(event('update:deflating').source, 'brix');
        assert.equal(
            event('update:modelValue').description,
            'Emitted with the new value when `modelValue` changes.',
        );
        assert.equal(
            prop(gauge, 'modelValue').description,
            'The pressure the gauge reads, in bar.',
        );
    });

    it("marks an event from an engine's emits type with its package and no wording", () => {
        const valve = api['tyre-gauge'].vue.components[1];
        assert.equal(valve.name, 'TyreValve');
        assert.ok(valve.events.length > 0);
        for (const event of valve.events) {
            assert.equal(event.source, 'reka-ui', event.name);
            assert.equal(event.description, '', event.name);
        }
        assert.ok(valve.events.some((e) => e.name === 'escapeKeyDown'));
    });

    it('gives a component with no props an empty list', () => {
        assert.deepEqual(api['part-list'].vue.components[0].props, []);
    });

    it('classifies React props: callback, render prop, plain prop', () => {
        assert.equal(prop(reactBell, 'onValueChange').kind, 'callback');
        assert.equal(prop(reactBell, 'onValueChange').type, '(value: boolean) => void');
        assert.equal(prop(reactBell, 'icon').kind, 'render');
        assert.equal(prop(reactBell, 'renderCount').kind, 'render');
        assert.equal(prop(reactBell, 'badge').kind, 'render');
        assert.equal(prop(reactBell, 'tone').kind, 'prop');
        assert.equal(prop(reactBell, 'tone').default, "'brass'"); // through a private const
        assert.equal(prop(reactBell, 'tone').description, 'The metal the bell is cast in.');
        assert.equal(prop(reactBell, 'label').required, true);
    });

    it('lists no inherited DOM attribute for React, and keeps the own props in order', () => {
        assert.deepEqual(
            reactBell.props.map((p) => p.name),
            [
                'onEscapeKeyDown',
                'onOpenAutoFocus',
                'placeholder',
                'sideOffset',
                'ref',
                'value',
                'onValueChange',
                'tone',
                'label',
                'icon',
                'renderCount',
                'badge',
            ],
        );
        assert.deepEqual(reactBell.models, []);
        assert.deepEqual(reactBell.events, []);
        assert.deepEqual(reactBell.slots, []);
    });

    it('reads a React default from a destructuring in the body, of the props or a call on them', () => {
        const root = fixtureCopy();
        const file = join(root, 'packages/react/src/components/bell-toggle/BellToggle.tsx');
        writeFileSync(
            file,
            readFileSync(file, 'utf8')
                .replace(
                    'export function BellToggle({\n    value = false,',
                    'const pick = (props: BellToggleProps, _bench: number) => props;\n\n' +
                        'export function BellToggle(props: BellToggleProps) {\n' +
                        "    const { tone: metal = 'steel' } = props;\n" +
                        '    const {\n    value = false,',
                )
                .replace(
                    '}: BellToggleProps) {\n',
                    "} = pick(props, 1);\n    void metal;\n    const { label: unread = 'x' } = pick(rest as BellToggleProps, 0);\n",
                ),
        );
        const moved = componentApi(root)['bell-toggle'].react.components[0];
        assert.equal(prop(moved, 'value').default, 'false');
        // The first destructuring that declares a default wins.
        assert.equal(prop(moved, 'tone').default, "'steel'");
        // A call handed another value is not read.
        assert.equal(prop(moved, 'label').default, null);
    });

    it('gives a React component with no parameter an empty prop list', () => {
        assert.deepEqual(api['part-list'].react.components[0].props, []);
    });

    it('gives a family behind a door its subpath and its optional peers, and react: null when not ported', () => {
        const gauge = api['tyre-gauge'];
        assert.equal(gauge.vue.importPath, '@noix-dev/brix-vue/tyre-gauge');
        assert.equal(gauge.vue.components[0].importPath, '@noix-dev/brix-vue/tyre-gauge');
        assert.deepEqual(gauge.vue.peers, ['rim-lib', 'spoke-lib']);
        // A type-only import counts: the package ships source, so a consumer's type check
        // needs the peer.
        assert.deepEqual(gauge.vue.components[0].peers, ['rim-lib', 'spoke-lib']);
        assert.deepEqual(vueBell.peers, []);
        assert.equal(gauge.react, null);
        assert.deepEqual(gauge.playground, { vue: null, react: null });
    });

    it("reads a React family behind a subpath door: its subpath, its optional peers, a sibling door's peer", () => {
        const copy = fixtureCopy();
        const react = join(copy, 'packages/react');
        const manifestPath = join(react, 'package.json');
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
        manifest.exports['./tyre-gauge'] = './src/components/tyre-gauge/index.ts';
        manifest.exports['./wheel-parts'] = './src/components/wheel-parts/index.ts';
        manifest.peerDependencies = { react: '^19', 'rim-lib': '^1.0.0', 'spoke-lib': '^1.0.0' };
        manifest.peerDependenciesMeta = {
            'rim-lib': { optional: true },
            'spoke-lib': { optional: true },
        };
        writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
        const family = (name, files) => {
            const dir = join(react, 'src/components', name);
            mkdirSync(dir, { recursive: true });
            for (const [file, text] of Object.entries(files)) writeFileSync(join(dir, file), text);
        };
        family('tyre-gauge', {
            'TyreGauge.tsx':
                "import type { Rim } from 'rim-lib';\n" +
                "/** Shows a tyre's pressure in bar. */\n" +
                'export function TyreGauge(props: { bar?: number; rim?: Rim }) {\n' +
                '    return <p>{props.bar}</p>;\n' +
                '}\n',
            'index.ts': "export { TyreGauge } from './TyreGauge';\n",
        });
        family('wheel-parts', {
            'Rim.tsx':
                "import { TyreGauge } from '../tyre-gauge';\n" +
                '/** One rim of a wheel. */\n' +
                'export function Rim() {\n' +
                '    return <TyreGauge />;\n' +
                '}\n',
            'index.ts': "export { Rim } from './Rim';\n",
        });
        const doored = componentApi(copy);
        const gauge = doored['tyre-gauge'].react;
        assert.equal(gauge.importPath, '@noix-dev/brix-react/tyre-gauge');
        assert.equal(gauge.components[0].importPath, '@noix-dev/brix-react/tyre-gauge');
        assert.deepEqual(gauge.peers, ['rim-lib']);
        assert.deepEqual(gauge.components[0].peers, ['rim-lib']);
        // A door that imports a sibling door carries the sibling's peer.
        const parts = doored['wheel-parts'].react;
        assert.equal(parts.importPath, '@noix-dev/brix-react/wheel-parts');
        assert.deepEqual(parts.peers, ['rim-lib']);
        assert.deepEqual(parts.components[0].peers, ['rim-lib']);
        // A family in the barrel keeps the bare package and no peers.
        const listed = doored['part-list'].react;
        assert.equal(listed.importPath, '@noix-dev/brix-react');
        assert.deepEqual(listed.peers, []);
        assert.deepEqual(listed.components[0].peers, []);
        assert.equal(doored['bell-toggle'].react.importPath, '@noix-dev/brix-react');
        assert.deepEqual(doored['bell-toggle'].react.peers, []);
        // The reference reads the same program.
        assert.ok(referenceApi(copy));
    });

    it('names the playground path per playground, where the path is not the directory name', () => {
        assert.deepEqual(bell.playground, { vue: '/bell-toggle', react: '/bell-toggle' });
        assert.deepEqual(api['part-list'].playground, { vue: '/parts', react: '/parts' });
    });

    it('lists the props, events and slots with no description', () => {
        const empty = emptyDescriptions(api).map(
            (e) => `${e.package} ${e.family} ${e.component} ${e.what} ${e.name}`,
        );
        assert.ok(empty.includes('vue bell-toggle BellToggle prop label'));
        assert.ok(empty.includes('vue bell-toggle BellToggle event update:modelValue'));
        assert.ok(empty.includes('react bell-toggle BellToggle prop label'));
        assert.ok(!empty.some((line) => line.endsWith(' tone')));
        assert.ok(!empty.some((line) => line.endsWith(' asChild') || line.endsWith(' sideOffset')));
        // A model event has a sentence of its own; the undocumented model is counted as a prop.
        assert.ok(!empty.includes('vue tyre-gauge TyreGauge event update:inflating'));
        assert.ok(!empty.includes('vue tyre-gauge TyreGauge event update:deflating'));
        assert.ok(empty.includes('vue tyre-gauge TyreGauge prop deflating'));
        // An engine's event is not this package's to describe, so it is not missing.
        assert.ok(!empty.some((line) => line.startsWith('vue tyre-gauge TyreValve event')));
    });
});

describe('missingComponentDescriptions: a component with nothing under its name', () => {
    it("passes the fixture's components, each of which has a docblock", () => {
        assert.deepEqual(missingComponentDescriptions(api), []);
    });

    it('names an empty or blank description per package, and where to write one', () => {
        const family = (description) => ({
            'bell-toggle': {
                ...bell,
                react: { ...bell.react, components: [{ ...reactBell, description }] },
            },
        });
        for (const blank of ['', '  \n ']) {
            assert.deepEqual(
                missingComponentDescriptions(family(blank)).map((line) =>
                    line.replace(/\. .*/s, '.'),
                ),
                ['bell-toggle: react BellToggle has no description.'],
            );
        }
        assert.deepEqual(missingComponentDescriptions(family('Rings once.')), []);
    });

    it('fails the check when a docblock is parted from its component by a statement', () => {
        const root = fixtureCopy();
        const file = join(root, 'packages/react/src/components/part-list/PartList.tsx');
        writeFileSync(
            file,
            readFileSync(file, 'utf8').replace(
                'export function PartList',
                "const SHELF = 'grid';\n\nexport function PartList",
            ),
        );
        const out = scratch('component-api-cli-');
        const cli = fileURLToPath(new URL('./component-api.mjs', import.meta.url));
        const run = (...args) =>
            spawnSync(process.execPath, [cli, '--root', root, ...args], { encoding: 'utf8' });
        run('--out', out);
        const checked = run('--check', '--out', out);
        assert.equal(checked.status, 1);
        assert.match(checked.stderr, /part-list: react PartList has no description/);
        assert.doesNotMatch(checked.stderr, /part-list: vue PartList/);
    });
});

describe('playgroundTable (Review Focus 1)', () => {
    it('refuses a React path that is not a route of the React playground', () => {
        const copy = fixtureCopy();
        const ported = join(copy, 'apps/playground-react/src/portedPaths.ts');
        writeFileSync(ported, readFileSync(ported, 'utf8').replace("'/parts'", "'/shelf'"));
        assert.throws(() => playgroundTable(copy), /\/shelf.*not a route/);
    });

    it('gives no Vue path to a family whose view names no family', () => {
        const copy = fixtureCopy();
        writeFileSync(
            join(copy, 'apps/playground/src/views/PartListView.vue'),
            '<template><main /></template>\n',
        );
        const table = playgroundTable(copy);
        assert.equal(table.vue.get('part-list'), undefined);
    });

    describe('over the real tree', () => {
        const table = playgroundTable(repoRoot);
        it('serves the filter menu at /filter-menu and the appearance picker at /appearance', () => {
            assert.equal(table.vue.get('filter-check-menu'), '/filter-menu');
            assert.equal(table.react.get('filter-check-menu'), '/filter-menu');
            assert.equal(table.vue.get('appearance-picker'), '/appearance');
        });

        it('names only paths that are routes of their playground', () => {
            for (const path of table.vue.values()) assert.ok(table.vueRoutes.has(path), path);
            for (const path of table.react.values()) assert.ok(table.reactRoutes.has(path), path);
        });
    });
});

describe('moduleExports: an export shape it cannot list', () => {
    const module = (text) => {
        const file = join(scratch('component-api-exports-'), 'index.ts');
        writeFileSync(file, text);
        return file;
    };

    it('refuses `export *`, naming the file', () => {
        const file = module("export * from './spokes';\n");
        assert.throws(
            () => moduleExports(file),
            (error) => error.message.includes(file),
        );
    });

    it('refuses `export * as ns`, naming the file and the shape', () => {
        const file = module("export * as spokes from './spokes';\n");
        assert.throws(
            () => moduleExports(file),
            (error) => error.message.includes(file) && error.message.includes('export * as spokes'),
        );
    });

    it('refuses `export default` of an expression, naming the file and the shape', () => {
        const file = module('const spokes = 32;\nexport default spokes;\n');
        assert.throws(
            () => moduleExports(file),
            (error) => error.message.includes(file) && error.message.includes('export default'),
        );
    });

    it('refuses a destructured `export const`, naming the file and the shape', () => {
        const file = module('export const { front, rear } = { front: 32, rear: 36 };\n');
        assert.throws(
            () => moduleExports(file),
            (error) =>
                error.message.includes(file) &&
                error.message.includes('destructured `export const`'),
        );
    });
});

describe('a component the generator cannot read', () => {
    it('fails the run with its name instead of dropping it', () => {
        const copy = fixtureCopy();
        const index = join(copy, 'packages/vue/src/components/part-list/index.ts');
        writeFileSync(
            index,
            `${readFileSync(index, 'utf8')}export const PartTag = { render: () => null };\n`,
        );
        const barrel = join(copy, 'packages/vue/src/index.ts');
        writeFileSync(
            barrel,
            `${readFileSync(barrel, 'utf8')}export { PartTag } from './components/part-list';\n`,
        );
        assert.throws(() => componentApi(copy), /PartTag \(part-list\)/);
    });
});

describe('docsGaps: what the docs repository refuses to copy', () => {
    // The docs repository's sync refuses a family with no summary, and one whose group and Vue
    // playground path are not an entry of a component group of the catalogue, and then copies
    // nothing at all. These cases hold the generator to exactly that line.
    const gaps = (family) => docsGaps({ [family.family]: family }, fixture);

    it('passes a family with a summary and a place in a component group', () => {
        assert.deepEqual(gaps(bell), []);
    });

    it('passes a family the React package has not ported', () => {
        assert.deepEqual(
            gaps({ ...bell, react: null, playground: { vue: '/bell-toggle', react: null } }),
            [],
        );
    });

    it('fails an empty or blank summary, naming the family and where to write one', () => {
        for (const summary of ['', '   ']) {
            const problems = gaps({ ...bell, summary });
            assert.equal(problems.length, 1);
            assert.match(problems[0], /^bell-toggle: no summary/);
            assert.match(problems[0], /packages\/vue\/src\/components\/bell-toggle\/index\.ts/);
        }
    });

    it('fails a family with no Vue playground page, naming the catalogue', () => {
        const problems = gaps({ ...bell, playground: { vue: null, react: '/bell-toggle' } });
        assert.equal(problems.length, 1);
        assert.match(problems[0], /^bell-toggle: no place in the playground catalogue/);
        assert.match(problems[0], /apps\/playground\/src\/catalogue\.ts/);
    });

    it('fails a family whose group does not list its page', () => {
        assert.equal(gaps({ ...bell, group: 'Other' }).length, 1);
    });

    it('fails a family placed in a group of pages rather than of families', () => {
        assert.equal(
            gaps({ ...bell, group: 'Foundations', playground: { vue: '/', react: null } }).length,
            1,
        );
    });

    it("names the fixture's families that have neither, one line per gap", () => {
        assert.deepEqual(
            docsGaps(api, fixture).map((line) => line.replace(/: .*/s, ': …')),
            ['tyre-gauge: …', 'wheel-parts: …', 'wheel-parts: …'],
        );
    });
});

describe('the command line', () => {
    const cli = fileURLToPath(new URL('./component-api.mjs', import.meta.url));
    const run = (root, ...args) =>
        spawnSync(process.execPath, [cli, '--root', root, ...args], { encoding: 'utf8' });

    /** The fixture tree with both gaps closed: a summary and a catalogue place for each. */
    let placed;
    const placedCopy = () => {
        if (placed !== undefined) return placed;
        placed = fixtureCopy();
        writeFileSync(
            join(placed, 'packages/vue/src/components/wheel-parts/index.ts'),
            "/** The parts of a wheel, one per rim. */\nexport { default as Rim } from './Rim.vue';\n",
        );
        // The reference's one gap, closed: the fixture's undescribed helper, in both packages.
        for (const pkg of ['vue', 'react']) {
            const index = join(placed, `packages/${pkg}/src/components/part-list/index.ts`);
            writeFileSync(
                index,
                readFileSync(index, 'utf8').replace(
                    'export const partCount',
                    '/** How many parts a repair job takes. */\nexport const partCount',
                ),
            );
        }
        for (const [family, view] of [
            ['tyre-gauge', 'TyreGaugeView'],
            ['wheel-parts', 'WheelPartsView'],
        ]) {
            writeFileSync(
                join(placed, `apps/playground/src/views/${view}.vue`),
                `<template>\n    <FamilyPage family="${family}" />\n</template>\n`,
            );
        }
        const routes = join(placed, 'apps/playground/src/routes.ts');
        writeFileSync(
            routes,
            readFileSync(routes, 'utf8').replace(
                /\];\s*$/,
                "    { path: '/tyres', name: 'tyre-gauge', component: () => import('./views/TyreGaugeView.vue') },\n" +
                    "    { path: '/wheels', name: 'wheel-parts', component: () => import('./views/WheelPartsView.vue') },\n];\n",
            ),
        );
        const catalogue = join(placed, 'apps/playground/src/catalogue.ts');
        writeFileSync(
            catalogue,
            readFileSync(catalogue, 'utf8').replace(
                "shipped('Part list', 'part-list')]",
                "shipped('Part list', 'part-list'), shipped('Tyre gauge', 'tyre-gauge'), shipped('Wheel parts', 'wheel-parts')]",
            ),
        );
        return placed;
    };

    it('exits 0 on current files and 1, naming the family, on a stale one', () => {
        const root = placedCopy();
        const out = scratch('component-api-cli-');
        assert.equal(run(root, '--out', out).status, 0);
        assert.equal(run(root, '--check', '--out', out).status, 0);
        const file = join(out, 'part-list.json');
        writeFileSync(file, readFileSync(file, 'utf8').replace('Part list', 'Parts'));
        const stale = run(root, '--check', '--out', out);
        assert.equal(stale.status, 1);
        assert.match(stale.stderr, /part-list: .*stale/);
    });

    it('writes, then exits 1 naming each family the docs cannot place', () => {
        const out = scratch('component-api-cli-');
        const written = run(fixture, '--out', out);
        assert.equal(written.status, 1);
        assert.ok(existsSync(join(out, 'wheel-parts.json')));
        assert.match(written.stderr, /wheel-parts: no summary/);
        assert.match(written.stderr, /tyre-gauge: no place in the playground catalogue/);
        assert.doesNotMatch(written.stderr, /bell-toggle|part-list/);
    });

    it('fails the check on the same families even when every file is current', () => {
        const out = scratch('component-api-cli-');
        run(fixture, '--out', out);
        const checked = run(fixture, '--check', '--out', out);
        assert.equal(checked.status, 1);
        assert.doesNotMatch(checked.stderr, /stale|missing/);
        assert.match(checked.stderr, /wheel-parts: no summary/);
        assert.match(checked.stderr, /tyre-gauge: no place in the playground catalogue/);
    });
});

describe('writeApi and checkApi', () => {
    it('passes on what it wrote, and names the family that changed, appeared or vanished', async () => {
        const out = scratch('component-api-out-');
        await writeApi(fixture, out, api);
        assert.deepEqual(await checkApi(fixture, out, api), []);

        const file = join(out, 'bell-toggle.json');
        writeFileSync(file, readFileSync(file, 'utf8').replace('Bell toggle', 'Bell'));
        rmSync(join(out, 'part-list.json'));
        writeFileSync(join(out, 'spoke-wrench.json'), '{}\n');
        const problems = await checkApi(fixture, out, api);
        assert.equal(problems.length, 3);
        assert.match(problems.join('\n'), /bell-toggle: .*stale/);
        assert.match(problems.join('\n'), /part-list: .*missing/);
        assert.match(problems.join('\n'), /spoke-wrench: .*no family/);
    });

    it('writes a trailing newline and the same bytes twice', async () => {
        const first = await renderFamily(bell);
        assert.ok(first.endsWith('}\n'));
        assert.equal(await renderFamily(componentApi(fixture)['bell-toggle']), first);
    });
});

describe('the usage example of a family', () => {
    const exampleFile = (root, pkg, name) => join(root, 'packages', pkg, 'examples', name);

    it("a family's example is its file's text", () => {
        assert.equal(
            bell.vue.example,
            readFileSync(exampleFile(fixture, 'vue', 'bell-toggle.vue'), 'utf8'),
        );
        assert.equal(
            bell.react.example,
            readFileSync(exampleFile(fixture, 'react', 'bell-toggle.tsx'), 'utf8'),
        );
        assert.equal(Object.keys(bell.vue).at(-1), 'example');
        assert.equal(Object.keys(bell.react).at(-1), 'example');
    });

    it('a family without an example file has null, and is a gap in each package it is in', () => {
        const copy = fixtureCopy();
        rmSync(exampleFile(copy, 'vue', 'part-list.vue'));
        rmSync(exampleFile(copy, 'react', 'part-list.tsx'));
        rmSync(exampleFile(copy, 'vue', 'tyre-gauge.vue'));
        const missing = componentApi(copy);
        assert.equal(missing['part-list'].vue.example, null);
        assert.equal(missing['part-list'].react.example, null);
        assert.deepEqual(exampleGaps(missing), [
            'part-list: the vue package has no example',
            'part-list: the react package has no example',
            'tyre-gauge: the vue package has no example',
        ]);
    });

    it('a family not ported to React has no react member, example or otherwise', () => {
        assert.equal(api['tyre-gauge'].react, null);
        assert.deepEqual(exampleGaps(api), []);
    });

    it('a changed example makes the data stale', async () => {
        const copy = fixtureCopy();
        const out = scratch('component-api-out-');
        await writeApi(copy, out);
        assert.deepEqual(await checkApi(copy, out), []);
        const file = exampleFile(copy, 'vue', 'bell-toggle.vue');
        writeFileSync(file, `${readFileSync(file, 'utf8')}<!-- changed -->\n`);
        const problems = await checkApi(copy, out);
        assert.equal(problems.length, 1);
        assert.match(problems[0], /bell-toggle: .*stale/);
    });

    it('an example named after no family is refused', () => {
        const copy = fixtureCopy();
        writeFileSync(exampleFile(copy, 'vue', 'nowhere.vue'), '<template />\n');
        assert.throws(() => componentApi(copy), /nowhere\.vue/);
    });

    it('a react example named after a family not ported is refused', () => {
        const copy = fixtureCopy();
        writeFileSync(exampleFile(copy, 'react', 'tyre-gauge.tsx'), 'export {};\n');
        assert.throws(() => componentApi(copy), /tyre-gauge\.tsx/);
    });

    it('trailing blank lines count, a CRLF file counts its lines once', () => {
        const withExample = (example) => ({
            'bell-toggle': { family: 'bell-toggle', vue: { example }, react: null },
        });
        const crlf = `${Array.from({ length: MAX_EXAMPLE_LINES }, () => 'x').join('\r\n')}\r\n`;
        assert.deepEqual(exampleGaps(withExample(crlf)), []);
        const gaps = exampleGaps(withExample(`${crlf}\r\n`));
        assert.equal(gaps.length, 1);
        assert.match(gaps[0], /41/);
        const lf = `${'x\n'.repeat(MAX_EXAMPLE_LINES)}\n`;
        assert.match(exampleGaps(withExample(lf))[0], /41/);
    });

    it('an example over 40 lines is a gap', () => {
        const lines = (n) => `${Array.from({ length: n }, () => 'x').join('\n')}\n`;
        const long = {
            'bell-toggle': {
                family: 'bell-toggle',
                vue: { example: lines(MAX_EXAMPLE_LINES + 1) },
                react: { example: lines(MAX_EXAMPLE_LINES) },
            },
            'part-list': { family: 'part-list', vue: { example: 'x\n' }, react: null },
        };
        const gaps = exampleGaps(long);
        assert.equal(gaps.length, 1);
        assert.match(gaps[0], /bell-toggle/);
        assert.match(gaps[0], /vue/);
        assert.match(gaps[0], /41/);
        assert.deepEqual(exampleGaps(api), []);
    });
});

describe('the committed API files', () => {
    /** The family files: every `.json` directly in `docs/api/`, not the reference below it. */
    const familyFiles = () =>
        readdirSync(resolve(repoRoot, 'docs/api')).filter((name) => name.endsWith('.json'));

    it('are what the generator produces from the tree as it is now, the reference included', async () => {
        const live = componentApi(repoRoot);
        const reference = referenceApi(repoRoot, live);
        assert.deepEqual(await checkApi(repoRoot, undefined, live, reference), []);
        assert.deepEqual(referenceGaps(reference, repoRoot, live), []);
    });

    it('are each a family the docs repository can place: a summary and a catalogue page', () => {
        const committed = Object.fromEntries(
            familyFiles().map((name) => [
                name.replace(/\.json$/, ''),
                JSON.parse(readFileSync(resolve(repoRoot, 'docs/api', name), 'utf8')),
            ]),
        );
        assert.deepEqual(docsGaps(committed, repoRoot), []);
    });

    it('describe every component, in both packages', () => {
        const committed = Object.fromEntries(
            familyFiles().map((name) => [
                name.replace(/\.json$/, ''),
                JSON.parse(readFileSync(resolve(repoRoot, 'docs/api', name), 'utf8')),
            ]),
        );
        assert.deepEqual(missingComponentDescriptions(committed), []);
    });

    it('give each subpath door the optional peers its graph reaches, type imports included', () => {
        const peers = (family) =>
            JSON.parse(readFileSync(resolve(repoRoot, 'docs/api', `${family}.json`), 'utf8')).vue
                .peers;
        assert.deepEqual(peers('code-editor'), [
            '@codemirror/language',
            '@codemirror/lint',
            '@codemirror/state',
            '@codemirror/view',
            '@lezer/highlight',
            'codemirror',
        ]);
        assert.deepEqual(peers('rich-editor'), [
            '@tiptap/extension-image',
            '@tiptap/extension-link',
            '@tiptap/extension-mention',
            '@tiptap/extension-table',
            '@tiptap/pm',
            '@tiptap/starter-kit',
            // Reached by the merge fields' typed trigger itself, not only through the mention.
            '@tiptap/suggestion',
            '@tiptap/vue-3',
        ]);
        assert.deepEqual(peers('chart'), ['chart.js', 'vue-chartjs']);
        for (const family of ['date-picker', 'date-range-picker', 'date-time-picker']) {
            assert.deepEqual(peers(family), ['@internationalized/date']);
        }
        for (const family of ['image-crop-dialog', 'image-upload']) {
            assert.deepEqual(peers(family), ['cropperjs']);
        }
    });

    it('hold no type string that spans lines', () => {
        for (const name of familyFiles()) {
            const data = JSON.parse(readFileSync(resolve(repoRoot, 'docs/api', name), 'utf8'));
            for (const pkg of [data.vue, data.react ?? { components: [] }]) {
                for (const c of pkg.components) {
                    for (const text of [
                        ...c.props.map((p) => p.type),
                        ...c.events.map((e) => e.payload),
                        ...c.slots.map((x) => x.props),
                        ...c.exposed.map((x) => x.type),
                    ]) {
                        assert.ok(!text.includes('\n'), `${name} ${c.name}: ${text}`);
                        assert.ok(!text.includes('bivarianceHack'), `${name} ${c.name}: ${text}`);
                    }
                }
            }
        }
    });

    it('hold one file per family and nothing else, beside the reference directory', () => {
        const files = readdirSync(resolve(repoRoot, 'docs/api')).sort();
        assert.ok(files.length > 0);
        assert.ok(files.every((name) => name.endsWith('.json') || name === 'reference'));
        assert.deepEqual(readdirSync(resolve(repoRoot, 'docs/api/reference')), ['functions.json']);
        assert.ok(!existsSync(resolve(repoRoot, 'docs/api/icon.json')));
    });

    describe("an engine package's compiled defaults", () => {
        /** A compiled component, as an engine's `dist` ships it. */
        const component = (name, props, extra = '') =>
            `${extra}\nconst ${name}_default = defineComponent({ __name: "${name}", props: ${props} });\n`;
        const engine = (files) => {
            const dir = scratch('component-api-engine-');
            for (const [path, text] of Object.entries(files)) {
                mkdirSync(join(dir, 'dist', path, '..'), { recursive: true });
                writeFileSync(join(dir, 'dist', path), text);
            }
            return dir;
        };

        it('reads a mergeDefaults call, prints strings in single quotes, refuses a bare name', () => {
            const index = runtimeDefaults(
                engine({
                    'Spoke/defaults.js':
                        'export const SpokeDefaults = { taut: true, side: "rear" };\n',
                    'Spoke/Spoke.js': component(
                        'Spoke',
                        '/* @__PURE__ */ mergeDefaults({ taut: { type: Boolean }, side: { type: null },' +
                            ' gap: { type: Number, default: GAP } }, { ...SpokeDefaults })',
                        'import { SpokeDefaults } from "./defaults.js";\nimport { GAP } from "./gap.js";',
                    ),
                }),
            );
            const spoke = index.get('Spoke');
            assert.equal(spoke.unknown, false);
            assert.equal(spoke.defaults.get('taut'), 'true');
            assert.equal(spoke.defaults.get('side'), "'rear'");
            assert.equal(spoke.defaults.get('gap'), null);
        });

        it('skips the vapor copy and fails on one name compiled twice with different defaults', () => {
            const one = component('Hub', '{ open: { type: Boolean, default: true } }');
            const other = component('Hub', '{ open: { type: Boolean, default: false } }');
            const index = runtimeDefaults(engine({ 'Hub/Hub.js': one, 'vapor/Hub/Hub.js': other }));
            assert.equal(index.get('Hub').defaults.get('open'), 'true');
            assert.throws(
                () => runtimeDefaults(engine({ 'Hub/Hub.js': one, 'Rim/Hub.js': other })),
                /Hub is compiled twice with different prop defaults: .*Hub\/Hub\.js and .*Rim\/Hub\.js/,
            );
        });
    });
});
