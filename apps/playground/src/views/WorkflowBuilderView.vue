<script setup lang="ts">
import type { WorkflowChange, WorkflowDocument, WorkflowProblem } from '@noix-dev/brix-core';
import { Button } from '@noix-dev/brix-vue';
import { WorkflowBuilder } from '@noix-dev/brix-vue/workflow-builder';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import {
    pickUpRun,
    pickUpWorkflow,
    unfinishedWorkflow,
    workshopCatalogue,
} from '../fixtures/workshopWorkflow';

const main = ref<WorkflowDocument>(pickUpWorkflow());
const lastChange = ref<WorkflowChange | null>(null);
function remember(next: WorkflowDocument, change: WorkflowChange): void {
    main.value = next;
    lastChange.value = change;
}
const saved = computed(() => JSON.stringify(main.value, null, 2));

const canvas = ref<WorkflowDocument>({
    ...pickUpWorkflow(),
    view: { presentation: 'canvas', zoom: 1, x: 0, y: 0 },
});
const rtl = ref<WorkflowDocument>(pickUpWorkflow());
const unfinished = ref<WorkflowDocument>(unfinishedWorkflow());
const problems = ref<WorkflowProblem[]>([]);
const turnedOn = ref(false);
const shown = pickUpWorkflow();
const newer = { ...pickUpWorkflow(), version: 2 };
</script>

<template>
    <FamilyPage
        family="workflow-builder"
        crumb="Data · Workflow builder"
        title="Workflow builder"
        lead="A trigger and its steps, with conditions, loops, waits, parallel paths and an end,
              edited in an outline and on a canvas over one plain object that holds the positions
              too. A load writes nothing; every change is one update with its kind."
    >
        <template #variants>
            <DemoBlock
                title="In a card"
                note="The approved sample: parts that have to arrive, then a text or an email. The
                      object below is what the application saves; the keys the builder does not
                      know stay where they were."
            >
                <div class="grid gap-3">
                    <WorkflowBuilder
                        :model-value="main"
                        :catalogue="workshopCatalogue"
                        label="Pick-up messages"
                        @update:model-value="remember"
                    />
                    <p data-testid="workflow-last-change" class="text-xs text-muted-foreground">
                        {{
                            lastChange === null
                                ? 'Nothing changed yet'
                                : `Last change: ${lastChange.kind}`
                        }}
                    </p>
                    <pre
                        data-testid="workflow-saved"
                        class="max-h-64 overflow-auto rounded-lg bg-muted p-3 text-xs"
                        >{{ saved }}</pre>
                </div>
            </DemoBlock>

            <DemoBlock
                title="On the canvas"
                note="The same object as blocks at their positions; a step with none is placed
                      beside the one before it and badged Placed. Alt with an arrow nudges a block."
            >
                <WorkflowBuilder
                    v-model="canvas"
                    :catalogue="workshopCatalogue"
                    label="Pick-up messages on the canvas"
                />
            </DemoBlock>

            <DemoBlock
                title="Right to left"
                note="The outline and the carry follow the reading direction."
            >
                <div dir="rtl">
                    <WorkflowBuilder
                        v-model="rtl"
                        :catalogue="workshopCatalogue"
                        surface="page"
                        label="Pick-up messages, right to left"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Read only, with a run"
                note="A run read from the application's engine, drawn on top and never written."
            >
                <WorkflowBuilder
                    :model-value="shown"
                    :catalogue="workshopCatalogue"
                    :run="pickUpRun"
                    readonly
                    label="Last run"
                />
            </DemoBlock>

            <DemoBlock
                title="A newer version"
                note="An object a newer builder wrote is drawn read-only under a neutral notice."
            >
                <WorkflowBuilder
                    :model-value="newer"
                    :catalogue="workshopCatalogue"
                    label="Written elsewhere"
                />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Turning a workflow on"
                note="A text with no message and a step whose type is gone: each is named on its row
                      and listed above, a link that opens the step. The page keeps Turn on
                      disabled, with its reason, while the builder reports problems."
            >
                <form class="grid gap-2" @submit.prevent="turnedOn = true">
                    <WorkflowBuilder
                        v-model="unfinished"
                        :catalogue="workshopCatalogue"
                        label="Unfinished messages"
                        @problems="problems = $event"
                    />
                    <div class="flex items-center gap-2">
                        <Button
                            type="submit"
                            size="sm"
                            :disabled-reason="
                                problems.length > 0 ? 'Fix the problems first' : undefined
                            "
                        >
                            Turn on
                        </Button>
                        <span
                            data-testid="workflow-problem-count"
                            class="text-xs text-muted-foreground"
                        >
                            {{ turnedOn ? 'Turned on' : `Problems reported: ${problems.length}` }}
                        </span>
                    </div>
                </form>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
