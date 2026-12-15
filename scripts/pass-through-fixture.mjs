import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

// The strict pass-through fixture: `packages/vue/typecheck/PassThroughEvery.vue`, which hands
// every component a consumer can import (the barrel and every door in the `exports` map) the
// four attributes a strict consumer writes most: `id`, `title`, `@click` and `@focus`, each on a
// line of its own (ADR 0037). `pnpm typecheck` reads the file under `strictTemplates`, so a
// component that does not type what it passes through fails the check. `pnpm passthrough`
// writes it; `pnpm passthrough:check` fails when the committed file differs from what this
// script writes, or when a list below names a component that is not exported.
//
// A COMPONENT is an export whose chain of re-exports ends at the default export of a `.vue`
// file. The walk is textual: it reads `export { … } from` and `export * from` and throws on any
// other export shape that could carry a component, and on an `exports` target that is not a
// `.ts`, `.css` or `.json` file; the suite also holds its list equal to the API data's. Its
// FAMILY is the directory under `src/components/` that file lies in. Each element gets
// `v-bind="need(C)"`, the component's own props type, so that a required prop does not hide the
// excess-attribute error the line is there to provoke.

const SCRIPT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VUE = join('packages', 'vue');
const FIXTURE = join(VUE, 'typecheck', 'PassThroughEvery.vue');

/** The four probes, in the order the fixture writes them. */
export const PROBES = Object.freeze([
    Object.freeze({ attribute: 'id', text: 'id="x"' }),
    Object.freeze({ attribute: 'title', text: 'title="x"' }),
    Object.freeze({ attribute: 'click', text: '@click="noop"' }),
    Object.freeze({ attribute: 'focus', text: '@focus="noop"' }),
]);

/**
 * Components whose pass-through attributes are not typed yet, by family, one name per line, so
 * that typing one is a one-line removal. Measured: every exported component on which one of the
 * four probes failed under `strictTemplates`. The list only shrinks.
 */
export const PENDING = Object.freeze([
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
]);

/**
 * Components whose attributes land on no element (a fragment root with no `$attrs` binding, or
 * `inheritAttrs: false` with the attributes unused). They are not typed, because a type would
 * promise what is dropped; each row says why.
 */
export const DROPS_ATTRIBUTES = Object.freeze([]);

/**
 * A component that declares a prop named `id` or `title` whose type makes the literal probe
 * pointless or ill-typed: that one probe line is left out for it.
 */
export const OWN_PROP = Object.freeze([]);

// A line comment starts at the line's start or after white space, so a `//` inside a URL in a
// string survives.
const stripComments = (text) =>
    text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');

/**
 * The module a relative specifier names, as `.ts`, `index.ts` or the path itself; or throws. A
 * package specifier gives null: another package holds no component of this one (core is
 * framework-free).
 */
function resolveModule(from, specifier) {
    if (!specifier.startsWith('.')) return null;
    const base = resolve(dirname(from), specifier);
    for (const option of [base, `${base}.ts`, join(base, 'index.ts')]) {
        if (existsSync(option) && option.endsWith('.ts')) return option;
    }
    throw new Error(`${from}: cannot read the re-exported module '${specifier}'`);
}

/** The value names of an `export { … }` list, as `[original, exported]` pairs. */
function exportedPairs(list) {
    return list
        .split(',')
        .map((part) => part.trim())
        .filter((part) => part && !part.startsWith('type '))
        .map((part) => {
            const [original, alias] = part.split(/\s+as\s+/).map((name) => name.trim());
            return [original, alias ?? original];
        });
}

const EXPORT_LIST = /export\s*(type\s*)?\{([^}]*)\}\s*from\s*'([^']+)'/g;
const EXPORT_ALL = /export\s*\*\s*from\s*'([^']+)'/g;

/**
 * The export shapes the walk cannot follow to a component: a list with no `from` (`import X from
 * './X.vue'; export { X }`), a default export, and a declaration whose name reads as a component
 * (`export const X = defineComponent(…)`). A type, an interface and a value whose name does not
 * read as a component (`buttonVariants`, `DEFAULT_LABELS`) are left to the module.
 */
const UNREADABLE = [
    /export\s*\{[^}]*\}(?!\s*from)/,
    /export\s+default\b/,
    /export\s+(?:declare\s+)?(?:const|let|var|function|class|async\s+function)\s+[A-Z][a-z]/,
];

/**
 * A module's text with its comments removed, after checking that every export the walk cannot
 * follow is absent; a module that holds one throws, so a missed component is never silent.
 */
function readModule(file) {
    const source = stripComments(readFileSync(file, 'utf8'));
    const rest = source.replace(EXPORT_LIST, '').replace(EXPORT_ALL, '');
    for (const shape of UNREADABLE) {
        const found = shape.exec(rest);
        if (found) throw new Error(`${file}: an export the walk cannot read: ${found[0]}`);
    }
    return source;
}

