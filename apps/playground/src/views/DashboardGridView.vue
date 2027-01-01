<script setup lang="ts">
import { firstFreePlace, normaliseLayout, type DashboardItem } from '@noix-dev/brix-core';
import {
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    DashboardGrid,
    Sparkline,
    StatTile,
    SwitchField,
} from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { need, until } from '../lib/mediaDrive';

type Widget = DashboardItem & { kind: 'tile' | 'trend' | 'due'; value?: string };

/** The workshop overview of the approved page: four tiles, a trend and the jobs due today. */
const OVERVIEW: Widget[] = [
    { id: 'bench', label: 'On the bench', kind: 'tile', value: '12', x: 0, y: 0, w: 3, h: 2 },
    { id: 'ready', label: 'Ready for pick-up', kind: 'tile', value: '5', x: 3, y: 0, w: 3, h: 2 },
    {
        id: 'parts',
        label: 'Parts below reorder level',
        kind: 'tile',
        value: '3',
        x: 6,
        y: 0,
        w: 3,
        h: 2,
    },
    {
        id: 'turnaround',
        label: 'Average turnaround',
        kind: 'tile',
        value: '2.4 days',
        x: 9,
        y: 0,
        w: 3,
        h: 2,
    },
    {
        id: 'trend',
        label: 'Jobs in, last 8 weeks',
        kind: 'trend',
        x: 0,
        y: 2,
        w: 8,
        h: 4,
        minW: 4,
        minH: 3,
    },
    { id: 'due', label: 'Due today', kind: 'due', x: 8, y: 2, w: 4, h: 4, minW: 3, minH: 3 },
];

/** What "Add a widget" offers once the overview's own widgets are all on it. */
const SPARE: Widget[] = [
    { id: 'waiting', label: 'Waiting for parts', kind: 'tile', value: '7', x: 0, y: 0, w: 3, h: 2 },
    { id: 'collected', label: 'Collected today', kind: 'tile', value: '4', x: 0, y: 0, w: 3, h: 2 },
];

const JOBS_IN = [18, 22, 19, 25, 21, 27, 24, 29];
const DUE = [
    '#1042 · Mara Linden · brake service',
    '#1043 · Tomás Oyelaran · motor check',
    '#1044 · Pavel Idris · bar tape',
    '#1048 · Jonas Brandt · new chain',
];

/** 24×24 stroke glyphs, as the `d` of each path. */
const PLUS = ['M12 5v14', 'M5 12h14'];
const CLOSE = ['M18 6 6 18', 'm6 6 12 12'];
const PEN = ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z'];

/** Three widgets above one another; without the first, the two below it leave a gap. */
const STACKED: Widget[] = [
    { ...OVERVIEW[2]!, x: 0, y: 0, w: 6, h: 2 },
    { ...OVERVIEW[4]!, value: '29', x: 0, y: 2, w: 6, h: 3 },
    { ...OVERVIEW[5]!, value: '2', x: 6, y: 0, w: 6, h: 3 },
    { ...OVERVIEW[3]!, x: 6, y: 5, w: 6, h: 2 },
];

/** Four tiles, each one row high, in a grid of 80px rows. */
const LOW: Widget[] = OVERVIEW.slice(0, 4).map((widget, index) => ({
    ...widget,
    x: index * 3,
    y: 0,
    w: 3,
    h: 1,
    minH: 1,
}));

const copy = (widgets: Widget[]) => widgets.map((widget) => ({ ...widget }));

const editing = ref(false);
const layout = ref<Widget[]>(copy(OVERVIEW));
const said = ref('');

function add(): void {
    const next = [...OVERVIEW, ...SPARE].find(
        (widget) => !layout.value.some((placed) => placed.id === widget.id),
    );
    if (next === undefined) {
        said.value = 'Every widget is on the overview.';
        return;
    }
    const at = firstFreePlace(layout.value, { w: next.w, h: next.h }, 12);
    layout.value = [...layout.value, { ...next, ...at }];
    said.value = `${next.label} added.`;
}

function remove(widget: Widget): void {
    layout.value = layout.value.filter((placed) => placed.id !== widget.id);
    said.value = `${widget.label} removed.`;
}

function settings(widget: Widget): void {
    said.value = `${widget.label} has no settings in this demo.`;
}

function clear(): void {
    layout.value = [];
    said.value = 'The overview is empty.';
}

function reset(): void {
    layout.value = copy(OVERVIEW);
    said.value = '';
}

const stacked = ref<Widget[]>(copy(STACKED));
const closeGaps = ref(true);
const low = ref<Widget[]>(copy(LOW));
const stripOver = ref(true);
const compact = computed(() => (closeGaps.value ? 'vertical' : undefined));

