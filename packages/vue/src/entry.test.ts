import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as calendarView from './components/calendar-view';
import * as monthNavigator from './components/month-navigator';
import * as ganttChart from './components/gantt-chart';
import * as recurrenceField from './components/recurrence-field';
import * as ruleBuilder from './components/rule-builder';
import * as workflowBuilder from './components/workflow-builder';
import * as chart from './components/chart';
import * as codeEditor from './components/code-editor';
import * as commentComposer from './components/comments/composer';
import * as chatComposer from './components/chat/composer';
import * as datePicker from './components/date-picker';
import * as dateRangePicker from './components/date-range-picker';
import * as dateTimePicker from './components/date-time-picker';
import * as imageCropDialog from './components/image-crop-dialog';
import * as imageUpload from './components/image-upload';
import * as locationMap from './components/location-map';
import * as pointMap from './components/point-map';
import * as qrCode from './components/qr-code';
import * as richEditor from './components/rich-editor';
import * as barrel from './index';

// ADR 0014: a bundler resolves every import in the root barrel whether or not the consumer
// renders the component, so a family behind an optional peer must stay off it.
describe('the date picker door', () => {
    it('exports exactly the three runtime names on its subpath, and the type is checked below', () => {
        expect(Object.keys(datePicker).sort()).toEqual([
            'DatePicker',
            'UntilDatePicker',
            'provideDateFieldGuard',
        ]);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./date-picker']).toBe('./src/components/date-picker/index.ts');
    });

    it('names the DateFieldGuard type in the door source', () => {
        const source = readFileSync(resolve(__dirname, 'components/date-picker/index.ts'), 'utf8');
        expect(source).toMatch(/export type \{ DateFieldGuard \}/);
    });

    it('is not reachable from the root barrel', () => {
        const barrel = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(barrel).not.toMatch(/date-?picker|date-?field|calendar-?panel|DatePicker/i);
    });
});

describe('the date range picker door', () => {
    it('exports exactly DateRangePicker on its subpath', () => {
        expect(Object.keys(dateRangePicker)).toEqual(['DateRangePicker']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./date-range-picker']).toBe(
            './src/components/date-range-picker/index.ts',
        );
    });

    it('is not reachable from the root barrel', () => {
        const barrel = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(barrel).not.toMatch(/date-?range-?picker/i);
    });
});

describe('the date time picker door', () => {
    it('exports exactly DateTimePicker on its subpath', () => {
        expect(Object.keys(dateTimePicker)).toEqual(['DateTimePicker']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./date-time-picker']).toBe(
            './src/components/date-time-picker/index.ts',
        );
    });

    it('is not reachable from the root barrel', () => {
        const barrel = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(barrel).not.toMatch(/date-?time-?picker/i);
    });
});

// Unlike the date library, nothing else in the dependency tree pulls `cropperjs` in, so for
// this family the optional peer means what it says: a consumer who never renders a cropper
// installs none, and that only holds while the root barrel never names the family.
describe('the image crop dialog door', () => {
    it('exports exactly ImageCropDialog on its subpath', () => {
        expect(Object.keys(imageCropDialog)).toEqual(['ImageCropDialog']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./image-crop-dialog']).toBe(
            './src/components/image-crop-dialog/index.ts',
        );
    });

    // The spec: the crop types live in core and are re-exported here for convenience. As types
    // only — a value re-exported from this door would pull `cropperjs` into a consumer that has
    // none, which is the whole reason the family sits behind a door.
    it('names the crop types in the door source, and re-exports no value from core', () => {
        const source = readFileSync(
            resolve(__dirname, 'components/image-crop-dialog/index.ts'),
            'utf8',
        );
        for (const name of [
            'CropRatio',
            'CropRect',
            'CropResult',
            'CropSelection',
            'CropVariant',
        ]) {
            expect(source).toMatch(new RegExp(`^\\s*${name},$`, 'm'));
        }
        expect(source).toMatch(/export type \{[^}]*\} from '@noix-dev\/brix-core'/);
        expect(source).not.toMatch(/^export \{[^}]*\} from '@noix-dev\/brix-core'/m);
    });

    it('declares the cropper as an optional peer, and as a dev dependency for the suites', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.peerDependencies.cropperjs).toBe('^2.3.1');
        expect(pkg.peerDependenciesMeta.cropperjs).toEqual({ optional: true });
        expect(pkg.devDependencies.cropperjs).toBeDefined();
        // And nowhere a consumer would have to install it.
        expect(pkg.dependencies.cropperjs).toBeUndefined();
    });

    it('is not reachable from the root barrel', () => {
        const barrel = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(barrel).not.toMatch(/image-?crop-?dialog|cropperjs/i);
    });
});

