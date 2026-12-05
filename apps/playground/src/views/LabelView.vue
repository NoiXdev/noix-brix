<script setup lang="ts">
import { Button, FormField, Input, Label } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const tag = ref('W-1054');
const note = ref('');
const formTag = ref('W-1054');
</script>

<template>
    <FamilyPage
        family="label"
        crumb="Controls · Label"
        title="Label"
        lead="The text that names a control. It is a real `label` element, so a click on it focuses
              the control it points at, and it dims itself beside a disabled control without the
              caller doing anything."
    >
        <template #variants>
            <DemoBlock
                title="Pointing at a control"
                note="Click the text of each label: focus moves to the field. The `for` attribute is
                      the whole mechanism."
            >
                <div class="grid max-w-sm gap-4">
                    <div class="grid gap-1.5">
                        <Label for="label-tag">Tag number</Label>
                        <Input id="label-tag" v-model="tag" />
                    </div>
                    <div class="grid gap-1.5">
                        <Label for="label-note">Pick-up note</Label>
                        <Input id="label-note" v-model="note" placeholder="Call before noon" />
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Beside a disabled control"
                note="A label that is a sibling of a `peer` control dims when that control is
                      disabled, and shows the not-allowed cursor."
            >
                <div class="flex max-w-sm items-center gap-2">
                    <input id="label-locked" type="checkbox" class="peer" disabled />
                    <Label for="label-locked">Booked by another mechanic</Label>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A label above a field, and beside a checkbox"
                note="On the `dense` page-density axis, from 1280px up, the label of a field moves
                      left of its control. A label beside a checkbox stays where it is."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField v-slot="{ id }" label="Tag number">
                        <Input :id="id" v-model="formTag" />
                    </FormField>
                    <div class="flex items-center gap-2">
                        <input id="label-form-notify" type="checkbox" checked />
                        <Label for="label-form-notify">Tell the customer when it is done</Label>
                    </div>
                    <div class="flex items-center gap-2">
                        <Button>Save</Button>
                        <Button variant="outline">Cancel</Button>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;Label for="tag"&gt;Tag number&lt;/Label&gt;
&lt;Input id="tag" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
