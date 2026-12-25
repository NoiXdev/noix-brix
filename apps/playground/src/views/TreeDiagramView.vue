<script setup lang="ts">
import { moveTreeRow } from '@noix-dev/brix-core';
import {
    Card,
    CardContent,
    FormField,
    TreeDiagram,
    type TreeDiagramMoveRequest,
    type TreeDiagramNode,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { refuseIntoFleet, stockRoom, workshopPeople } from '../fixtures/workshopPeople';

const chart = ref(workshopPeople.slice());
const selected = ref<string | null>('bench');
const many = ref<string[]>(['jonas', 'ada']);
const query = ref('courier');
const refused = ref(workshopPeople.slice());
const lastOpen = ref('');

/** The stock room's people fail to load the first time and arrive the second. */
const loading = ref([...workshopPeople, stockRoom]);
let tries = 0;
function load(key: string): Promise<void> {
    tries += 1;
    return new Promise((resolve, reject) =>
        setTimeout(() => {
            if (tries === 1) {
                reject(new Error('offline'));
                return;
            }
            loading.value = [
                ...loading.value.map((node) =>
                    node.key === key ? { ...node, unloaded: false } : node,
                ),
                { key: 'noor', parentKey: key, label: 'Noor Haddad', detail: 'Stock keeper' },
            ];
            resolve();
        }, 1200),
    );
}
function keep(move: TreeDiagramMoveRequest): void {
    chart.value = moveTreeRow(chart.value, move);
}
function refuse(move: TreeDiagramMoveRequest): string | void {
    const reason = refuseIntoFleet(refused.value, move);
    if (reason !== undefined) return reason;
    refused.value = moveTreeRow(refused.value, move);
}
const where = ref<string | null>(null);
const onOpen = (node: TreeDiagramNode) => (lastOpen.value = `Open ${node.label}`);
</script>

<template>
    <FamilyPage
        family="tree-diagram"
        crumb="Data · Tree diagram"
        title="Tree diagram"
        lead="A tree drawn as a diagram: the workshop's people as cards, laid out by core's tidy tree
              down, up or across, joined by connectors. The canvas is one tab stop: the arrows walk
              the tree, Space selects, Enter opens a node, and the menu shows the tree from a node.
              The filter hides what it does not find; the plate zooms and fits; below `sm` the
              tree is an indented outline."
    >
        <template #variants>
            <DemoBlock
                title="Down, as cards"
                note="Repair bench is selected: its ring and its path to the root in `--primary`.
                      A shut branch draws a stub and its count. Hire fleet is locked."
            >
                <TreeDiagram
                    v-model:selected="selected"
                    class="h-[420px]"
                    label="Workshop people"
                    :nodes="chart"
                    :move="keep"
                    @node-open="onOpen"
                />
                <p data-testid="tree-diagram-last-open" class="mt-2 text-xs text-muted-foreground">
                    {{ lastOpen }}
                </p>
            </DemoBlock>

            <DemoBlock
                title="Across, as pills"
                note="`orientation='across'` and `template='pill'`: the tone is the pill's dot."
            >
                <TreeDiagram
                    label="Workshop people, across"
                    orientation="across"
                    template="pill"
                    :nodes="workshopPeople"
                    :open-depth="3"
                />
            </DemoBlock>

            <DemoBlock
                title="Compact, several selected"
                note="`compact` stacks leaf children under their parent; `selection='multiple'`
                      takes Ctrl, Shift and Ctrl+A."
            >
                <TreeDiagram
                    v-model:selected="many"
                    label="Workshop people, compact"
                    compact
                    selection="multiple"
                    :nodes="workshopPeople"
                    :open-depth="3"
                    minimap
                />
            </DemoBlock>

            <DemoBlock title="Right to left" note="The layout and the menu mirror the inline axis.">
                <div dir="rtl">
                    <TreeDiagram label="Workshop people, right to left" :nodes="workshopPeople" />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Filtered"
                note="Only the hits and what is above them are drawn, the current hit in a
                      `--warning` ring; Enter steps, Escape clears and shuts what it opened."
            >
                <TreeDiagram
                    v-model:query="query"
                    label="Workshop people, filtered"
                    :nodes="workshopPeople"
                />
            </DemoBlock>

            <DemoBlock
                title="A branch that loads"
                note="The stock room asks for its people when it opens: a spinner at its stub, a
                      failed card with Try again the first time."
            >
                <TreeDiagram label="Workshop people, loading" :nodes="loading" :load="load" />
            </DemoBlock>

            <DemoBlock
                title="A refused move"
                note="Move a mechanic under Tom Albers: the caller refuses it, and the reason is
                      drawn under the box for 6 seconds."
            >
                <TreeDiagram
                    label="Workshop people, the fleet refuses"
                    :nodes="refused"
                    :open-depth="3"
                    :move="refuse"
                />
            </DemoBlock>

            <DemoBlock title="In a card, empty" note="One line, or the caller's `empty` slot.">
                <Card class="max-w-md">
                    <CardContent>
                        <TreeDiagram label="Nobody yet" surface="card" :nodes="[]" />
                    </CardContent>
                </Card>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a form"
                note="A field's label names the tree through `label`: a tree is not a labelable
                      element. The selection is the field's value."
            >
                <FormField label="Who signs off the job">
                    <template #default>
                        <TreeDiagram
                            v-model:selected="where"
                            label="Who signs off the job"
                            :toolbar="false"
                            :nodes="workshopPeople"
                        />
                    </template>
                </FormField>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