// The eighth door (ADR 0014, amended 2026-11-27). The upload carries no library of its own, but
// it statically imports the crop dialog, so a consumer who reached it through the barrel would
// pull `cropperjs` into their build anyway.
describe('the image upload door', () => {
    it('exports exactly ImageUpload on its subpath', () => {
        expect(Object.keys(imageUpload)).toEqual(['ImageUpload']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./image-upload']).toBe('./src/components/image-upload/index.ts');
    });

    it('imports the crop dialog by relative path, which is why it is behind a door', () => {
        const source = readFileSync(
            resolve(__dirname, 'components/image-upload/ImageUpload.vue'),
            'utf8',
        );
        expect(source).toMatch(/from '\.\.\/image-crop-dialog'/);
    });

    it('is not reachable from the root barrel', () => {
        const barrel = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(barrel).not.toMatch(/image-?upload|image-?crop-?dialog|cropperjs/i);
    });
});

// The chart door carries `chart.js` and `vue-chartjs`, and one thing the others do not: a value
// that is not a component. `SERIES_ROLES` is the five categorical role names, and a consumer
// drawing a legend swatch outside the canvas needs them — retyping them one package out is the
// drift the contract check inside this package exists to stop.
describe('the chart door', () => {
    it('exports the five charts and the series role names, and nothing else', () => {
        expect(Object.keys(chart).sort()).toEqual([
            'BarChart',
            'ComboChart',
            'LineChart',
            'SERIES_ROLES',
            'ScatterChart',
            'StackedBarChart',
        ]);
    });

    it("lets the five role names out in the contract's own order", () => {
        expect([...chart.SERIES_ROLES]).toEqual([
            '--series-1',
            '--series-2',
            '--series-3',
            '--series-4',
            '--series-5',
        ]);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./chart']).toBe('./src/components/chart/index.ts');
    });

    it('declares both chart libraries as optional peers', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        for (const name of ['chart.js', 'vue-chartjs']) {
            expect(pkg.peerDependencies[name]).toBeDefined();
            expect(pkg.peerDependenciesMeta[name]).toEqual({ optional: true });
            expect(pkg.dependencies[name]).toBeUndefined();
        }
    });

    it('is not reachable from the root barrel', () => {
        const barrel = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        // The barrel's own chart kinds of stage 25 (`pie-chart`) draw in SVG and reach no chart
        // library, so the pattern names the door's directory and its exports, not the word.
        expect(barrel).not.toMatch(
            /components\/chart['/]|LineChart|BarChart|ScatterChart|ComboChart|SERIES_ROLES/,
        );
    });
});

// The code editor's door carries five libraries, and lets out two values that are not
// components: the eight syntax role names and the extension built from them, for the reason the
// chart door lets out `SERIES_ROLES` — a consumer colouring a legend, a diff or a token chip to
// match otherwise retypes the eight one package out.
describe('the code editor door', () => {
    it('exports the editor, the role names and the extension, and nothing else', () => {
        // `SyntaxRoleNames` is a type and leaves no runtime name behind.
        expect(Object.keys(codeEditor).sort()).toEqual([
            'CodeEditor',
            'SYNTAX_ROLES',
            'syntaxHighlighting',
        ]);
    });

    it('names the handle type under one name in both packages', () => {
        const source = readFileSync(resolve(__dirname, 'components/code-editor/index.ts'), 'utf8');
        expect(source).toMatch(/export type \{[^}]*\bCodeEditorHandle\b[^}]*\}/);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./code-editor']).toBe('./src/components/code-editor/index.ts');
    });

    it('declares all five editor libraries as optional peers, and as dev dependencies', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        for (const name of [
            'codemirror',
            '@codemirror/state',
            '@codemirror/view',
            '@codemirror/language',
            '@codemirror/lint',
            '@lezer/highlight',
        ]) {
            expect(pkg.peerDependencies[name], name).toBeDefined();
            expect(pkg.peerDependenciesMeta[name], name).toEqual({ optional: true });
            // The suites need them, and a consumer who renders no editor must not.
            expect(pkg.devDependencies[name], name).toBeDefined();
            expect(pkg.dependencies[name], name).toBeUndefined();
        }
    });

    // A grammar is a development dependency of this package and nothing else: the component
    // takes its languages through `extensions`, which is what keeps every grammar out of a
    // consumer's install. A grammar that reached `peerDependencies` would undo the prop.
    it('keeps the suite’s grammar out of the peers', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.devDependencies['@codemirror/lang-html']).toBeDefined();
        expect(pkg.peerDependencies['@codemirror/lang-html']).toBeUndefined();
        expect(pkg.dependencies['@codemirror/lang-html']).toBeUndefined();
    });

    it('is not reachable from the root barrel', () => {
        const barrel = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        // Not a pattern built on "syntax": it would read as if it were about the roles, and it
        // would miss a bare `codemirror` import.
        expect(barrel).not.toMatch(/code-?editor|codemirror|@lezer/i);
    });
});

