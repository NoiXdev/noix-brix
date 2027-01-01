import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkFacts, familyFacts, familySignatures, renderFacts } from './family-facts.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

/** A throwaway tree: `{ 'relative/path': 'contents' }`. Returns its root. */
function tree(files) {
    const root = mkdtempSync(join(tmpdir(), 'family-facts-'));
    for (const [path, contents] of Object.entries(files)) {
        const full = resolve(root, path);
        mkdirSync(dirname(full), { recursive: true });
        writeFileSync(full, contents);
    }
    return root;
}

const UI = 'packages/vue/src';
const TOKENS = {
    'packages/tokens/src/wiring.css':
        '@theme inline {\n    --color-primary: var(--primary);\n    --color-muted-foreground: var(--muted-foreground);\n    --radius-sm: calc(var(--radius) - 4px);\n}\n',
};
const FACTS_PATH = 'apps/playground/src/facts.generated.json';

describe('familyFacts, over the real tree', () => {
    it('counts what the button family actually holds', () => {
        const facts = familyFacts(repoRoot)['button'];
        assert.equal(facts.files, 6);
        assert.equal(facts.tests, 2);
        assert.deepEqual(facts.deps, ['class-variance-authority', 'reka-ui']);
        assert.ok(facts.roles > 0);
    });

    it('reports a fixed-palette colour where there is one, and zero where there is not', () => {
        const facts = familyFacts(repoRoot);
        assert.equal(facts['card'].fixed, 0);
        assert.ok(facts['badge'].fixed > 0); // the five Tailwind tones, deliberately
    });

    it('lists the families the barrel and the subpaths export, and not the internal icon directory', () => {
        assert.deepEqual(Object.keys(familyFacts(repoRoot)).sort(), [
            'address-field',
            'appearance-picker',
            'autofill',
            'availability-grid',
            'badge',
            'blocking-screen',
            'board',
            'breadcrumbs',
            'build-stamp',
            'button',
            'calendar-view',
            'callout',
            'card',
            'change-diff',
            'chart',
            'chat',
            'checkbox',
            'chip',
            'code-editor',
            'colour-picker',
            'combobox',
            'comments',
            'confirm-dialog',
            'containers',
            'context-menu',
            'copy',
            'cron-field',
            'dashboard-grid',
            'data-table',
            'date-picker',
            'date-range-picker',
            'date-time-picker',
            'description-list',
            'detail-layout',
            'dialog',
            'diff-view',
            'disclosure',
            'distribution-chart',
            'drop-area',
            'dropdown',
            'duration-field',
            'empty-state',
            'file-preview',
            'file-upload',
            'filter-bar',
            'filter-check-menu',
            'form-field',
            'frames',
            'funnel-chart',
            'gantt-chart',
            'heatmap',
            'icon-picker',
            'image-crop-dialog',
            'image-upload',
            'input',
            'ip-field',
            'json-viewer',
            'keycap',
            'label',
            'location-field',
            'location-map',
            'log-viewer',
            'menu',
            'message-list',
            'message-reader',
            'meter',
            'money-field',
            'month-navigator',
            'morph-select',
            'multi-select',
            'nav',
            'network-graph',
            'notification-list',
            'numeric-keypad',
            'page-header',
            'pagination',
            'panel-stack',
            'pie-chart',
            'pin-field',
            'point-map',
            'popover-panel',
            'presence',
            'progress-bar',
            'prose',
            'qr-code',
            'radar-chart',
            'radio-group',
            'rating',
            'recipient-field',
            'record-avatar',
            'recurrence-field',
            'relative-time',
            'repeatable-rows',
            'result-window',
            'rich-editor',
            'row-actions',
            'rule-builder',
            'sankey-chart',
            'save-bar',
            'search-field',
            'search-select',
            'section-nav',
            'segmented-bar',
            'segmented-choice',
            'select',
            'selection-bar',
            'session',
            'settings',
            'slider',
            'sortable-list',
            'sortable-tree',
            'sparkline',
            'spinner',
            'split-button',
            'stat-tile',
            'status-dot',
            'stepper',
            'switch',
            'table',
            'tabs',
            'tag-input',
            'task-list',
            'textarea',
            'tile-grid',
            'time-picker',
            'time-zone-select',
            'timeline',
            'timeline-rows',
            'timer-chip',
            'toast',
            'tooltip',
            'tree-diagram',
            'tree-nav',
            'treemap-chart',
            'update-notice',
            'user-menu',
            'waterfall-chart',
            'web-address-field',
            'workflow-builder',
        ]);
    });

    it('reports every family as built here', () => {
        for (const facts of Object.values(familyFacts(repoRoot))) {
            assert.equal(facts.source, 'brix');
        }
    });
});

