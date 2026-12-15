import { describe, it } from 'node:test';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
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

// The lists by name rather than by length, as component-test-check.mjs pins its exceptions:
// typing a component is a removal here and in the script, and adding a name is a visible edit.
const PENDING_PINNED = [
    // address-field
    'AddressField',
    // appearance-picker
    'AppearancePicker',
    // autofill
    'AutoFillDialog',
    // blocking-screen
    'BlockingScreen',
    // board
    'Board',
    // breadcrumbs
    'Breadcrumbs',
    // build-stamp
    'BuildStamp',
    // calendar-view
    'CalendarView',
    // callout
    'Callout',
    // card
    'Card',
    'CardAction',
    'CardContent',
    'CardDescription',
    'CardFooter',
    'CardHeader',
    'CardTitle',
    // change-diff
    'ChangeDiff',
    // chart
    'BarChart',
    'LineChart',
    'StackedBarChart',
    // checkbox
    'Checkbox',
    // chip
    'Chip',
    'ChipGroup',
    // code-editor
    'CodeEditor',
    // colour-picker
    'ColourPicker',
    // combobox
    'Combobox',
    // comments
    'CommentAttachment',
    'CommentAttachments',
    'CommentComposer',
    'CommentMessage',
    'CommentThread',
    // containers
    'Box',
    'Section',
    'SectionAction',
    'SectionContent',
    'SectionDescription',
    'SectionHeader',
    'SectionTitle',
    // context-menu
    'ContextMenu',
    // copy
    'CodeSnippet',
    'CopyButton',
    'CopyField',
    // cron-field
    'CronField',
    // data-table
    'ColumnMenu',
    'DataTable',
    'SortableHead',
    'TableLoadingRow',
    'TableProgressRow',
    // date-picker
    'DatePicker',
    'UntilDatePicker',
    // date-range-picker
    'DateRangePicker',
    // date-time-picker
    'DateTimePicker',
    // description-list
    'DescriptionList',
    // detail-layout
    'DetailLayout',
    // dialog
    'DialogSurface',
    // diff-view
    'DiffView',
    // disclosure
    'Disclosure',
    // dropdown
    'Dropdown',
    // duration-field
    'DurationField',
    // empty-state
    'EmptyState',
    'Skeleton',
    'SkeletonGroup',
    // file-preview
    'FilePreview',
    // file-upload
    'FileUpload',
    // filter-bar
    'ActiveFilters',
    'FilterBar',
    'ResultCount',
    // filter-check-menu
    'FilterCheckMenu',
    // form-field
    'FormField',
    // frames
    'FrameCentred',
    'FrameSidebar',
    'FrameSplit',
    // icon-picker
    'IconPicker',
    // image-crop-dialog
    'ImageCropDialog',
    // image-upload
    'ImageUpload',
    // json-viewer
    'JsonViewer',
    // keycap
    'Keycap',
    // log-viewer
    'LogViewer',
    // menu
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
    // money-field
    'MoneyField',
    // morph-select
    'MorphSelect',
    // multi-select
    'MultiSelect',
    // nav
    'NavGroup',
    'NavItem',
    'NavMenuButton',
    'NavSection',
    'NavSidebar',
    // notification-list
    'NotificationList',
    // page-header
    'PageHeader',
    // pagination
    'Pagination',
    // pin-field
    'PinField',
    // prose
    'Prose',
    'ProseTable',
    // qr-code
    'QrCode',
    // radio-group
    'ChoiceCards',
    'RadioGroup',
    // rating
    'Rating',
    // record-avatar
    'RecordAvatar',
    // relative-time
    'RelativeTime',
    // repeatable-rows
    'KeyValueRows',
    'RepeatableRows',
    // result-window
    'ResultWindow',
    // rich-editor
    'RichEditor',
    // row-actions
    'RowActions',
    // save-bar
    'SaveBar',
    // search-field
    'SearchField',
    // search-select
    'SearchSelect',
    // section-nav
    'SectionNav',
    // segmented-bar
    'SegmentedBar',
    // segmented-choice
    'SegmentedChoice',
    // select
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
    // session
    'IdleTimer',
    'SessionDialogs',
    // settings
    'SettingsBlock',
    'SettingsCard',
    'SettingsFigure',
    'SettingsList',
    'SettingsListItem',
    'SettingsRow',
    // sortable-list
    'SortableList',
    // sparkline
    'Sparkline',
    // spinner
    'Spinner',
    // split-button
    'SplitButton',
    // stat-tile
    'StatSummary',
    'StatTile',
    // status-dot
    'StatusDot',
    // stepper
    'Stepper',
    // switch
    'Switch',
    'SwitchField',
    // table
    'Table',
    'TableBody',
    'TableCaption',
    'TableEmpty',
    'TableFooter',
    'TableHead',
    'TableHeader',
    // tabs
    'Tabs',
    // tag-input
    'TagInput',
    // textarea
    'LimitedTextarea',
    // time-picker
    'TimePicker',
    // timeline
    'Timeline',
    'TimelineEntry',
    // timer-chip
    'TimerChip',
    // toast
    'ToastHost',
    // tooltip
    'Tooltip',
    // update-notice
    'UpdateNotice',
    // user-menu
    'UserMenu',
];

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

    it('lists each name once, sorted by family and then by name', () => {
        assert.equal(byName.size, components.length);
        const sorted = [...components].sort(
            (a, b) => a.family.localeCompare(b.family) || a.name.localeCompare(b.name),
        );
        assert.deepEqual(components, sorted);
    });
});

describe('the lists', () => {
    it('hold PENDING by name', () => {
        assert.deepEqual([...PENDING], PENDING_PINNED);
    });

    it('hold no DROPS_ATTRIBUTES row and no OWN_PROP row yet', () => {
        assert.deepEqual([...DROPS_ATTRIBUTES], []);
        assert.deepEqual([...OWN_PROP], []);
    });

    it('are frozen', () => {
        assert.ok(Object.isFrozen(PENDING));
        assert.ok(Object.isFrozen(DROPS_ATTRIBUTES));
        assert.ok(Object.isFrozen(OWN_PROP));
    });

    it('are sound against the exports', () => {
        assert.deepEqual(listProblems(components), []);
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

    it('exits 0 from the command line on a clean tree', () => {
        const result = spawnSync(process.execPath, [cli, '--check'], { encoding: 'utf8' });
        assert.equal(result.status, 0, result.stderr);
        assert.match(result.stdout, /passthrough:check clean/);
    });
});