// The rich editor's door carries three libraries, and nothing but the editor leaves through it:
// the link dialog is how this family asks for a URL and reaches the libraries through its
// sibling, so publishing it would publish a second way in.
describe('the rich editor door', () => {
    it('exports exactly RichEditor and its node-view helper on its subpath', () => {
        expect(Object.keys(richEditor)).toEqual(['RichEditor', 'richEditorNodeView']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./rich-editor']).toBe('./src/components/rich-editor/index.ts');
    });

    it('declares all three editor libraries as optional peers, and as dev dependencies', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        for (const name of [
            '@tiptap/vue-3',
            '@tiptap/starter-kit',
            '@tiptap/extension-link',
            // The presets' five, each loaded with `import()` only for its prop.
            '@tiptap/extension-image',
            '@tiptap/extension-mention',
            '@tiptap/extension-table',
            '@tiptap/pm',
            '@tiptap/suggestion',
        ]) {
            expect(pkg.peerDependencies[name], name).toBeDefined();
            expect(pkg.peerDependenciesMeta[name], name).toEqual({ optional: true });
            // The suites need them, and a consumer who renders no editor must not.
            expect(pkg.devDependencies[name], name).toBeDefined();
            expect(pkg.dependencies[name], name).toBeUndefined();
        }
    });

    it('is not reachable from the root barrel', () => {
        const barrel = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(barrel).not.toMatch(/rich-?editor|tiptap/i);
    });
});