describe('familyFacts, over a throwaway tree', () => {
    const base = {
        ...TOKENS,
        [`${UI}/index.ts`]: "export { Chip } from './components/chip';\n// './components/hidden'\n",
        [`${UI}/components/chip/index.ts`]: "export { default as Chip } from './Chip.vue';\n",
        [`${UI}/components/chip/Chip.vue`]: [
            '<script setup lang="ts">',
            "import { cn } from '../../lib/cn';",
            "import { ref } from 'vue';",
            "import { Editor } from '@tiptap/vue-3';",
            "import { x } from '@tiptap/vue-3/extension';",
            "import { useVModel } from '@vueuse/core/shared';",
            '</script>',
            '<template>',
            '  <span class="bg-primary/10 dark:text-muted-foreground hover:!bg-primary text-sm text-white ring-3 bg-red-500/15 border-slate-200 text-grayish" />',
            '</template>',
            '',
        ].join('\n'),
        [`${UI}/components/chip/Chip.test.ts`]:
            "import { it } from 'vitest';\nit('x', () => { 'bg-primary text-white'; });\n",
        [`${UI}/components/hidden/Hidden.vue`]: '<template><i /></template>',
    };

    it('takes a family from the barrel, not from the directory listing', () => {
        assert.deepEqual(Object.keys(familyFacts(tree(base))), ['chip']);
    });

    /**
     * ADR 0014: the eight families behind a door (seven carry an optional peer, the eighth
     * imports one) leave the barrel for their own `@noix-dev/brix-vue/<family>` subpath. A generator that read the barrel alone would not
     * see `chart` the day it lands, and the family page throws rather than render without
     * a facts bar.
     */
    it('takes a family from a subpath export as well as from the barrel', () => {
        const root = tree({
            ...base,
            'packages/vue/package.json': JSON.stringify({
                name: '@noix-dev/brix-vue',
                exports: {
                    '.': './src/index.ts',
                    './styles.css': './src/styles.css',
                    './chart': { import: './src/components/chart/index.ts' },
                    './package.json': './package.json',
                },
            }),
            [`${UI}/components/chart/index.ts`]:
                "export { default as Chart } from './Chart.vue';\n",
            [`${UI}/components/chart/Chart.vue`]: [
                '<script setup lang="ts">',
                "import { Chart } from 'chart.js';",
                '</script>',
                '<template><i class="bg-primary text-white" /></template>',
                '',
            ].join('\n'),
        });
        const facts = familyFacts(root);
        assert.deepEqual(Object.keys(facts).sort(), ['chart', 'chip']);
        assert.deepEqual(facts['chart'].deps, ['chart.js']);
        assert.equal(facts['chart'].roles, 1);
        assert.equal(facts['chart'].fixed, 1);
    });

    it('does not take the `*` of a wildcard subpath for a directory', () => {
        const root = tree({
            ...base,
            'packages/vue/package.json': JSON.stringify({
                exports: { './*': './src/components/*/index.ts' },
            }),
        });
        assert.deepEqual(Object.keys(familyFacts(root)), ['chip']);
    });

    it('reads a subpath through a fallback array and a nested condition', () => {
        const root = tree({
            ...base,
            'packages/vue/package.json': JSON.stringify({
                exports: {
                    './chart': {
                        node: ['./src/components/chart/index.ts'],
                        default: './src/components/chart/index.ts',
                    },
                },
            }),
            [`${UI}/components/chart/Chart.vue`]: '<template><i /></template>',
        });
        assert.deepEqual(Object.keys(familyFacts(root)).sort(), ['chart', 'chip']);
    });

    it('counts files, tests and every line of every file', () => {
        const facts = familyFacts(tree(base))['chip'];
        assert.equal(facts.files, 3);
        assert.equal(facts.tests, 1);
        assert.equal(facts.lines, 1 + 10 + 2); // newlines, as `wc -l` counts them
    });

    it('lists bare package names only, sorted, with subpaths stripped and vue left out', () => {
        assert.deepEqual(familyFacts(tree(base))['chip'].deps, ['@tiptap/vue-3', '@vueuse/core']);
    });

    it('lists a package reached only through a dynamic import()', () => {
        // CodeEditor reaches `codemirror` as `await import('codemirror')`, which neither
        // `from '…'` nor a bare `import '…'` matches. A consumer reads the deps to learn
        // what to install, so a lazily loaded peer must be on the list.
        const files = {
            ...base,
            [`${UI}/components/chip/Lazy.ts`]:
                "export const load = async () => (await import('codemirror')).EditorView;\n",
        };
        assert.deepEqual(familyFacts(tree(files))['chip'].deps, [
            '@tiptap/vue-3',
            '@vueuse/core',
            'codemirror',
        ]);
    });

    it('reads no package from a key that ends in from', () => {
        // A custom property such as `'--brix-x-from': share(a), '--brix-x-to': share(b)` holds
        // `from'` followed by a quoted run, which is no import.
        const files = {
            ...base,
            [`${UI}/components/chip/style.ts`]:
                "export const style = { '--brix-x-from': '0%', '--brix-x-to': '50%' };\n",
        };
        assert.deepEqual(familyFacts(tree(files))['chip'].deps, ['@tiptap/vue-3', '@vueuse/core']);
    });

    it('counts a role utility through variants, modifiers and an opacity suffix', () => {
        // bg-primary/10, dark:text-muted-foreground, hover:!bg-primary. The test file's
        // classes are assertions and not bindings, and `text-sm` / `ring-3` name no role.
        assert.equal(familyFacts(tree(base))['chip'].roles, 3);
    });

    it('counts a fixed-palette utility with and without a step, and white', () => {
        // text-white, bg-red-500/15, border-slate-200. `text-grayish` is no hue.
        assert.equal(familyFacts(tree(base))['chip'].fixed, 3);
    });

    it('does not look for a utility the @theme map cannot produce', () => {
        const root = tree({
            ...base,
            [`${UI}/components/chip/Chip.vue`]:
                '<template><i class="bg-progress-high bg-primary" /></template>',
        });
        assert.equal(familyFacts(root)['chip'].roles, 1);
    });

    it('fails loudly when it finds no family or no role map', () => {
        assert.throws(() => familyFacts(tree({ [`${UI}/index.ts`]: '', ...TOKENS })), /no famil/i);
        assert.throws(
            () => familyFacts(tree({ ...base, 'packages/tokens/src/wiring.css': '' })),
            /role/i,
        );
    });
});

