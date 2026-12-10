<script setup lang="ts">
import { Badge, Button, Card, PageHeader, Tabs } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const tab = ref('work');
const tabs = [
    { value: 'work', label: 'Work' },
    { value: 'parts', label: 'Parts' },
    { value: 'history', label: 'History' },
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
                      heading and are not part of it."
            >
                <Card data-brix-page-shape class="gap-0 py-0">
                    <PageHeader
                        title="#1042 Brake service"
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
                            <Button>Mark ready</Button>
                        </template>
                        <template #tabs>
                            <Tabs v-model="tab" :items="tabs" list-label="Job" />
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
