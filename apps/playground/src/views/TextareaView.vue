<script setup lang="ts">
import {
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    Checkbox,
    FormField,
    Label,
    LimitedTextarea,
    Textarea,
} from '@noix-dev/brix-vue';
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const plain = ref('The rear derailleur hanger is bent and the cable is frayed at the clamp.');
const invalid = ref('Fix');

const LIMIT = 80;
const resting = ref('Chain stretched, replace with the new one.');
const reached = ref('x'.repeat(LIMIT));
const over = ref(
    'Front wheel out of true, rear tyre worn through, brake cable frayed, and the saddle rail is cracked.',
);

// A field to type into, with a record of everything its counter said aloud.
const typed = ref('Type past the limit of eighty characters to see both states.');
const demo = useTemplateRef<HTMLElement>('demo');
const spoken = ref<string[]>([]);
let observer: MutationObserver | undefined;
onMounted(() => {
    const region = demo.value?.querySelector('[aria-live="polite"]');
    if (!region) return;
    observer = new MutationObserver(() => {
        const text = region.textContent?.trim();
        if (text) spoken.value.push(text);
    });
    observer.observe(region, { childList: true, characterData: true, subtree: true });
});
onBeforeUnmount(() => observer?.disconnect());

const notes = ref('Customer wants the bike back before Friday.');
const notify = ref(true);
const saved = ref(false);
</script>

<template>
    <FamilyPage
        family="textarea"
        crumb="Controls · Textarea"
        title="Textarea"
        lead="A multi-line field, and a limited one that shows how far a text is from its limit
              without ever cutting it. At the limit the field takes a warning wash; over it, the
              same wash with a destructive edge. Both are roles, so they follow the theme and the
              mode on their own."
    >
        <template #variants>
            <DemoBlock
                title="The plain field"
                note="The same edge, focus ring and invalid tokens as `Input`, in a taller box that
                      grows with its content. Click in to see the ring."
            >
                <div class="grid max-w-xl gap-3">
                    <Textarea v-model="plain" aria-label="Job notes" />
                    <Textarea placeholder="What is wrong with it?" aria-label="Empty field" />
                    <Textarea v-model="invalid" aria-invalid="true" aria-label="Invalid field" />
                    <Textarea model-value="Disabled" disabled aria-label="Disabled field" />
                    <Textarea model-value="Read only" readonly aria-label="Read only field" />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Limited, in each of its three states"
                note="The limit is 80 characters. The text is never cut: a pasted text stays whole and
                      the field says how far over it is. The count is trimmed, as a server trims."
            >
                <div class="grid max-w-xl gap-4">
                    <LimitedTextarea
                        v-model="resting"
                        :limit="LIMIT"
                        aria-label="Below the limit"
                    />
                    <LimitedTextarea v-model="reached" :limit="LIMIT" aria-label="At the limit" />
                    <LimitedTextarea v-model="over" :limit="LIMIT" aria-label="Over the limit" />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Type past the limit"
                note="The counter speaks when a threshold is crossed, not at every keystroke. The log
                      records what its live region announced: once on reaching the limit, once on
                      going over, and nothing while the excess grows."
            >
                <div ref="demo" class="grid max-w-xl gap-3">
                    <LimitedTextarea
                        v-model="typed"
                        :limit="LIMIT"
                        aria-label="Type here"
                        rows="3"
                    />
                    <div class="text-xs">
                        <span class="text-muted-foreground font-semibold">Announced so far</span>
                        <ol class="mt-1 grid gap-0.5" data-testid="announce-log">
                            <li v-if="spoken.length === 0" class="text-muted-foreground">
                                Nothing yet.
                            </li>
                            <li v-for="(line, index) in spoken" :key="index">{{ line }}</li>
                        </ol>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Wording overridden"
                note="The words come from the label contract. A prop still overrides them for one
                      field: `reached-text` and `over-text`, which receives the excess."
            >
                <div class="max-w-xl">
                    <LimitedTextarea
                        :model-value="'x'.repeat(LIMIT + 7)"
                        :limit="LIMIT"
                        reached-text="That is all there is room for."
                        :over-text="(excess: number) => `${excess} too many to print on the tag.`"
                        aria-label="Wording overridden"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="With a label, a hint and its neighbours"
                note="A `form-field` hands the control its `id` and `describedBy`; the limited field
                      adds its counter after any description it is given, so the limit is read on
                      focus."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField label="Job notes">
                        <template #default="{ id, describedBy }">
                            <LimitedTextarea
                                :id="id"
                                v-model="notes"
                                :limit="LIMIT"
                                :aria-describedby="describedBy"
                                rows="3"
                            />
                        </template>
                        <template #note>
                            <p class="text-muted-foreground text-xs">
                                Printed on the tag that hangs off the handlebar.
                            </p>
                        </template>
                    </FormField>
                    <FormField label="Internal remark" error="A remark is required.">
                        <template #default="{ id, describedBy }">
                            <Textarea
                                :id="id"
                                :aria-describedby="describedBy"
                                aria-invalid="true"
                            />
                        </template>
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Checkbox id="notify-customer" v-model="notify" />
                        <Label for="notify-customer">Tell the customer when it is done</Label>
                    </div>
                    <div class="flex items-center gap-2">
                        <Button @click="saved = true">Save</Button>
                        <Button variant="outline" @click="saved = false">Cancel</Button>
                        <span v-if="saved" class="text-muted-foreground text-xs">Saved.</span>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock
                title="In a card"
                note="The field is full width, and the counter sits under it."
            >
                <Card class="max-w-xl">
                    <CardHeader>
                        <CardTitle>Hand-over note</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <LimitedTextarea
                            v-model="notes"
                            :limit="LIMIT"
                            aria-label="Hand-over note"
                            rows="3"
                        />
                    </CardContent>
                </Card>
            </DemoBlock>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;LimitedTextarea v-model="notes" :limit="80" /&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
