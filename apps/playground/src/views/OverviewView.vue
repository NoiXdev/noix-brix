<script setup lang="ts">
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@noix-dev/brix-vue';
import AccentTryout from '../components/AccentTryout.vue';
import DemoBlock from '../components/DemoBlock.vue';
import DemoPage from '../components/DemoPage.vue';
import { devView } from '../lib/devView';

/**
 * The whole token contract on one page, drawn from the live custom properties rather than
 * from a copy of any palette: every tile is `var(--<role>)`, so this page is a reading of
 * whatever theme and mode are applied. It is the quickest way to see that a theme binds
 * every role, in both modes — a role a theme forgot comes out as a tile with no colour.
 */

/** A surface and the ink the contract pairs it with, shown as one tile with text on it. */
const inkPairs = [
    { surface: 'background', ink: 'foreground' },
    { surface: 'card', ink: 'card-foreground' },
    { surface: 'popover', ink: 'popover-foreground' },
    { surface: 'muted', ink: 'muted-foreground' },
    { surface: 'secondary', ink: 'secondary-foreground' },
    { surface: 'accent', ink: 'accent-foreground' },
    { surface: 'primary', ink: 'primary-foreground' },
    { surface: 'sidebar', ink: 'sidebar-foreground' },
    { surface: 'sidebar-primary', ink: 'sidebar-primary-foreground' },
    { surface: 'sidebar-accent', ink: 'sidebar-accent-foreground' },
];

const brandRamp = [
    'brand',
    'brand-light',
    'brand-dark',
    'brand-deep',
    'brand-alt',
    'brand-alt-light',
    'brand-alt-dark',
    'brand-ink',
];

const stateRoles = [
    'ring',
    'destructive',
    'border',
    'input',
    'accent-base',
    'accent-tint',
    'sidebar-border',
    'sidebar-ring',
];

const progressRoles = ['progress-high', 'progress-mid', 'progress-low'];

const chartRoles = ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5'];

/**
 * The optional roles, each with the role it falls back to (`optionalRoles` in `contract.json`).
 * A tile names both, so a theme that binds none of them shows its primary family here, and the
 * page's own ground for the solid destructive fill's ink, and its primary for the sequential scale.
 */
const optionalRoles = [
    { role: 'info', fallback: 'primary' },
    { role: 'info-foreground', fallback: 'primary-foreground' },
    { role: 'info-on-wash', fallback: 'primary-on-wash' },
    { role: 'destructive-foreground', fallback: 'background' },
    { role: 'sequential', fallback: 'primary' },
];

/**
 * Two notes for one block, because the pair on it is worth seeing for its own sake and the
 * gate that measures it is not. The second is behind the dev view (`lib/devView.ts`), which
 * is also why it stays in this file rather than being deleted: `numbers:check` derives both of
 * its figures from `contract.json` and requires this sentence to agree, so the sentence is a
 * checked claim and deleting it would leave two prose figures reading as guarded with nothing
 * guarding them (CLAUDE.md, house rules).
 */
const washNote =
    'A hue that is readable on the page is not automatically readable on a tint of itself. ' +
    "These two are the primary family's: the ink on the fill, and the ink on a 10% wash of it.";

const gateNote =
    '`contract.json` holds 125 text-on-ground pairs and 156 indicators, two of them text, ' +
    'and `pnpm theme:check` measures every one of them in each theme and both modes.';

const checklist = [
    'Three themes: kingfisher, graphite, noix.',
    'Two modes: light and dark — every theme defines both.',
    'Two density axes: tables and pages, three steps each.',
    'The Jobs table moves with the table axis, the Job record with the page axis.',
];
</script>