describe('familyFacts, an internal directory is attributed to the families that import it', () => {
    // `icon/` is not a family (the barrel does not reach it), so a count per
    // family directory attributes their roles to nobody: `split-button` reported `roles: 0`
    // while its page drew a themed panel. The rule is a SEPARATE entry, not a merged count,
    // because a sum would count the same lines once per importer wherever anything adds
    // them up, and a second entry is honest about what a family owns and what it composes.
    const UI_ROOT = `${UI}/components`;
    const composing = {
        ...TOKENS,
        [`${UI}/index.ts`]:
            "export { Chip } from './components/chip';\nexport { Tag } from './components/tag';\nexport { Lone } from './components/lone';\n",
        [`${UI_ROOT}/chip/Chip.vue`]: [
            '<script setup lang="ts">',
            "import { Panel } from '../panel';",
            "import PanelRow from '../panel/PanelRow.vue';",
            '</script>',
            '<template><i class="text-muted-foreground" /></template>',
            '',
        ].join('\n'),
        [`${UI_ROOT}/chip/Chip.test.ts`]: "import { Mark } from '../mark';\n",
        [`${UI_ROOT}/tag/Tag.vue`]: [
            '<script setup lang="ts">',
            "import { Panel } from '../panel';",
            '</script>',
            '<template><i /></template>',
            '',
        ].join('\n'),
        [`${UI_ROOT}/lone/Lone.vue`]: "<template><i class='bg-primary' /></template>\n",
        [`${UI_ROOT}/panel/index.ts`]: "export { default as Panel } from './Panel.vue';\n",
        [`${UI_ROOT}/panel/Panel.vue`]: [
            '<script setup lang="ts">',
            "import { Mark } from '../mark';",
            "import { x } from 'reka-ui';",
            '</script>',
            '<template><i class="bg-primary text-primary-foreground bg-white" /></template>',
            '',
        ].join('\n'),
        [`${UI_ROOT}/panel/PanelRow.vue`]: '<template><i class="ring-primary" /></template>\n',
        [`${UI_ROOT}/panel/Panel.test.ts`]: "it('x', () => {});\n",
        [`${UI_ROOT}/mark/Mark.vue`]: '<template><i class="text-primary" /></template>\n',
        [`${UI_ROOT}/unused/Unused.vue`]: '<template><i class="bg-primary" /></template>\n',
    };

    it('lists an internal directory a family imports, with its own figures', () => {
        const facts = familyFacts(tree(composing));
        assert.deepEqual(Object.keys(facts.chip.composes).sort(), ['mark', 'panel']);
        const panel = facts.chip.composes.panel;
        assert.equal(panel.files, 4);
        assert.equal(panel.tests, 1);
        assert.equal(panel.roles, 2); // bg-primary and ring-primary; `primary-foreground` is no role here
        assert.equal(panel.fixed, 1); // bg-white
        assert.deepEqual(panel.deps, ['reka-ui']);
    });

    it('follows an import through an internal directory to the one it composes', () => {
        // `Panel` imports `../mark`, and `Tag` imports only `../panel`.
        assert.deepEqual(Object.keys(familyFacts(tree(composing)).tag.composes).sort(), [
            'mark',
            'panel',
        ]);
    });

    it('reads a directory import and a file import inside it as the same directory', () => {
        // `Chip.vue` imports `../panel` and `../panel/PanelRow.vue`: one entry, counted once.
        const panel = familyFacts(tree(composing)).chip.composes.panel;
        assert.equal(panel.files, 4);
    });

    it('does not let a test file make a family compose something', () => {
        // `Chip.test.ts` imports `../mark`; `Chip` composes it anyway through `panel`, so
        // check the one a test alone reaches: `Lone` has no import, and a test would not add one.
        const withTest = {
            ...composing,
            [`${UI_ROOT}/lone/Lone.test.ts`]: "import { Mark } from '../mark';\n",
        };
        assert.deepEqual(familyFacts(tree(withTest)).lone.composes, {});
    });

    it('leaves a family with nothing internal an empty entry, and an unused directory unlisted', () => {
        const facts = familyFacts(tree(composing));
        assert.deepEqual(facts.lone.composes, {});
        assert.equal('unused' in facts, false);
        assert.equal(
            Object.values(facts).some((entry) => 'unused' in entry.composes),
            false,
        );
    });

    it('does not move the composed figures into the family own', () => {
        // A merged count would put `panel`'s two roles into `chip`; chip has one of its own.
        const chip = familyFacts(tree(composing)).chip;
        assert.equal(chip.roles, 1);
        assert.equal(chip.files, 2);
        assert.deepEqual(chip.deps, []);
    });

    it('does not call a sibling family a composed directory', () => {
        const root = tree({
            ...composing,
            [`${UI_ROOT}/lone/Lone.vue`]: "import { Chip } from '../chip';\n",
        });
        assert.deepEqual(familyFacts(root).lone.composes, {});
    });

    it('reports, over the real tree, the icons that split-button and pagination draw', () => {
        const facts = familyFacts(repoRoot);
        for (const name of ['split-button', 'pagination']) {
            assert.ok('icon' in facts[name].composes, `${name} composes the icon directory`);
        }
        assert.equal(facts['button'].composes.icon, undefined);
    });

    // `menu/` was an internal directory until it was published. A family that composes it now
    // imports a family, which is not a `composes` entry: the menu has its own facts, under its
    // own name, and a stale entry here would count its lines twice.
    it('no longer files the menu under the families that draw it, because it is a family', () => {
        const facts = familyFacts(repoRoot);
        assert.ok('menu' in facts, 'the menu has facts of its own');
        assert.ok(facts['menu'].roles > 0, "the menu's panel binds roles, in its own entry");
        for (const name of ['split-button', 'pagination', 'row-actions', 'data-table']) {
            assert.equal(facts[name].composes.menu, undefined, `${name} does not compose it`);
        }
    });
});

