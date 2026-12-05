<script setup lang="ts">
import {
    Card,
    DataTable,
    FilterCheckMenu,
    RowActions,
    defaultVisibleKeys,
    type DataTableColumn,
    type RowAction,
    type TableSort,
} from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { stageOptions, STAGE_FOLD } from '../fixtures/stageFilter';
import {
    type JobStage,
    type RepairJob,
    customerOf,
    repairJobs,
    stageLabels,
} from '../fixtures/workshop';
import { columnMenuState, pinnedCellState, sortMenuState } from '../lib/dataDrive';
import { formatDate, formatHours, formatMoney } from '../lib/format';
import type { OpenState } from '../lib/measureContrast';

/**
 * Ten columns and twelve rows, in a container narrower than the columns, so the table really
 * scrolls sideways and the actions cell is really pinned. Six stages, so there are groups to
 * collapse. One column (`Dates`) offers a sort menu instead of a click, over two columns that
 * are off by default, which is also what puts a tag in the column menu.
 */
const columns: DataTableColumn[] = [
    { key: 'id', label: 'Tag', sortable: true, alwaysVisible: true },
    { key: 'customer', label: 'Customer', sortable: true },
    { key: 'bike', label: 'Bike' },
    { key: 'service', label: 'Service', sortable: true },
    {
        key: 'dates',
        label: 'Dates',
        sortChoices: [
            { column: 'receivedOn', label: 'Received' },
            { column: 'dueOn', label: 'Due' },
        ],
    },
    { key: 'mechanic', label: 'Mechanic', sortable: true },
    { key: 'hours', label: 'Hours', sortable: true, align: 'right' },
    { key: 'total', label: 'Total', sortable: true, align: 'right' },
    { key: 'receivedOn', label: 'Received', sortable: true, defaultVisible: false },
    { key: 'dueOn', label: 'Due', sortable: true, defaultVisible: false },
];

const visibleKeys = ref(defaultVisibleKeys(columns));
const sort = ref<TableSort>({ column: 'dueOn', direction: 'asc' });
const stages = ref<string[]>([]);
const expandedKeys = ref<(string | number)[]>(['W-1043']);
const collapsedGroups = ref<(string | number)[]>(['cancelled']);
const done = ref('nothing yet');

const stageOrder = Object.keys(stageLabels) as JobStage[];

function sortValue(job: RepairJob, column: string): string | number {
    switch (column) {
        case 'id':
            return job.id;
        case 'customer':
            return customerOf(job)?.name ?? '';
        case 'service':
            return job.service;
        case 'mechanic':
            return job.mechanic;
        case 'hours':
            return job.hours;
        case 'total':
            return job.totalCents;
        case 'receivedOn':
            return job.receivedOn;
        default:
            return job.dueOn;
    }
}

/** Sorting is the caller's. Rows stay in stage order so each group is one run. */
const rows = computed(() => {
    const picked = stages.value;
    const shown = repairJobs.filter((job) => picked.length === 0 || picked.includes(job.stage));
    const by = sort.value;
    const sign = by?.direction === 'desc' ? -1 : 1;

    return [...shown].sort((a, b) => {
        const stage = stageOrder.indexOf(a.stage) - stageOrder.indexOf(b.stage);
        if (stage !== 0 || by === null) return stage;
        const x = sortValue(a, by.column);
        const y = sortValue(b, by.column);

        return (x < y ? -1 : x > y ? 1 : 0) * sign;
    });
});

function actionsFor(job: RepairJob): RowAction[] {
    return [
        { label: 'Open job', handler: () => (done.value = `open ${job.id}`) },
        { label: 'Reassign', handler: () => (done.value = `reassign ${job.id}`) },
        { label: 'Cancel job', handler: () => (done.value = `cancel ${job.id}`), danger: true },
    ];
}

const MAIN = 'datatable-main';

/**
 * What the page hands the contrast instrument on top of the resting page. Each surface here
 * exists only after an interaction, and each carries a pairing nothing else measures; see
 * `dataDrive.ts` for what each one asserts about itself.
 */
const openStates: OpenState[] = [columnMenuState(), sortMenuState('Dates'), pinnedCellState(MAIN)];

// The form section: the parts on one job, as lines of a form.
const partColumns: DataTableColumn[] = [
    { key: 'sku', label: 'Shelf no.', alwaysVisible: true },
    { key: 'quantity', label: 'Quantity', align: 'right' },
];
const partLines = repairJobs[0]?.parts ?? [];
const partKeys = ref(defaultVisibleKeys(partColumns));
const noSort = ref<TableSort>(null);
const emptyRows = ref<RepairJob[]>([]);
const stageGroup = (job: RepairJob): string => job.stage;
</script>

