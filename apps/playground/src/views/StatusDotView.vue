<script setup lang="ts">
import { BuildStamp, Button, FormField, Input, StatusDot } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { jobCategories } from '../fixtures/jobCategories';

const tones = ['success', 'warning', 'danger', 'neutral', 'info'] as const;
const tag = ref('T-1042');
</script>

<template>
    <FamilyPage
        family="status-dot"
        crumb="Application · Status dot"
        title="Status dot"
        lead="A small dot in a tone beside a label, for the state of something the application
              depends on. The dot is decoration: the words say the state, aloud when it is fine and
              on screen when it is not."
    >
        <template #variants>
            <DemoBlock
                title="Tones"
                note="Fine, slow, down, unknown and active. Only the fine state keeps one word on screen; its word is read, not printed. Unknown is the one hollow dot."
            >
                <div class="flex flex-wrap items-center gap-5 text-xs">
                    <StatusDot v-for="tone in tones" :key="tone" label="Server" :tone="tone" />
                </div>
            </DemoBlock>
            <DemoBlock
                title="With a title"
                note="A title makes the item a tab stop with the detail in a tooltip. Without one, nothing is focusable."
            >
                <div class="flex flex-wrap items-center gap-5 text-xs">
                    <StatusDot label="Server" tone="success" title="Checked 12 s ago" />
                    <StatusDot label="Live updates" tone="danger" title="No answer since 14:02" />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Colour tones"
                note="The job categories, each in the colour stored for it, as a legend. A colour says no state, so no word follows the label; the dot is the colour's derived mark, always filled."
            >
                <ul aria-label="Job categories" class="grid gap-1.5 text-xs">
                    <li v-for="category in jobCategories" :key="category.name">
                        <StatusDot :label="category.name" :tone="{ colour: category.colour }" />
                    </li>
                </ul>
            </DemoBlock>
            <DemoBlock
                title="A swatch beside large text"
                note="At xl the dot is 20px, for a wall display that lists entries in 24px type. Colour tones, drawn decorative because the words beside them say what each one is."
            >
                <ul aria-label="Job categories, large" class="grid gap-2 text-2xl">
                    <li
                        v-for="category in jobCategories"
                        :key="category.name"
                        class="flex items-center gap-3"
                    >
                        <StatusDot
                            label=""
                            decorative
                            size="xl"
                            :tone="{ colour: category.colour }"
                        />
                        {{ category.name }}
                    </li>
                </ul>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="In a page footer"
                note="On the page ground at the stamp's size, in the stamp's secondary ink, beside a build stamp."
            >
                <div
                    class="text-muted-foreground flex flex-wrap items-baseline gap-x-2.5 text-[10px]"
                >
                    <BuildStamp version="1.8.2" commit="4f2a91c" />
                    <StatusDot label="Server" tone="success" size="sm" />
                    <StatusDot label="Live updates" tone="warning" size="sm" />
                    <StatusDot label="Printer" size="sm" />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a form's action"
                note="A form that saves to the server says, beside its button, whether the server can be reached."
            >
                <form class="grid max-w-sm gap-3" @submit.prevent>
                    <FormField v-slot="{ id }" label="Tag number">
                        <Input :id="id" v-model="tag" />
                    </FormField>
                    <div class="flex items-center gap-3">
                        <Button type="submit" size="sm">Save</Button>
                        <StatusDot label="Server" tone="success" class="text-xs" />
                    </div>
                </form>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
