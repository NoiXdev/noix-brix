<script setup lang="ts">
import { currentLinkItem } from '@noix-dev/brix-core';
import { Button, FormField, Input, Tabs, type TabItem, type TabsChange } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import PathLinkDoor from '../components/PathLinkDoor.vue';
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

const manual = ref('overview');
const changes = ref<string[]>([]);
function logChange(value: string, change: TabsChange): void {
    manual.value = value;
    changes.value = [`${value} (${change.source})`, ...changes.value].slice(0, 4);
}

/** Three addresses of this page, one per repair-job section, told apart by the query. */
const jobLinks: TabItem[] = [
    { value: 'overview', label: 'Overview', to: '/tabs?job=overview' },
    { value: 'parts', label: 'Parts', to: '/tabs?job=parts', count: 3 },
    { value: 'history', label: 'History', to: '/tabs?job=history' },
];
const route = useRoute();
const jobSection = computed(() => {
    const job = route?.query.job;
    return typeof job === 'string' && jobLinks.some((item) => item.value === job)
        ? job
        : 'overview';
});

/** A customer's sections and the main sections of a customer-facing site, as paths. */
const customerLinks: TabItem[] = [
    { value: 'overview', label: 'Overview', to: '/customers/12' },
    { value: 'jobs', label: 'Jobs', to: '/customers/12/jobs' },
    { value: 'invoices', label: 'Invoices', to: '/customers/12/invoices' },
    { value: 'bikes', label: 'Bikes', to: '/customers/12/bikes' },
    { value: 'notes', label: 'Notes', to: '/customers/12/notes' },
    { value: 'documents', label: 'Documents', to: '/customers/12/documents' },
];
const mainLinks: TabItem[] = [
    { value: 'home', label: 'Home', to: '/' },
    { value: 'bikes', label: 'My bikes', to: '/bikes' },
    { value: 'bookings', label: 'Bookings', to: '/bookings' },
    { value: 'invoices', label: 'Invoices', to: '/invoices' },
];
// A child page of Jobs: the bar marks the section it is in.
const recordPath = ref('/customers/12/jobs/1042');
const sitePath = ref('/bikes/7');
const recordCurrent = computed(() => currentLinkItem(customerLinks, recordPath.value) ?? '');
const siteCurrent = computed(() => currentLinkItem(mainLinks, sitePath.value) ?? '');

const counted: TabItem[] = [
    { value: 'open', label: 'Open jobs', count: 3, countLabel: '3 waiting on the bench' },
    { value: 'waiting', label: 'Waiting for parts', count: 140 },
    { value: 'done', label: 'Done', count: 12 },
];
const countedValue = ref('open');