describe('familyFacts, colours inside arbitrary values and comments', () => {
    const fixedOf = (markup, file = 'Chip.vue') =>
        familyFacts(
            tree({
                ...TOKENS,
                [`${UI}/index.ts`]: "export { Chip } from './components/chip';\n",
                [`${UI}/components/chip/${file}`]: markup,
            }),
        )['chip'].fixed;
    const cls = (value) => `<template><i class="${value}" /></template>`;

    for (const [value, expected] of [
        ['bg-[#fff]', 1],
        ['text-[#0d4f4f]', 1],
        ['border-[rgb(13_79_79)]', 1],
        ['bg-[oklch(0.5_0.1_200)]', 1],
        ['bg-[hsl(180_71%_18%)]', 1],
        ['dark:hover:bg-[#fff]', 1],
        ['bg-[color-mix(in_srgb,#ff0000_50%,white)]', 1],
        [
            'bg-[linear-gradient(135deg,var(--primary)_0%,color-mix(in_oklab,var(--primary)_84%,black)_100%)] dark:bg-[linear-gradient(135deg,var(--primary)_0%,color-mix(in_oklab,var(--primary)_84%,white)_100%)]',
            0,
        ],
        ['shadow-[0_8px_18px_-8px_color-mix(in_srgb,var(--primary)_55%,transparent)]', 0],
        ['bg-[var(--primary)] ring-[3px] text-[length:10px] bg-[url(/a.png)]', 0],
        ['bg-[color-mix(in_srgb,var(--primary)_50%,#ff0000)]', 0],
    ]) {
        it(`counts ${expected} for ${value.slice(0, 60)}`, () => {
            assert.equal(fixedOf(cls(value)), expected);
        });
    }

    it('does not count a class named in a comment', () => {
        const markup =
            '<!-- not bg-white -->\n<script setup lang="ts">\n// no text-red-500 here\n/* bg-[#fff] */\n</script>\n' +
            cls('bg-primary');
        assert.equal(fixedOf(markup), 0);
        assert.equal(fixedOf("// bg-white\nexport const a = 'bg-primary';\n", 'index.ts'), 0);
    });
});

