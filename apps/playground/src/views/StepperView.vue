<script setup lang="ts">
import { Card, FormField, Input, Stepper } from '@noix-dev/brix-vue';
import type { StepperStep } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const intake: StepperStep[] = [
    { label: 'Customer', description: 'Mara Linden', state: 'done' },
    { label: 'Bike', description: 'Gravel 700c, size 54', state: 'done' },
    { label: 'Parts', description: 'One part has no price.', state: 'error' },
    {
        label: 'Quote',
        description: 'Labour and parts, with the price you will hold.',
        state: 'current',
    },
    { label: 'Confirm', description: 'Send it to the customer.', state: 'upcoming' },
];

const row: StepperStep[] = [
    { label: 'Customer', state: 'done' },
    { label: 'Bike', state: 'done' },
    { label: 'Parts', description: 'One part has no price.', state: 'error' },
    { label: 'Quote', state: 'current' },
    { label: 'Confirm', state: 'upcoming' },
];

const finished: StepperStep[] = intake.map((step) => ({ ...step, state: 'done' }));

const failing: StepperStep[] = [
    { label: 'Customer', state: 'done' },
    { label: 'Bike', state: 'done' },
    { label: 'Parts', description: 'One part has no price.', state: 'error' },
    { label: 'Quote', state: 'upcoming' },
    { label: 'Confirm', state: 'upcoming' },
];

const chosen = ref(3);
const title = computed(() => intake[chosen.value]!.label);
const notes = ref('Labour 1.5 h, one chain, two tubes.');
const selected = ref('none yet');

function select(index: number, step: StepperStep): void {
    chosen.value = index;
    selected.value = `${index}: ${step.label}`;
}
</script>

<template>
    <FamilyPage
        family="stepper"
        crumb="Structure & overlays · Stepper"
        title="Stepper"
        lead="An ordered list of steps and where you are in it. It is display only: the caller owns
              the forms and decides what is done. Four states, each with a mark of its own, so
              none depends on colour: a tick, a number in a ring, a number, and an exclamation
              mark with the reason in words."
    >
        <template #variants>
            <DemoBlock
                title="Vertical, on a card"
                note="The default. The connector is the primary colour below a done step and the
                      border colour elsewhere. Only the error step prints its word."
            >
                <Card class="max-w-sm p-4">
                    <Stepper :steps="intake" />
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Horizontal, on a card"
                note="The same marks in a row with the label under each. A description is
                      optional here and wraps under the label."
            >
                <Card class="p-4">
                    <Stepper :steps="row" layout="horizontal" />
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Compact"
                note="For a narrow screen: the count, the name of the step the position falls on
                      and a 4px bar."
            >
                <div class="max-w-[300px]">
                    <Stepper :steps="intake" layout="compact" />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="No callback: nothing takes focus"
                note="Without a step-select listener every label is plain text. Tab passes
                      through the stepper."
            >
                <Card class="max-w-sm p-4">
                    <Stepper :steps="intake" />
                </Card>
            </DemoBlock>

            <DemoBlock
                title="With a callback: done and error steps are buttons"
                note="The current and the upcoming step never are. The last choice is recorded
                      below."
            >
                <Card class="max-w-sm p-4">
                    <Stepper :steps="intake" @step-select="select" />
                    <p class="text-muted-foreground mt-3 text-xs" data-testid="stepper-chosen">
                        Chosen: {{ selected }}
                    </p>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Every step done"
                note="The compact form reads Step 5 of 5 with a full bar."
            >
                <div class="grid max-w-sm gap-4">
                    <Card class="p-4">
                        <Stepper :steps="finished" />
                    </Card>
                    <div class="max-w-[300px]">
                        <Stepper :steps="finished" layout="compact" />
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Compact, error"
                note="The bar takes the destructive colour and the line below says why."
            >
                <div class="max-w-[300px]">
                    <Stepper :steps="failing" layout="compact" />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Compact by width"
                note="With compact-below of 360 the same list is vertical in the wide frame and
                      compact in the 300px one."
            >
                <div class="grid gap-4">
                    <Card class="p-4">
                        <Stepper :steps="intake" :compact-below="360" />
                    </Card>
                    <Card class="w-[300px] p-4">
                        <Stepper :steps="intake" :compact-below="360" />
                    </Card>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a form panel"
                note="Choosing a done or error step changes the panel's title. The stepper does
                      not move on by itself: the caller does, and moves focus to the new title."
            >
                <div class="grid max-w-2xl gap-6 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
                    <Stepper :steps="intake" @step-select="select" />
                    <Card class="p-4">
                        <h3 class="text-lg font-semibold" data-testid="stepper-title">
                            {{ title }}
                        </h3>
                        <form class="mt-3 grid gap-3" @submit.prevent>
                            <FormField label="Notes">
                                <template #default="{ id }">
                                    <Input :id="id" v-model="notes" />
                                </template>
                            </FormField>
                        </form>
                    </Card>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { Stepper, type StepperStep } from '@noix-dev/brix-vue';

const steps: StepperStep[] = [
  { label: 'Customer', description: 'Mara Linden', state: 'done' },
  { label: 'Parts', description: 'One part has no price.', state: 'error' },
  { label: 'Quote', state: 'current' },
  { label: 'Confirm', state: 'upcoming' },
];

&lt;Stepper :steps="steps" @step-select="(index, step) =&gt; open(step)" /&gt;

`state` is yours to set: done, current, upcoming or error. The first current step is marked
`aria-current="step"`. With a `step-select` listener the label of a done or error step is a
button; without one nothing in the stepper takes focus. `layout` is vertical (default),
horizontal or compact, and `compact-below` draws the compact form under a width in pixels. The
stepper announces nothing when the current step changes: move focus to the new step's heading.

It is on the root barrel: no subpath is needed.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
