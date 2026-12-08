import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as barrel from './index';

// The barrel is the package's one door. Later tasks extend this list as families land; a name
// that appears here without being added on purpose is a change nobody decided.
describe('the root barrel', () => {
    it('exports exactly the helpers, the labels, the toasts and the ported families at this point', () => {
        expect(Object.keys(barrel).sort()).toEqual([
            'AddressField',
            'AppearancePicker',
            'AutoFillDialog',
            'Badge',
            'Box',
            'BuildStamp',
            'Button',
            'Card',
            'CardAction',
            'CardContent',
            'CardDescription',
            'CardFooter',
            'CardHeader',
            'CardTitle',
            'Checkbox',
            'ColourPicker',
            'ColumnMenu',
            'Combobox',
            'ConfirmDialog',
            'DEFAULT_DIALOG_EDGE',
            'DEFAULT_DIALOG_SIZE',
            'DIALOG_EDGES',
            'DIALOG_SIZES',
            'DataTable',
            'Dialog',
            'DialogSurface',
            'Dropdown',
            'ExpandCaret',
            'FilePreview',
            'FileUpload',
            'FilterCheckMenu',
            'FormField',
            'FrameCentred',
            'FrameSidebar',
            'FrameSplit',
            'IDLE_TIMER_ORANGE_MS',
            'IconPicker',
            'IdleTimer',
            'Input',
            'Keycap',
            'Label',
            'LimitedTextarea',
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
            'MorphSelect',
            'NavGroup',
            'NavItem',
            'NavSection',
            'NavSidebar',
            'NotificationList',
            'PINNED_CELL',
            'PINNED_CELL_HOVER_WASH',
            'PINNED_CELL_SELECTED_WASH',
            'PINNED_CELL_WASH',
            'Pagination',
            'PinField',
            'PopoverPanel',
            'Rating',
            'RecordAvatar',
            'ResultWindow',
            'RowActions',
            'SESSION_KEEPALIVE_MS',
            'SESSION_MARGIN_MS',
            'SESSION_WARNING_MS',
            'SearchSelect',
            'Section',
            'SectionAction',
            'SectionContent',
            'SectionDescription',
            'SectionHeader',
            'SectionTitle',
            'SegmentedChoice',
            'Select',
            'SelectContent',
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
            'SortableHead',
            'SplitButton',
            'Switch',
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
            'TextLimitCounter',
            'Textarea',
            'TimePicker',
            'ToastHost',
            'UPDATE_POLL_MS',
            'UiLabelsProvider',
            'UpdateNotice',
            'UserMenu',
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
            'isRowActivationTarget',
            'menuItemHintClass',
            'menuLabelClass',
            'nextSort',
            'textLength',
            'textLimitFieldClass',
            'textLimitState',
            'toneClasses',
            'useSessionMonitor',
            'useToasts',
            'useUiLabels',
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
            '@codemirror/state',
            '@codemirror/view',
            '@lezer/highlight',
            '@tiptap/core',
            '@tiptap/extension-link',
            '@tiptap/starter-kit',
            'chart.js',
            'codemirror',
            'cropperjs',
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
            '@codemirror/state',
            '@codemirror/view',
            '@lezer/highlight',
            '@tiptap/core',
            '@tiptap/extension-link',
            '@tiptap/starter-kit',
            'chart.js',
            'codemirror',
            'cropperjs',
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

    it('exports the two charts and the series role names, and nothing else', async () => {
        const door = await import('./components/chart');
        expect(Object.keys(door).sort()).toEqual(['BarChart', 'SERIES_ROLES', 'StackedBarChart']);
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
        expect(read('./index.ts')).not.toMatch(/chart|series/i);
        expect(Object.keys(barrel)).not.toContain('BarChart');
        expect(Object.keys(barrel)).not.toContain('StackedBarChart');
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
    };

    it('exports exactly RichEditor', async () => {
        const door = await import('./components/rich-editor');
        expect(Object.keys(door)).toEqual(['RichEditor']);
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

// The README's "Component families" list is prose, and a family that landed without a bullet, or
// a bullet for one that never did, would read as true. It is machine-comparable by one rule: the
// first code span of each bullet in that section is the family, in PascalCase (`Badge`, and
// `DataTable` for `data-table`), except where the component's name is not its directory's: the
// family `autofill` is the component `AutoFillDialog`, mapped below. The other side is the
// reference application's facts file, which is generated from the tree and holds one key per
// ported family.
describe('the README', () => {
    it('lists exactly the families the reference application holds facts for', () => {
        const read = (relative: string): string =>
            readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

        const section = (read('../README.md').split('## Component families')[1] ?? '').split(
            '\n## ',
        )[0]!;
        const directoryOf: Record<string, string> = { 'auto-fill-dialog': 'autofill' };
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
