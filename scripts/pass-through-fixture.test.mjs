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
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    DROPS_ATTRIBUTES,
    OWN_PROP,
    PENDING,
    PROBES,
    checkFixture,
    exportedComponents,
    listProblems,
    renderFixture,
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

// The 167 components measured rejecting a probe when the gate arrived (2026-12-15): every
// exported component the fixture failed on under `strictTemplates` with PENDING empty. A snapshot,
// never edited: PENDING lives in the script alone and may only shrink inside it.
const MEASURED_PENDING = Object.freeze([
    'ActiveFilters',
    'AddressField',
    'AppearancePicker',
    'AutoFillDialog',
    'BarChart',
    'BlockingScreen',
    'Board',
    'Box',
    'Breadcrumbs',
    'BuildStamp',
    'CalendarView',
    'Callout',
    'Card',
    'CardAction',
    'CardContent',
    'CardDescription',
    'CardFooter',
    'CardHeader',
    'CardTitle',
    'ChangeDiff',
    'Checkbox',
    'Chip',
    'ChipGroup',
    'ChoiceCards',
    'CodeEditor',
    'CodeSnippet',
    'ColourPicker',
    'ColumnMenu',
    'Combobox',
    'CommentAttachment',
    'CommentAttachments',
    'CommentComposer',
    'CommentMessage',
    'CommentThread',
    'ContextMenu',
    'CopyButton',
    'CopyField',
    'CronField',
    'DataTable',
    'DatePicker',
    'DateRangePicker',
    'DateTimePicker',
    'DescriptionList',
    'DetailLayout',
    'DialogSurface',
    'DiffView',
    'Disclosure',
    'Dropdown',
    'DurationField',
    'EmptyState',
    'FilePreview',
    'FileUpload',
    'FilterBar',
    'FilterCheckMenu',
    'FormField',
    'FrameCentred',
    'FrameSidebar',
    'FrameSplit',
    'IconPicker',
    'IdleTimer',
    'ImageCropDialog',
    'ImageUpload',
    'JsonViewer',
    'KeyValueRows',
    'Keycap',
    'LimitedTextarea',
    'LineChart',
    'LogViewer',
    'MenuCheckboxItem',
    'MenuGroup',
    'MenuLabel',
    'MenuRadioGroup',
    'MenuRadioItem',
    'MenuRoot',
    'MenuSeparator',
    'MenuSub',
    'MenuSubTrigger',
    'MenuTrigger',
    'MoneyField',
    'MorphSelect',
    'MultiSelect',
    'NavGroup',
    'NavItem',
    'NavMenuButton',
    'NavSection',
    'NavSidebar',
    'NotificationList',
    'PageHeader',
    'Pagination',
    'PinField',
    'Prose',
    'ProseTable',
    'QrCode',
    'RadioGroup',
    'Rating',
    'RecordAvatar',
    'RelativeTime',
    'RepeatableRows',
    'ResultCount',
    'ResultWindow',
    'RichEditor',
    'RowActions',
    'SaveBar',
    'SearchField',
    'SearchSelect',
    'Section',
    'SectionAction',
    'SectionContent',
    'SectionDescription',
    'SectionHeader',
    'SectionNav',
    'SectionTitle',
    'SegmentedBar',
    'SegmentedChoice',
    'Select',
    'SelectContent',
    'SelectField',
    'SelectGroup',
    'SelectItem',
    'SelectItemText',
    'SelectLabel',
    'SelectScrollDownButton',
    'SelectScrollUpButton',
    'SelectSeparator',
    'SelectTrigger',
    'SelectValue',
    'SessionDialogs',
    'SettingsBlock',
    'SettingsCard',
    'SettingsFigure',
    'SettingsList',
    'SettingsListItem',
    'SettingsRow',
    'Skeleton',
    'SkeletonGroup',
    'SortableHead',
    'SortableList',
    'Sparkline',
    'Spinner',
    'SplitButton',
    'StackedBarChart',
    'StatSummary',
    'StatTile',
    'StatusDot',
    'Stepper',
    'Switch',
    'SwitchField',
    'Table',
    'TableBody',
    'TableCaption',
    'TableEmpty',
    'TableFooter',
    'TableHead',
    'TableHeader',
    'TableLoadingRow',
    'TableProgressRow',
    'Tabs',
    'TagInput',
    'TimePicker',
    'Timeline',
    'TimelineEntry',
    'TimerChip',
    'ToastHost',
    'Tooltip',
    'UntilDatePicker',
    'UpdateNotice',
    'UserMenu',
]);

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
    it('hold PENDING within the measured snapshot, so it can only shrink', () => {
        const outside = PENDING.filter((name) => !MEASURED_PENDING.includes(name));
        assert.deepEqual(outside, [], 'PENDING may only lose names');
        assert.ok(PENDING.length <= MEASURED_PENDING.length);
    });

    it('hold the DROPS_ATTRIBUTES rows by name and no OWN_PROP row yet', () => {
        assert.deepEqual(
            DROPS_ATTRIBUTES.map(({ name }) => name),
            ['SessionDialogs', 'Select', 'MenuRoot', 'MenuSub'],
        );
        assert.deepEqual([...OWN_PROP], []);
    });

    it('are frozen, and so is every row', () => {
        assert.ok(Object.isFrozen(PENDING));
        assert.ok(Object.isFrozen(DROPS_ATTRIBUTES));
        assert.ok(Object.isFrozen(OWN_PROP));
        for (const row of [...DROPS_ATTRIBUTES, ...OWN_PROP]) assert.ok(Object.isFrozen(row));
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
    const none = { pending: [], drops: [], ownProp: [] };

    it('fails a PENDING name that is no longer exported', () => {
        assert.deepEqual(listProblems(components, { ...none, pending: ['Gone'] }), [
            'not exported: Gone (PENDING)',
        ]);
    });

    it('fails a DROPS_ATTRIBUTES name that is no longer exported', () => {
        const drops = [{ name: 'Gone', reason: 'a fragment root' }];
        assert.deepEqual(listProblems(components, { ...none, drops }), [
            'not exported: Gone (DROPS_ATTRIBUTES)',
        ]);
    });

    it('fails a name in both PENDING and DROPS_ATTRIBUTES', () => {
        const drops = [{ name: 'Card', reason: 'a fragment root' }];
        assert.deepEqual(listProblems(components, { ...none, pending: ['Card'], drops }), [
            'in both PENDING and DROPS_ATTRIBUTES: Card',
        ]);
    });

    it('fails a name twice in one list, and a drop with no reason', () => {
        assert.deepEqual(
            listProblems(components, {
                ...none,
                pending: ['Card', 'Card'],
                drops: [{ name: 'Box', reason: '' }],
            }),
            ['twice in PENDING: Card', 'no reason: Box (DROPS_ATTRIBUTES)'],
        );
    });

    it('fails an OWN_PROP row for another attribute, or for a skipped component', () => {
        assert.deepEqual(
            listProblems(components, {
                ...none,
                pending: ['Card'],
                ownProp: [
                    { name: 'Button', attribute: 'click' },
                    { name: 'Card', attribute: 'id' },
                ],
            }),
            [
                "OWN_PROP takes id or title, not 'click': Button",
                'in both PENDING and OWN_PROP: Card',
            ],
        );
    });
});

describe('renderFixture', () => {
    it('writes the four probes for every component not listed', async () => {
        const text = await renderFixture(repoRoot);
        const listed = new Set([...PENDING, ...DROPS_ATTRIBUTES.map(({ name }) => name)]);
        for (const { name } of components) {
            for (const { text: probe } of PROBES) {
                const line = `<${name} v-bind="need(${name})" ${probe} />`;
                assert.equal(text.includes(line), !listed.has(name), `${name} ${probe}`);
            }
        }
    });

    it('imports a door component from its door', async () => {
        const text = await renderFixture(repoRoot, { pending: [] });
        assert.match(
            text,
            /import \{[^}]*\bBarChart\b[^}]*\} from '\.\.\/src\/components\/chart\/index';/,
        );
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
        assert.deepEqual(await checkFixture(repoRoot, { pending: PENDING.slice(1) }), [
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
