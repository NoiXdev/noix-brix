import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as barrel from './index';

// The barrel is the package's one door. Later tasks extend this list as families land; a name
// that appears here without being added on purpose is a change nobody decided.
describe('the root barrel', () => {
    it('exports exactly the helpers, the labels, the toasts and the ported families at this point', () => {
        expect(Object.keys(barrel).sort()).toEqual([
            'ActiveFilters',
            'AddressField',
            'AppearancePicker',
            'AutoFillDialog',
            'AvailabilityGrid',
            'Avatar',
            'AvatarGroup',
            'Badge',
            'BlockingScreen',
            'Board',
            'Box',
            'BoxPlot',
            'Breadcrumbs',
            'BuildStamp',
            'Button',
            'CalendarHeatmap',
            'Callout',
            'Card',
            'CardAction',
            'CardContent',
            'CardDescription',
            'CardFooter',
            'CardHeader',
            'CardTitle',
            'ChangeDiff',
            'ChatMessage',
            'ChatStream',
            'Checkbox',
            'CheckboxField',
            'Chip',
            'ChipGroup',
            'ChoiceCards',
            'CodeSnippet',
            'ColourPicker',
            'ColumnMenu',
            'Combobox',
            'CommentAttachment',
            'CommentAttachments',
            'CommentMessage',
            'CommentThread',
            'ConfirmDialog',
            'ContextMenu',
            'ConversationList',
            'CopyButton',
            'CopyField',
            'CronField',
            'DEFAULT_DIALOG_EDGE',
            'DEFAULT_DIALOG_SIZE',
            'DIALOG_EDGES',
            'DIALOG_SIZES',
            'DashboardGrid',
            'DataTable',
            'DescriptionList',
            'DetailLayout',
            'Dialog',
            'DialogSurface',
            'DiffView',
            'Disclosure',
            'DropArea',
            'Dropdown',
            'DurationField',
            'EmptyState',
            'ExpandCaret',
            'FilePreview',
            'FileUpload',
            'FilterBar',
            'FilterCheckMenu',
            'FormField',
            'FrameCentred',
            'FrameInspector',
            'FrameListDetail',
            'FrameSidebar',
            'FrameSplit',
            'FunnelChart',
            'Histogram',
            'IDLE_TIMER_ORANGE_MS',
            'IconPicker',
            'IdleTimer',
            'Input',
            'IpField',
            'JsonViewer',
            'KeyValueRows',
            'Keycap',
            'Label',
            'LimitedTextarea',
            'LinkDoorProvider',
            'LocationField',
            'LogViewer',
            'MatrixHeatmap',
            'MenuCheckboxItem',
            'MenuContent',
            'MenuGroup',
            'MenuItem',
            'MenuLabel',
            'MenuRadioGroup',
            'MenuRadioItem',
            'MenuRoot',
            'MenuSeparator',
            'MenuSub',
            'MenuSubContent',
            'MenuSubTrigger',
            'MenuTrigger',
            'MessageBody',
            'MessageHeader',
            'MessageList',
            'MessageListHead',
            'Meter',
            'MeterList',
            'MoneyField',
            'MorphSelect',
            'MultiSelect',
            'NavGroup',
            'NavItem',
            'NavMenuButton',
            'NavSection',
            'NavSidebar',
            'NavTabBar',
            'NetworkGraph',
            'NotificationList',
            'NumericKeypad',
            'PINNED_CELL',
            'PINNED_CELL_HOVER_WASH',
            'PINNED_CELL_SELECTED_WASH',
            'PINNED_CELL_START',
            'PINNED_CELL_WASH',
            'PageHeader',
            'Pagination',
            'PanelStack',
            'PieChart',
            'PinField',
            'PopoverPanel',
            'PortalTargetProvider',
            'PresenceChip',
            'ProgressBar',
            'Prose',
            'ProseTable',
            'RadarChart',
            'Radio',
            'RadioGroup',
            'Rating',
            'RecipientField',
            'RecipientFieldGroup',
            'RecordAvatar',
            'RelativeTime',
            'RepeatableRows',
            'ResultCount',
            'ResultWindow',
            'ResultWindowTrigger',
            'RowActions',
            'SESSION_KEEPALIVE_MS',
            'SESSION_MARGIN_MS',
            'SESSION_WARNING_MS',
            'SankeyChart',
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
            'SelectionBar',
            'SessionDialogs',
            'SettingsBlock',
            'SettingsCard',
            'SettingsFigure',
            'SettingsList',
            'SettingsListItem',
            'SettingsRow',
            'Skeleton',
            'SkeletonGroup',
            'Slider',
            'SortableGroup',
            'SortableHead',
            'SortableList',
            'SortableTree',
            'Sparkline',
            'Spinner',
            'SplitButton',
            'StatSummary',
            'StatTile',
            'StatusDot',
            'Stepper',
            'SunburstChart',
            'Switch',
            'SwitchField',
            'TOAST_HOST_ATTRIBUTE',
            'Table',
            'TableBody',
            'TableCaption',
            'TableCell',
            'TableEmpty',
            'TableFooter',
            'TableHead',
            'TableHeader',
            'TableLoadingRow',
            'TableProgressRow',
            'TableRow',
            'Tabs',
            'TagInput',
            'TaskList',
            'TaskTray',
            'TextLimitCounter',
            'Textarea',
            'TileGrid',
            'TimePicker',
            'TimeZoneSelect',
            'Timeline',
            'TimelineEntry',
            'TimelineRows',
            'TimerChip',
            'ToastHost',
            'Tooltip',
            'TreeDiagram',
            'TreeNav',
            'TreeNavSection',
            'TreemapChart',
            'UPDATE_POLL_MS',
            'UiLabelsProvider',
            'UiLanguageProvider',
            'UpdateNotice',
            'UserMenu',
            'WaterfallChart',
            'WebAddressField',
            'badgeVariants',
            'buttonVariants',
            'cardTitleVariants',
            'cn',
            'createSessionMonitor',
            'createUpdateCheck',
            'defaultVisibleKeys',
            'edgeTakesWidth',
            'formatIdleRemaining',
            'formatRemaining',
            'headSelection',
            'isBlankBody',
            'isRowActivatable',
            'isRowActivationTarget',
            'levelByKey',
            'levelOptions',
            'levelTone',
            'menuItemHintClass',
            'menuLabelClass',
            'narrowestLevel',
            'nextSort',
            'opensRowMenu',
            'orderedColumns',
            'stateToneClasses',
            'stateToneDotClasses',
            'stateToneEdgeClasses',
            'textLength',
            'textLimitFieldClass',
            'textLimitState',
            'toneBadge',
            'toneClasses',
            'toneInk',
            'useBreakpoint',
            'usePortalTarget',
            'useSessionMonitor',
            'useToasts',
            'useUiLabels',
            'useUiLanguage',
            'withPageSelected',
            'withRowSelected',
        ]);
    });
});

