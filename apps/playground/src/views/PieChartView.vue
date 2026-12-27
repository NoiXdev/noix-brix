<script setup lang="ts">
import { Card, EmptyState, PieChart, type PieSlice } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { bikesOnBench, jobsByType, nothingBooked } from '../fixtures/jobTypes';

const jobs = (value: number) => `${value} jobs`;
const pressed = ref('Nothing pressed yet.');
function onPress(slice: PieSlice | null, holds: PieSlice[]): void {
    pressed.value = slice
        ? `Pressed ${slice.label}.`
        : `Pressed Other: ${holds.map((item) => item.label).join(', ')}.`;
}
const retries = ref(0);
</script>

<template>
    <FamilyPage
        family="pie-chart"
        crumb="Data · Pie chart"
        title="Pie chart"
        lead="The parts of one whole as slices, drawn in SVG so it lives in the barrel, with a
              legend beside it and a data table behind it. A donut with `hole`."
    >
        <template #variants>
            <DemoBlock
                title="A donut"
                note="Five series colours and a hatched Other, which folds the two smallest parts.
                      The hole says the total; a slice the keyboard reaches lifts, takes a ring past
                      a 1px gap and puts its share in the hole."
            >
                <Card class="max-w-xl p-4">
                    <PieChart
                        :slices="jobsByType"
                        label="Jobs by type this month"
                        locale="en"
                        hole
                        :format-value="jobs"
                        caption="Jobs"
                        data-testid="pie-chart-donut"
                    />
                </Card>
            </DemoBlock>

            <DemoBlock
                title="A pie"
                note="No hole: the readout opens beside the held slice. Tandems are at 0, left out
                      and said in the summary."
            >
                <Card class="max-w-xl p-4">
                    <PieChart
                        :slices="bikesOnBench"
                        label="Bicycles on the bench"
                        locale="en"
                        data-testid="pie-chart-pie"
                    />
                </Card>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock title="Loading" note="A muted ring and three bars; the chart is busy.">
                <Card class="max-w-xl p-4">
                    <PieChart :slices="[]" label="Jobs by type" locale="en" loading />
                </Card>
            </DemoBlock>
            <DemoBlock
                title="Could not load"
                note="The caller's words, and Try again because a retry is listened for."
            >
                <Card class="max-w-xl p-4">
                    <PieChart
                        :slices="[]"
                        label="Jobs by type"
                        locale="en"
                        error="The jobs did not load."
                        data-testid="pie-chart-error"
                        @retry="retries += 1"
                    />
                </Card>
            </DemoBlock>
            <DemoBlock title="Nothing to draw" note="Every part is at 0.">
                <Card class="max-w-xl p-4">
                    <PieChart :slices="nothingBooked" label="Jobs by type" locale="en" />
                </Card>
            </DemoBlock>
            <DemoBlock
                title="Your own empty state"
                note="The `empty` slot replaces the No data words."
            >
                <Card class="max-w-xl p-4">
                    <PieChart :slices="nothingBooked" label="Jobs by type" locale="en">
                        <template #empty>
                            <EmptyState
                                title="No jobs booked yet"
                                description="Jobs appear here once the bench takes its first bike."
                            />
                        </template>
                    </PieChart>
                </Card>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Chart or table, and a press"
                note='`table="toggle"` adds the Chart and Table choice. Enter on a slice, or a
                      click, calls `slice-press`; Other hands back what it holds.'
            >
                <Card class="grid max-w-xl gap-3 p-4">
                    <PieChart
                        :slices="jobsByType"
                        label="Jobs by type this month"
                        locale="en"
                        hole
                        table="toggle"
                        print-table
                        data-testid="pie-chart-toggle"
                        @slice-press="onPress"
                    />
                    <p class="text-muted-foreground text-xs" data-testid="pie-chart-pressed">
                        {{ pressed }}
                    </p>
                </Card>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { PieChart, type PieSlice } from '@noix-dev/brix-vue';

&lt;PieChart :slices="jobs" label="Jobs by type this month" hole @slice-press="open" /&gt;

`slices` are `{ id, label, value, role? }` in the order they are drawn. At most five
take a colour; past `maxCategories` marks (6) the rest fold into a hatched Other.
`hole` draws a donut, `table="toggle"` the Chart and Table choice, `printTable` prints
the table. `loading`, `error` and `@retry` draw the states.

It is on the root barrel: no subpath is needed, and it does not use the chart library.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
