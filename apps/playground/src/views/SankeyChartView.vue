<script setup lang="ts">
import { Card, SankeyChart, type SankeyNode } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import {
    partGroups,
    partLinks,
    partLinksWithLoop,
    partNodes,
    partNodesEach,
    partNodesUngrouped,
} from '../fixtures/partFlows';

const parts = (value: number) => `${value} parts`;
const pressed = ref('Nothing pressed yet.');
function onPress(node: SankeyNode): void {
    pressed.value = `Pressed ${node.label}.`;
}
const retries = ref(0);
</script>

<template>
    <FamilyPage
        family="sankey-chart"
        crumb="Data · Sankey chart"
        title="Sankey chart"
        lead="Where a flow goes: nodes in columns joined by bands as wide as their flow, drawn in SVG
              so it lives in the barrel, with a data table of the links behind it."
    >
        <template #variants>
            <DemoBlock
                title="Where the parts went"
                note="Three groups, three series colours. Links rest in a faint wash of the card;
                      the node the keyboard or the pointer holds lights its links and reads its
                      flows out, and the focused node takes a ring past a 1px gap."
            >
                <Card class="max-w-2xl p-4">
                    <SankeyChart
                        :nodes="partNodes"
                        :links="partLinks"
                        :groups="partGroups"
                        label="Where the parts went this month"
                        locale="en"
                        :format-value="parts"
                        data-testid="sankey-chart-parts"
                    />
                </Card>
            </DemoBlock>

            <DemoBlock
                title="A link that loops back"
                note="A part returned to the wholesaler would close a loop. It is left out and
                      said in the summary. These nodes name no group, so every bar takes the first
                      series colour."
            >
                <Card class="max-w-2xl p-4">
                    <SankeyChart
                        :nodes="partNodesUngrouped"
                        :links="partLinksWithLoop"
                        label="Where the parts went, with a return"
                        locale="en"
                        data-testid="sankey-chart-loop"
                    />
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Past five groups"
                note="Each node its own group: five keep a series colour and the three with the
                      least flow fold into a hatched Other, which their bars, the readout, the
                      status line and the table name as Other."
            >
                <Card class="max-w-2xl p-4">
                    <SankeyChart
                        :nodes="partNodesEach"
                        :links="partLinks"
                        label="Where each kind of part went"
                        locale="en"
                        data-testid="sankey-chart-other"
                    />
                </Card>
            </DemoBlock>

            <DemoBlock
                title="On a phone"
                note="Narrower than 360px the table is the chart; narrower than 480 the values
                      beside the bars move into the readout."
            >
                <Card class="max-w-[340px] p-4">
                    <SankeyChart
                        :nodes="partNodes"
                        :links="partLinks"
                        :groups="partGroups"
                        label="Where the parts went this month"
                        locale="en"
                        data-testid="sankey-chart-phone"
                    />
                </Card>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock title="Loading" note="Three columns of muted bars; the chart is busy.">
                <Card class="max-w-2xl p-4">
                    <SankeyChart
                        :nodes="[]"
                        :links="[]"
                        label="Where the parts went"
                        locale="en"
                        loading
                    />
                </Card>
            </DemoBlock>
            <DemoBlock
                title="Could not load"
                note="The caller's words, and Try again because a retry is listened for."
            >
                <Card class="max-w-2xl p-4">
                    <SankeyChart
                        :nodes="[]"
                        :links="[]"
                        label="Where the parts went"
                        locale="en"
                        error="The parts did not load."
                        data-testid="sankey-chart-error"
                        @retry="retries += 1"
                    />
                </Card>
            </DemoBlock>
            <DemoBlock title="Nothing to draw" note="No link carries a value above 0.">
                <Card class="max-w-2xl p-4">
                    <SankeyChart
                        :nodes="partNodes"
                        :links="[]"
                        label="Where the parts went"
                        locale="en"
                    />
                </Card>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Chart or table, and a press"
                note='`table="toggle"` adds the Chart and Table choice. Enter on a node, or a
                      click, calls `node-press`.'
            >
                <Card class="grid max-w-2xl gap-3 p-4">
                    <SankeyChart
                        :nodes="partNodes"
                        :links="partLinks"
                        :groups="partGroups"
                        label="Where the parts went this month"
                        locale="en"
                        table="toggle"
                        print-table
                        data-testid="sankey-chart-toggle"
                        @node-press="onPress"
                    />
                    <p class="text-muted-foreground text-xs" data-testid="sankey-chart-pressed">
                        {{ pressed }}
                    </p>
                </Card>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { SankeyChart } from '@noix-dev/brix-vue';

&lt;SankeyChart :nodes="nodes" :links="links" :groups="groups" label="Where the parts went" /&gt;

`nodes` are `{ id, label, group? }`, `links` `{ from, to, value }`, `groups`
`{ id, label, role? }` in the order they take a colour. A link that would close a loop
is left out and said in the summary. `table="toggle"` draws the Chart and Table choice,
`printTable` prints the table; `loading`, `error` and `@retry` draw the states.

It is on the root barrel: no subpath is needed, and it does not use the chart library.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