// The package's first subpath door (ADR 0014), restated from the Vue package's own case. Nothing
// else in the dependency tree pulls `cropperjs` in, so the optional peer means what it says: a
// consumer who never renders a cropper installs none, and that holds only while the root barrel
// never names the family.
describe('the image crop dialog door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const pkg = (): {
        exports: Record<string, string>;
        dependencies: Record<string, string>;
        devDependencies: Record<string, string>;
        peerDependencies: Record<string, string>;
        peerDependenciesMeta: Record<string, unknown>;
    } => JSON.parse(read('../package.json'));

    it('exports exactly ImageCropDialog on its subpath', async () => {
        const door = await import('./components/image-crop-dialog');
        expect(Object.keys(door)).toEqual(['ImageCropDialog']);
    });

    it('declares the subpath in the package exports', () => {
        expect(pkg().exports['./image-crop-dialog']).toBe(
            './src/components/image-crop-dialog/index.ts',
        );
    });

    // The crop types live in core and are re-exported here as types only: a value re-exported
    // from this door would pull `cropperjs` into a consumer that has none.
    it('names the crop types in the door source, and re-exports no value from core', () => {
        const source = read('./components/image-crop-dialog/index.ts');
        for (const name of [
            'CropRatio',
            'CropRect',
            'CropResult',
            'CropSelection',
            'CropVariant',
            'Quarter',
        ]) {
            expect(source).toMatch(new RegExp(`^\\s*${name},$`, 'm'));
        }
        expect(source).toMatch(/export type \{[^}]*\} from '@noix-dev\/brix-core'/);
        expect(source).not.toMatch(/^export \{[^}]*\} from '@noix-dev\/brix-core'/m);
    });

    it('declares the cropper as an optional peer, and as a dev dependency for the suites', () => {
        const manifest = pkg();
        expect(manifest.peerDependencies.cropperjs).toBe('^2.3.1');
        expect(manifest.peerDependenciesMeta.cropperjs).toEqual({ optional: true });
        expect(manifest.devDependencies.cropperjs).toBe('^2.3.1');
        // And nowhere a consumer would have to install it.
        expect(manifest.dependencies.cropperjs).toBeUndefined();
        // The optional peers, whole: a further one is a door somebody has to have decided on.
        expect(Object.keys(manifest.peerDependenciesMeta)).toEqual([
            '@codemirror/language',
            '@codemirror/lint',
            '@codemirror/state',
            '@codemirror/view',
            '@internationalized/date',
            '@lezer/highlight',
            '@tiptap/core',
            '@tiptap/extension-image',
            '@tiptap/extension-link',
            '@tiptap/extension-mention',
            '@tiptap/extension-table',
            '@tiptap/pm',
            '@tiptap/starter-kit',
            '@tiptap/suggestion',
            'chart.js',
            'codemirror',
            'cropperjs',
            'leaflet',
            'react-aria',
            'react-stately',
            'uqr',
        ]);
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/image-?crop-?dialog|cropperjs/i);
    });
});

// The second door, restated from the Vue package's own case (ADR 0014, amended 2026-11-27). The
// upload carries no library of its own, but it statically imports the crop dialog, so a consumer
// who reached it through the barrel would pull `cropperjs` into their build anyway.
describe('the image upload door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

    it('exports exactly ImageUpload on its subpath', async () => {
        const door = await import('./components/image-upload');
        expect(Object.keys(door)).toEqual(['ImageUpload']);
    });

    it('declares the subpath in the package exports', () => {
        const manifest = JSON.parse(read('../package.json')) as {
            exports: Record<string, string>;
            peerDependenciesMeta: Record<string, unknown>;
        };
        expect(manifest.exports['./image-upload']).toBe('./src/components/image-upload/index.ts');
        // It brings no peer of its own: the cropper it reaches is the crop dialog's.
        expect(Object.keys(manifest.peerDependenciesMeta)).toEqual([
            '@codemirror/language',
            '@codemirror/lint',
            '@codemirror/state',
            '@codemirror/view',
            '@internationalized/date',
            '@lezer/highlight',
            '@tiptap/core',
            '@tiptap/extension-image',
            '@tiptap/extension-link',
            '@tiptap/extension-mention',
            '@tiptap/extension-table',
            '@tiptap/pm',
            '@tiptap/starter-kit',
            '@tiptap/suggestion',
            'chart.js',
            'codemirror',
            'cropperjs',
            'leaflet',
            'react-aria',
            'react-stately',
            'uqr',
        ]);
    });

    it('names its type in the door source', () => {
        expect(read('./components/image-upload/index.ts')).toMatch(
            /^export type \{ ImageUploadLabels \} from '\.\/ImageUpload';$/m,
        );
    });

    it('imports the crop dialog by relative path, which is why it is behind a door', () => {
        const source = read('./components/image-upload/ImageUpload.tsx');
        expect(source).toMatch(/from '\.\.\/image-crop-dialog'/);
        // The library is the crop dialog's to import, never this family's.
        expect(source).not.toMatch(/cropperjs'/);
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/image-?upload|image-?crop-?dialog|cropperjs/i);
    });
});

