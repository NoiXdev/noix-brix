<script setup lang="ts">
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    Input,
    Label,
} from '@noix-dev/brix-vue';
import { BarChart, StackedBarChart } from '@noix-dev/brix-vue/chart';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { type JobStage, repairJobs, stageLabels } from '../fixtures/workshop';

/**
 * Both charts paint to a canvas, which the contrast walk cannot read: the page's job is to show
 * them with their legend and tick labels so a person can measure what is drawn, in every theme,
 * mode and density. One chart takes a single series; the stacked one takes five, which is the
 * whole palette.
 */
const mechanics = [...new Set(repairJobs.map((job) => job.mechanic))].sort();

const hoursBooked = mechanics.map((name) =>
    repairJobs.filter((job) => job.mechanic === name).reduce((sum, job) => sum + job.hours, 0),
);

// Five stages, one series each. Cancelled jobs are left out: that would be a sixth series.
const stages: JobStage[] = ['intake', 'in-workshop', 'waiting-for-part', 'ready', 'collected'];
const jobsByStage = stages.map((stage) => ({
    label: stageLabels[stage],
    values: mechanics.map(
        (name) => repairJobs.filter((job) => job.mechanic === name && job.stage === stage).length,
    ),
}));

const week = ref('Week 47');
</script>

<template>
    <FamilyPage
        family="chart"
        crumb="Data · Chart"
        title="Chart"
        lead="Two bar charts drawn to a canvas, behind their own entry point so an application that
              draws none carries none of the charting library. Every colour is a role read out of the
              stylesheet and resolved to a value the canvas can paint, again whenever the appearance
              changes: the bars take a role by name, the stacked chart takes the series palette by
              position."
    >
        <template #variants>
            <DemoBlock
                title="One series"
                note="Horizontal bars in the primary role over the card. The tick labels take the muted
                      ink and the grid the border, each composited over the card, because a canvas
                      has nothing to blend a translucent colour with."
            >
                <Card>
                    <CardHeader>
                        <CardTitle>Hours booked this week</CardTitle>
                        <CardDescription
                            >Labour on the jobs on the bench, by mechanic.</CardDescription
                        >
                    </CardHeader>
                    <CardContent>
                        <BarChart :labels="mechanics" :values="hoursBooked" value-suffix=" h" />
                    </CardContent>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Five series, stacked"
                note="One series per stage, each on its own series role in order, with the legend
                      underneath. Five is the whole palette: a sixth series has to name a role of its
                      own, and one that does not is refused."
            >
                <Card>
                    <CardHeader>
                        <CardTitle>Jobs by stage</CardTitle>
                        <CardDescription>Every job in the workshop, by mechanic.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <StackedBarChart :labels="mechanics" :datasets="jobsByStage" />
                    </CardContent>
                </Card>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="On a ground that is not the card"
                note="The grid is composited over the ground the chart names. A chart that sits on the
                      page, not on a card, says so with `ground`."
            >
                <BarChart
                    :labels="mechanics"
                    :values="hoursBooked"
                    color="--series-3"
                    ground="--background"
                    class="h-48"
                />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a form field"
                note="A chart next to the field that chooses what it shows."
            >
                <div class="grid max-w-xl gap-3">
                    <div class="grid gap-1.5">
                        <Label for="chart-week">Week</Label>
                        <Input id="chart-week" v-model="week" />
                    </div>
                    <Card>
                        <CardContent>
                            <BarChart
                                :labels="mechanics"
                                :values="hoursBooked"
                                value-suffix=" h"
                                class="h-40"
                            />
                        </CardContent>
                    </Card>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { BarChart, StackedBarChart } from '@noix-dev/brix-vue/chart';

&lt;BarChart :labels="names" :values="hours" value-suffix=" h" /&gt;
&lt;StackedBarChart :labels="names" :datasets="[{ label: 'Ready', values: [2, 1, 3] }]" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
