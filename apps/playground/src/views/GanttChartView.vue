<script setup lang="ts">
import type { GanttScale } from '@noix-dev/brix-core';
import {
    GanttChart,
    type GanttChartAdd,
    type GanttChartChange,
    type GanttChartLink,
    type GanttChartMove,
    type GanttColumn,
    type GanttTask,
} from '@noix-dev/brix-vue/gantt-chart';
import { Card, SegmentedChoice } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import {
    REBUILD_CLOSED,
    REBUILD_TODAY,
    applyRebuildChange,
    rebuildTasks,
} from '../fixtures/frameRebuild';

/** The planner: a change waits a moment, as a save would, and the pickup never moves past 8 January. */
const tasks = ref<GanttTask[]>(rebuildTasks.slice());
const selected = ref<string | null>(null);
const scale = ref<GanttScale>('day');
const critical = ref(false);
const baseline = ref(false);
const columns = ref<GanttColumn[]>(['start', 'duration']);
const answerLine = ref('');
const opened = ref('');
const LAST_PICKUP = '2027-01-08';

/** The job card: the scale is the card's own control, and the chart draws no head. */
const cardScale = ref<GanttScale>('week');
const cardScales = [
    { value: 'day' as GanttScale, label: 'Days' },
    { value: 'week' as GanttScale, label: 'Weeks' },
    { value: 'month' as GanttScale, label: 'Months' },
];

function plan(change: GanttChartChange): Promise<boolean | string> {
    return new Promise((resolve) => {
        setTimeout(() => {
            const pickup = change.pushed.find((each) => each.key === 'ready');
            const label = tasks.value.find((task) => task.key === change.key)?.label ?? change.key;
            if ((change.key === 'ready' ? change.start : (pickup?.start ?? '')) > LAST_PICKUP) {
                answerLine.value = `${label} was not changed: the customer collects by 8 January.`;
                resolve('the customer collects by 8 January');
                return;
            }
            tasks.value = applyRebuildChange(tasks.value, change);
            answerLine.value = `${label}: ${change.start} to ${change.end}, ${change.pushed.length} pushed.`;
            resolve(true);
        }, 400);
    });
}
function link(event: GanttChartLink): void {
    tasks.value = tasks.value.map((task) =>
        task.key === event.to
            ? {
                  ...task,
                  dependsOn: [
                      ...(task.dependsOn ?? []),
                      { key: event.from, kind: event.kind, lag: event.lag },
                  ],
              }
            : task,
    );
    answerLine.value = `${event.to} now depends on ${event.from}.`;
}
function move(event: GanttChartMove): void {
    const carried = tasks.value.find((task) => task.key === event.key);
    if (carried === undefined) return;
    const rest = tasks.value.filter((task) => task.key !== event.key);
    const siblings = rest.filter((task) => (task.parentKey ?? null) === event.parentKey);
    const before = siblings[event.index];
    const at = before === undefined ? rest.length : rest.indexOf(before);
    rest.splice(at, 0, { ...carried, parentKey: event.parentKey });
    tasks.value = rest;
    answerLine.value = `${carried.label} moved in the plan.`;
}
let added = 0;
function add(event: GanttChartAdd): void {
    added += 1;
    const siblings = tasks.value.filter((task) => (task.parentKey ?? null) === event.parentKey);
    const after = siblings[event.index - 1];
    const at = after === undefined ? tasks.value.length : tasks.value.indexOf(after) + 1;
    const next = tasks.value.slice();
    next.splice(at, 0, {
        key: `added-${added}`,
        parentKey: event.parentKey,
        label: event.label,
        start: event.start,
        end: event.end,
    });
    tasks.value = next;
    answerLine.value = `${event.label} added.`;
}
</script>

<template>
    <FamilyPage
        family="gantt-chart"
        crumb="Date & time · Gantt chart"
        title="Gantt chart"
        lead="Tasks in phases over calendar days, with their progress, dependencies, today's line,
              weekends and the days the shop is shut. A plan to read at a glance, and with
              editable, to reschedule by pointer and by keyboard."
    >
        <template #variants>
            <DemoBlock
                title="The frame rebuild"
                note="Order the frame, wait for it, fit the groupset and true the wheels, then a test
                      ride and the pickup. Drag a bar or a selected bar's edges; or focus a row, press
                      Space and use the arrows: successors are pushed while you carry. The row menu
                      (Shift+F10) changes the progress, links a task or moves it in the plan. A change
                      that pushes the pickup past 8 January is refused with a reason."
            >
                <div class="grid gap-2">
                    <GanttChart
                        v-model:selected="selected"
                        v-model:scale="scale"
                        v-model:critical="critical"
                        v-model:baseline="baseline"
                        v-model:columns="columns"
                        :tasks="tasks"
                        label="Frame rebuild"
                        :today="REBUILD_TODAY"
                        :closed="REBUILD_CLOSED"
                        editable
                        data-testid="gantt-chart-planner"
                        @change="plan"
                        @link="link"
                        @move="move"
                        @add="add"
                        @task-open="(task: GanttTask) => (opened = task.label)"
                    />
                    <p class="text-sm text-muted-foreground" data-testid="gantt-chart-answer">
                        {{ answerLine || 'Change a task to see the answer.' }}
                    </p>
                    <p class="text-sm text-muted-foreground" data-testid="gantt-chart-opened">
                        {{ opened ? `Opened: ${opened}` : 'Press Enter on a task to open it.' }}
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Read only, at the week scale, with the critical path"
                note="Without editable the chart is a tree to read: the same keys move through it, and
                      Enter opens a task. The critical path's bars take a ring and its connectors are
                      drawn heavier."
            >
                <GanttChart
                    :tasks="rebuildTasks"
                    label="Frame rebuild, read only"
                    :today="REBUILD_TODAY"
                    :closed="REBUILD_CLOSED"
                    scale="week"
                    critical
                    :toolbar="false"
                    data-testid="gantt-chart-read"
                />
            </DemoBlock>

            <DemoBlock title="Nothing planned" note="An empty chart says so in the task column.">
                <GanttChart :tasks="[]" label="Spring service" :today="REBUILD_TODAY" />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a job card"
                note="The card holds its own scale control; with :toolbar='false' the chart draws no
                      head and the models are the card's to drive. The column set shows the end and
                      who does each task."
            >
                <Card class="grid gap-3 p-4">
                    <div class="flex items-center justify-between gap-2">
                        <h3 class="text-sm font-semibold">Job #1042 · Frame rebuild</h3>
                        <SegmentedChoice
                            v-model="cardScale"
                            :options="cardScales"
                            group-label="Scale"
                            testid-prefix="gantt-chart-card-scale"
                        />
                    </div>
                    <GanttChart
                        v-model:scale="cardScale"
                        :tasks="rebuildTasks"
                        label="Job #1042"
                        :today="REBUILD_TODAY"
                        :closed="REBUILD_CLOSED"
                        :columns="['end', 'assignee']"
                        :toolbar="false"
                        data-testid="gantt-chart-card"
                    />
                </Card>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { GanttChart } from '@noix-dev/brix-vue/gantt-chart';

&lt;GanttChart :tasks="tasks" label="Frame rebuild" editable
    :closed="holidays" @change="save" @task-open="open" /&gt;

`tasks` are flat, each under a phase by `parentKey`; dates are 'YYYY-MM-DD', the end
inclusive. It is a door: the week start comes from the date fields' calendar, so install
`@internationalized/date` as for the date fields.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