/** Removes the parts tile, or puts it in the first free place of the layout as it is drawn. */
function toggleParts(): void {
    const [parts] = STACKED;
    if (stacked.value.some((widget) => widget.id === parts!.id)) {
        stacked.value = stacked.value.filter((widget) => widget.id !== parts!.id);
        return;
    }
    const drawn = normaliseLayout(stacked.value, 12, compact.value);
    stacked.value = [...drawn, { ...parts!, ...firstFreePlace(drawn, parts!, 12) }];
}

const narrow = ref<Widget[]>(copy(OVERVIEW.slice(0, 4)));
const empty = ref<Widget[]>([]);
const arrangeable = ref(true);
const formLayout = ref<Widget[]>(
    copy(OVERVIEW.slice(0, 3)).map((widget, at) => ({
        ...widget,
        x: at * 4,
        w: 4,
    })),
);

const strips = (): number =>
    need('dg-overview').querySelectorAll('[data-slot="dashboard-grid-strip"]').length;

/**
 * Edit mode at rest: the guides, the strips and the handles, which the plain view does not draw.
 * A carry by the keys is not declared: it needs a focused document, which a browser pane does not
 * have, and a pointer drag ends at its release; both draw on the grounds edit mode at rest draws,
 * with the carried widget's `--primary` ring, an entry against a card.
 */
const openStates: OpenState[] = [
    {
        name: 'edit mode at rest: guides, strips and handles',
        open: async () => {
            if (strips() > 0) throw new Error('edit mode was already on: a state was left open');
            editing.value = true;
            if (!(await until(() => strips() > 0))) {
                throw new Error('the Arrange switch did not draw the strips');
            }
        },
        close: async () => {
            editing.value = false;
            await until(() => strips() === 0);
        },
    },
];
</script>