<template>
    <DemoPage
        title="Brix playground"
        lead="Every component of the design system, on one invented world: a bicycle workshop, its
              customers, the repair jobs on the bench and the parts on the shelf. Use the appearance
              picker in the header to change the theme, the colour mode and the two density axes —
              every page on this site has to stay readable in all of those combinations."
    >
        <DemoBlock
            title="What to try"
            note="The appearance picker writes to the document root and remembers each pick, so a
                  reload comes back the way you left it."
        >
            <ul class="grid gap-2 text-sm sm:grid-cols-2">
                <li v-for="item in checklist" :key="item" class="flex items-start gap-2">
                    <span class="bg-primary mt-1.5 size-1.5 shrink-0 rounded-full" />
                    <span>{{ item }}</span>
                </li>
            </ul>
        </DemoBlock>

        <DemoBlock
            title="Surfaces and ink"
            note="Each tile paints its surface role and writes its text in the ink role the contract
                  pairs with it. Unreadable text here is a theme bug, not a page bug."
        >
            <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                <div
                    v-for="pair in inkPairs"
                    :key="pair.surface"
                    class="ring-foreground/10 grid min-h-20 gap-0.5 rounded-lg p-3 ring-1"
                    :style="{
                        background: `var(--${pair.surface})`,
                        color: `var(--${pair.ink})`,
                    }"
                >
                    <span class="font-mono text-[11px] font-semibold">--{{ pair.surface }}</span>
                    <span class="font-mono text-[11px] opacity-80">--{{ pair.ink }}</span>
                </div>
            </div>
        </DemoBlock>

        <DemoBlock
            title="The brand ramp"
            note="One ramp for both modes: application code picks the rung per mode, so the rungs
                  themselves do not change when the mode does."
        >
            <div class="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
                <div v-for="role in brandRamp" :key="role" class="grid gap-1">
                    <div
                        class="ring-foreground/10 h-12 rounded-lg ring-1"
                        :style="{ background: `var(--${role})` }"
                    />
                    <span class="text-muted-foreground font-mono text-[11px]">--{{ role }}</span>
                </div>
            </div>
        </DemoBlock>

        <DemoBlock
            title="State, accents and charts"
            note="`--accent-tint` is the wash behind a table header and `--accent-base` the bar
                  beside a section; both are rebound inside a `data-brix-accent` subtree. The three
                  info roles are optional: a theme that binds none of them draws info in its primary
                  family. So is the ink on a solid destructive fill, which is the page's own
                  background in a theme that leaves it unbound, and the sequential scale's colour,
                  which is the primary there."
        >
            <div class="grid gap-4">
                <div class="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
                    <div v-for="role in stateRoles" :key="role" class="grid gap-1">
                        <div
                            class="ring-foreground/10 h-12 rounded-lg ring-1"
                            :style="{ background: `var(--${role})` }"
                        />
                        <span class="text-muted-foreground font-mono text-[11px]"
                            >--{{ role }}</span
                        >
                    </div>
                </div>
                <div class="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
                    <div v-for="role in progressRoles" :key="role" class="grid gap-1">
                        <div
                            class="ring-foreground/10 h-8 rounded-lg ring-1"
                            :style="{ background: `var(--${role})` }"
                        />
                        <span class="text-muted-foreground font-mono text-[11px]"
                            >--{{ role }}</span
                        >
                    </div>
                    <div v-for="role in chartRoles" :key="role" class="grid gap-1">
                        <div
                            class="ring-foreground/10 h-8 rounded-lg ring-1"
                            :style="{ background: `var(--${role})` }"
                        />
                        <span class="text-muted-foreground font-mono text-[11px]"
                            >--{{ role }}</span
                        >
                    </div>
                </div>
                <div class="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
                    <div v-for="entry in optionalRoles" :key="entry.role" class="grid gap-1">
                        <div
                            class="ring-foreground/10 h-8 rounded-lg ring-1"
                            :style="{
                                background: `var(--${entry.role}, var(--${entry.fallback}))`,
                            }"
                        />
                        <span class="text-muted-foreground font-mono text-[11px]"
                            >--{{ entry.role }}, else --{{ entry.fallback }}</span
                        >
                    </div>
                </div>
            </div>
        </DemoBlock>

        <DemoBlock
            title="Ink on its own wash"
            :note="devView ? `${washNote} ${gateNote}` : washNote"
        >
            <div class="flex flex-wrap items-center gap-3">
                <div
                    class="rounded-lg px-4 py-2.5 text-sm font-semibold"
                    style="background: var(--primary); color: var(--primary-foreground)"
                >
                    --primary-foreground on --primary
                </div>
                <div
                    class="rounded-lg px-4 py-2.5 text-sm font-semibold"
                    style="
                        background: color-mix(in srgb, var(--primary) 10%, var(--background));
                        color: var(--primary-on-wash);
                    "
                >
                    --primary-on-wash on a 10% wash
                </div>
                <Badge tone="teal">The same pair, as a badge</Badge>
            </div>
        </DemoBlock>

        <DemoBlock
            title="An accent from one colour"
            note="`applyAccent` from `@noix-dev/brix-tokens/accent` derives the primary family, the
                  ring, the brand rungs, the sidebar primary and the accent base and tint from the
                  colour, and applies them to the box below only. The colour itself is never moved;
                  a colour that fails is applied as given and the report says where. The report is
                  the current mode's, over the current theme's grounds."
        >
            <AccentTryout />
        </DemoBlock>

        <DemoBlock
            title="Shape and type"
            note="One radius token, four derived radii; one family for body text and one for
                  headings, which the shipped themes point at the same family."
        >
            <div class="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
                <div class="flex items-end gap-2">
                    <div
                        v-for="radius in ['sm', 'md', 'lg', 'xl']"
                        :key="radius"
                        class="bg-muted text-muted-foreground grid size-16 place-items-center font-mono text-[11px]"
                        :style="{ borderRadius: `var(--radius-${radius})` }"
                    >
                        {{ radius }}
                    </div>
                </div>
                <div class="grid gap-1">
                    <p class="font-heading text-xl font-bold">
                        Heading — the staggered bond, set in --font-heading
                    </p>
                    <p class="text-sm">
                        Body — the shelf behind the counter holds eleven part groups, and the bench
                        takes three bikes at a time. Set in --font-sans.
                    </p>
                </div>
            </div>
        </DemoBlock>

        <DemoBlock
            v-if="devView"
            title="A card, as a sanity check"
            note="If this card has no ring, no rounding and no padding, the component package's
                  `@source` declaration is not reaching Tailwind's scanner."
        >
            <Card class="max-w-md">
                <CardHeader>
                    <CardTitle>Bench load today</CardTitle>
                </CardHeader>
                <CardContent class="grid gap-2 text-sm">
                    <p>Four jobs on the stands, two waiting for a part, three ready to collect.</p>
                    <div class="flex gap-2">
                        <Button size="sm">Open the day list</Button>
                        <Button size="sm" variant="outline">Print tags</Button>
                    </div>
                </CardContent>
            </Card>
        </DemoBlock>
    </DemoPage>
</template>