describe('familySignatures, over the committed tree', () => {
    it('gives badge its slots, in both frameworks', () => {
        for (const framework of ['vue', 'react']) {
            assert.deepEqual(familySignatures(repoRoot, framework).badge.slots, [
                'badge',
                'badge-dot',
            ]);
        }
    });

    it('gives card the same exports in both frameworks', () => {
        const vue = familySignatures(repoRoot, 'vue').card.exports;
        assert.ok(vue.includes('Card') && vue.includes('cardTitleVariants'));
        assert.deepEqual(familySignatures(repoRoot, 'react').card.exports, vue);
    });
});

describe('familyFacts, over the React tree', () => {
    const REACT = 'packages/react/src';
    const roleTokens = {
        'packages/tokens/src/wiring.css':
            '@theme inline {\n    --color-primary: var(--primary);\n    --color-primary-foreground: var(--primary-foreground);\n}\n',
    };
    const reactTree = {
        ...roleTokens,
        [`${REACT}/index.ts`]: "export { Chip } from './components/chip';\n",
        [`${REACT}/components/chip/index.ts`]: "export { Chip } from './Chip';\n",
        [`${REACT}/components/chip/Chip.tsx`]: [
            "import { clsx } from 'clsx';",
            "import { jsx } from 'react/jsx-runtime';",
            "import { createRoot } from 'react-dom/client';",
            "import { useState } from 'react';",
            "export const Chip = () => <i className={clsx('bg-primary text-primary-foreground')} />;",
            '',
        ].join('\n'),
        [`${REACT}/components/chip/Chip.test.tsx`]:
            "import { it } from 'vitest';\nit('x', () => { 'bg-primary'; });\n",
        [`${REACT}/components/chip/variants.test.ts`]: "it('y', () => {});\n",
    };

    it('counts a React family: roles, tests of both suffixes, and deps without react', () => {
        const facts = familyFacts(tree(reactTree), 'react')['chip'];
        assert.equal(facts.roles, 2);
        assert.equal(facts.tests, 2);
        assert.deepEqual(facts.deps, ['clsx']);
        assert.equal(facts.files, 4);
    });

    it('refuses a React tree with no family: nothing found is not a pass', () => {
        const root = tree({ ...roleTokens, [`${REACT}/index.ts`]: 'export {};\n' });
        assert.throws(() => familyFacts(root, 'react'), /no famil/i);
        assert.throws(() => familySignatures(root, 'react'), /no famil/i);
    });

    it('lists a family signature: every utility as written, slots, exported names', () => {
        const sig = familySignatures(
            tree({
                ...reactTree,
                [`${REACT}/components/chip/Chip.tsx`]: [
                    'export const Chip = () => <i data-slot="chip" className="hover:bg-primary/20 bg-primary bg-white bg-primary" />;',
                    "const edge = <b {...{ 'data-slot': 'chip-edge' }} className=\"dark:aria-invalid:text-primary-foreground/40 !bg-[#fff]\" />;",
                    "const sel = <b className={'in-[data-slot=\\'x\\'] bg-[var(--primary)]'} />;",
                    '',
                ].join('\n'),
                [`${REACT}/components/chip/index.ts`]: [
                    "export { Chip } from './Chip';",
                    "export type { ChipSize, Tone as ChipTone } from './types';",
                    'export const chipVariants = {};',
                    'export type ChipVariants = {};',
                    "export { default as Other } from './Other.vue';",
                    '',
                ].join('\n'),
            }),
            'react',
        );
        assert.deepEqual(sig.chip.tokens, [
            '!bg-[#fff]',
            'bg-[var(--primary)]',
            'bg-primary',
            'bg-primary',
            'bg-white',
            'dark:aria-invalid:text-primary-foreground/40',
            'hover:bg-primary/20',
            "in-[data-slot='x']",
        ]);
        assert.deepEqual(sig.chip.slots, ['chip', 'chip-edge']);
        assert.deepEqual(sig.chip.exports, [
            'Chip',
            'ChipSize',
            'ChipTone',
            'ChipVariants',
            'Other',
            'chipVariants',
        ]);
    });

    it('reads a const enum as its name and names the family when its index re-exports *', () => {
        const base = {
            ...reactTree,
            [`${REACT}/components/chip/index.ts`]: 'export const enum Size { S }\n',
        };
        assert.deepEqual(familySignatures(tree(base), 'react').chip.exports, ['Size']);
        const star = {
            ...base,
            [`${REACT}/components/chip/index.ts`]: "export * from './Chip';\n",
        };
        assert.throws(() => familySignatures(tree(star), 'react'), /chip: .*export \*/);
    });

    it('lists an arbitrary value, with its variants, without changing the counts', () => {
        const files = {
            ...reactTree,
            [`${REACT}/components/chip/Chip.tsx`]:
                'export const Chip = () => <i className="dark:hover:bg-[var(--primary)]/50 text-[10px]" />;\n',
        };
        const root = tree(files);
        assert.deepEqual(familySignatures(root, 'react').chip.tokens, [
            'dark:hover:bg-[var(--primary)]/50',
            'text-[10px]',
        ]);
        assert.equal(familyFacts(root, 'react').chip.roles, 0);
        assert.equal(familyFacts(root, 'react').chip.fixed, 0);
    });

    it('leaves test files out of a signature', () => {
        const sig = familySignatures(tree(reactTree), 'react');
        assert.deepEqual(sig.chip.tokens, ['bg-primary', 'text-primary-foreground']);
    });

    it('does not read the React tree for the Vue facts, nor the reverse', () => {
        const root = tree({ ...reactTree, ...base() });
        assert.deepEqual(Object.keys(familyFacts(root)), ['chip']);
        assert.equal(familyFacts(root, 'react')['chip'].files, 4);
        assert.equal(familyFacts(root)['chip'].files, 2);
    });

    it('still demands a Vue family', () => {
        const root = tree({ ...roleTokens, [`${UI}/index.ts`]: '' });
        assert.throws(() => familyFacts(root), /no famil/i);
    });

    it('rejects a framework it does not know', () => {
        assert.throws(() => familyFacts(tree(reactTree), 'svelte'), /framework/i);
    });
});

