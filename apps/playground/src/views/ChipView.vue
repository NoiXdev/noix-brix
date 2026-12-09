<script setup lang="ts">
import type { StateTone } from '@noix-dev/brix-vue';
import {
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    Chip,
    FormField,
    Input,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const tones: { label: string; tone: StateTone }[] = [
    { label: 'Draft', tone: 'neutral' },
    { label: 'In workshop', tone: 'info' },
    { label: 'Ready', tone: 'success' },
    { label: 'Waiting for part', tone: 'warning' },
    { label: 'Overdue', tone: 'danger' },
];

const START = ['road bike', 'tubeless', 'e-bike'];
const tags = ref([...START]);
const remove = (tag: string): void => {
    tags.value = tags.value.filter((t) => t !== tag);
};

const filters = [
    { key: 'all', label: 'All', count: 63 },
    { key: 'repairs', label: 'Repairs', count: 41 },
    { key: 'services', label: 'Services', count: 17 },
    { key: 'builds', label: 'Builds', count: 5 },
    { key: 'returns', label: 'Returns', count: 0, disabled: true },
];
const chosen = ref('all');

const GLYPH = 'M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10';
</script>

<template>
    <FamilyPage
        family="chip"
        crumb="Display · Chip"
        title="Chip"
        lead="A small rounded label in three kinds. A static chip is a value to read, a removable one
              adds a remove button, and a toggle is a filter that is pressed or not. The first two
              take one of the five semantic tones; a toggle is outlined at rest and filled when
              pressed."
    >
        <template #variants>
            <DemoBlock
                title="Five tones"
                note="Static chips, on the page and then on a card. A filled chip has no edge: the
                      fill is the fact."
            >
                <div class="grid gap-4">
                    <div class="flex flex-wrap items-center gap-2">
                        <Chip v-for="t in tones" :key="t.label" :label="t.label" :tone="t.tone" />
                    </div>
                    <Card class="max-w-xl">
                        <CardHeader>
                            <CardTitle>On a card</CardTitle>
                        </CardHeader>
                        <CardContent class="flex flex-wrap items-center gap-2">
                            <Chip
                                v-for="t in tones"
                                :key="t.label"
                                :label="t.label"
                                :tone="t.tone"
                            />
                        </CardContent>
                    </Card>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Icon and count"
                note="A leading glyph at 13px, and a count after the label in bold figures."
            >
                <div class="flex flex-wrap items-center gap-2">
                    <Chip
                        v-for="t in tones"
                        :key="t.label"
                        :label="t.label"
                        :tone="t.tone"
                        :count="12"
                    >
                        <template #icon>
                            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path :d="GLYPH" />
                            </svg>
                        </template>
                    </Chip>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Removable"
                note="A live list of three tags. The chip never removes itself: the remove button
                      (press, Delete or Backspace) asks, and the list drops it. Tab to one and
                      remove it from the keyboard: focus moves on to the next chip, else the
                      previous one."
            >
                <div class="grid gap-3">
                    <div class="flex min-h-7 flex-wrap items-center gap-2">
                        <Chip
                            v-for="tag in tags"
                            :key="tag"
                            :label="tag"
                            kind="removable"
                            @remove="remove(tag)"
                        />
                    </div>
                    <div>
                        <Button variant="outline" size="sm" @click="tags = [...START]"
                            >Reset</Button
                        >
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Toggle"
                note="A single-select filter: one chip is pressed at a time. A pressed chip is
                      filled with the primary colour, and the focus ring keeps its gap in both
                      states. `Returns` has nothing in it and is disabled."
            >
                <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Job type">
                    <Chip
                        v-for="f in filters"
                        :key="f.key"
                        :label="f.label"
                        :count="f.count"
                        :disabled="f.disabled"
                        kind="toggle"
                        :pressed="chosen === f.key"
                        @update:pressed="chosen = f.key"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Locked and disabled"
                note="A locked chip has no remove button and keeps full strength; its reason is read
                      by assistive technology, in the chip's own text. A disabled chip fades and
                      takes its button out of use."
            >
                <div class="flex flex-wrap items-center gap-2">
                    <Chip
                        label="warranty"
                        kind="removable"
                        locked
                        locked-reason="Added automatically"
                    />
                    <Chip label="Archived" disabled />
                    <Chip label="Stale tag" kind="removable" disabled />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Tags under a field"
                note="The tags a job already carries sit under the field that adds more; the first is
                      locked because the workshop system put it there."
            >
                <div class="grid max-w-md gap-3">
                    <FormField label="Add a tag">
                        <template #default="{ id, describedBy }">
                            <Input :id="id" model-value="" :aria-describedby="describedBy" />
                        </template>
                    </FormField>
                    <div class="flex flex-wrap items-center gap-2">
                        <Chip
                            label="warranty"
                            kind="removable"
                            locked
                            locked-reason="Added automatically"
                        />
                        <Chip label="road bike" kind="removable" />
                        <Chip label="tubeless" kind="removable" />
                    </div>
                </div>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