// The chart door, restated from the Vue package's own case. It carries `chart.js` (the React
// family draws with it directly, so there is no second, wrapping library as in Vue), and one
// thing the cropper doors do not: a value that is not a component. `SERIES_ROLES` is the five
// categorical role names, and a consumer drawing a legend swatch outside the canvas needs them.
describe('the chart door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const pkg = (): {
        exports: Record<string, string>;
        dependencies: Record<string, string>;
        devDependencies: Record<string, string>;
        peerDependencies: Record<string, string>;
        peerDependenciesMeta: Record<string, unknown>;
    } => JSON.parse(read('../package.json'));

    it('exports the five charts and the series role names, and nothing else', async () => {
        const door = await import('./components/chart');
        expect(Object.keys(door).sort()).toEqual([
            'BarChart',
            'ComboChart',
            'LineChart',
            'SERIES_ROLES',
            'ScatterChart',
            'StackedBarChart',
        ]);
    });

    it("lets the five role names out in the contract's own order", async () => {
        const door = await import('./components/chart');
        expect([...door.SERIES_ROLES]).toEqual([
            '--series-1',
            '--series-2',
            '--series-3',
            '--series-4',
            '--series-5',
        ]);
    });

    it('declares the subpath in the package exports', () => {
        expect(pkg().exports['./chart']).toBe('./src/components/chart/index.ts');
    });

    it('declares the chart library as an optional peer, and as a dev dependency for the suites', () => {
        const manifest = pkg();
        expect(manifest.peerDependencies['chart.js']).toBe('^4.6.1');
        expect(manifest.peerDependenciesMeta['chart.js']).toEqual({ optional: true });
        expect(manifest.devDependencies['chart.js']).toBe('^4.6.1');
        // And nowhere a consumer would have to install it.
        expect(manifest.dependencies['chart.js']).toBeUndefined();
    });

    it('is not reachable from the root barrel', () => {
        // The barrel's own chart kinds of stage 25 (`pie-chart`) draw in SVG and reach no chart
        // library, so the pattern names the door's directory and its exports, not the word.
        expect(read('./index.ts')).not.toMatch(
            /components\/chart['/]|LineChart|BarChart|ScatterChart|ComboChart|SERIES_ROLES/,
        );
        expect(Object.keys(barrel)).not.toContain('BarChart');
        expect(Object.keys(barrel)).not.toContain('StackedBarChart');
        expect(Object.keys(barrel)).not.toContain('ComboChart');
        expect(Object.keys(barrel)).not.toContain('SERIES_ROLES');
    });
});

// The code editor door, restated from the Vue package's own case. It carries the editor library
// as five optional peers (no wrapping library: the React family builds the view itself), and the
// eight syntax role names with the highlight extension built from them, which arrive with those
// peers because the extension reaches them.
describe('the code editor door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const pkg = (): {
        exports: Record<string, string>;
        dependencies: Record<string, string>;
        devDependencies: Record<string, string>;
        peerDependencies: Record<string, string>;
        peerDependenciesMeta: Record<string, unknown>;
    } => JSON.parse(read('../package.json'));
    const PEERS = {
        '@codemirror/language': '^6.13.1',
        '@codemirror/lint': '^6.9.8',
        '@codemirror/state': '^6.7.6',
        '@codemirror/view': '^6.44.2',
        '@lezer/highlight': '^1.2.5',
        codemirror: '^6.0.2',
    };

    it('exports the editor, the syntax role names and the extension, and nothing else', async () => {
        const door = await import('./components/code-editor');
        expect(Object.keys(door).sort()).toEqual([
            'CodeEditor',
            'SYNTAX_ROLES',
            'syntaxHighlighting',
        ]);
    });

    it('names the handle type under one name in both packages', () => {
        const source = read('./components/code-editor/index.ts');
        expect(source).toMatch(/export type \{[^}]*\bCodeEditorHandle\b[^}]*\}/);
    });

    it('names its type in the door source', () => {
        expect(read('./components/code-editor/index.ts')).toMatch(
            /export type \{ SyntaxRoleNames \} from '\.\/syntaxTheme';/,
        );
    });

    it('declares the subpath in the package exports', () => {
        expect(pkg().exports['./code-editor']).toBe('./src/components/code-editor/index.ts');
    });

    it('declares the editor library as optional peers, and as dev dependencies for the suites', () => {
        const manifest = pkg();
        for (const [name, range] of Object.entries(PEERS)) {
            expect(manifest.peerDependencies[name]).toBe(range);
            expect(manifest.peerDependenciesMeta[name]).toEqual({ optional: true });
            expect(manifest.devDependencies[name]).toBe(range);
            // And nowhere a consumer would have to install it.
            expect(manifest.dependencies[name]).toBeUndefined();
        }
        // The grammar the suites measure with is the suites' alone, as in the Vue package.
        expect(manifest.peerDependencies['@codemirror/lang-html']).toBeUndefined();
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/code-editor|codemirror|syntax/i);
        expect(Object.keys(barrel)).not.toContain('CodeEditor');
        expect(Object.keys(barrel)).not.toContain('SYNTAX_ROLES');
        expect(Object.keys(barrel)).not.toContain('syntaxHighlighting');
    });
});

// The rich editor door, restated from the Vue package's own case. It carries the editor library
// as three optional peers: `@tiptap/core`, whose `Editor` the React family builds itself (there is
// no wrapping library, where the Vue family's is `@tiptap/vue-3`), the kit and the link. Nothing
// but the editor leaves: the link dialog is how the family asks for a URL.
describe('the rich editor door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const pkg = (): {
        exports: Record<string, string>;
        dependencies: Record<string, string>;
        devDependencies: Record<string, string>;
        peerDependencies: Record<string, string>;
        peerDependenciesMeta: Record<string, unknown>;
    } => JSON.parse(read('../package.json'));
    const PEERS = {
        '@tiptap/core': '^3.35.1',
        '@tiptap/extension-link': '^3.35.1',
        '@tiptap/starter-kit': '^3.35.1',
        // The presets' five, each loaded with `import()` only for its prop.
        '@tiptap/extension-image': '^3.35.1',
        '@tiptap/extension-mention': '^3.35.1',
        '@tiptap/extension-table': '^3.35.1',
        '@tiptap/pm': '^3.35.1',
        '@tiptap/suggestion': '^3.35.1',
    };

    it('exports exactly RichEditor and its node-view helper', async () => {
        const door = await import('./components/rich-editor');
        expect(Object.keys(door)).toEqual(['RichEditor', 'richEditorNodeView']);
    });

    it('declares the subpath in the package exports', () => {
        expect(pkg().exports['./rich-editor']).toBe('./src/components/rich-editor/index.ts');
    });

    it('declares the editor library as optional peers, and as dev dependencies for the suites', () => {
        const manifest = pkg();
        for (const [name, range] of Object.entries(PEERS)) {
            expect(manifest.peerDependencies[name], name).toBe(range);
            expect(manifest.peerDependenciesMeta[name], name).toEqual({ optional: true });
            expect(manifest.devDependencies[name], name).toBe(range);
            // And nowhere a consumer would have to install it.
            expect(manifest.dependencies[name], name).toBeUndefined();
        }
        // The wrapping library of the Vue family is not this package's at all.
        expect(manifest.peerDependencies['@tiptap/vue-3']).toBeUndefined();
        expect(manifest.peerDependencies['@tiptap/react']).toBeUndefined();
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/rich-?editor|tiptap/i);
        expect(Object.keys(barrel)).not.toContain('RichEditor');
        expect(Object.keys(barrel)).not.toContain('RichEditorLinkDialog');
    });
});

