<script setup lang="ts">
import { BoxPlot, Card, Histogram } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { billAmounts, hoursByJob } from '../fixtures/distributions';

const retries = ref(0);
</script>

<template>
    <FamilyPage
        family="distribution-chart"
        crumb="Data · Distribution chart"
        title="Distribution chart"
        lead="How values spread: a box plot per group, or a histogram of one set, drawn in SVG so
              they live in the barrel, with a data table behind each."
    >
        <template #variants>
            <DemoBlock
                title="A box plot"
                note="A box from the first to the third quartile, the median across it, whiskers to
                      the furthest values within 1.5 times the box and hollow outliers past them. A
                      group the keyboard reaches takes a ring and its readout."
            >
                <Card class="max-w-2xl p-4">
                    <BoxPlot
                        :groups="hoursByJob"
                        label="Hours on the bench by job type"
                        unit="h"
                        locale="en"
                        data-testid="box-plot-vertical"
                    />
                </Card>
            </DemoBlock>
            <DemoBlock
                title="Lying down"
                note='`orientation="horizontal"` draws a row per group, the names at the inline
                      start; ArrowUp and ArrowDown move between them.'
            >
                <Card class="max-w-2xl p-4">
                    <BoxPlot
                        :groups="hoursByJob"
                        label="Hours on the bench by job type"
                        orientation="horizontal"
                        unit="h"
                        locale="en"
                        data-testid="box-plot-horizontal"
                    />
                </Card>
            </DemoBlock>
            <DemoBlock
                title="A histogram"
                note="Bins of a round width by default; the held bin takes a band and its readout
                      says its range, count and share."
            >
                <Card class="max-w-2xl p-4">
                    <Histogram
                        :values="billAmounts"
                        label="Bill amounts this month"
                        unit="EUR"
                        locale="en"
                        data-testid="histogram"
                    />
                </Card>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock title="Loading" note="Four muted bars; the chart is busy.">
                <Card class="max-w-2xl p-4">
                    <BoxPlot :groups="[]" label="Hours on the bench" locale="en" loading />
                </Card>
            </DemoBlock>
            <DemoBlock
                title="Could not load"
                note="The caller's words, and Try again because a retry is listened for."
            >
                <Card class="max-w-2xl p-4">
                    <Histogram
                        :values="[]"
                        label="Bill amounts"
                        locale="en"
                        error="The bills did not load."
                        data-testid="histogram-error"
                        @retry="retries += 1"
                    />
                </Card>
            </DemoBlock>
            <DemoBlock title="Nothing to draw" note="No value to count.">
                <Card class="max-w-2xl p-4">
                    <Histogram :values="[]" label="Bill amounts" locale="en" />
                </Card>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Chart or table"
                note='`table="toggle"` adds the Chart and Table choice, `printTable` prints the
                      table under the drawing, and `bins` gives the edges.'
            >
                <Card class="max-w-2xl p-4">
                    <Histogram
                        :values="billAmounts"
                        :bins="[0, 50, 100, 150, 200, 250, 300]"
                        label="Bill amounts this month"
                        unit="EUR"
                        locale="en"
                        table="toggle"
                        print-table
                        data-testid="histogram-toggle"
                    />
                </Card>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { BoxPlot, Histogram, type BoxPlotGroup } from '@noix-dev/brix-vue';

&lt;BoxPlot :groups="hours" label="Hours on the bench by job type" unit="h" /&gt;
&lt;Histogram :values="bills" label="Bill amounts" :bins="[0, 50, 100, 150]" /&gt;

A group is `{ id, label, values?, summary?, role? }`; `summary` gives the five figures
and outliers where the caller has them. `bins` is a count or the edges.
`table="toggle"`, `printTable`, `loading`, `error` and `@retry` as on the pie chart.

They are on the root barrel: no subpath is needed, and they use no chart library.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
