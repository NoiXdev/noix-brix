<script setup lang="ts">
import {
    Button,
    ConfirmDialog,
    FormField,
    Input,
    PanelStack,
    type PanelStackPanel,
} from '@noix-dev/brix-vue';
import { RichEditor } from '@noix-dev/brix-vue/rich-editor';
import { reactive, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const jobs = [
    { id: '1042', work: 'New rear tyre', name: 'Ida Brandt' },
    { id: '1043', work: 'Brakes bled', name: 'Otto Lind' },
    { id: '1044', work: 'Wheel trued', name: 'Lene Krog' },
    { id: '1045', work: 'Chain and cassette', name: 'Arne Voss' },
    { id: '1046', work: 'Bottom bracket', name: 'Mira Holt' },
    { id: '1047', work: 'Lights fitted', name: 'Jens Falk' },
    { id: '1048', work: 'Frame check', name: 'Tilda Rehm' },
];
const parts = Array.from({ length: 24 }, (_, index) => `Part ${index + 1}: on the bench`);

const notes = ref<PanelStackPanel[]>([]);
const minimised = ref<string[]>([]);
const drafts = reactive(new Map<string, { subject: string; text: string }>());
const asked = ref<string | null>(null);

function write(job: (typeof jobs)[number]): void {
    if (notes.value.some((note) => note.id === job.id)) {
        minimised.value = minimised.value.filter((id) => id !== job.id);
        return;
    }
    drafts.set(job.id, { subject: `Job ${job.id}: ${job.work}`, text: `<p>Dear ${job.name},</p>` });
    notes.value = [...notes.value, { id: job.id, title: `Note to ${job.name}` }];
}
function drop(id: string): void {
    notes.value = notes.value.filter((note) => note.id !== id);
    asked.value = null;
}

const frame = ref<HTMLElement | null>(null);
const shown = ref<PanelStackPanel[]>(
    jobs.slice(0, 6).map((job) => ({ id: job.id, title: `Note to ${job.name}` })),
);
const workOf = (id: string): string => jobs.find((job) => job.id === id)?.work ?? '';
const bars = ref<string[]>(shown.value.map((note) => note.id));
const idle = (): void => {};
</script>

<template>
    <FamilyPage
        family="panel-stack"
        crumb="Structure & overlays · Panel stack"
        title="Panel stack"
        lead="Panels side by side at the foot of the page, which stays in use beside them. Each folds
              to a small bar, or grows into a dialog, and stays as it was left."
    >
        <template #variants>
            <DemoBlock
                title="Write to several customers"
                note="Open more notes than fit: the one open longest folds to a bar, and the oldest
                      bars go into the menu at the start. Escape in a note minimises it. Enlarge one and
                      it is the same note in a dialog. Closing a
                      note asks first; that question is this page's, not the stack's. F6 goes from the page to a note and back."
            >
                <ul class="divide-border divide-y" data-testid="panel-stack-jobs">
                    <li v-for="job in jobs" :key="job.id" class="flex items-center gap-3 py-2">
                        <span class="text-muted-foreground w-12 text-xs">{{ job.id }}</span>
                        <span class="min-w-0 flex-1 truncate text-sm">{{ job.work }}</span>
                        <Button size="sm" variant="outline" @click="write(job)">
                            Write to {{ job.name }}
                        </Button>
                    </li>
                </ul>
                <PanelStack
                    v-model:minimised="minimised"
                    :panels="notes"
                    @close="(id: string) => (asked = id)"
                >
                    <template #panel="{ panel }">
                        <div class="grid gap-3 p-3.5">
                            <FormField v-slot="{ attrs }" label="Subject">
                                <Input v-model="drafts.get(panel.id)!.subject" v-bind="attrs" />
                            </FormField>
                            <RichEditor
                                v-model="drafts.get(panel.id)!.text"
                                :content-attributes="{ 'aria-label': 'Message' }"
                            />
                            <ul
                                tabindex="0"
                                aria-label="Parts on this job"
                                class="border-border focus-visible:ring-ring focus-visible:ring-offset-background h-28 overflow-y-auto rounded-md border p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                            >
                                <li v-for="part in parts" :key="part">{{ part }}</li>
                            </ul>
                            <Button class="justify-self-end" @click="drop(panel.id)">Send</Button>
                        </div>
                    </template>
                </PanelStack>
                <ConfirmDialog
                    :open="asked !== null"
                    title="Discard this note?"
                    confirm-label="Discard"
                    @update:open="(open: boolean) => !open && (asked = null)"
                    @confirm="asked !== null && drop(asked)"
                />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Bars and the menu"
                note="Drawn into a frame of its own, which the stack measures instead of the window. All six
                      start as bars; open one, or take one from the menu, and enlarge it. The page draws a
                      second line on each bar, and makes the panels 320 by 400."
            >
                <div
                    ref="frame"
                    class="border-border relative h-[600px] transform-gpu overflow-hidden [--brix-panel-stack-panel-height:400px] [--brix-panel-stack-panel-width:320px] rounded-lg border"
                >
                    <PanelStack
                        v-if="frame !== null"
                        v-model:minimised="bars"
                        :panels="shown"
                        :portal-target="frame"
                        @close="(id: string) => (shown = shown.filter((note) => note.id !== id))"
                    >
                        <template #panel="{ panel }">
                            <p class="p-3.5 text-sm">{{ panel.title }}: the bike is ready.</p>
                        </template>
                        <template #bar="{ panel }">
                            <span class="block truncate">{{ panel.title }}</span>
                            <span class="block truncate text-[11px]">{{ workOf(panel.id) }}</span>
                        </template>
                    </PanelStack>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <FormField
                v-slot="{ attrs }"
                label="Subject"
                hint="A form goes inside a panel; the panel is no field itself."
            >
                <Input v-bind="attrs" default-value="Job 1042: New rear tyre" />
            </FormField>
            <Button @click="idle">Save</Button>
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;PanelStack :panels="notes" @close="close"&gt;
    &lt;template #panel="{ panel }"&gt;&lt;NoteForm :id="panel.id" /&gt;&lt;/template&gt;
&lt;/PanelStack&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
