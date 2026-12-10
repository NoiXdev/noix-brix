<script setup lang="ts">
import {
    DescriptionList,
    DetailLayout,
    Input,
    Label,
    SectionNav,
    type DescriptionItem,
    type SectionNavEntry,
} from '@noix-dev/brix-vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const sections: SectionNavEntry[] = [
    { id: 'customer-contact', label: 'Contact' },
    { id: 'customer-bikes', label: 'Bikes' },
    {
        id: 'customer-jobs',
        label: 'Jobs',
        badge: { text: '2', tone: 'info', label: '2 open jobs' },
    },
    { id: 'customer-notes', label: 'Notes' },
];
const contact: DescriptionItem[] = [
    { label: 'Phone', value: '+44 20 7946 0181' },
    { label: 'Email', value: 'mara@example.org' },
    { label: 'Prefers', value: 'Text message' },
];
const bikes = ['City bike, 2019', 'Road bike, 2023', "Two children's bikes"];
</script>

<template>
    <FamilyPage
        family="detail-layout"
        crumb="Structure & overlays · Detail layout"
        title="Detail layout"
        lead="A record page's two columns: a narrow column that sticks under the frame's bar, for a
              section nav or a block of facts, beside the main column. Below a breakpoint the two
              stack, the narrow column first."
    >
        <template #variants>
            <DemoBlock
                title="A customer record"
                note="Mara Linden: the section nav on the left, the stage 2 description list and the
                      bikes in the main column. Below `lg` the nav moves above the content and
                      turns into its button, because both take the same breakpoint."
            >
                <!-- The playground's 48px sticky top bar writes no frame bar height, so the demo does:
                     the column sticks and the nav's line sits 8px under it, the sections' scroll
                     margin the same 56px. -->
                <DetailLayout style="--brix-frame-bar-height: 48px">
                    <template #nav>
                        <SectionNav :sections="sections" />
                    </template>
                    <div class="grid gap-6">
                        <section id="customer-contact" class="min-h-[240px] scroll-mt-14">
                            <h3 class="mb-2 text-[15px] font-semibold">Contact</h3>
                            <DescriptionList :items="contact" :columns="3" />
                        </section>
                        <section id="customer-bikes" class="min-h-[240px] scroll-mt-14">
                            <h3 class="mb-2 text-[15px] font-semibold">Bikes</h3>
                            <ul class="text-[13px]">
                                <li v-for="bike in bikes" :key="bike">{{ bike }}</li>
                            </ul>
                        </section>
                        <section id="customer-jobs" class="min-h-[240px] scroll-mt-14">
                            <h3 class="mb-2 text-[15px] font-semibold">Jobs</h3>
                            <p class="text-muted-foreground text-[13px]">
                                #1042 Brake service, #1047 Wheel truing.
                            </p>
                        </section>
                        <section id="customer-notes" class="min-h-[240px] scroll-mt-14">
                            <h3 class="mb-2 text-[15px] font-semibold">Notes</h3>
                            <p class="text-muted-foreground text-[13px]">
                                Collects on Fridays after five.
                            </p>
                        </section>
                    </div>
                </DetailLayout>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Stacked"
                note="`stack-below` set to `2xl`, so the columns stack on most screens: the column
                      comes first and does not stick."
            >
                <DetailLayout stack-below="2xl">
                    <template #nav>
                        <DescriptionList :items="contact.slice(0, 2)" />
                    </template>
                    <p class="text-[13px]">City bike, 2019 · Road bike, 2023</p>
                </DetailLayout>
            </DemoBlock>
        </template>

        <template #form>
            <DetailLayout>
                <template #nav>
                    <DescriptionList :items="contact.slice(0, 1)" />
                </template>
                <div class="grid gap-1.5">
                    <Label for="detail-customer-name">Name</Label>
                    <Input id="detail-customer-name" model-value="Mara Linden" />
                </div>
            </DetailLayout>
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;DetailLayout&gt;
    &lt;template #nav&gt;&lt;SectionNav :sections="sections" /&gt;&lt;/template&gt;
    …
&lt;/DetailLayout&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
