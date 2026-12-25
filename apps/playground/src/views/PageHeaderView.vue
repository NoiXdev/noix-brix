<script setup lang="ts">
import { Avatar, Badge, Button, Card, PageHeader, Tabs } from '@noix-dev/brix-vue';
import { computed, getCurrentInstance } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

// The tabs are links (`kind="links"`, as the page draws them): each goes to its own address, and
// the active one is read back from it. Here the address is the hash, on the router where there is
// one. The actions are drawn from the same value, so they follow the tab.
const instance = getCurrentInstance();
const tab = computed(() => (instance?.proxy?.$route?.hash ?? '').replace('#job-', '') || 'work');
const tabs = [
    { value: 'work', label: 'Work', to: '#job-work' },
    { value: 'parts', label: 'Parts', to: '#job-parts' },
    { value: 'history', label: 'History', to: '#job-history' },
];
</script>

<template>
    <FamilyPage
        family="page-header"
        crumb="Structure & overlays · Page header"
        title="Page header"
        lead="The head of a record or settings page: a back link, a real heading with badges beside
              it, a description line, the page's actions and its tabs. Inside a page-shape marker
              the page density axis moves it."
    >
        <template #variants>
            <DemoBlock
                title="A job record"
                note="Job #1042 inside a `data-brix-page-shape` card, so the appearance picker's
                      page density moves its padding and its heading. The badges sit beside the
                      heading and are not part of it; the tabs are links to the job's pages, and
                      the actions follow the active one: the page holds the tab's value and draws
                      both from it, so the header owns no tab state. The heading is an `h2`
                      because this page has its own `h1`."
            >
                <Card data-brix-page-shape class="gap-0 py-0">
                    <PageHeader
                        title="#1042 Brake service"
                        title-as="h2"
                        description="Mara Linden · city bike · booked in on Monday"
                        back-to="/jobs"
                        back-label="Jobs"
                    >
                        <template #badges>
                            <Badge tone="info">On the bench</Badge>
                            <Badge tone="warning">Waiting for parts</Badge>
                        </template>
                        <template #actions>
                            <Button variant="outline">Print</Button>
                            <Button v-if="tab === 'work'">Mark ready</Button>
                            <Button v-else-if="tab === 'parts'">Order a part</Button>
                        </template>
                        <template #tabs>
                            <Tabs kind="links" :model-value="tab" :items="tabs" list-label="Job" />
                        </template>
                    </PageHeader>
                </Card>
            </DemoBlock>
            <DemoBlock
                title="A visual before the name"
                note="The `leading` slot sits before the title block, outside the heading, centred
                      against the heading and the description. The avatar names the customer
                      already, so it is `decorative`; a picture that says something carries its own
                      name. The heading's name stays the title."
            >
                <Card data-brix-page-shape class="gap-0 py-0">
                    <PageHeader
                        title="Mara Linden"
                        title-as="h2"
                        description="Customer since 2019 · 3 bikes on file"
                    >
                        <template #leading>
                            <Avatar name="Mara Linden" size="lg" decorative />
                        </template>
                        <template #badges>
                            <Badge tone="success">Regular</Badge>
                        </template>
                        <template #actions>
                            <Button variant="outline">New job</Button>
                        </template>
                    </PageHeader>
                </Card>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A heading alone"
                note="No back link, no badges, no actions: the head draws the heading and nothing
                      else. `title-as` makes it an `h2` here, because this page has its own `h1`."
            >
                <PageHeader title="Workshop settings" title-as="h2" />
            </DemoBlock>
        </template>

        <template #form>
            <PageHeader
                title="New customer"
                title-as="h2"
                back-to="/customers"
                back-label="Customers"
            >
                <template #actions>
                    <Button type="submit">Save</Button>
                </template>
            </PageHeader>
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;PageHeader title="#1042 Brake service" back-to="/jobs" back-label="Jobs"&gt;
    &lt;template #badges&gt;&lt;Badge tone="info"&gt;On the bench&lt;/Badge&gt;&lt;/template&gt;
    &lt;template #actions&gt;&lt;Button&gt;Mark ready&lt;/Button&gt;&lt;/template&gt;
&lt;/PageHeader&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