<template>
    <FamilyPage
        family="data-table"
        crumb="Data · Data table"
        title="Data table"
        :open-states="openStates"
        lead="A listing built on the table parts: a toolbar with a column menu, sortable heads, rows
              that fold into groups and open a panel under themselves, and a trailing actions cell
              that stays pinned to the right edge while wide columns scroll sideways. The caller
              owns everything it shows: which columns are visible, the sort, which rows are
              expanded or folded, and the rows themselves."
    >
        <template #variants>
            <DemoBlock
                title="A listing with every part"
                note="Ten columns in a container that is narrower than they are: scroll it sideways
                      and the actions cell stays on the right, over the cells that pass under it. The
                      `Dates` head opens a menu with a choice of two sorts; the other sortable heads
                      cycle. `Received` and `Due` are off by default and show as tagged in the column
                      menu. Six stages, so six groups: the whole header row folds its group. The
                      contrast panel reads the column menu's `off` tag at 4.34 in kingfisher light,
                      below 4.5: that pairing is parked in CLAUDE.md, not unknown, and this tag is
                      its second site beside the badge's default tone."
            >
                <div :data-testid="MAIN" class="max-w-3xl">
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="visibleKeys"
                            v-model:sort="sort"
                            v-model:expanded-keys="expandedKeys"
                            v-model:collapsed-groups="collapsedGroups"
                            flush
                            :columns="columns"
                            :rows="rows"
                            :row-key="(job: RepairJob) => job.id"
                            :group-key="stageGroup"
                            class="[&_td]:whitespace-nowrap"
                        >
                            <template #toolbar="{ columnMenu }">
                                <FilterCheckMenu
                                    v-model="stages"
                                    label="Job stage"
                                    :options="stageOptions"
                                    :collapse-after="STAGE_FOLD"
                                    collapse-label="Finished jobs from here"
                                    searchable
                                />
                                <component :is="columnMenu" />
                            </template>
                            <template #group="{ groupKey, rows: inGroup }">
                                <span class="font-medium">{{
                                    stageLabels[groupKey as JobStage]
                                }}</span>
                                <span class="text-xs tabular-nums">{{ inGroup.length }}</span>
                            </template>
                            <template #cell:id="{ row }">
                                <span class="font-medium">{{ row.id }}</span>
                            </template>
                            <template #cell:customer="{ row }">{{
                                customerOf(row)?.name
                            }}</template>
                            <template #cell:bike="{ row }">{{ row.bike }}</template>
                            <template #cell:service="{ row }">{{ row.service }}</template>
                            <template #cell:dates="{ row }"
                                >{{ formatDate(row.receivedOn) }} to
                                {{ formatDate(row.dueOn) }}</template
                            >
                            <template #cell:mechanic="{ row }">{{ row.mechanic }}</template>
                            <template #cell:hours="{ row }"
                                ><span class="tabular-nums">{{
                                    formatHours(row.hours)
                                }}</span></template
                            >
                            <template #cell:total="{ row }"
                                ><span class="tabular-nums">{{
                                    formatMoney(row.totalCents)
                                }}</span></template
                            >
                            <template #cell:receivedOn="{ row }">{{
                                formatDate(row.receivedOn)
                            }}</template>
                            <template #cell:dueOn="{ row }">{{ formatDate(row.dueOn) }}</template>
                            <template #actions="{ row }">
                                <RowActions
                                    :actions="actionsFor(row)"
                                    :kebab-testid="`datatable-kebab-${row.id}`"
                                />
                            </template>
                            <template #expanded="{ row }">
                                <p class="text-muted-foreground px-4 pt-2 text-sm">
                                    {{ row.note }}
                                </p>
                            </template>
                        </DataTable>
                    </Card>
                    <p class="text-muted-foreground mt-2 text-sm">
                        Chosen: <b class="text-foreground">{{ done }}</b>
                    </p>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Loading, reloading and empty"
                note="First load has no rows to keep, so it draws the loading row. A reload keeps the
                      rows it has, dimmed, under a bar. With nothing to show the table says so in
                      the caller's words or the contract's."
            >
                <div class="grid gap-4">
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="partKeys"
                            :sort="noSort"
                            loading
                            :columns="partColumns"
                            :rows="emptyRows"
                            :row-key="(line: RepairJob) => line.id"
                        />
                    </Card>
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="partKeys"
                            :sort="noSort"
                            loading
                            :columns="partColumns"
                            :rows="repairJobs.slice(0, 2)"
                            :row-key="(job: RepairJob) => job.id"
                        >
                            <template #cell:sku="{ row }">{{ row.id }}</template>
                            <template #cell:quantity="{ row }">{{ row.hours }}</template>
                        </DataTable>
                    </Card>
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="partKeys"
                            :sort="noSort"
                            :columns="partColumns"
                            :rows="emptyRows"
                            :row-key="(line: RepairJob) => line.id"
                            empty-text="No jobs on the bench."
                        />
                    </Card>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="As the lines of a form"
                note="The parts on a job, as a small table in a form section: no actions, so nothing
                      is pinned."
            >
                <div class="max-w-xl">
                    <DataTable
                        v-model:visible-keys="partKeys"
                        :sort="noSort"
                        :columns="partColumns"
                        :rows="partLines"
                        :row-key="(line) => line.sku"
                    >
                        <template #cell:sku="{ row }">{{ row.sku }}</template>
                        <template #cell:quantity="{ row }">{{ row.quantity }}</template>
                    </DataTable>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;DataTable
  v-model:visible-keys="visibleKeys"
  v-model:sort="sort"
  flush
  :columns="columns"
  :rows="rows"
  :row-key="(job) =&gt; job.id"
&gt;
  &lt;template #cell:id="{ row }"&gt;&#123;&#123; row.id &#125;&#125;&lt;/template&gt;
  &lt;template #actions="{ row }"&gt;&lt;RowActions :actions="actionsFor(row)" /&gt;&lt;/template&gt;
&lt;/DataTable&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
