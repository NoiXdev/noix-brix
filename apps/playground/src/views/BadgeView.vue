<script setup lang="ts">
import type { StateTone, Tone } from '@noix-dev/brix-vue';
import {
    Badge,
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    FormField,
    Input,
} from '@noix-dev/brix-vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { jobCategories } from '../fixtures/jobCategories';
import { repairJobs, spareParts, stageLabels, stageTones } from '../fixtures/workshop';

const tones: Tone[] = ['neutral', 'gray', 'blue', 'teal', 'orange', 'purple', 'green', 'red'];

const stages = Object.keys(stageLabels) as (keyof typeof stageLabels)[];

/** The shelf, as a consuming application would tone it: empty, low, or stocked. */
function shelfTone(inStock: number, reorderAt: number): Tone {
    if (inStock === 0) return 'red';

    return inStock <= reorderAt ? 'orange' : 'green';
}

function shelfLabel(inStock: number, reorderAt: number): string {
    if (inStock === 0) return 'Out of stock';

    return inStock <= reorderAt ? `Low · ${inStock}` : `${inStock} on the shelf`;
}

/** The job stages as states: the tone says what the stage is, the label says which stage it is. */
const stateStages: { label: string; tone: StateTone }[] = [
    { label: 'Draft', tone: 'neutral' },
    { label: 'In workshop', tone: 'info' },
    { label: 'Ready', tone: 'success' },
    { label: 'Waiting for part', tone: 'warning' },
    { label: 'Overdue', tone: 'danger' },
];

/**
 * A consumer's own pair. The two names are defined on the wrapper below from roles that exist
 * in every theme, so the instrument reads the pair the page really draws.
 */
const maintenanceVars = {
    '--maintenance': 'var(--primary)',
    '--maintenance-on-wash': 'var(--primary-on-wash)',
};

const DOT = 'M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10';

/** The five grounds a colour tone is derived for, each drawn as its own strip. */
const colourGrounds = [
    { key: 'page', label: 'On the page', class: 'p-1' },
    { key: 'card', label: 'On a card', class: 'bg-card text-card-foreground rounded-lg p-3' },
    {
        key: 'popover',
        label: 'In a popover',
        class: 'bg-popover text-popover-foreground ring-foreground/10 rounded-md p-3 ring-1',
    },
    { key: 'muted', label: 'On a chosen table row', class: 'bg-muted rounded-md p-3' },
    {
        key: 'sidebar',
        label: 'In the navigation column',
        class: 'bg-sidebar text-sidebar-foreground rounded-md p-3',
    },
];
</script>