/** The `.vue` file `name` comes from in the module `file`, following re-exports; or null. */
function vueSource(file, name, seen = new Set()) {
    if (!file || seen.has(`${file}#${name}`)) return null;
    seen.add(`${file}#${name}`);
    const source = readModule(file);
    for (const [, typeOnly, list, specifier] of source.matchAll(EXPORT_LIST)) {
        if (typeOnly) continue;
        for (const [original, exported] of exportedPairs(list)) {
            if (exported !== name) continue;
            if (specifier.endsWith('.vue')) {
                return original === 'default' ? resolve(dirname(file), specifier) : null;
            }
            return vueSource(resolveModule(file, specifier), original, seen);
        }
    }
    for (const [, specifier] of source.matchAll(EXPORT_ALL)) {
        const found = vueSource(resolveModule(file, specifier), name, seen);
        if (found) return found;
    }
    return null;
}

/** Every name a module exports as a value, `export *` included. */
function valueNames(file, seen = new Set()) {
    if (!file || seen.has(file)) return [];
    seen.add(file);
    const source = readModule(file);
    const names = [];
    for (const [, typeOnly, list] of source.matchAll(EXPORT_LIST)) {
        if (!typeOnly) names.push(...exportedPairs(list).map(([, exported]) => exported));
    }
    for (const [, specifier] of source.matchAll(EXPORT_ALL)) {
        names.push(...valueNames(resolveModule(file, specifier), seen));
    }
    return names;
}

/**
 * Every component a consumer can import from the Vue package under `root`, sorted by family and
 * name: `{ name, family, entry, file }`, where `entry` is the `exports` key (`.` for the barrel)
 * and `file` the `.vue` file's path below the package. A name two entries export is listed once,
 * under the first entry in the map's order.
 */
export function exportedComponents(root) {
    const pkgDir = join(root, VUE);
    const { exports } = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
    const found = new Map();
    for (const [entry, target] of Object.entries(exports)) {
        if (typeof target === 'string' && /\.(css|json)$/.test(target)) continue;
        if (typeof target !== 'string' || !target.endsWith('.ts')) {
            throw new Error(`exports['${entry}']: a target the walk cannot read`);
        }
        const file = join(pkgDir, target);
        for (const name of valueNames(file)) {
            if (found.has(name)) continue;
            const vue = vueSource(file, name);
            if (!vue) continue;
            const path = relative(pkgDir, vue).split('\\').join('/');
            const family = /^src\/components\/([^/]+)\//.exec(path)?.[1];
            if (!family) throw new Error(`${name} comes from ${path}, outside src/components/`);
            found.set(name, { name, family, entry, file: path });
        }
    }
    return [...found.values()].sort(
        (a, b) => a.family.localeCompare(b.family) || a.name.localeCompare(b.name),
    );
}

/** What is wrong with the three lists against the exported `components`, as messages. */
export function listProblems(
    components,
    { pending = PENDING, drops = DROPS_ATTRIBUTES, ownProp = OWN_PROP } = {},
) {
    const exported = new Set(components.map((component) => component.name));
    const problems = [];
    const seen = new Map();
    const note = (name, list) => {
        if (!exported.has(name)) problems.push(`not exported: ${name} (${list})`);
        if (seen.has(name) && seen.get(name) !== list) {
            problems.push(`in both ${seen.get(name)} and ${list}: ${name}`);
        } else if (seen.has(name)) {
            problems.push(`twice in ${list}: ${name}`);
        }
        seen.set(name, list);
    };
    for (const name of pending) note(name, 'PENDING');
    for (const { name, reason } of drops) {
        note(name, 'DROPS_ATTRIBUTES');
        if (!reason) problems.push(`no reason: ${name} (DROPS_ATTRIBUTES)`);
    }
    const ownSeen = new Set();
    for (const { name, attribute } of ownProp) {
        if (!exported.has(name)) problems.push(`not exported: ${name} (OWN_PROP)`);
        if (attribute !== 'id' && attribute !== 'title') {
            problems.push(`OWN_PROP takes id or title, not '${attribute}': ${name}`);
        }
        if (ownSeen.has(`${name}#${attribute}`)) problems.push(`twice in OWN_PROP: ${name}`);
        ownSeen.add(`${name}#${attribute}`);
        if (seen.has(name)) problems.push(`in both ${seen.get(name)} and OWN_PROP: ${name}`);
    }
    return problems;
}

/** The import specifier of an `exports` entry, relative to the fixture's directory. */
function importPath(exports, entry) {
    return `../${exports[entry].replace(/^\.\//, '').replace(/\.ts$/, '')}`;
}