const jobTabs: TabItem[] = [
    { value: 'work', label: 'Work' },
    { value: 'checks', label: 'Checks', count: 12, countTone: 'info' },
    { value: 'alerts', label: 'Alerts', count: 3, countTone: 'danger' },
    { value: 'waiting', label: 'Waiting', count: 2, countTone: 'warning' },
    { value: 'history', label: 'History', count: 120, countTone: 'neutral' },
];
const strip: TabItem[] = [
    { value: 'work', label: 'Work' },
    { value: 'parts', label: 'Parts', count: 4, countTone: 'info' },
    { value: 'labour', label: 'Labour' },
    { value: 'checks', label: 'Checks', count: 12, countTone: 'info' },
    { value: 'alerts', label: 'Alerts', count: 3, countTone: 'danger' },
    { value: 'photos', label: 'Photos' },
    { value: 'customer', label: 'Customer' },
    { value: 'history', label: 'History' },
];
const locked: TabItem[] = [
    { value: 'work', label: 'Work' },
    { value: 'parts', label: 'Parts', count: 4, disabled: true },
    {
        value: 'invoice',
        label: 'Invoice',
        disabledReason: 'The invoice opens once the repair is done.',
    },
    { value: 'history', label: 'History' },
];
const lockedLine = ref('work');
const lockedPill = ref('work');
const toned = ref('alerts');
const wrapped = ref('work');
const phone = ref('alerts');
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
                title="Disabled tabs"
                note="Parts is `disabled` and Invoice has a `disabledReason`, shown in a tooltip on
                      hover and on keyboard focus and read as the tab's description. A disabled tab
                      is faded and cannot be chosen, by a press, Enter or Space, or the arrows; the
                      arrows still land on it, and its focus ring stays whole."
            >
                <div data-testid="tabs-disabled" class="grid gap-4">
                    <Tabs v-model="lockedLine" :items="locked" list-label="Job record, locked">
                        <template v-for="item in locked" :key="item.value" #[item.value]>
                            <p class="text-muted-foreground p-3 text-sm">
                                The {{ item.label }} section.
                            </p>
                        </template>
                    </Tabs>
                    <Tabs
                        v-model="lockedPill"
                        :items="locked"
                        list-label="Job record, locked pills"
                        variant="pill"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="More tabs than fit"
                note="The underline bar scrolls sideways rather than wrapping. Narrow the window and
                      step through with the arrow keys: the focused tab keeps its whole ring, and the
                      chosen tab is scrolled into view (the bar only, never the page)."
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
            <DemoBlock
                title="Manual activation"
                note='With `activation-mode="manual"` the arrows move focus only, and Enter or
                      Space selects. Every change says how it came, as the second argument of
                      `update:modelValue`: a page that keeps the tab in the URL replaces the entry on
                      `keyboard` and pushes one on `pointer`. The log shows the last four.'
            >
                <Tabs
                    :model-value="manual"
                    :items="sections"
                    list-label="Manual sections"
                    activation-mode="manual"
                    @update:model-value="logChange"
                />
                <p data-testid="tabs-change-log" class="text-muted-foreground mt-2 text-xs">
                    {{ changes.length > 0 ? changes.join(' · ') : 'No change yet.' }}
                </p>
            </DemoBlock>

            <DemoBlock
                title="Links"
                note='`kind="links"` draws a `nav` of links through the application&apos;s router,
                      here three addresses of this page. The current one carries
                      `aria-current="page"` and the active tab&apos;s look; the arrows do
                      nothing and each link is a tab stop of its own.'
            >
                <Tabs
                    :model-value="jobSection"
                    :items="jobLinks"
                    list-label="Repair job W-1042"
                    kind="links"
                />
                <p class="text-muted-foreground p-3 text-sm">
                    Showing the {{ jobSection }} section.
                </p>
            </DemoBlock>

            <DemoBlock
                title="Horizontal navigation: a record page"
                note="`currentLinkItem(items, path)` finds the current link from the path: the longest
                      address that is a segment prefix of it, so the child page `/customers/12/jobs/1042`
                      marks Jobs, and `/customers/120` would mark nothing. The bar stays blind to the
                      route; the page passes the result as `modelValue`. A press is handed to the
                      link door's `navigate`, which here only writes the path."
            >
                <div data-testid="tabs-record">
                    <PathLinkDoor v-model="recordPath">
                        <Tabs
                            :model-value="recordCurrent"
                            :items="customerLinks"
                            list-label="Customer sections"
                            kind="links"
                            overflow="scroll"
                        />
                    </PathLinkDoor>
                    <p class="text-muted-foreground p-3 text-sm" data-testid="tabs-record-path">
                        {{ recordPath }}
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Horizontal navigation: a top bar"
                note="The same bar in a top bar with `bar-class=&quot;border-b-0&quot;`, the bar's own
                      rule dropped for the top bar's. The root link names only `/`, so Home
                      does not mark every page."
            >
                <div
                    class="border-border flex h-[52px] items-center gap-4 rounded-lg border px-4"
                    data-testid="tabs-topbar"
                >
                    <span class="text-sm font-extrabold whitespace-nowrap">Spoke &amp; Chain</span>
                    <PathLinkDoor v-model="sitePath">
                        <Tabs
                            :model-value="siteCurrent"
                            :items="mainLinks"
                            list-label="Main"
                            kind="links"
                            bar-class="border-b-0"
                        />
                    </PathLinkDoor>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Count label and cap"
                note="`countLabel` is what a screen reader hears for the count, with the number hidden
                      from it. `count-cap` shows 99+ above 99, and the full number is read."
            >
                <Tabs
                    v-model="countedValue"
                    :items="counted"
                    list-label="Bench queues"
                    :count-cap="99"
                />
            </DemoBlock>

            <DemoBlock
                title="Toned counts"
                note="Each count names its state tone, drawn on an opaque page-coloured pill so it reads the same on the active pill's tint. History is capped at 99, and its full number is read."
            >
                <div data-testid="tabs-toned">
                    <Tabs
                        v-model="toned"
                        :items="jobTabs"
                        list-label="Job record"
                        :count-cap="99"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="A wrapping strip"
                note='`overflow="wrap"`: eight sections wrap into rows instead of scrolling, the rule stays under the last row.'
            >
                <div data-testid="tabs-wrapped" class="max-w-sm">
                    <Tabs
                        v-model="wrapped"
                        :items="strip"
                        list-label="Job record, all sections"
                        overflow="wrap"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="A menu on phones"
                note='`overflow="menu"`: below `md` the bar is one menu button naming the current tab and its count; each row carries its count as a hint. Narrow the window to see it.'
            >
                <div data-testid="tabs-phone">
                    <Tabs
                        v-model="phone"
                        :items="jobTabs"
                        list-label="Job record on a phone"
                        overflow="menu"
                        :count-cap="99"
                    >
                        <template v-for="item in jobTabs" :key="item.value" #[item.value]>
                            <p class="text-muted-foreground p-3 text-sm">
                                The {{ item.label }} section.
                            </p>
                        </template>
                    </Tabs>
                </div>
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