// The comment composer door, restated from the Vue package's own case. It carries no library of
// its own: it is behind a door for what it IMPORTS, the rich editor and its three peers, the way
// the image upload is for the crop dialog. Its siblings, the message, the thread and the helpers,
// reach no library and are in the barrel.
describe('the comment composer door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

    it('exports exactly CommentComposer on its subpath', async () => {
        const door = await import('./components/comments/composer');
        expect(Object.keys(door)).toEqual(['CommentComposer']);
    });

    it('declares the subpath in the package exports, and no optional peer of its own', () => {
        const manifest = JSON.parse(read('../package.json')) as {
            exports: Record<string, string>;
            peerDependenciesMeta: Record<string, unknown>;
        };
        expect(manifest.exports['./comment-composer']).toBe(
            './src/components/comments/composer.ts',
        );
        // The optional peers, whole: opening this door added nothing to them, because the
        // editor packages it reaches are the rich editor's to declare.
        expect(Object.keys(manifest.peerDependenciesMeta)).toEqual([
            '@codemirror/language',
            '@codemirror/lint',
            '@codemirror/state',
            '@codemirror/view',
            '@internationalized/date',
            '@lezer/highlight',
            '@tiptap/core',
            '@tiptap/extension-image',
            '@tiptap/extension-link',
            '@tiptap/extension-mention',
            '@tiptap/extension-table',
            '@tiptap/pm',
            '@tiptap/starter-kit',
            '@tiptap/suggestion',
            'chart.js',
            'codemirror',
            'cropperjs',
            'leaflet',
            'react-aria',
            'react-stately',
            'uqr',
        ]);
    });

    it('imports the rich editor by relative path, which is why it is behind a door', () => {
        const source = read('./components/comments/CommentComposer.tsx');
        expect(source).toMatch(/from '\.\.\/rich-editor'/);
        // The library is the rich editor's to import, never this family's.
        expect(source).not.toMatch(/from '@tiptap\//);
    });

    it('is not reachable from the root barrel, by key', () => {
        expect(Object.keys(barrel)).not.toContain('CommentComposer');
        expect('CommentComposer' in barrel).toBe(false);
    });

    it('is not named in the root barrel’s own source either', () => {
        expect(read('./index.ts')).not.toMatch(/comment-?composer|CommentComposer/i);
    });

    it('leaves the message, the thread and the helpers in the root barrel', () => {
        for (const name of [
            'CommentAttachment',
            'CommentAttachments',
            'CommentMessage',
            'CommentThread',
            'isBlankBody',
            'levelByKey',
            'levelOptions',
            'levelTone',
            'narrowestLevel',
            'toneInk',
        ]) {
            expect(Object.keys(barrel), name).toContain(name);
        }
    });

    /**
     * The module graph, walked from the barrel along every relative import. A key check sees what
     * the barrel exports; this sees what it LOADS, which is what reaches a consumer's bundle: a
     * helper of the comments family that imported the composer would keep every key above
     * unchanged and still put the editor library into an application that never renders one.
     *
     * Every door family is held here, not only the composer's, and the walk follows a dynamic
     * `import()` and either quote as a bundler does: the code editor loads its library through
     * `import()`, so a walk of static imports alone would miss the one form that family uses. The
     * proof's module graph stays the authoritative check; this is the one inside `pnpm test`.
     */
    it('reaches no door family and no door library from the barrel', () => {
        const root = `${dirname(fileURLToPath(import.meta.url))}/`;
        const resolveModule = (from: string, specifier: string): string => {
            const base = resolve(dirname(from), specifier);
            const found = [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, base].find(
                (option) => /\.tsx?$/.test(option) && existsSync(option),
            );
            if (found === undefined) throw new Error(`cannot resolve ${specifier} from ${from}`);
            return found;
        };
        const seen = new Set<string>();
        const packages = new Set<string>();
        const queue = [`${root}index.ts`];
        while (queue.length > 0) {
            const file = queue.pop()!;
            if (seen.has(file)) continue;
            seen.add(file);
            const source = readFileSync(file, 'utf8');
            for (const match of source.matchAll(
                /^\s*(?:import|export)\s[^;]*?from\s+(['"])([^'"]+)\1|^\s*import\s+(['"])([^'"]+)\3|\bimport\(\s*(['"])([^'"]+)\5\s*\)/gm,
            )) {
                const specifier = match[2] ?? match[4] ?? match[6]!;
                if (specifier.startsWith('.')) {
                    queue.push(resolveModule(file, specifier));
                } else {
                    packages.add(specifier);
                }
            }
        }
        const reached = [...seen].map((file) => file.slice(root.length));

        expect(reached).toContain('components/comments/CommentThread.tsx');
        expect(reached).not.toContain('components/comments/composer.ts');
        expect(reached).not.toContain('components/comments/CommentComposer.tsx');
        expect(reached).toContain('components/chat/ChatStream.tsx');
        expect(reached).not.toContain('components/chat/composer.ts');
        expect(reached).not.toContain('components/chat/ChatComposer.tsx');
        const under = (directory: string) => reached.filter((file) => file.startsWith(directory));
        expect(under('components/rich-editor/')).toEqual([]);
        expect(under('components/chart/')).toEqual([]);
        expect(under('components/code-editor/')).toEqual([]);
        expect(under('components/date-picker/')).toEqual([]);
        expect(under('components/date-range-picker/')).toEqual([]);
        expect(under('components/date-time-picker/')).toEqual([]);
        expect(under('components/calendar-view/')).toEqual([]);
        expect(under('components/gantt-chart/')).toEqual([]);
        expect(under('components/month-navigator/')).toEqual([]);
        expect(under('components/recurrence-field/')).toEqual([]);
        expect(under('components/rule-builder/')).toEqual([]);
        expect(under('components/workflow-builder/')).toEqual([]);
        const named = (test: (name: string) => boolean) => [...packages].filter(test);
        expect(named((name) => name.startsWith('@tiptap/'))).toEqual([]);
        expect(named((name) => name === 'chart.js')).toEqual([]);
        expect(named((name) => name === 'codemirror')).toEqual([]);
        expect(named((name) => name.startsWith('@codemirror/'))).toEqual([]);
        expect(named((name) => name.startsWith('@lezer/'))).toEqual([]);
        expect(named((name) => name.startsWith('@internationalized/'))).toEqual([]);
        expect(named((name) => /^react-(aria|stately)(\/|$)/.test(name))).toEqual([]);
    });
});

