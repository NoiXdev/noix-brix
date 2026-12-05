import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { propCensus, summarise } from './prop-census.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const fixtureRoot = fileURLToPath(new URL('./fixtures/prop-census/', import.meta.url));
const UI = 'packages/vue/src';
const VIEWS = 'apps/playground/src/views';

/** A copy of the fixture tree with extra files laid over it: `{ 'relative/path': 'contents' }`. */
function variant(files) {
    const root = mkdtempSync(join(tmpdir(), 'prop-census-'));
    cpSync(fixtureRoot, root, { recursive: true });
    for (const [path, contents] of Object.entries(files)) {
        const full = resolve(root, path);
        mkdirSync(dirname(full), { recursive: true });
        writeFileSync(full, contents);
    }
    return root;
}

/** The fixture plus one more family, `name`, with one component, its barrel line and a page. */
function family(name, component, script, page = '') {
    const root = variant({});
    const barrel = join(root, UI, 'index.ts');
    writeFileSync(
        barrel,
        `${readFileSync(barrel, 'utf8')}export { ${component} } from './components/${name}';\n`,
    );
    const dir = join(root, UI, 'components', name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(
        join(dir, 'index.ts'),
        `export { default as ${component} } from './${component}.vue';\n`,
    );
    writeFileSync(
        join(dir, `${component}.vue`),
        `<script setup lang="ts">\n${script}\n</script>\n<template><i /></template>\n`,
    );
    if (page) {
        writeFileSync(
            join(root, VIEWS, `${component}View.vue`),
            `<template><FamilyPage family="${name}">${page}</FamilyPage></template>\n`,
        );
    }
    return root;
}

describe('propCensus, over the fixture tree', () => {
    const census = propCensus(fixtureRoot);

    it('is keyed by family, one entry for each family the public surface reaches', () => {
        assert.deepEqual(Object.keys(census).sort(), ['badge', 'chip', 'orphan', 'slider']);
    });

    it('reads a plain type-literal defineProps, and counts a prop set on a page', () => {
        const chip = census['chip'];
        assert.equal(chip.status, 'read');
        assert.deepEqual(chip.declared, ['Chip.dense', 'Chip.hint', 'Chip.label', 'Chip.tone']);
        // `label` is set both statically and by a binding; `dense` is a bare attribute.
        assert.deepEqual(chip.exercised, ['Chip.dense', 'Chip.label', 'Chip.tone']);
    });

    it('does not count a prop set only in a test file, of any kind, beside the component or the page', () => {
        // `hint` is set in Chip.test.ts, ChipView.test.ts and ChipView.test.vue (which, parsed, WOULD
        // yield a hit), and on no page.
        assert.deepEqual(census['chip'].unexercised, ['Chip.hint']);
    });

    it('lists no test-named .vue file as a component, internal or otherwise', () => {
        // ChipPanel.test.vue declares `onlyInATest`; a suite is not part of the family.
        const files = census['chip'].components.map((c) => c.file);
        assert.equal(
            files.some((f) => f.endsWith('ChipPanel.test.vue')),
            false,
        );
        assert.equal(census['chip'].declared.includes('ChipPanel.onlyInATest'), false);
    });

    it('does not count the props of a component the family index does not export', () => {
        assert.equal(census['chip'].declared.includes('ChipInternal.secret'), false);
        const internal = census['chip'].components.find((c) => c.name === 'ChipInternal');
        assert.equal(internal?.public, false, 'it is listed, as internal, so a reader sees it');
    });

    it('reads a withDefaults wrapper, and does not count a prop set to its own default', () => {
        const badge = census['badge'];
        assert.deepEqual(badge.declared, [
            'Badge.bold',
            'Badge.count',
            'Badge.limit',
            'Badge.muted',
            'Badge.round',
            'Badge.size',
            'Badge.tone',
        ]);
        // size="md", :bold="false" and :muted="false" (an absent boolean is false) are defaults; tone, count and a bound value are not.
        assert.deepEqual(badge.exercised, ['Badge.count', 'Badge.round', 'Badge.tone']);
        assert.deepEqual(badge.unexercised, [
            'Badge.bold',
            'Badge.limit',
            'Badge.muted',
            'Badge.size',
        ]);
    });

    it('says when a prop counted only because its value is a binding it cannot read', () => {
        assert.equal(census['badge'].evidence['Badge.round'].dynamic, true);
        assert.equal(census['badge'].evidence['Badge.tone'].dynamic, false);
        assert.equal(census['badge'].evidence['Badge.tone'].value, 'loud');
    });

    it('reads a family whose prop type is imported and forwarded', () => {
        const slider = census['slider'];
        // `min` and `max` come from BaseProps, through SliderProps, through an import.
        assert.deepEqual(slider.declared, [
            'Slider.class',
            'Slider.max',
            'Slider.min',
            'Slider.step',
        ]);
        assert.deepEqual(slider.exercised, ['Slider.min', 'Slider.step']);
        assert.deepEqual(slider.unexercised, ['Slider.class', 'Slider.max']);
    });

    it('reports a family with no page, rather than skipping it', () => {
        const orphan = census['orphan'];
        assert.equal(orphan.status, 'no-page');
        assert.deepEqual(orphan.pages, []);
        assert.deepEqual(orphan.declared, ['Orphan.glow', 'Orphan.mode']);
        assert.deepEqual(orphan.exercised, []);
        assert.deepEqual(orphan.unexercised, orphan.declared);
    });

    it('says which unexercised props another page does set, without crediting them', () => {
        // OverviewView belongs to no family and draws `<Orphan glow />`.
        assert.deepEqual(census['orphan'].elsewhere, ['Orphan.glow']);
        assert.equal(census['orphan'].exercised.includes('Orphan.glow'), false);
    });

    it('lists the steps of an enumeration a page does not draw', () => {
        const tone = census['chip'].enumerations['Chip.tone'];
        assert.deepEqual(tone.steps, ['neutral', 'warm', 'cool']);
        assert.deepEqual(tone.drawn, ['warm']);
        assert.deepEqual(tone.undrawn, ['neutral', 'cool']);
    });

    it('draws the default step of an enumeration whenever an occurrence leaves the prop off', () => {
        // Badge.tone defaults to 'plain'; one Badge sets `loud` and the others omit `tone`, so
        // both steps are on the page although only one is ever written there.
        const tone = census['badge'].enumerations['Badge.tone'];
        assert.deepEqual(tone.steps, ['plain', 'loud']);
        assert.deepEqual(tone.drawn, ['plain', 'loud']);
        const size = census['badge'].enumerations['Badge.size'];
        assert.deepEqual(size.undrawn, ['sm', 'lg']);
    });

    it('names the files it walked, so the population can be rebuilt from the output', () => {
        const chip = census['chip'];
        assert.deepEqual(chip.pages, [`${VIEWS}/ChipView.vue`]);
        assert.deepEqual(
            chip.components.map((c) => [c.name, c.file, c.public]),
            [
                ['Chip', `${UI}/components/chip/Chip.vue`, true],
                ['ChipInternal', `${UI}/components/chip/ChipInternal.vue`, false],
            ],
        );
    });
});

describe('propCensus, a family it cannot read is unknown and never complete', () => {
    const unknownOf = (root, name) => {
        const entry = propCensus(root)[name];
        assert.equal(entry.status, 'unknown');
        assert.ok(entry.unknown.length > 0, 'it says why');
        // Not an empty list: a consumer summing `.length` would read zero unexercised props.
        assert.equal(entry.declared, null);
        assert.equal(entry.exercised, null);
        assert.equal(entry.unexercised, null);
        return entry;
    };

    it('when a prop type is imported from somewhere that does not resolve', () => {
        const root = family(
            'gap',
            'Gap',
            "import type { GapProps } from 'a-package-that-is-not-installed';\ndefineProps<GapProps>();",
            '<Gap />',
        );
        assert.match(unknownOf(root, 'gap').unknown.join('\n'), /Gap\.vue/);
    });

    it('when only one of the family components cannot be read', () => {
        const root = family('mixed', 'Mixed', 'defineProps<{ ok?: boolean }>();', '<Mixed ok />');
        const dir = join(root, UI, 'components/mixed');
        writeFileSync(
            join(dir, 'index.ts'),
            "export { default as Mixed } from './Mixed.vue';\nexport { default as MixedPart } from './MixedPart.vue';\n",
        );
        writeFileSync(
            join(dir, 'MixedPart.vue'),
            '<script setup lang="ts">\nimport type { Nope } from \'nowhere-at-all\';\ndefineProps<Nope & { a?: string }>();\n</script>\n<template><i /></template>\n',
        );
        assert.match(unknownOf(root, 'mixed').unknown.join('\n'), /MixedPart\.vue/);
    });

    it('when props are declared at run time rather than by a type', () => {
        const root = family('runtime', 'Runtime', "defineProps(['a', 'b']);", '<Runtime />');
        assert.match(unknownOf(root, 'runtime').unknown.join('\n'), /run time/i);
    });

    it('when props are destructured with defaults, which this does not read', () => {
        const root = family(
            'destructured',
            'Destructured',
            'const { size = "md" } = defineProps<{ size?: string }>();',
            '<Destructured />',
        );
        unknownOf(root, 'destructured');
    });

    it('when a component is built with defineComponent', () => {
        const root = family(
            'optioned',
            'Optioned',
            "import { defineComponent } from 'vue';\nexport default defineComponent({ props: { a: String } });",
            '<Optioned />',
        );
        unknownOf(root, 'optioned');
    });

    it('leaves the families around it counted', () => {
        const root = family('gap', 'Gap', 'defineProps<Missing>();', '<Gap />');
        const census = propCensus(root);
        assert.equal(census['gap'].status, 'unknown');
        assert.equal(census['chip'].status, 'read');
    });

    it('and the summary does not add an unknown family to its totals', () => {
        const root = family('gap', 'Gap', 'defineProps<Missing>();', '<Gap />');
        const text = summarise(propCensus(root)).join('\n');
        assert.match(text, /unknown[^\n]*gap/);
        assert.match(text, /declared\s+17\b/, 'chip 4, badge 7, slider 4, orphan 2, and no gap');
    });
});

describe('propCensus, a prop type that arrives from a package', () => {
    it('reads the props of an interface declared in node_modules, with what it extends', () => {
        const root = family(
            'plugged',
            'Plugged',
            "import type { PluggedProps } from 'fake-primitives';\ndefineProps<PluggedProps & { class?: string }>();",
            '<Plugged as-child />',
        );
        const pkg = join(root, 'node_modules/fake-primitives');
        mkdirSync(pkg, { recursive: true });
        writeFileSync(join(pkg, 'package.json'), '{"name":"fake-primitives","types":"index.d.ts"}');
        writeFileSync(
            join(pkg, 'index.d.ts'),
            'export interface PrimitiveProps { asChild?: boolean; as?: string }\nexport interface PluggedProps extends PrimitiveProps { open?: boolean }\n',
        );
        const plugged = propCensus(root)['plugged'];
        assert.equal(plugged.status, 'read');
        assert.deepEqual(plugged.declared, [
            'Plugged.as',
            'Plugged.asChild',
            'Plugged.class',
            'Plugged.open',
        ]);
        // `as-child` on the page is the camel-cased `asChild`.
        assert.deepEqual(plugged.exercised, ['Plugged.asChild']);
    });
});

describe('propCensus, over the real tree', () => {
    const census = propCensus(repoRoot);
    const facts = JSON.parse(
        readFileSync(join(repoRoot, 'apps/playground/src/facts.generated.json'), 'utf8'),
    );

    it('reports exactly the families facts.generated.json holds, so the two agree what one is', () => {
        assert.deepEqual(Object.keys(census).sort(), Object.keys(facts).sort());
    });

    // Pinned by name, as component-test-check.mjs pins its exceptions: a new defineProps shape
    // that moves a family into `unknown` silently drops it from every total, so it must be a
    // visible edit to this list rather than a quiet change in the figures.
    const UNKNOWN_FAMILIES = [];

    it('has exactly the pinned set of unknown families, so one moving there is a visible edit', () => {
        const unknown = Object.keys(census)
            .filter((name) => census[name].status === 'unknown')
            .sort();
        assert.deepEqual(unknown, UNKNOWN_FAMILIES);
    });

    it('accounts for every family: read, no page, or unknown, and nothing else', () => {
        for (const [name, entry] of Object.entries(census)) {
            assert.ok(['read', 'no-page', 'unknown'].includes(entry.status), name);
            if (entry.status === 'unknown') {
                assert.ok(entry.unknown.length > 0, `${name} says why`);
                assert.equal(entry.unexercised, null, `${name} is not counted as complete`);
            } else {
                assert.equal(
                    entry.exercised.length + entry.unexercised.length,
                    entry.declared.length,
                    `${name}: every declared prop is exercised or not, once`,
                );
            }
        }
    });

    it('reads the props a family forwards from reka-ui, not only the ones it types itself', () => {
        // SelectItem declares `class` itself and takes `value` from reka-ui's SelectItemProps.
        const declared = census['select'].declared ?? [];
        assert.ok(declared.includes('SelectItem.value'), 'SelectItem.value is imported');
        assert.ok(declared.includes('SelectItem.class'), 'SelectItem.class is its own');
    });

    // What this can and cannot catch: drawn and undrawn are a partition of steps by construction.
    // It catches ALL enumerations disappearing (`all.length > 0`) and a step list that stops
    // matching the partition. It cannot catch ONE enumeration dropping out, and it cannot catch a
    // wrong split; those are pinned only by the fixture tree above.
    it('reports, for every enumeration, steps that are drawn or not drawn and nothing else', () => {
        const all = Object.values(census).flatMap((e) => Object.values(e.enumerations));
        assert.ok(all.length > 0, 'the tree has enumerations');
        for (const e of all) {
            assert.deepEqual([...e.drawn, ...e.undrawn].sort(), [...e.steps].sort());
            assert.ok(e.steps.length >= 2);
        }
    });

    it('splits what a family declares into its own and what it inherits', () => {
        const select = census['select'];
        assert.ok(select.inherited.includes('SelectItem.value'));
        assert.equal(select.inherited.includes('SelectItem.class'), false);
    });
});

describe('propCensus, a generic component', () => {
    it('reads the props of a component that declares a type parameter on its script tag', () => {
        const root = family('table-like', 'TableLike', '', '<TableLike :rows="all" dense />');
        writeFileSync(
            join(root, UI, 'components/table-like/TableLike.vue'),
            '<script setup lang="ts" generic="T extends { id: string }, K = keyof T">\ndefineProps<{ rows: T[]; dense?: boolean; keys?: K[] }>();\n</script>\n<template><i /></template>\n',
        );
        const entry = propCensus(root)['table-like'];
        assert.equal(entry.status, 'read');
        assert.deepEqual(entry.declared, ['TableLike.dense', 'TableLike.keys', 'TableLike.rows']);
        assert.deepEqual(entry.exercised, ['TableLike.dense', 'TableLike.rows']);
    });
});

describe('propCensus, a generic constraint that contains a >', () => {
    it('reads a type parameter whose constraint closes with an angle bracket', () => {
        const root = family('table-like', 'TableLike', '', '<TableLike :rows="all" dense />');
        writeFileSync(
            join(root, UI, 'components/table-like/TableLike.vue'),
            '<script setup lang="ts" generic="T extends Record<string, unknown>">\ndefineProps<{ rows: T[]; dense?: boolean }>();\n</script>\n<template><i /></template>\n',
        );
        const entry = propCensus(root)['table-like'];
        assert.equal(entry.status, 'read');
        assert.deepEqual(entry.declared, ['TableLike.dense', 'TableLike.rows']);
    });
});

describe('propCensus, what the output must not overstate', () => {
    it('counts a static attribute on a numeric prop as the number, so the default is not a gap', () => {
        // <Badge limit="10"> over `limit: 10` is the default, not a non-default string.
        assert.ok(propCensus(fixtureRoot)['badge'].unexercised.includes('Badge.limit'));
    });

    it('does not credit a native element to a component of the same name', () => {
        const root = family(
            'label',
            'Label',
            'defineProps<{ for?: string }>();',
            '<label for="x" />',
        );
        assert.deepEqual(propCensus(root)['label'].exercised, []);
        const drawn = family(
            'label',
            'Label',
            'defineProps<{ for?: string }>();',
            '<Label for="x" />',
        );
        assert.deepEqual(propCensus(drawn)['label'].exercised, ['Label.for']);
    });

    it('marks a literal set against a default it cannot read, rather than calling it proven', () => {
        const root = family(
            'tinted',
            'Tinted',
            "const FALLBACK = 'a';\nwithDefaults(defineProps<{ tone?: string }>(), { tone: FALLBACK });",
            '<Tinted tone="b" />',
        );
        const entry = propCensus(root)['tinted'];
        assert.deepEqual(entry.exercised, ['Tinted.tone']);
        assert.equal(entry.evidence['Tinted.tone'].opaqueDefault, true);
        assert.equal(entry.evidence['Tinted.tone'].dynamic, false);
        assert.equal(propCensus(fixtureRoot)['badge'].evidence['Badge.tone'].opaqueDefault, false);
    });

    it('counts the occurrences it could not attribute, per family and in the totals', () => {
        const root = variant({
            [`${VIEWS}/ChipView.vue`]:
                '<script setup lang="ts">\nimport { Chip as C } from \'@noix-dev/brix-vue\';\n</script>\n<template><FamilyPage family="chip"><Chip v-bind="props" /><component :is="which" /></FamilyPage></template>\n',
        });
        const census = propCensus(root);
        assert.deepEqual(census['chip'].unattributed, {
            spreads: 1,
            dynamicIs: 1,
            aliasedImports: 1,
        });
        assert.match(
            summarise(census).join('\n'),
            /1 v-bind spreads.*1 <component :is>.*1 aliased/,
        );
    });

    it('lists a view whose family it could not read, instead of dropping it into the others', () => {
        const root = variant({
            [`${VIEWS}/MysteryView.vue`]:
                '<template><FamilyPage :family="which"><Chip label="x" /></FamilyPage></template>\n',
        });
        assert.deepEqual(propCensus(root).walked.unreadableViews, [`${VIEWS}/MysteryView.vue`]);
        assert.match(summarise(propCensus(root)).join('\n'), /could not recover[^\n]*MysteryView/);
    });

    it('reports two families exporting one component name, instead of throwing', () => {
        const root = family('chip-twin', 'Chip', 'defineProps<{ a?: string }>();', '<Chip />');
        const census = propCensus(root);
        assert.equal(census['chip'].status, 'unknown');
        assert.equal(census['chip-twin'].status, 'unknown');
        assert.match(census['chip'].unknown.join('\n'), /both chip and chip-twin/);
    });

    it('lists the files it walked in its default output, not only under --detail', () => {
        const text = summarise(propCensus(fixtureRoot)).join('\n');
        assert.match(text, /page: apps\/playground\/src\/views\/ChipView\.vue/);
        assert.match(text, /internal : packages\/vue\/src\/components\/chip\/ChipInternal\.vue/);
    });

    it('states the unit and the inherited population in the output', () => {
        const text = summarise(propCensus(fixtureRoot)).join('\n');
        assert.match(text, /component-prop pair/);
        assert.match(text, /own \d+, inherited \d+/);
    });
});

describe('propCensus, what the printed prose claims', () => {
    const text = summarise(propCensus(fixtureRoot)).join('\n');

    it('says the aliased-import zero covers one spelling, and names the limit it cannot see', () => {
        assert.match(text, /covers ONE spelling[^\n]*\n[^\n]*import \* as[^\n]*not evidence/);
        assert.match(text, /not seen\s+a member type from a node_modules \.d\.ts/);
    });

    it('points each caveat the right way, and does not call the figure a ceiling', () => {
        assert.match(text, /unexercised is OVERcounted/);
        assert.match(text, /Too LOW by unattributed/);
        assert.doesNotMatch(text, /upper bound/i);
    });

    it('says "checked" for a literal against a default it read, never "proven"', () => {
        assert.match(text, /checked \d+/);
        assert.doesNotMatch(text, /proven/i);
    });

    it('quotes no figure from the spec it replaces', () => {
        assert.doesNotMatch(text, /\b330\b|\b46 families/);
    });

    it('states the coercion choice and what inherited means', () => {
        assert.match(text, /step="5" is 5/);
        assert.match(text, /not known to be library props/);
    });

    it('flags a literal set on an inherited prop whose real default it does not read', () => {
        const census = propCensus(fixtureRoot);
        assert.equal(census['slider'].evidence['Slider.min'].unverifiedDefault, true);
        assert.equal(census['badge'].evidence['Badge.tone'].unverifiedDefault, false);
        assert.match(text, /unverified default [1-9]/);
    });
});

describe('propCensus, coercion and attribution edges', () => {
    const exercisedOf = (script, page, name = 'edge') =>
        propCensus(family(name, 'Edge', script, page))[name].exercised;

    it('reads a number | string-literal prop set to numeric text as the number', () => {
        const script = "withDefaults(defineProps<{ step?: number | 'auto' }>(), { step: 5 });";
        assert.deepEqual(exercisedOf(script, '<Edge step="5" />'), []);
        assert.deepEqual(exercisedOf(script, '<Edge step="auto" />'), ['Edge.step']);
    });

    it('reads exponent and leading-dot numerals as numbers too', () => {
        const script = 'withDefaults(defineProps<{ gain?: number }>(), { gain: 1000 });';
        assert.deepEqual(exercisedOf(script, '<Edge gain="1e3" />'), []);
        assert.deepEqual(exercisedOf(script, '<Edge gain=".5" />'), ['Edge.gain']);
    });

    it('reads an empty or self-named attribute on a boolean as true, as Vue casts it', () => {
        const script = 'withDefaults(defineProps<{ open?: boolean }>(), { open: true });';
        assert.deepEqual(exercisedOf(script, '<Edge open="" />'), []);
        assert.deepEqual(exercisedOf(script, '<Edge open="open" />'), []);
        assert.deepEqual(exercisedOf(script, '<Edge :open="false" />'), ['Edge.open']);
    });

    it('reads only decimal numerals as numbers, as stated: hex and binary stay text', () => {
        const script = 'withDefaults(defineProps<{ n?: number }>(), { n: 16 });';
        assert.deepEqual(exercisedOf(script, '<Edge n="0x10" />'), ['Edge.n']);
        assert.deepEqual(exercisedOf(script, '<Edge n="16" />'), []);
    });

    it('charges a spread to the family whose component it is on, not to the page family', () => {
        const root = variant({
            [`${VIEWS}/ChipView.vue`]:
                '<template><FamilyPage family="chip"><Badge v-bind="x" /><Chip v-bind="y" /></FamilyPage></template>\n',
        });
        const census = propCensus(root);
        // Chip's page also spreads onto a Badge: that cannot make Chip's census too low, so it is
        // charged to nobody here.
        assert.equal(census['chip'].unattributed.spreads, 1);
        assert.equal(census['badge'].unattributed.spreads, 0);
        const own = propCensus(
            variant({
                [`${VIEWS}/BadgeView.vue`]:
                    '<template><FamilyPage family="badge"><Badge v-bind="x" /></FamilyPage></template>\n',
            }),
        );
        assert.equal(own['badge'].unattributed.spreads, 1);
    });
});