/** The fixture's text for the components under `root`, formatted as the repository formats. */
export async function renderFixture(root, lists = {}) {
    const { pending = PENDING, drops = DROPS_ATTRIBUTES, ownProp = OWN_PROP } = lists;
    const skipped = new Set([...pending, ...drops.map(({ name }) => name)]);
    const left = new Set(ownProp.map(({ name, attribute }) => `${name}#${attribute}`));
    const components = exportedComponents(root).filter(({ name }) => !skipped.has(name));
    const { exports } = JSON.parse(readFileSync(join(root, VUE, 'package.json'), 'utf8'));
    const byEntry = new Map();
    for (const { name, entry } of components) {
        byEntry.set(entry, [...(byEntry.get(entry) ?? []), name]);
    }
    const imports = Object.keys(exports)
        .filter((entry) => byEntry.has(entry))
        .map(
            (entry) =>
                `import { ${[...byEntry.get(entry)].sort().join(', ')} } from '${importPath(exports, entry)}';`,
        );
    const lines = components.flatMap(({ name }) =>
        PROBES.filter(({ attribute }) => !left.has(`${name}#${attribute}`)).map(
            ({ text }) => `<${name} v-bind="need(${name})" ${text} />`,
        ),
    );
    const text = [
        '<script setup lang="ts">',
        '/**',
        ' * Generated by `pnpm passthrough` (scripts/pass-through-fixture.mjs); never edit it by hand.',
        ' * Never mounted: `pnpm typecheck` reads it under `strictTemplates`. Every exported component',
        ' * not listed in the script takes `id`, `title`, `@click` and `@focus` from a strict',
        " * consumer's template, each on a line of its own (ADR 0037). It is outside `src`, so it does",
        ' * not ship.',
        ' */',
        ...imports,
        '',
        '/**',
        ' * The props a component declares, so that a required prop does not hide the probe. `need`',
        ' * takes only the two shapes `PropsOf` reads, so a component of any other shape fails at its',
        ' * call instead of binding an object the checker never compares with the attributes.',
        ' */',
        'type Readable =',
        '    | (new (...args: never[]) => { $props: object })',
        '    | ((props: never, ...rest: never[]) => unknown);',
        'type PropsOf<T> = T extends new (...args: never[]) => { $props: infer P }',
        '    ? P',
        '    : T extends (props: infer P, ...rest: never[]) => unknown',
        '      ? P',
        '      : never;',
        'function need<T extends Readable>(component: T): PropsOf<T> {',
        '    return component as never;',
        '}',
        'function noop(): void {}',
        '</script>',
        '',
        '<template>',
        ...lines,
        '</template>',
        '',
    ].join('\n');
    const config = await resolveConfig(join(SCRIPT_ROOT, FIXTURE));
    return format(text, { ...config, filepath: FIXTURE });
}

/** The gate's problems under `root`: the lists, then a missing or stale fixture. */
export async function checkFixture(root, lists = {}) {
    const problems = listProblems(exportedComponents(root), {
        pending: lists.pending ?? PENDING,
        drops: lists.drops ?? DROPS_ATTRIBUTES,
        ownProp: lists.ownProp ?? OWN_PROP,
    });
    const file = join(root, FIXTURE);
    const text = await renderFixture(root, lists);
    if (!existsSync(file)) problems.push(`missing: ${FIXTURE}`);
    else if (readFileSync(file, 'utf8') !== text) problems.push(`stale: ${FIXTURE}`);
    return problems;
}

/** Writes the fixture under `root`, after the lists are found sound. */
export async function writeFixture(root, lists = {}) {
    const problems = listProblems(exportedComponents(root), {
        pending: lists.pending ?? PENDING,
        drops: lists.drops ?? DROPS_ATTRIBUTES,
        ownProp: lists.ownProp ?? OWN_PROP,
    });
    if (problems.length === 0) writeFileSync(join(root, FIXTURE), await renderFixture(root, lists));
    return problems;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    // `--root` exists for the suite, which runs the command line over a copy of the package.
    const at = process.argv.indexOf('--root');
    const root = at === -1 ? SCRIPT_ROOT : resolve(process.argv[at + 1]);
    const check = process.argv.includes('--check');
    const problems = check ? await checkFixture(root) : await writeFixture(root);
    for (const problem of problems) console.error(problem);
    if (problems.length > 0) {
        console.error(
            `passthrough${check ? ':check' : ''} found ${problems.length} problems. Fix the lists in scripts/pass-through-fixture.mjs, run \`pnpm passthrough\` and commit ${FIXTURE}.`,
        );
        process.exit(1);
    }
    console.log(check ? 'passthrough:check clean' : `wrote ${FIXTURE}`);
}