describe('checkFacts', () => {
    it('passes when the committed file is what the generator produces', async () => {
        const root = tree(base());
        writeFileSync(join(root, FACTS_PATH), await renderFacts(familyFacts(root)));
        assert.deepEqual(await checkFacts(root), []);
    });

    it('fails with a readable diff when a component changed and the file was not regenerated', async () => {
        const root = tree(base());
        writeFileSync(join(root, FACTS_PATH), await renderFacts(familyFacts(root)));
        writeFileSync(
            join(root, `${UI}/components/chip/Chip.vue`),
            '<template><i class="bg-primary text-primary" /></template>',
        );
        const problems = await checkFacts(root);
        assert.equal(problems.length, 1);
        assert.match(problems[0], /pnpm facts/);
        assert.match(problems[0], /^- {5}"roles": 1,$/m);
        assert.match(problems[0], /^\+ {5}"roles": 2,$/m);
    });

    it('fails when the file is missing', async () => {
        const problems = await checkFacts(tree(base()));
        assert.match(problems[0], /pnpm facts/);
    });

    it('writes keys in sorted order and stays Prettier-clean', async () => {
        const text = await renderFacts({ b: { z: 1, a: ['x'] }, a: { z: 2, a: [] } });
        assert.ok(text.indexOf('"a"') < text.indexOf('"b"'));
        assert.ok(text.indexOf('"a": [') < text.indexOf('"z"'));
        assert.ok(text.endsWith('}\n'));
    });
});

describe('the committed facts files', () => {
    for (const framework of ['vue', 'react']) {
        it(`${framework}: is what the generator produces from the tree as it is now`, async () => {
            const problems = await checkFacts(repoRoot, framework);
            assert.deepEqual(problems, [], problems.join('\n'));
        });
    }
});

function base() {
    return {
        ...TOKENS,
        [`${UI}/index.ts`]: "export { Chip } from './components/chip';\n",
        [`${UI}/components/chip/Chip.vue`]: '<template><i class="bg-primary" /></template>',
        [`${UI}/components/chip/Chip.test.ts`]: "it('x', () => {});\n",
        [FACTS_PATH]: '',
    };
}