<template>
    <FamilyPage
        family="badge"
        crumb="Display · Badge"
        title="Badge"
        lead="Five semantic tones on the state roles, and eight hue tones for categories. The hue tones: eight, each a wash of its own hue with ink to match, in both modes. `teal` is the
              theme's primary pair rather than a fixed hue, so it is the one tone that changes
              colour with the theme — and the one the contrast gate covers."
    >
        <template #variants>
            <DemoBlock
                title="Semantic tones"
                note="Five states on the theme's roles, in both modes: `neutral` is the opaque
                      `--muted` under `--foreground`, and the other four are each a 10% wash under
                      the role's on-wash ink. `tone` names a state, `hue` a category; when both are given,
                      `tone` wins. `info` is the primary pair, so inside an accent set it follows
                      the section's hue."
            >
                <div class="grid gap-3">
                    <div class="flex flex-wrap items-center gap-2">
                        <Badge v-for="stage in stateStages" :key="stage.label" :tone="stage.tone">
                            {{ stage.label }}
                        </Badge>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <Badge
                            v-for="stage in stateStages"
                            :key="stage.label"
                            :tone="stage.tone"
                            dot
                        >
                            {{ stage.label }}
                        </Badge>
                    </div>
                    <div class="flex flex-wrap items-center gap-2" :style="maintenanceVars">
                        <Badge :tone="{ wash: '--maintenance', ink: '--maintenance-on-wash' }" dot>
                            Maintenance
                        </Badge>
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Colour tones"
                note="The workshop's job categories, each a colour a person picked:
                      `tone: { colour }`. The wash is the colour at 10%; the ink and the dot
                      are derived from it for every ground below, in both modes, hue kept. The green
                      is outside sRGB and is drawn mapped, said once in development."
            >
                <div class="grid gap-3" data-testid="badge-colour-tones">
                    <div
                        v-for="ground in colourGrounds"
                        :key="ground.key"
                        :class="ground.class"
                        :data-ground="ground.key"
                    >
                        <span class="mb-1.5 block text-xs font-semibold">
                            {{ ground.label }}
                        </span>
                        <div class="flex flex-wrap items-center gap-2">
                            <Badge
                                v-for="category in jobCategories"
                                :key="category.name"
                                :tone="{ colour: category.colour }"
                                dot
                            >
                                {{ category.name }}
                            </Badge>
                        </div>
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Every tone"
                note="On the page background: the surface the tones are most often read against."
            >
                <div class="flex flex-wrap items-center gap-2">
                    <Badge v-for="tone in tones" :key="tone" :hue="tone">{{ tone }}</Badge>
                </div>
            </DemoBlock>

            <DemoBlock
                title="With a glyph, and with a number"
                note="The badge is a flex row with a gap, so a dot or a count sits beside the text
                      without any extra class."
            >
                <div class="flex flex-wrap items-center gap-2">
                    <Badge v-for="tone in tones" :key="tone" :hue="tone">
                        <svg
                            class="size-2.5"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            aria-hidden="true"
                        >
                            <path :d="DOT" />
                        </svg>
                        {{ tone }}
                    </Badge>
                    <Badge hue="teal">Jobs <span class="opacity-70">12</span></Badge>
                    <Badge hue="neutral">A rather long badge label that does not wrap</Badge>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="The semantic tones, on a card"
                note="A card is a different ground from the page in dark mode; every pairing here is
                      a gated pair over the page, a card and a popover."
            >
                <Card class="max-w-xl">
                    <CardHeader>
                        <CardTitle>The semantic tones, on a card</CardTitle>
                    </CardHeader>
                    <CardContent class="flex flex-wrap items-center gap-2">
                        <Badge
                            v-for="stage in stateStages"
                            :key="stage.label"
                            :tone="stage.tone"
                            dot
                        >
                            {{ stage.label }}
                        </Badge>
                    </CardContent>
                </Card>
            </DemoBlock>
            <p class="text-muted-foreground max-w-3xl text-sm">
                A badge has no hover, focus or disabled state of its own. What can change is the
                surface under it, and that is what is checked here.
            </p>
            <DemoBlock
                title="The same eight, on a card"
                note="The washes are translucent in dark mode, so the surface underneath shows
                      through and both have to be checked."
            >
                <Card class="max-w-xl">
                    <CardHeader>
                        <CardTitle>The same eight, on a card</CardTitle>
                    </CardHeader>
                    <CardContent class="flex flex-wrap items-center gap-2">
                        <Badge v-for="tone in tones" :key="tone" :hue="tone">{{ tone }}</Badge>
                    </CardContent>
                </Card>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a label, a checkbox and a pair of buttons"
                note="A badge in a form is read-only state: here the stage of the job sits under
                      the field it describes."
            >
                <div class="grid max-w-md gap-3">
                    <FormField label="Job">
                        <template #default="{ id, describedBy }">
                            <Input :id="id" model-value="W-1054" :aria-describedby="describedBy" />
                        </template>
                        <template #note>
                            <span><Badge hue="teal">In the workshop</Badge></span>
                        </template>
                    </FormField>
                    <label class="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked />
                        Tell the customer when it is done
                    </label>
                    <div class="flex items-center gap-2">
                        <Button>Save</Button>
                        <Button variant="outline">Cancel</Button>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock
                title="As a status, on real rows"
                note="What the tones are actually for: the stage of a job, and the state of a shelf. The
                      tone is design, the stage is data — the mapping lives in the application."
            >
                <div class="grid gap-4 lg:grid-cols-2">
                    <div class="grid gap-2">
                        <span class="text-muted-foreground text-xs font-semibold">Job stages</span>
                        <div class="flex flex-wrap gap-2">
                            <Badge v-for="stage in stages" :key="stage" :hue="stageTones[stage]">
                                {{ stageLabels[stage] }}
                            </Badge>
                        </div>
                        <ul class="divide-border divide-y text-sm">
                            <li
                                v-for="job in repairJobs.slice(0, 6)"
                                :key="job.id"
                                class="flex items-center justify-between gap-3 py-1.5"
                            >
                                <span class="truncate">{{ job.id }} · {{ job.service }}</span>
                                <Badge :hue="stageTones[job.stage]">{{
                                    stageLabels[job.stage]
                                }}</Badge>
                            </li>
                        </ul>
                    </div>
                    <div class="grid gap-2">
                        <span class="text-muted-foreground text-xs font-semibold">Shelf state</span>
                        <ul class="divide-border divide-y text-sm">
                            <li
                                v-for="part in spareParts.slice(0, 9)"
                                :key="part.sku"
                                class="flex items-center justify-between gap-3 py-1.5"
                            >
                                <span class="truncate">{{ part.name }}</span>
                                <Badge :hue="shelfTone(part.inStock, part.reorderAt)">
                                    {{ shelfLabel(part.inStock, part.reorderAt) }}
                                </Badge>
                            </li>
                        </ul>
                    </div>
                </div>
            </DemoBlock>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;Badge tone="info"&gt;In the workshop&lt;/Badge&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