// The chat composer door, restated from the Vue package's own case. It carries no library of its
// own: it is behind a door for the rich editor it imports, as the comment composer is. The list,
// the stream and the message reach no library and are in the barrel.
describe('the chat composer door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

    it('exports exactly ChatComposer on its subpath', async () => {
        const door = await import('./components/chat/composer');
        expect(Object.keys(door)).toEqual(['ChatComposer']);
    });

    it('declares the subpath in the package exports', () => {
        const manifest = JSON.parse(read('../package.json')) as {
            exports: Record<string, string>;
        };
        expect(manifest.exports['./chat-composer']).toBe('./src/components/chat/composer.ts');
    });

    it('reaches the editor family and names no library itself', () => {
        const source = read('./components/chat/ChatComposer.tsx');
        expect(source).toMatch(/from '\.\.\/rich-editor'/);
        expect(source).not.toMatch(/@tiptap/);
    });

    it('is not reachable from the root barrel, by key or by name', () => {
        expect('ChatComposer' in barrel).toBe(false);
        expect(read('./index.ts')).not.toMatch(/ChatComposer|chat\/composer/);
        expect(read('./components/chat/index.ts')).not.toMatch(
            /ChatComposer|\.\/composer|ChatComposer\.tsx/,
        );
    });

    it('leaves the list, the stream and the message in the root barrel', () => {
        expect(Object.keys(barrel)).toEqual(
            expect.arrayContaining(['ConversationList', 'ChatStream', 'ChatMessage']),
        );
    });
});

// The date picker door, restated from the Vue package's own case. Its calendar is built on React
// Aria's hooks, so it carries three optional peers: `react-aria` and `react-stately`, reached by
// subpath, and `@internationalized/date`, which both of them name. The Vue family's three are one
// library there; here the date library is the same and the two hook packages are React's own.
describe('the date picker door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const pkg = (): {
        exports: Record<string, string>;
        dependencies: Record<string, string>;
        devDependencies: Record<string, string>;
        peerDependencies: Record<string, string>;
        peerDependenciesMeta: Record<string, unknown>;
    } => JSON.parse(read('../package.json'));
    const PEERS = {
        '@internationalized/date': '^3.12.4',
        'react-aria': '^3.54.0',
        'react-stately': '^3.52.0',
    };
    const LIBRARY = /from '(?:@internationalized\/date|react-aria|react-stately)(?:\/[^']*)?'/;

    it('exports exactly DatePicker, UntilDatePicker and provideDateFieldGuard', async () => {
        const door = await import('./components/date-picker');
        expect(Object.keys(door).sort()).toEqual([
            'DatePicker',
            'UntilDatePicker',
            'provideDateFieldGuard',
        ]);
    });

    it('names the guard type in the door source', () => {
        expect(read('./components/date-picker/index.ts')).toMatch(
            /export type \{ DateFieldGuard \} from '\.\/dateFieldGuard';/,
        );
    });

    it('declares the subpath in the package exports', () => {
        expect(pkg().exports['./date-picker']).toBe('./src/components/date-picker/index.ts');
    });

    it('declares the three libraries as optional peers, and as dev dependencies for the suites', () => {
        const manifest = pkg();
        for (const [name, range] of Object.entries(PEERS)) {
            expect(manifest.peerDependencies[name], name).toBe(range);
            expect(manifest.peerDependenciesMeta[name], name).toEqual({ optional: true });
            expect(manifest.devDependencies[name], name).toBe(range);
            // And nowhere a consumer would have to install it.
            expect(manifest.dependencies[name], name).toBeUndefined();
        }
    });

    it('names the three libraries in the calendar alone, and the hook packages by subpath', () => {
        const directory = `${dirname(fileURLToPath(import.meta.url))}/components/date-picker/`;
        const naming = readdirSync(directory)
            .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
            .filter((file) => LIBRARY.test(readFileSync(`${directory}${file}`, 'utf8')));
        expect(naming).toEqual(['CalendarPanel.tsx']);

        const source = read('./components/date-picker/CalendarPanel.tsx');
        const hooks = [...source.matchAll(/from '(react-(?:aria|stately)[^']*)'/g)].map(
            (match) => match[1],
        );
        expect(hooks.length).toBeGreaterThan(0);
        for (const specifier of hooks) expect(specifier, specifier).toMatch(/^react-\w+\/\w+$/);
    });

    it('is not reachable from the root barrel', () => {
        const pattern =
            /date-picker|date-range-picker|date-time-picker|react-aria|react-stately|internationalized/i;
        // The pattern is not so wide that it catches the time picker, which is in the barrel.
        expect("export { TimePicker } from './components/time-picker';").not.toMatch(pattern);
        expect(read('./index.ts')).toMatch(/time-picker/);
        expect(read('./index.ts')).not.toMatch(pattern);
        expect(Object.keys(barrel)).not.toContain('DatePicker');
        expect(Object.keys(barrel)).not.toContain('UntilDatePicker');
        expect(Object.keys(barrel)).not.toContain('provideDateFieldGuard');
    });
});

// The date range picker door, restated from the Vue package's own case. It draws the date picker
// family's calendar and field, so it names none of the three libraries and not `radix-ui` itself:
// everything it needs comes through `../date-picker/`.
describe('the date range picker door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const directory = `${dirname(fileURLToPath(import.meta.url))}/components/date-range-picker/`;
    const sources = (): string[] =>
        readdirSync(directory)
            .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
            .map((file) => readFileSync(`${directory}${file}`, 'utf8'));

    it('exports exactly DateRangePicker', async () => {
        const door = await import('./components/date-range-picker');
        expect(Object.keys(door)).toEqual(['DateRangePicker']);
    });

    it('declares the subpath in the package exports', () => {
        const manifest: { exports: Record<string, string> } = JSON.parse(read('../package.json'));
        expect(manifest.exports['./date-range-picker']).toBe(
            './src/components/date-range-picker/index.ts',
        );
    });

    it('takes the calendar from the date picker family and names no library itself', () => {
        const all = sources();
        expect(all.length).toBeGreaterThan(1);
        expect(all.some((source) => /from '\.\.\/date-picker\//.test(source))).toBe(true);
        for (const source of all) {
            expect(source).not.toMatch(
                /from '(?:@internationalized\/date|react-aria|react-stately|radix-ui)(?:\/[^']*)?'/,
            );
            expect(source).not.toMatch(/from '@radix-ui\//);
        }
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/date-range-picker/);
        expect(Object.keys(barrel)).not.toContain('DateRangePicker');
    });
});