describe('the comment composer door', () => {
    it('exports exactly CommentComposer on its subpath', () => {
        expect(Object.keys(commentComposer)).toEqual(['CommentComposer']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./comment-composer']).toBe('./src/components/comments/composer.ts');
    });

    /**
     * The one door that declares NO optional peer of its own. It is behind a door for what it
     * IMPORTS — a family whose peers are the three editor packages — so a `peerDependencies`
     * entry here would claim a dependency this module does not have. The door's necessity is
     * proven on the module graph by `pnpm proof` instead, and measured: exporting the composer
     * from the root barrel reddens that gate.
     */
    it('declares no optional peer of its own, because it carries no library', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        const source = readFileSync(
            resolve(__dirname, 'components/comments/CommentComposer.vue'),
            'utf8',
        );

        // What makes the door necessary: it reaches the editor family, and nothing else.
        expect(source).toMatch(/from '\.\.\/rich-editor'/);

        // The optional-peer set, frozen whole. "This door declares no peer of its own" is not
        // expressible per door — `package.json` is package-wide, and the three tiptap packages
        // this composer reaches transitively are already declared by the editor's door. What IS
        // expressible is that opening this door added NOTHING to the set, and only an exact set
        // says it: a loop asking that no peer name contains "comment" could not fail, since no
        // library this family could plausibly declare is named that, so the mistake it was
        // written to catch passed it.
        expect(Object.keys(pkg.peerDependenciesMeta ?? {}).sort()).toEqual([
            '@codemirror/language',
            '@codemirror/lint',
            '@codemirror/state',
            '@codemirror/view',
            '@internationalized/date',
            '@lezer/highlight',
            '@tiptap/extension-image',
            '@tiptap/extension-link',
            '@tiptap/extension-mention',
            '@tiptap/extension-table',
            '@tiptap/pm',
            '@tiptap/starter-kit',
            '@tiptap/suggestion',
            '@tiptap/vue-3',
            'chart.js',
            'codemirror',
            'cropperjs',
            'leaflet',
            'uqr',
            'vue-chartjs',
        ]);
    });

    /**
     * By KEY, not by grepping `index.ts` as text. The text check is kept below because it names
     * the mistake precisely, but it only reads one file: adding
     * `export { default as CommentComposer } from './CommentComposer.vue'` to
     * `components/comments/index.ts` re-opens the door — the root barrel then reaches the editor
     * family and its three peers — while `index.ts`'s own text is untouched. Every step CI runs
     * stays green on that; only `pnpm proof`'s module graph sees it, and that runs on release.
     * This assertion sees it, because it asks the built namespace what it actually exports.
     */
    it('is not reachable from the root barrel, by key', () => {
        expect(Object.keys(barrel)).not.toContain('CommentComposer');
        expect('CommentComposer' in barrel).toBe(false);
    });

    it('is not named in the root barrel’s own source either', () => {
        const source = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(source).not.toMatch(/comment-?composer|CommentComposer/i);
    });

    /**
     * Its two siblings ARE in the barrel, which is the other half of the rule: a family is
     * behind a door only for what its own graph reaches, never because a neighbour is.
     */
    it('leaves the message and the thread in the root barrel', () => {
        const barrel = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(barrel).toMatch(/CommentMessage/);
        expect(barrel).toMatch(/CommentThread/);
    });
});

