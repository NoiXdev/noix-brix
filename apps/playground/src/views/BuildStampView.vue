<script setup lang="ts">
import { BuildStamp, FormField, Input, StatusDot } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const tag = ref('T-1042');
</script>

<template>
    <FamilyPage
        family="build-stamp"
        crumb="Application · Build stamp"
        title="Build stamp"
        lead="Which build is on screen, as one small line for the foot of a navigation. The
              application hands the build in as props; with none, the line says DEV rather than
              borrowing a number."
    >
        <template #variants>
            <DemoBlock
                title="A build with a commit"
                note="The version, then the commit in a mono face. Hover the line for the tooltip."
            >
                <BuildStamp version="1.4.0" commit="9c7faf4" />
            </DemoBlock>
            <DemoBlock
                title="A build without a commit"
                note="A build cut where git was not there to ask. The version stands alone, with no
                      separator."
            >
                <BuildStamp version="1.4.0" :commit="null" />
            </DemoBlock>
            <DemoBlock
                title="With status items"
                note="Status dots handed in as one group after the build. In a 216px column they move under the version together; in a page footer they stay on one line."
            >
                <div class="grid gap-4">
                    <div class="bg-sidebar border-border w-[216px] rounded-lg border">
                        <BuildStamp version="1.8.2" commit="4f2a91c">
                            <template #status>
                                <StatusDot label="Server" tone="success" size="sm" />
                                <StatusDot label="Live updates" tone="danger" size="sm" />
                            </template>
                        </BuildStamp>
                    </div>
                    <BuildStamp version="1.8.2" commit="4f2a91c">
                        <template #status>
                            <StatusDot label="Server" tone="success" size="sm" />
                            <StatusDot label="Live updates" tone="danger" size="sm" />
                        </template>
                    </BuildStamp>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="No build"
                note="A dev server has no version to be honest about. The mark is a 10% wash of the
                      warning role with its on-wash ink."
            >
                <BuildStamp />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="At the foot of a navigation, beside a form"
                note="The stamp is not a form control; its neighbour in an application is the
                      navigation it ends, and the page next to that. Here it closes a narrow
                      sidebar, left-aligned with the links above it, with a form in the page
                      beside it."
            >
                <div class="border-border flex max-w-2xl overflow-hidden rounded-lg border">
                    <nav class="bg-sidebar border-border flex w-40 flex-col border-r py-2">
                        <span class="px-2.5 py-1.5 text-xs font-medium">Jobs</span>
                        <span class="text-muted-foreground px-2.5 py-1.5 text-xs">Parts</span>
                        <span class="flex-1" />
                        <BuildStamp version="1.4.0" commit="9c7faf4" />
                    </nav>
                    <div class="grid flex-1 gap-3 p-4">
                        <FormField v-slot="{ id }" label="Tag number">
                            <Input :id="id" v-model="tag" />
                        </FormField>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;BuildStamp :version="build?.version" :commit="build?.commit" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