// The date and time picker door, restated from the Vue package's own case. Like the range picker it
// draws the date picker family's calendar and field, so it names none of the three libraries and
// not `radix-ui` itself: everything it needs comes through `../date-picker/`.
describe('the date time picker door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const directory = `${dirname(fileURLToPath(import.meta.url))}/components/date-time-picker/`;
    const sources = (): string[] =>
        readdirSync(directory)
            .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
            .map((file) => readFileSync(`${directory}${file}`, 'utf8'));

    it('exports exactly DateTimePicker', async () => {
        const door = await import('./components/date-time-picker');
        expect(Object.keys(door)).toEqual(['DateTimePicker']);
    });

    it('declares the subpath in the package exports', () => {
        const manifest: { exports: Record<string, string> } = JSON.parse(read('../package.json'));
        expect(manifest.exports['./date-time-picker']).toBe(
            './src/components/date-time-picker/index.ts',
        );
    });

    it('takes the calendar from the date picker family and names no library itself', () => {
        const all = sources();
        expect(all.length).toBeGreaterThan(1);
        expect(all.some((source) => /from '\.\.\/date-picker\//.test(source))).toBe(true);
        for (const source of all) {
            expect(source).not.toMatch(
                /from '(?:@internationalized\/date|react-aria|react-stately|radix-ui)(?:\/[^']*)?'/,
            );
            expect(source).not.toMatch(/from '@radix-ui\//);
        }
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/date-time-picker/);
        expect(Object.keys(barrel)).not.toContain('DateTimePicker');
    });
});

// The README's "Component families" list is prose, and a family that landed without a bullet, or
// a bullet for one that never did, would read as true. It is machine-comparable by one rule: the
// first code span of each bullet in that section is the family, in PascalCase (`Badge`, and
// `DataTable` for `data-table`), except where the component's name is not its directory's: the
// family `autofill` is the component `AutoFillDialog`, `heatmap` is `CalendarHeatmap` and
// `distribution-chart` is `BoxPlot`, mapped below. The other side is the reference application's facts file, which is generated from the
// tree and holds one key per ported family.
describe('the README', () => {
    it('lists exactly the families the reference application holds facts for', () => {
        const read = (relative: string): string =>
            readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

        const section = (read('../README.md').split('## Component families')[1] ?? '').split(
            '\n## ',
        )[0]!;
        const directoryOf: Record<string, string> = {
            'auto-fill-dialog': 'autofill',
            'box-plot': 'distribution-chart',
            'calendar-heatmap': 'heatmap',
            'message-header': 'message-reader',
            'settings-row': 'settings',
        };
        const listed = [...section.matchAll(/^- `([A-Z][A-Za-z0-9]*)`/gm)]
            .map((match) => match[1]!.replace(/(?<!^)[A-Z]/g, (c) => `-${c}`).toLowerCase())
            .map((family) => directoryOf[family] ?? family)
            .sort();
        const facts = Object.keys(
            JSON.parse(read('../../../apps/playground-react/src/facts.generated.json')),
        ).sort();

        expect(listed.length).toBeGreaterThan(0);
        expect(listed).toEqual(facts);
    });
});

// The calendar view door, restated from the Vue package's own case. It reads the week start from
// the date picker family's calendar, which carries the three date libraries, so it is a door for
// what it imports and names none of them itself.
describe('the calendar view door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const directory = `${dirname(fileURLToPath(import.meta.url))}/components/calendar-view/`;
    const sources = (): string[] =>
        readdirSync(directory)
            .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
            .map((file) => readFileSync(`${directory}${file}`, 'utf8'));

    it('exports exactly CalendarView', async () => {
        const door = await import('./components/calendar-view');
        expect(Object.keys(door)).toEqual(['CalendarView']);
    });

    it('declares the subpath in the package exports', () => {
        const manifest: { exports: Record<string, string> } = JSON.parse(read('../package.json'));
        expect(manifest.exports['./calendar-view']).toBe('./src/components/calendar-view/index.ts');
    });

    it('takes the week start from the date picker family and names no library itself', () => {
        const all = sources();
        expect(all.some((source) => /from '\.\.\/date-picker\/CalendarPanel'/.test(source))).toBe(
            true,
        );
        for (const source of all) {
            expect(source).not.toMatch(
                /from '(?:@internationalized\/date|react-aria|react-stately|radix-ui)(?:\/[^']*)?'/,
            );
        }
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/calendar-view/);
        expect(Object.keys(barrel)).not.toContain('CalendarView');
    });
});

// The Gantt chart door, restated from the Vue package's own case: its week scale takes the week
// start from the date picker family's calendar, as the calendar view does, so it is a door too.
describe('the Gantt chart door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const directory = `${dirname(fileURLToPath(import.meta.url))}/components/gantt-chart/`;
    const sources = (): string[] =>
        readdirSync(directory)
            .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
            .map((file) => readFileSync(`${directory}${file}`, 'utf8'));

    it('exports exactly GanttChart', async () => {
        const door = await import('./components/gantt-chart');
        expect(Object.keys(door)).toEqual(['GanttChart']);
    });

    it('declares the subpath in the package exports', () => {
        const manifest: { exports: Record<string, string> } = JSON.parse(read('../package.json'));
        expect(manifest.exports['./gantt-chart']).toBe('./src/components/gantt-chart/index.ts');
    });

    it('takes the week start from the date picker family and names no library itself', () => {
        const all = sources();
        expect(all.some((source) => /from '\.\.\/date-picker\/CalendarPanel'/.test(source))).toBe(
            true,
        );
        for (const source of all) {
            expect(source).not.toMatch(
                /from '(?:@internationalized\/date|react-aria|react-stately|radix-ui)(?:\/[^']*)?'/,
            );
        }
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/gantt-chart/);
        expect(Object.keys(barrel)).not.toContain('GanttChart');
    });
});

