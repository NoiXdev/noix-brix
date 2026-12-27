<script setup lang="ts">
import type {
    GraphChange,
    GraphDocument,
    GraphLayoutName,
    GraphLoadReport,
    GraphNode,
} from '@noix-dev/brix-core';
import { Card, CardContent, FormField, NetworkGraph } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { brokenMap, partsMap, repairFlow } from '../fixtures/partsMap';

const selected = ref<string[]>(['tube']);
const path = ref<[string, string] | null>(['road', 'motor']);
const query = ref('brake');
const flowLayout = ref<GraphLayoutName>('layered');
const lastPress = ref('');
const reported = ref('');
const failed = ref(true);
const reorder = ref<string[]>([]);
const edited = ref<GraphDocument>(partsMap);
const lastChange = ref('');
const onEdit = (change: GraphChange) =>
    (lastChange.value = `${change.kind}: ${change.keys.join(', ')}`);
const onPress = (node: GraphNode) => (lastPress.value = `Pressed ${node.label}`);
function onReport(found: GraphLoadReport): void {
    reported.value = `Missing ends: ${found.missingEnds.join(', ')}; used twice: ${found.duplicateNodes.join(', ')}`;
}
</script>

<template>
    <FamilyPage
        family="network-graph"
        crumb="Data · Network graph"
        title="Network graph"
        lead="Free nodes and the links between them, read: the workshop's parts map. The head
              chooses the layout: Free keeps every stored place, Force and Layered lay the graph out
              again. The canvas is one tab stop: an arrow goes to the nearest node that way, Enter
              selects, and the menu draws a path or shows a node's neighbours. A table holds the
              same graph, and a phone draws it first."
    >
        <template #variants>
            <DemoBlock
                title="The parts map"
                note="The free layout, every group a series role and its dot. Inner tube is
                      selected; the link widths follow `weight`."
            >
                <NetworkGraph
                    v-model:selected="selected"
                    class="h-[440px]"
                    label="Parts map"
                    :model-value="partsMap"
                    minimap
                    @node-press="onPress"
                />
                <p
                    data-testid="network-graph-last-press"
                    class="mt-2 text-xs text-muted-foreground"
                >
                    {{ lastPress }}
                </p>
            </DemoBlock>

            <DemoBlock
                title="Layered, directed"
                note="Layered, with `orientation='across'`: a repair's order, arrowheads on every
                      link, and a loop back from the test ride."
            >
                <NetworkGraph
                    v-model:layout="flowLayout"
                    label="Repair flow"
                    orientation="across"
                    :model-value="repairFlow"
                />
            </DemoBlock>

            <DemoBlock
                title="Editable"
                note="`editable`: Add a node, a double press on the canvas, Rename, Link to…, a
                      drag from the selected node's end dot, Space to lift a node and the arrows
                      to move it, Remove, and undo with Ctrl+Z."
            >
                <NetworkGraph
                    v-model="edited"
                    class="h-[440px]"
                    label="Parts map, editable"
                    editable
                    @edit="onEdit"
                />
                <p
                    data-testid="network-graph-last-change"
                    class="mt-2 text-xs text-muted-foreground"
                >
                    {{ lastChange }}
                </p>
            </DemoBlock>

            <DemoBlock
                title="Chart or table"
                note="`table='toggle'`: the Chart and Table choice draws the table in the canvas's
                      place."
            >
                <NetworkGraph
                    label="Parts map, chart or table"
                    :model-value="partsMap"
                    table="toggle"
                />
            </DemoBlock>

            <DemoBlock title="Right to left" note="The layout and the arrow keys mirror.">
                <div dir="rtl">
                    <NetworkGraph label="Parts map, right to left" :model-value="partsMap" />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A path"
                note="The fewest links from Road bike to Hub motor, in `--primary`, its ends badged
                      From and To. The menu's Path from here… draws another."
            >
                <NetworkGraph
                    v-model:path="path"
                    label="Parts map, a path"
                    :model-value="partsMap"
                />
            </DemoBlock>

            <DemoBlock
                title="Filtered"
                note="Only the hits and their neighbours are drawn, the hits underlined."
            >
                <NetworkGraph
                    v-model:query="query"
                    label="Parts map, filtered"
                    :model-value="partsMap"
                />
            </DemoBlock>

            <DemoBlock
                title="Links that name no node"
                note="They are drawn nowhere and reported once, after the graph mounts."
            >
                <NetworkGraph
                    label="Seat parts"
                    :model-value="brokenMap"
                    :toolbar="false"
                    @load-report="onReport"
                />
                <p data-testid="network-graph-report" class="mt-2 text-xs text-muted-foreground">
                    {{ reported }}
                </p>
            </DemoBlock>

            <DemoBlock title="Loading" note="The box's skeleton, `aria-busy`.">
                <NetworkGraph label="Parts map, loading" :model-value="partsMap" loading />
            </DemoBlock>

            <DemoBlock title="Failed" note="The caller's line and Try again.">
                <NetworkGraph
                    label="Parts map, failed"
                    :model-value="partsMap"
                    :error="failed ? 'The parts map could not load.' : null"
                    @retry="failed = false"
                />
            </DemoBlock>

            <DemoBlock title="In a card, empty" note="One line, or the caller's `empty` slot.">
                <Card class="max-w-md">
                    <CardContent>
                        <NetworkGraph
                            label="No parts yet"
                            surface="card"
                            :model-value="{ version: 1, nodes: [], edges: [] }"
                        />
                    </CardContent>
                </Card>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a form"
                note="A field's label names the graph through `label`: a group is not a labelable
                      element. The selection is the field's value."
            >
                <FormField label="Parts to reorder">
                    <template #default>
                        <NetworkGraph
                            v-model:selected="reorder"
                            label="Parts to reorder"
                            selection="multiple"
                            :toolbar="false"
                            :model-value="partsMap"
                        />
                    </template>
                </FormField>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