// The chat composer is the comment composer's kind: no library of its own, and behind a door for
// the rich editor it renders. Its three siblings stay in the barrel.
describe('the chat composer door', () => {
    it('exports exactly ChatComposer on its subpath', () => {
        expect(Object.keys(chatComposer)).toEqual(['ChatComposer']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./chat-composer']).toBe('./src/components/chat/composer.ts');
    });

    it('reaches the editor family and names no library itself', () => {
        const source = readFileSync(resolve(__dirname, 'components/chat/ChatComposer.vue'), 'utf8');
        expect(source).toMatch(/from '\.\.\/rich-editor'/);
        expect(source).not.toMatch(/@tiptap/);
    });

    it('is not reachable from the root barrel, by key or by name', () => {
        expect('ChatComposer' in barrel).toBe(false);
        const source = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(source).not.toMatch(/ChatComposer|chat\/composer/);
        const family = readFileSync(resolve(__dirname, 'components/chat/index.ts'), 'utf8');
        expect(family).not.toMatch(/ChatComposer|\.\/composer|ChatComposer\.vue/);
    });

    it('leaves the list, the stream and the message in the root barrel', () => {
        expect(Object.keys(barrel)).toEqual(
            expect.arrayContaining(['ConversationList', 'ChatStream', 'ChatMessage']),
        );
    });
});

// The calendar view carries no library of its own. It reads the week start from the date picker
// family (`../date-picker`), which carries `@internationalized/date`, so it is a door for what it
// imports, as the range picker is, and declares no peer the date doors have not declared.
describe('the calendar view door', () => {
    it('exports exactly CalendarView on its subpath', () => {
        expect(Object.keys(calendarView)).toEqual(['CalendarView']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./calendar-view']).toBe('./src/components/calendar-view/index.ts');
    });

    it('takes the week start from the date picker family and names no library itself', () => {
        const source = readFileSync(
            resolve(__dirname, 'components/calendar-view/CalendarView.vue'),
            'utf8',
        );
        expect(source).toMatch(/from '\.\.\/date-picker\/CalendarPanel\.vue'/);
        expect(source).not.toMatch(/from '(?:@internationalized\/date|reka-ui)'/);
    });

    it('is not reachable from the root barrel', () => {
        const source = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(source).not.toMatch(/calendar-?view/i);
        expect(Object.keys(barrel)).not.toContain('CalendarView');
    });
});

// The month navigator carries no library of its own either: it reads the week start from the date
// picker family, as the calendar view does, so it is a door for the same reason (ADR 0014's
// amendment of 2026-12-17).
// The Gantt chart carries no library of its own either: it reads the week start from the date
// picker family, as the calendar view does, so it is a door for the same reason (ADR 0014's
// amendment of 2026-12-25).
describe('the Gantt chart door', () => {
    it('exports exactly GanttChart on its subpath', () => {
        expect(Object.keys(ganttChart)).toEqual(['GanttChart']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./gantt-chart']).toBe('./src/components/gantt-chart/index.ts');
    });

    it('takes the week start from the date picker family and names no library itself', () => {
        const source = readFileSync(
            resolve(__dirname, 'components/gantt-chart/GanttChart.vue'),
            'utf8',
        );
        expect(source).toMatch(/from '\.\.\/date-picker\/CalendarPanel\.vue'/);
        expect(source).not.toMatch(/from '(?:@internationalized\/date|reka-ui)'/);
    });

    it('is not reachable from the root barrel', () => {
        const source = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(source).not.toMatch(/gantt-?chart/i);
        expect(Object.keys(barrel)).not.toContain('GanttChart');
    });
});

describe('the month navigator door', () => {
    it('exports exactly MonthNavigator on its subpath', () => {
        expect(Object.keys(monthNavigator)).toEqual(['MonthNavigator']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./month-navigator']).toBe('./src/components/month-navigator/index.ts');
    });

    it('takes the week start from the date picker family and names no library itself', () => {
        const source = readFileSync(
            resolve(__dirname, 'components/month-navigator/MonthNavigator.vue'),
            'utf8',
        );
        expect(source).toMatch(/from '\.\.\/date-picker\/CalendarPanel\.vue'/);
        expect(source).not.toMatch(/from '(?:@internationalized\/date|reka-ui)'/);
    });

    it('is not reachable from the root barrel', () => {
        const source = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(source).not.toMatch(/month-?navigator/i);
        expect(Object.keys(barrel)).not.toContain('MonthNavigator');
    });
});

// The recurrence field carries no library of its own: its last date is a DatePicker, which
// carries the date library, so it is a door for the month navigator's reason (ADR 0014's
// amendment of 2026-12-19).
describe('the recurrence field door', () => {
    it('exports exactly RecurrenceField on its subpath', () => {
        expect(Object.keys(recurrenceField)).toEqual(['RecurrenceField']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./recurrence-field']).toBe(
            './src/components/recurrence-field/index.ts',
        );
    });

    it('takes its date field from the date picker family and names no library itself', () => {
        const source = readFileSync(
            resolve(__dirname, 'components/recurrence-field/RecurrenceField.vue'),
            'utf8',
        );
        expect(source).toMatch(/from '\.\.\/date-picker'/);
        expect(source).not.toMatch(/from '(?:@internationalized\/date|reka-ui)'/);
    });

    it('is not reachable from the root barrel', () => {
        const source = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(source).not.toMatch(/recurrence-?field/i);
        expect(Object.keys(barrel)).not.toContain('RecurrenceField');
    });
});

// The rule builder carries no library of its own: a date rule's value is a DatePicker, which
// carries the date library, so it is a door for the recurrence field's reason (ADR 0014's
// amendment of 2026-12-25).
describe('the rule builder door', () => {
    it('exports exactly RuleBuilder on its subpath', () => {
        expect(Object.keys(ruleBuilder)).toEqual(['RuleBuilder']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./rule-builder']).toBe('./src/components/rule-builder/index.ts');
    });

    it('takes its date field from the date picker family and names no library itself', () => {
        const source = readFileSync(
            resolve(__dirname, 'components/rule-builder/RuleBuilderGroup.vue'),
            'utf8',
        );
        expect(source).toMatch(/from '\.\.\/date-picker'/);
        expect(source).not.toMatch(/from '(?:@internationalized\/date|reka-ui)'/);
    });

    it('is not reachable from the root barrel', () => {
        const source = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(source).not.toMatch(/rule-?builder/i);
        expect(Object.keys(barrel)).not.toContain('RuleBuilder');
    });
});

// The workflow builder carries no library of its own: its conditions are edited with the rule
// builder, a door for the date picker's library, so it is a door for the same reason (ADR 0014's
// amendment of 2026-12-25).
describe('the workflow builder door', () => {
    it('exports exactly WorkflowBuilder on its subpath', () => {
        expect(Object.keys(workflowBuilder)).toEqual(['WorkflowBuilder']);
    });

    it('declares the subpath in the package exports', () => {
        const pkg = JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
        expect(pkg.exports['./workflow-builder']).toBe(
            './src/components/workflow-builder/index.ts',
        );
    });

    it('takes its condition editor from the rule builder family and names no library itself', () => {
        const source = readFileSync(
            resolve(__dirname, 'components/workflow-builder/WorkflowPanel.vue'),
            'utf8',
        );
        expect(source).toMatch(/from '\.\.\/rule-builder\/RuleBuilder\.vue'/);
        expect(source).not.toMatch(/from '(?:@internationalized\/date|reka-ui)'/);
    });

    it('is not reachable from the root barrel', () => {
        const source = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(source).not.toMatch(/workflow-?builder/i);
        expect(Object.keys(barrel)).not.toContain('WorkflowBuilder');
    });
});

// The QR code door (ADR 0036). Its generator, `uqr`, is an optional peer that nothing else in the
// dependency tree pulls in, and the family loads it with `import()` from one private module, so
// the door is the only way in and that module the only file that names the library.
describe('the QR code door', () => {
    const pkg = () => JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));

    it('exports exactly QrCode on its subpath', () => {
        expect(Object.keys(qrCode)).toEqual(['QrCode']);
    });

    it('declares the subpath in the package exports', () => {
        expect(pkg().exports['./qr-code']).toBe('./src/components/qr-code/index.ts');
    });

    it('declares the generator as an optional peer, and as a dev dependency for the suites', () => {
        const manifest = pkg();
        expect(manifest.peerDependencies.uqr).toBe('^0.1.3');
        expect(manifest.peerDependenciesMeta.uqr).toEqual({ optional: true });
        expect(manifest.devDependencies.uqr).toBe('^0.1.3');
        expect(manifest.dependencies.uqr).toBeUndefined();
    });

    it('is not reachable from the root barrel', () => {
        const source = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(source).not.toMatch(/qr-?code|uqr/i);
        expect(Object.keys(barrel)).not.toContain('QrCode');
    });

    it('names the generator in one module only, and only through import()', () => {
        const directory = resolve(__dirname, 'components/qr-code');
        const naming = readdirSync(directory)
            .filter((file) => /\.(ts|vue)$/.test(file) && !/\.test\.ts$/.test(file))
            .filter((file) => /['"]uqr['"]/.test(readFileSync(resolve(directory, file), 'utf8')));
        expect(naming).toEqual(['loadGenerator.ts']);
        const source = readFileSync(resolve(directory, 'loadGenerator.ts'), 'utf8');
        expect(source).toMatch(/import\('uqr'\)/);
        expect(source).not.toMatch(/from 'uqr'/);
    });
});

// The map door (ADR 0014's amendment of 2026-12-20). Its library, `leaflet`, is an optional peer
// that nothing else in the dependency tree pulls in, and the family loads it with `import()` from
// one private module, so the door is the only way in and that module the only file that names the
// library's code. The family module the door exports imports the library's stylesheet, and no
// other file does.
describe('the map door', () => {
    const pkg = () => JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));

    it('exports exactly LocationMap on its subpath', () => {
        expect(Object.keys(locationMap)).toEqual(['LocationMap']);
    });

    it('declares the subpath in the package exports', () => {
        expect(pkg().exports['./location-map']).toBe('./src/components/location-map/index.ts');
    });

    it('declares the library as an optional peer, and as a dev dependency for the suites', () => {
        const manifest = pkg();
        expect(manifest.peerDependencies.leaflet).toBe('^1.9.4');
        expect(manifest.peerDependenciesMeta.leaflet).toEqual({ optional: true });
        expect(manifest.devDependencies.leaflet).toBe('^1.9.4');
        expect(manifest.dependencies.leaflet).toBeUndefined();
    });

    it('is not reachable from the root barrel', () => {
        const source = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(source).not.toMatch(/location-?map|leaflet/i);
        expect(Object.keys(barrel)).not.toContain('LocationMap');
    });

    it('names the library in one module only, and only through import()', () => {
        const directory = resolve(__dirname, 'components/location-map');
        const naming = readdirSync(directory)
            .filter((file) => /\.(ts|vue)$/.test(file) && !/\.test\.ts$/.test(file))
            .filter((file) =>
                /['"]leaflet['"]/.test(readFileSync(resolve(directory, file), 'utf8')),
            );
        expect(naming).toEqual(['loadMap.ts']);
        const source = readFileSync(resolve(directory, 'loadMap.ts'), 'utf8');
        expect(source).toMatch(/import\('leaflet'\)/);
        expect(source).not.toMatch(/from 'leaflet'/);
    });

    it("imports the library's stylesheet in the family's module alone, never in styles.css", () => {
        const directory = resolve(__dirname, 'components/location-map');
        // The declaration and the door's reference to it name the sheet and import nothing.
        const importing = readdirSync(directory)
            .filter((file) => file !== 'stylesheet.d.ts' && file !== 'index.ts')
            .filter((file) => /leaflet\.css/.test(readFileSync(resolve(directory, file), 'utf8')));
        expect(importing).toEqual(['LocationMap.vue']);
        // Declared for a consumer whose check holds side-effect imports to a module (ADR 0045),
        // and reached through the door, which is what puts it in the consumer's program.
        expect(readFileSync(resolve(directory, 'stylesheet.d.ts'), 'utf8')).toMatch(
            /^declare module 'leaflet\/dist\/leaflet\.css' \{\}$/m,
        );
        expect(readFileSync(resolve(directory, 'index.ts'), 'utf8')).toMatch(
            /^\/\/\/ <reference path="\.\/stylesheet\.d\.ts" \/>$/m,
        );
        expect(readFileSync(resolve(directory, 'LocationMap.vue'), 'utf8')).toMatch(
            /^import 'leaflet\/dist\/leaflet\.css';$/m,
        );
        expect(readFileSync(resolve(__dirname, 'styles.css'), 'utf8')).not.toMatch(/leaflet/);
    });
});

// The point map door, a second door on the map library (stage 19, T4). It names no library of
// its own: it loads the location map's loader, so the one module that names the library's code
// stays the location map's, and it imports the library's stylesheet in its family module alone.
describe('the point map door', () => {
    const pkg = () => JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
    const directory = resolve(__dirname, 'components/point-map');
    const files = () => readdirSync(directory).filter((file) => !/\.test\.ts$/.test(file));

    it('exports exactly PointMap on its subpath', () => {
        expect(Object.keys(pointMap)).toEqual(['PointMap']);
    });

    it('declares the subpath in the package exports', () => {
        expect(pkg().exports['./point-map']).toBe('./src/components/point-map/index.ts');
    });

    it('is not reachable from the root barrel', () => {
        const source = readFileSync(resolve(__dirname, 'index.ts'), 'utf8');
        expect(source).not.toMatch(/point-?map/i);
        expect(Object.keys(barrel)).not.toContain('PointMap');
    });

    it("names the library in no module of its own, and loads it through the location map's loader", () => {
        const read = (file: string) => readFileSync(resolve(directory, file), 'utf8');
        expect(files().filter((file) => /['"]leaflet['"]/.test(read(file)))).toEqual([]);
        expect(read('PointMap.vue')).toMatch(/from '\.\.\/location-map\/loadMap'/);
        expect(
            files().filter((file) => /leaflet\.css/.test(read(file)) && file !== 'index.ts'),
        ).toEqual(['PointMap.vue']);
        expect(read('PointMap.vue')).toMatch(/^import 'leaflet\/dist\/leaflet\.css';$/m);
        expect(read('index.ts')).toMatch(
            /^\/\/\/ <reference path="\.\.\/location-map\/stylesheet\.d\.ts" \/>$/m,
        );
    });
});

// ADR 0037: the attribute types a consumer's strict template check asks for reach a consumer's
// program only through an import, because a `.d.ts` in a dependency is read only when something
// names it. So every entry the package exports names it, as a type, which leaves no runtime trace.
describe('the attribute types for a strict template check', () => {
    const pkg = () => JSON.parse(readFileSync(resolve(__dirname, '../package.json'), 'utf8'));
    const entries = (): [string, string][] =>
        Object.entries(pkg().exports as Record<string, string>).filter(([, file]) =>
            file.endsWith('.ts'),
        );

    it('reads the barrel and every door from the exports map', () => {
        const names = entries().map(([name]) => name);
        expect(names).toContain('.');
        expect(names).toContain('./qr-code');
        expect(names.length).toBeGreaterThan(1);
    });

    it('is imported as a type by every entry, by a path that reaches the one file', () => {
        const target = resolve(__dirname, 'attributes.d.ts');
        for (const [name, file] of entries()) {
            const path = resolve(__dirname, '..', file);
            const source = readFileSync(path, 'utf8');
            const found = /^import type \{\} from '([^']+)';$/m.exec(source);
            expect(found, name).not.toBeNull();
            expect(resolve(dirname(path), `${found![1]}.d.ts`), name).toBe(target);
        }
    });

    it('ships in the tarball as a declaration file, not as a suite', () => {
        const files = pkg().files as string[];
        expect(files).toContain('src');
        expect(files.filter((f) => f.startsWith('!')).every((f) => !f.endsWith('.d.ts'))).toBe(
            true,
        );
        const source = readFileSync(resolve(__dirname, 'attributes.d.ts'), 'utf8');
        expect(source).toMatch(/declare module 'vue'/);
        expect(source).not.toMatch(/\b(describe|it|expect)\(/);
    });
});

// The icons door (ADR 0013's amendment of 2026-12-26). The glyphs the components draw are public
// from their own path and from nowhere else: the barrel stays free of them, so an application
// that never imports the door carries none it does not draw. The door re-exports the internal
// directory's index name for name, so a glyph added there and not here fails the first case.
describe('the icons door', () => {
    const read = (relative: string): string => readFileSync(resolve(__dirname, relative), 'utf8');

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
        // The one import is the attribute types' (ADR 0037), which carries nothing at run time.
        expect(source).not.toMatch(/^import (?!type \{\} from)/m);
    });

    it('is not reachable from the root barrel', async () => {
        const icons = new Set<unknown>(Object.values(await import('./components/icon')));
        expect(Object.entries(barrel).filter(([, value]) => icons.has(value))).toEqual([]);
        expect(Object.keys(barrel).filter((name) => name.endsWith('Icon'))).toEqual([]);
        expect(read('./index.ts')).not.toMatch(/['"]\.\/icons['"]|components\/icon['"/]/);
    });
});