// The month navigator door, restated from the Vue package's own case: the week start comes from
// the date picker family's calendar, as for the calendar view, so it is a door for what it imports.
describe('the month navigator door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const directory = `${dirname(fileURLToPath(import.meta.url))}/components/month-navigator/`;
    const sources = (): string[] =>
        readdirSync(directory)
            .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
            .map((file) => readFileSync(`${directory}${file}`, 'utf8'));

    it('exports exactly MonthNavigator', async () => {
        const door = await import('./components/month-navigator');
        expect(Object.keys(door)).toEqual(['MonthNavigator']);
    });

    it('declares the subpath in the package exports', () => {
        const manifest: { exports: Record<string, string> } = JSON.parse(read('../package.json'));
        expect(manifest.exports['./month-navigator']).toBe(
            './src/components/month-navigator/index.ts',
        );
    });

    it('takes the week start from the date picker family and names no library itself', () => {
        const all = sources();
        expect(all.some((source) => /from '\.\.\/date-picker\/CalendarPanel'/.test(source))).toBe(
            true,
        );
        for (const source of all) {
            expect(source).not.toMatch(
                /from '(?:@internationalized\/date|react-aria|react-stately|radix-ui)(?:\/[^']*)?'/,
            );
        }
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/month-navigator/);
        expect(Object.keys(barrel)).not.toContain('MonthNavigator');
    });
});

// The recurrence field door, restated from the Vue package's own case: its last date is a
// DatePicker, which carries the date libraries, so it is a door for what it imports.
describe('the recurrence field door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const directory = `${dirname(fileURLToPath(import.meta.url))}/components/recurrence-field/`;
    const sources = (): string[] =>
        readdirSync(directory)
            .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
            .map((file) => readFileSync(`${directory}${file}`, 'utf8'));

    it('exports exactly RecurrenceField', async () => {
        const door = await import('./components/recurrence-field');
        expect(Object.keys(door)).toEqual(['RecurrenceField']);
    });

    it('declares the subpath in the package exports', () => {
        const manifest: { exports: Record<string, string> } = JSON.parse(read('../package.json'));
        expect(manifest.exports['./recurrence-field']).toBe(
            './src/components/recurrence-field/index.ts',
        );
    });

    it('takes its date field from the date picker family and names no library itself', () => {
        const all = sources();
        expect(all.some((source) => /from '\.\.\/date-picker'/.test(source))).toBe(true);
        for (const source of all) {
            expect(source).not.toMatch(
                /from '(?:@internationalized\/date|react-aria|react-stately|radix-ui)(?:\/[^']*)?'/,
            );
        }
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/recurrence-field/);
        expect(Object.keys(barrel)).not.toContain('RecurrenceField');
    });
});

// The rule builder door, restated from the Vue package's own case: a date rule's value is a
// DatePicker, which carries the date libraries, so it is a door for what it imports.
describe('the rule builder door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const directory = `${dirname(fileURLToPath(import.meta.url))}/components/rule-builder/`;
    const sources = (): string[] =>
        readdirSync(directory)
            .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
            .map((file) => readFileSync(`${directory}${file}`, 'utf8'));

    it('exports exactly RuleBuilder', async () => {
        const door = await import('./components/rule-builder');
        expect(Object.keys(door)).toEqual(['RuleBuilder']);
    });

    it('declares the subpath in the package exports', () => {
        const manifest: { exports: Record<string, string> } = JSON.parse(read('../package.json'));
        expect(manifest.exports['./rule-builder']).toBe('./src/components/rule-builder/index.ts');
    });

    it('takes its date field from the date picker family and names no library itself', () => {
        const all = sources();
        expect(all.some((source) => /from '\.\.\/date-picker'/.test(source))).toBe(true);
        for (const source of all) {
            expect(source).not.toMatch(
                /from '(?:@internationalized\/date|react-aria|react-stately|radix-ui)(?:\/[^']*)?'/,
            );
        }
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/rule-builder/);
        expect(Object.keys(barrel)).not.toContain('RuleBuilder');
    });
});

// The workflow builder door, restated from the Vue package's own case: its panel draws the rule
// builder, which is a door, so it is a door for what it imports (ADR 0014's amendment of
// 2026-12-25).
describe('the workflow builder door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

    it('exports exactly WorkflowBuilder', async () => {
        const door = await import('./components/workflow-builder');
        expect(Object.keys(door)).toEqual(['WorkflowBuilder']);
    });

    it('declares the subpath in the package exports', () => {
        const manifest: { exports: Record<string, string> } = JSON.parse(read('../package.json'));
        expect(manifest.exports['./workflow-builder']).toBe(
            './src/components/workflow-builder/index.ts',
        );
    });

    it('takes its condition editor from the rule builder family and names no library itself', () => {
        const panel = read('./components/workflow-builder/WorkflowPanel.tsx');
        expect(panel).toMatch(/from '\.\.\/rule-builder\/RuleBuilder'/);
        expect(panel).not.toMatch(
            /from '(?:@internationalized\/date|react-aria|react-stately|radix-ui)(?:\/[^']*)?'/,
        );
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/workflow-builder/);
        expect(Object.keys(barrel)).not.toContain('WorkflowBuilder');
    });
});

// The map door, restated from the Vue package's own case (ADR 0014's amendment of 2026-12-20).
describe('the map door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const directory = `${dirname(fileURLToPath(import.meta.url))}/components/location-map/`;
    const manifest = (): {
        exports: Record<string, string>;
        dependencies: Record<string, string>;
        devDependencies: Record<string, string>;
        peerDependencies: Record<string, string>;
        peerDependenciesMeta: Record<string, unknown>;
    } => JSON.parse(read('../package.json'));

    it('exports exactly LocationMap', async () => {
        const door = await import('./components/location-map');
        expect(Object.keys(door)).toEqual(['LocationMap']);
    });

    it('declares the subpath in the package exports', () => {
        expect(manifest().exports['./location-map']).toBe('./src/components/location-map/index.ts');
    });

    it('declares the library as an optional peer, and as a dev dependency for the suites', () => {
        const pkg = manifest();
        expect(pkg.peerDependencies.leaflet).toBe('^1.9.4');
        expect(pkg.peerDependenciesMeta.leaflet).toEqual({ optional: true });
        expect(pkg.devDependencies.leaflet).toBe('^1.9.4');
        expect(pkg.dependencies.leaflet).toBeUndefined();
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/location-?map|leaflet/i);
        expect(Object.keys(barrel)).not.toContain('LocationMap');
    });

    it('names the library in one module only, only through import(), its sheet in the door', () => {
        const naming = readdirSync(directory)
            .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
            .filter((file) => /['"]leaflet['"]/.test(readFileSync(`${directory}${file}`, 'utf8')));
        expect(naming).toEqual(['loadMap.ts']);
        const source = read('./components/location-map/loadMap.ts');
        expect(source).toMatch(/import\('leaflet'\)/);
        expect(source).not.toMatch(/from 'leaflet'/);
        // The declaration and the door's reference to it name the sheet and import nothing.
        const importing = readdirSync(directory)
            .filter((file) => file !== 'stylesheet.d.ts' && file !== 'index.ts')
            .filter((file) => /leaflet\.css/.test(readFileSync(`${directory}${file}`, 'utf8')));
        expect(importing).toEqual(['LocationMap.tsx']);
        // Declared for a consumer whose check holds side-effect imports to a module (ADR 0045),
        // and reached through the door, which is what puts it in the consumer's program.
        expect(read('./components/location-map/stylesheet.d.ts')).toMatch(
            /^declare module 'leaflet\/dist\/leaflet\.css' \{\}$/m,
        );
        expect(read('./components/location-map/index.ts')).toMatch(
            /^\/\/\/ <reference path="\.\/stylesheet\.d\.ts" \/>$/m,
        );
        expect(read('./components/location-map/LocationMap.tsx')).toMatch(
            /^import 'leaflet\/dist\/leaflet\.css';$/m,
        );
        expect(read('./styles.css')).not.toMatch(/leaflet/);
    });
});

