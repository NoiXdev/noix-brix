<script setup lang="ts">
import { Input, Label, SectionNav, type SectionNavEntry } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const job: (SectionNavEntry & { text: string })[] = [
    {
        id: 'job-overview',
        label: 'Overview',
        text: 'Customer Mara Linden, booked in on 4 December, collect by Friday.',
    },
    {
        id: 'job-brakes',
        label: 'Brakes',
        text: 'Front pads at 1 mm, rear cable frayed at the lever. Pads and cable replaced, bled the front calliper.',
    },
    {
        id: 'job-drivetrain',
        label: 'Drivetrain',
        badge: { text: '2', tone: 'warning', label: '2 open questions' },
        text: 'Chain at 0.75 % stretch. Two open questions for the customer.',
    },
    {
        id: 'job-wheels',
        label: 'Wheels',
        text: 'Rear wheel trued, two spokes replaced. Tyres at 4 bar.',
    },
    {
        id: 'job-history',
        label: 'History',
        badge: { text: '14', tone: 'neutral', label: '14 entries' },
        text: 'Fourteen entries since the bike was first booked in, in 2021.',
    },
];
const sections: SectionNavEntry[] = job.map(({ id, label, badge }) => ({ id, label, badge }));
const current = ref<string>();

const form: SectionNavEntry[] = [
    { id: 'edit-customer', label: 'Customer' },
    { id: 'edit-bike', label: 'Bike' },
];
</script>

<template>
    <FamilyPage
        family="section-nav"
        crumb="Structure & overlays · Section nav"
        title="Section nav"
        lead="Links to the sections of one long page, marking the section in view. It sits beside the
              content, in a column that sticks; following a link scrolls there, moves the focus to
              the section's heading and replaces the address's hash. Below a breakpoint it is one
              button that opens a menu of the sections."
    >
        <template #variants>
            <DemoBlock
                title="A repair job"
                :note="`The section whose heading has reached the line under the top bar is marked, and a followed section is always the marked one; at the page's end the last one is. Current: ${current ?? 'not computed yet'}.`"
            >
                <!-- The playground's own top bar is 48px and sticky, and writes no frame bar height,
                     so the demo writes it: the nav's line is then 56px, the column sticks there and
                     the sections' scroll margin is the same 56px. -->
                <div
                    class="grid grid-cols-[170px_minmax(0,1fr)] items-start gap-7"
                    style="--brix-frame-bar-height: 48px"
                >
                    <div class="sticky top-14 self-start">
                        <SectionNav v-model:current="current" :sections="sections" />
                    </div>
                    <div class="grid gap-6">
                        <section
                            v-for="section in job"
                            :id="section.id"
                            :key="section.id"
                            class="min-h-[320px] scroll-mt-14"
                        >
                            <h3 class="text-[15px] font-semibold">{{ section.label }}</h3>
                            <p class="text-muted-foreground mt-1 text-[13px]">{{ section.text }}</p>
                        </section>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Narrow"
                note="Below `narrowBelow` the nav is one button in the flow, named after the section
                      in view; it opens a menu of the sections. This one narrows below `2xl`, so it
                      shows on most screens; the default is `lg`."
            >
                <div class="max-w-sm">
                    <SectionNav :sections="sections" narrow-below="2xl" />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <div class="grid grid-cols-[140px_minmax(0,1fr)] items-start gap-6">
                <SectionNav :sections="form" label="In this form" />
                <div class="grid gap-6">
                    <section id="edit-customer" class="grid gap-1.5">
                        <h3 class="text-[14px] font-semibold">Customer</h3>
                        <Label for="edit-customer-name">Name</Label>
                        <Input id="edit-customer-name" model-value="Mara Linden" />
                    </section>
                    <section id="edit-bike" class="grid gap-1.5">
                        <h3 class="text-[14px] font-semibold">Bike</h3>
                        <Label for="edit-bike-name">Bike</Label>
                        <Input id="edit-bike-name" model-value="City bike, 2019" />
                    </section>
                </div>
            </div>
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;SectionNav v-model:current="current" :sections="sections" /&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
