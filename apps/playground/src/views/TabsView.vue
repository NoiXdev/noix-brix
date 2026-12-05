<script setup lang="ts">
import { Button, FormField, Input, Tabs, type TabItem } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { repairJobs } from '../fixtures/workshop';

const headline = repairJobs[0];

const sections: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'parts', label: 'Parts', count: 3 },
    { value: 'photos', label: 'Photos', count: 0 },
    { value: 'notes', label: 'Notes', tag: 'New' },
];
const kinds: TabItem[] = [
    { value: 'all', label: 'All', count: 12 },
    { value: 'open', label: 'Open', count: 4 },
    { value: 'done', label: 'Done', tag: 'New' },
];
const many: TabItem[] = [
    'Overview',
    'Parts on order',
    'Labour',
    'Photos',
    'Customer notes',
    'Invoices',
    'Warranty',
    'History',
    'Attachments',
].map((label) => ({ value: label.toLowerCase().replace(/\s+/g, '-'), label }));
const formTabs: TabItem[] = [
    { value: 'customer', label: 'Customer' },
    { value: 'bike', label: 'Bike' },
];

const main = ref('overview');
const nested = ref('parts');
const inner = ref('open');
const kept = ref('overview');
const crowded = ref('overview');
const focus = ref('parts');
const form = ref('customer');
const note = ref(headline?.note ?? '');
</script>

<template>
    <FamilyPage
        family="tabs"
        crumb="Structure & overlays · Tabs"
        title="Tabs"
        lead="A tab bar with one panel per tab, for a page whose parts are peers you step between
              rather than read in order. The caller owns the selected value. Tab lands on the bar
              once, and the left and right arrows move to the previous or next tab and select it,
              wrapping at the ends; Home and End jump to the first and last."
    >
        <template #variants>
            <DemoBlock
                title="Underline bar, with counts and a tag"
                note="The selected tab is the primary ink with a 2px primary underline; the others are
                      muted ink. A count appears only above zero (Photos shows none), and a tag
                      marks a tab that holds something new."
            >
                <Tabs v-model="main" :items="sections" list-label="Job sections">
                    <template #overview>
                        <p class="text-muted-foreground p-3 text-sm">
                            {{ headline?.service }} · {{ headline?.bike }}
                        </p>
                    </template>
                    <template #parts>
                        <p class="text-muted-foreground p-3 text-sm">Three parts on the shelf.</p>
                    </template>
                    <template #photos>
                        <p class="text-muted-foreground p-3 text-sm">No photos yet.</p>
                    </template>
                    <template #notes>
                        <p class="text-muted-foreground p-3 text-sm">{{ headline?.note }}</p>
                    </template>
                </Tabs>
            </DemoBlock>

            <DemoBlock
                title="Pill bar nested in a panel"
                note="Two underlined bars on one screen read as one bar that has lost its place, so a
                      set inside a panel is drawn as pills: the selected pill is a wash with a primary
                      edge."
            >
                <Tabs v-model="nested" :items="sections" list-label="Job sections (outer)">
                    <template #parts>
                        <div class="p-3">
                            <Tabs
                                v-model="inner"
                                :items="kinds"
                                list-label="Parts (inner)"
                                variant="pill"
                            >
                                <template #all>
                                    <p class="text-muted-foreground pt-2 text-sm">Every part.</p>
                                </template>
                                <template #open>
                                    <p class="text-muted-foreground pt-2 text-sm">
                                        Parts still to arrive.
                                    </p>
                                </template>
                                <template #done>
                                    <p class="text-muted-foreground pt-2 text-sm">Fitted parts.</p>
                                </template>
                            </Tabs>
                        </div>
                    </template>
                </Tabs>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Focus"
                note="Press Tab to land on the bar, then the arrow keys. The focused tab takes the ring,
                      2px wide on a 2px gap of `--background`: without the gap a ring beside a
                      primary edge is the same colour as it. The scrolling bar reaches 4px past the
                      tabs, so it does not clip the ring, and the underline still meets the rule."
            >
                <Tabs v-model="focus" :items="sections" list-label="Focus me with the Tab key">
                    <template #parts>
                        <p class="text-muted-foreground p-3 text-sm">
                            The panel is focusable too, and draws the same ring.
                        </p>
                    </template>
                </Tabs>
            </DemoBlock>

            <DemoBlock
                title="More tabs than fit"
                note="The underline bar scrolls sideways rather than wrapping. Narrow the window and
                      step through with the arrow keys: the focused tab keeps its whole ring."
            >
                <div class="max-w-md">
                    <Tabs v-model="crowded" :items="many" list-label="Many sections">
                        <template #overview>
                            <p class="text-muted-foreground p-3 text-sm">
                                Nine tabs in a narrow column.
                            </p>
                        </template>
                    </Tabs>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Panels kept mounted"
                note="With `force-mount` every panel stays in the page and the ones not selected are
                      hidden, for a panel that would otherwise fetch again on every switch back."
            >
                <Tabs
                    v-model="kept"
                    :items="sections.slice(0, 2)"
                    list-label="Kept panels"
                    force-mount
                >
                    <template #overview>
                        <p class="text-muted-foreground p-3 text-sm">Overview stays mounted.</p>
                    </template>
                    <template #parts>
                        <p class="text-muted-foreground p-3 text-sm">So do the parts.</p>
                    </template>
                </Tabs>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Around a form's sections"
                note="A long form split into peers. The panel not shown is not in the tab order, so Tab
                      goes from the bar into the fields of the selected panel only."
            >
                <Tabs v-model="form" :items="formTabs" list-label="Job form" class="max-w-xl">
                    <template #customer>
                        <div class="grid gap-3 p-3">
                            <FormField v-slot="{ id }" label="Pick-up note">
                                <Input :id="id" v-model="note" />
                            </FormField>
                            <div class="flex items-center gap-2">
                                <Button>Save</Button>
                                <Button variant="outline">Cancel</Button>
                            </div>
                        </div>
                    </template>
                    <template #bike>
                        <p class="text-muted-foreground p-3 text-sm">{{ headline?.bike }}</p>
                    </template>
                </Tabs>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;Tabs v-model="section" :items="items" list-label="Job sections"&gt;
  &lt;template #overview&gt;...&lt;/template&gt;
&lt;/Tabs&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