// The point map door, restated from the Vue package's own case (stage 19, T4).
describe('the point map door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const directory = `${dirname(fileURLToPath(import.meta.url))}/components/point-map/`;
    const files = () => readdirSync(directory).filter((file) => !/\.test\.tsx?$/.test(file));

    it('exports exactly PointMap', async () => {
        const door = await import('./components/point-map');
        expect(Object.keys(door)).toEqual(['PointMap']);
    });

    it('declares the subpath in the package exports', () => {
        const manifest = JSON.parse(read('../package.json')) as { exports: Record<string, string> };
        expect(manifest.exports['./point-map']).toBe('./src/components/point-map/index.ts');
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/point-?map/i);
        expect(Object.keys(barrel)).not.toContain('PointMap');
    });

    it("names the library in no module of its own, and loads it through the location map's loader", () => {
        const own = (file: string) => readFileSync(`${directory}${file}`, 'utf8');
        expect(files().filter((file) => /['"]leaflet['"]/.test(own(file)))).toEqual([]);
        expect(own('PointMap.tsx')).toMatch(/from '\.\.\/location-map\/useLeafletMap'/);
        expect(
            files().filter((file) => /leaflet\.css/.test(own(file)) && file !== 'index.ts'),
        ).toEqual(['PointMap.tsx']);
        expect(own('PointMap.tsx')).toMatch(/^import 'leaflet\/dist\/leaflet\.css';$/m);
        expect(own('index.ts')).toMatch(
            /^\/\/\/ <reference path="\.\.\/location-map\/stylesheet\.d\.ts" \/>$/m,
        );
    });
});

// The QR code door, restated from the Vue package's own case (ADR 0036). Its generator, `uqr`, is
// an optional peer that nothing else in the dependency tree pulls in, and the family loads it with
// `import()` from one private module, so the door is the only way in and that module the only file
// that names the library.
describe('the QR code door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');
    const directory = `${dirname(fileURLToPath(import.meta.url))}/components/qr-code/`;
    const manifest = (): {
        exports: Record<string, string>;
        dependencies: Record<string, string>;
        devDependencies: Record<string, string>;
        peerDependencies: Record<string, string>;
        peerDependenciesMeta: Record<string, unknown>;
    } => JSON.parse(read('../package.json'));

    it('exports exactly QrCode', async () => {
        const door = await import('./components/qr-code');
        expect(Object.keys(door)).toEqual(['QrCode']);
    });

    it('declares the subpath in the package exports', () => {
        expect(manifest().exports['./qr-code']).toBe('./src/components/qr-code/index.ts');
    });

    it('declares the generator as an optional peer, and as a dev dependency for the suites', () => {
        const pkg = manifest();
        expect(pkg.peerDependencies.uqr).toBe('^0.1.3');
        expect(pkg.peerDependenciesMeta.uqr).toEqual({ optional: true });
        expect(pkg.devDependencies.uqr).toBe('^0.1.3');
        expect(pkg.dependencies.uqr).toBeUndefined();
    });

    it('is not reachable from the root barrel', () => {
        expect(read('./index.ts')).not.toMatch(/qr-?code|uqr/i);
        expect(Object.keys(barrel)).not.toContain('QrCode');
    });

    it('names the generator in one module only, and only through import()', () => {
        const naming = readdirSync(directory)
            .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
            .filter((file) => /['"]uqr['"]/.test(readFileSync(`${directory}${file}`, 'utf8')));
        expect(naming).toEqual(['loadGenerator.ts']);
        const source = read('./components/qr-code/loadGenerator.ts');
        expect(source).toMatch(/import\('uqr'\)/);
        expect(source).not.toMatch(/from 'uqr'/);
    });
});

// The icons door (ADR 0013's amendment of 2026-12-26). The glyphs the components draw are public
// from their own path and from nowhere else: the barrel stays free of them, so an application
// that never imports the door carries none it does not draw. The door re-exports the internal
// directory's index name for name, so a glyph added there and not here fails the first case.
describe('the icons door', () => {
    const read = (relative: string): string =>
        readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

    it('exports every glyph of the icon directory, the same objects, and nothing else', async () => {
        const door: Record<string, unknown> = await import('./icons');
        const icons: Record<string, unknown> = await import('./components/icon');
        expect(Object.keys(door).sort()).toEqual(Object.keys(icons).sort());
        expect(Object.keys(door).length).toBeGreaterThan(70);
        for (const [name, glyph] of Object.entries(icons)) expect(door[name]).toBe(glyph);
        expect(Object.keys(door).every((name) => name.endsWith('Icon'))).toBe(true);
    });

    it('declares the subpath in the package exports, and no file there has a side effect', () => {
        const manifest = JSON.parse(read('../package.json')) as {
            exports: Record<string, string>;
            sideEffects: string[];
        };
        expect(manifest.exports['./icons']).toBe('./src/icons.ts');
        expect(manifest.sideEffects).toEqual(['**/*.css']);
    });

    it('re-exports by name only, so a bundler keeps just the glyphs an application imports', () => {
        const source = read('./icons.ts');
        expect(source).not.toMatch(/export \*/);
        expect(source).not.toMatch(/^import /m);
    });

    it('is not reachable from the root barrel', async () => {
        const icons = new Set<unknown>(Object.values(await import('./components/icon')));
        expect(Object.entries(barrel).filter(([, value]) => icons.has(value))).toEqual([]);
        expect(Object.keys(barrel).filter((name) => name.endsWith('Icon'))).toEqual([]);
        expect(read('./index.ts')).not.toMatch(/['"]\.\/icons['"]|components\/icon['"/]/);
    });
});
