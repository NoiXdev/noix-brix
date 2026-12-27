<script setup lang="ts">
import { Card, WaterfallChart } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { jobBill } from '../fixtures/waterfall';

const retries = ref(0);
</script>

<template>
    <FamilyPage
        family="waterfall-chart"
        crumb="Data · Waterfall chart"
        title="Waterfall chart"
        lead="How a total is built up step by step, each change floating from the running total,
              drawn in SVG so it lives in the barrel, with a data table behind it."
    >
        <template #variants>
            <DemoBlock
                title="A waterfall"
                note="A rise is the success colour and a fall the destructive one, each with its sign
                      and a glyph; a total stands from zero in the foreground colour. A dashed line
                      runs from each level to the next, and the legend names the three."
            >
                <Card class="max-w-2xl p-4">
                    <WaterfallChart
                        :steps="jobBill"
                        label="Bill for job 2417"
                        unit="EUR"
                        locale="en"
                        data-testid="waterfall"
                    />
                </Card>
            </DemoBlock>
            <DemoBlock
                title="On a phone"
                note="Under 480px the steps are rows, their bars running in the reading direction."
            >
                <Card class="max-w-[340px] p-4">
                    <WaterfallChart
                        :steps="jobBill"
                        label="Bill for job 2417"
                        unit="EUR"
                        locale="en"
                        data-testid="waterfall-narrow"
                    />
                </Card>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock title="Loading" note="Muted bars; the chart is busy.">
                <Card class="max-w-2xl p-4">
                    <WaterfallChart :steps="[]" label="Bill for job 2417" locale="en" loading />
                </Card>
            </DemoBlock>
            <DemoBlock
                title="Could not load"
                note="The caller's words, and Try again because a retry is listened for."
            >
                <Card class="max-w-2xl p-4">
                    <WaterfallChart
                        :steps="[]"
                        label="Bill for job 2417"
                        locale="en"
                        error="The bill did not load."
                        data-testid="waterfall-error"
                        @retry="retries += 1"
                    />
                </Card>
            </DemoBlock>
            <DemoBlock title="Nothing to draw" note="No step.">
                <Card class="max-w-2xl p-4">
                    <WaterfallChart :steps="[]" label="Bill for job 2417" locale="en" />
                </Card>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Chart or table"
                note='`table="toggle"` adds the Chart and Table choice; the table holds each change
                      and the running total. `printTable` prints it under the drawing.'
            >
                <Card class="max-w-2xl p-4">
                    <WaterfallChart
                        :steps="jobBill"
                        label="Bill for job 2417"
                        unit="EUR"
                        locale="en"
                        table="toggle"
                        print-table
                        data-testid="waterfall-toggle"
                    />
                </Card>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { WaterfallChart, type WaterfallStep } from '@noix-dev/brix-vue';

&lt;WaterfallChart :steps="steps" label="Bill for job 2417" unit="EUR" /&gt;

A step is `{ id, label, value, kind? }`, in order; `kind: 'total'` draws the running total
from zero. `start` is the level the first change floats from. `table="toggle"`, `printTable`,
`loading`, `error` and `@retry` as on the pie chart.

It is on the root barrel: no subpath is needed, and it uses no chart library.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