<template>
    <FamilyPage
        family="dashboard-grid"
        crumb="Data · Dashboard grid"
        title="Dashboard grid"
        :open-states="openStates"
        lead="Widgets placed on a column grid with a fixed row height. The plain view draws nothing
              of its own. Edit mode draws a guide per column and a strip above each widget with a
              move handle and the caller's controls, and a resize handle in its corner. Space picks a
              widget up, the arrow keys move it or change its size, what is in the way is pushed
              down, and Space drops it. A pointer drags either handle the same way."
    >
        <template #variants>
            <DemoBlock
                title="The workshop overview"
                note="Four stat tiles, a trend and the jobs due today, on 12 columns of 56px rows.
                      Arrange turns edit mode on: each widget takes a 32px strip on `--popover` with
                      the grip, a settings and a remove button, and a resize handle in its corner; the
                      guides are the board tray's 40% `--muted` wash."
            >
                <div class="grid gap-3">
                    <div class="flex flex-wrap items-center gap-3">
                        <SwitchField v-model="editing" label="Arrange" />
                        <Button variant="outline" size="sm" @click="add">
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                aria-hidden="true"
                            >
                                <path v-for="d in PLUS" :key="d" :d="d" />
                            </svg>
                            Add a widget
                        </Button>
                        <Button variant="ghost" size="sm" @click="clear">Clear</Button>
                        <Button variant="ghost" size="sm" @click="reset">Reset</Button>
                        <span
                            data-testid="dg-said"
                            class="text-muted-foreground text-sm"
                            role="status"
                            >{{ said }}</span
                        >
                    </div>
                    <div data-testid="dg-overview">
                        <DashboardGrid
                            v-model="layout"
                            :editing="editing"
                            label="Workshop overview"
                        >
                            <template #item="{ item }">
                                <StatTile
                                    v-if="item.kind === 'tile'"
                                    :label="item.label"
                                    :value="item.value ?? null"
                                />
                                <Card v-else class="h-full">
                                    <CardHeader>
                                        <CardTitle>{{ item.label }}</CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <Sparkline
                                            v-if="item.kind === 'trend'"
                                            label="Jobs in per week, last 8 weeks"
                                            :values="JOBS_IN"
                                        />
                                        <ul v-else class="grid gap-1.5 text-sm">
                                            <li v-for="job in DUE" :key="job">{{ job }}</li>
                                        </ul>
                                    </CardContent>
                                </Card>
                            </template>
                            <template #chrome="{ item }">
                                <Button
                                    variant="ghost"
                                    size="icon-xs"
                                    :aria-label="`Settings for ${item.label}`"
                                    @click="settings(item)"
                                >
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="2"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        aria-hidden="true"
                                    >
                                        <path v-for="d in PEN" :key="d" :d="d" />
                                    </svg>
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon-xs"
                                    :aria-label="`Remove ${item.label}`"
                                    @click="remove(item)"
                                >
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="2"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        aria-hidden="true"
                                    >
                                        <path v-for="d in CLOSE" :key="d" :d="d" />
                                    </svg>
                                </Button>
                            </template>
                            <template #empty>
                                <div class="grid justify-items-center gap-2">
                                    <span>Nothing on the overview yet.</span>
                                    <Button variant="outline" size="sm" @click="add">
                                        Add a widget
                                    </Button>
                                </div>
                            </template>
                        </DashboardGrid>
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="No gaps"
                note="With `compact` set to `vertical` every widget rises until it touches the top or a widget above it: the caller's layout here has a gap on the right, and removing the parts tile leaves one on the left. With the switch off both stay. A carry goes to the row the widget ends in."
            >
                <div class="grid gap-3" data-testid="dg-compact">
                    <div class="flex flex-wrap items-center gap-3">
                        <SwitchField v-model="closeGaps" label="Close the gaps" />
                        <Button variant="outline" size="sm" @click="toggleParts">
                            {{
                                stacked.some((widget) => widget.id === 'parts')
                                    ? 'Remove the parts tile'
                                    : 'Put the parts tile back'
                            }}
                        </Button>
                    </div>
                    <DashboardGrid
                        v-model="stacked"
                        editing
                        :compact="compact"
                        label="An overview without gaps"
                    >
                        <template #item="{ item }">
                            <StatTile :label="item.label" :value="item.value ?? null" />
                        </template>
                    </DashboardGrid>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Tiles one row high"
                note="`strip` set to `over` lays the edit strip over the first 32px of a widget, where a tile prints its label, and the strip prints that label instead: a tile one row of 80px high keeps its number whole. Switched off, the strip takes its 36px from the tile."
            >
                <div class="grid gap-3" data-testid="dg-low">
                    <div class="flex flex-wrap items-center gap-3">
                        <SwitchField v-model="stripOver" label="The strip over the tile" />
                        <Button variant="ghost" size="sm" @click="low = copy(LOW)">Reset</Button>
                    </div>
                    <DashboardGrid
                        v-model="low"
                        editing
                        :strip="stripOver ? 'over' : 'above'"
                        :row-height="80"
                        label="An overview of low tiles"
                    >
                        <template #item="{ item }">
                            <StatTile :label="item.label" :value="item.value ?? null" />
                        </template>
                        <template #chrome="{ item }">
                            <Button
                                variant="ghost"
                                size="icon-xs"
                                :aria-label="`Settings for ${item.label}`"
                                @click="settings(item)"
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                >
                                    <path v-for="d in PEN" :key="d" :d="d" />
                                </svg>
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon-xs"
                                :aria-label="`Remove ${item.label}`"
                                @click="low = low.filter((widget) => widget.id !== item.id)"
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="2"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                >
                                    <path v-for="d in CLOSE" :key="d" :d="d" />
                                </svg>
                            </Button>
                        </template>
                    </DashboardGrid>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Moving and resizing"
                note="Tab to a widget's grip above, after Arrange, and press Space: the widget takes a
                      2px `--primary` ring, a hint bar names the keys, and each step is said with the
                      widgets it pushed down. On the corner handle the arrows change the size, with a
                      readout, and stop at the widget's limits. Or drag a grip: the widget stays as a
                      ghost at 40%, a copy follows the pointer and a dashed slot marks its cell."
            >
                <p class="text-muted-foreground text-sm">
                    The overview above is the live example; its announcements are read in a polite
                    live region inside the grid. The control size picker in the top bar makes the
                    handles 44px for touch.
                </p>
            </DemoBlock>

            <DemoBlock
                title="Empty"
                note="With no widgets the grid says so inside its box; in edit mode the box is dashed,
                      and the `empty` slot can offer a way to add one."
            >
                <DashboardGrid v-model="empty" editing label="An empty overview">
                    <template #empty>Nothing on this overview yet.</template>
                </DashboardGrid>
            </DemoBlock>

            <DemoBlock
                title="A narrow frame"
                note="Below `collapseBelow` (md) of its own width the grid is one column in reading
                      order, each widget its own height, and edit mode says that arranging needs a
                      wider screen instead of drawing the handles."
            >
                <div data-testid="dg-narrow" class="max-w-[390px]">
                    <DashboardGrid v-model="narrow" editing label="The overview on a phone">
                        <template #item="{ item }">
                            <StatTile :label="item.label" :value="item.value ?? null" />
                        </template>
                    </DashboardGrid>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a setting"
                note="A dashboard grid is not a form control; a setting beside it decides whether its
                      widgets can be arranged."
            >
                <div class="grid gap-3">
                    <SwitchField v-model="arrangeable" label="Widgets can be arranged" />
                    <DashboardGrid
                        v-model="formLayout"
                        :editing="arrangeable"
                        label="A smaller overview"
                    >
                        <template #item="{ item }">
                            <StatTile :label="item.label" :value="item.value ?? null" />
                        </template>
                    </DashboardGrid>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;DashboardGrid v-model="layout" :editing="editing" label="Workshop overview"&gt;
    &lt;template #item="{ item }"&gt;&lt;StatTile :label="item.label" :value="item.value" /&gt;&lt;/template&gt;
&lt;/DashboardGrid&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
