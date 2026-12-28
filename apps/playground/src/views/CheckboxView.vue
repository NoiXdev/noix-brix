<script setup lang="ts">
import { Button, Checkbox, CheckboxField, FormField, Input, Label } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const off = ref(false);
const on = ref(true);
const focusOn = ref(true);
const mixed = ref<boolean | 'indeterminate'>('indeterminate');

const parts = ref([
    { name: 'New brake pads', done: true },
    { name: 'Cable and housing', done: false },
    { name: 'Chain', done: false },
]);
const allDone = (): boolean | 'indeterminate' => {
    const done = parts.value.filter((part) => part.done).length;
    if (done === 0) return false;
    return done === parts.value.length ? true : 'indeterminate';
};
const setAll = (value: boolean) => {
    for (const part of parts.value) part.done = value;
};

const tell = ref(true);
const wash = ref(false);
const note = ref('');

const notify = ref(true);
const invoice = ref(false);
const terms = ref(false);
</script>

<template>
    <FamilyPage
        family="checkbox"
        crumb="Controls · Checkbox"
        title="Checkbox"
        lead="One box for one yes-or-no answer, or for picking items from a list. A box that stands for
              a group of boxes can also be half-ticked; that state is display only, and a click on
              it always answers with a plain true or false."
    >
        <template #variants>
            <DemoBlock
                title="Unchecked, checked and half-ticked"
                note="The fill is the theme's `--primary` and the tick is `--primary-foreground`, so
                      in dark mode the box turns light and the tick turns dark with no `dark:` class
                      anywhere. The resting edge is `--muted-foreground`."
            >
                <div class="flex items-center gap-6">
                    <Checkbox v-model="off" aria-label="Unchecked" />
                    <Checkbox v-model="on" aria-label="Checked" />
                    <Checkbox v-model="mixed" aria-label="Half-ticked" />
                </div>
            </DemoBlock>
            <DemoBlock
                title="A group and its parent"
                note="The top box shows how many of the jobs below are done. Click it and it answers
                      true; this page turns that into all done, or none."
            >
                <div class="grid max-w-sm gap-2">
                    <Label class="font-semibold">
                        <Checkbox
                            :model-value="allDone()"
                            @update:model-value="(v) => setAll(allDone() === true ? false : v)"
                        />
                        Parts for the Cargo bike
                    </Label>
                    <Label v-for="part in parts" :key="part.name" class="ml-6">
                        <Checkbox v-model="part.done" />
                        {{ part.name }}
                    </Label>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Focus, disabled, and disabled and checked"
                note="Tab to the first two boxes to see the ring. `--ring` is the same colour as the checked
                      fill in most themes, so the ring sits 2px off the box, on a gap of
                      `--background`; the second box is checked so you can see it hold. A disabled box
                      keeps its fill at half strength, and its label dims with it."
            >
                <div class="grid max-w-sm gap-3">
                    <Label>
                        <Checkbox v-model="off" />
                        Focus me with the Tab key
                    </Label>
                    <Label>
                        <Checkbox v-model="focusOn" />
                        Focus me too, I am already checked
                    </Label>
                    <div class="flex items-center gap-2">
                        <Checkbox id="checkbox-locked" :model-value="false" disabled class="peer" />
                        <Label for="checkbox-locked">Booked by another mechanic</Label>
                    </div>
                    <div class="flex items-center gap-2">
                        <Checkbox
                            id="checkbox-locked-on"
                            :model-value="true"
                            disabled
                            class="peer"
                        />
                        <Label for="checkbox-locked-on">Already invoiced</Label>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Size comes from the caller"
                note="The default is 20px. A caller class wins over it, so a roomier box on a touch
                      surface is one class."
            >
                <div class="flex items-center gap-6">
                    <Checkbox v-model="on" aria-label="Default size" />
                    <Checkbox v-model="on" class="h-6 w-6" aria-label="Larger" />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A box inside its label, among fields"
                note="A box is more often wrapped by its label than placed beside one: the whole
                      line is the click target, with no `for` and no `id` to keep in step. The
                      first field is a real form field."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField v-slot="{ id }" label="Pick-up note">
                        <Input :id="id" v-model="note" placeholder="Call before noon" />
                    </FormField>
                    <Label>
                        <Checkbox v-model="tell" />
                        Tell the customer when it is done
                    </Label>
                    <Label>
                        <Checkbox v-model="wash" />
                        Wash the bike before it goes back
                    </Label>
                    <div class="flex items-center gap-2">
                        <Button>Save</Button>
                        <Button variant="outline">Cancel</Button>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A box with its label and a line under it"
                note="`CheckboxField` is the switch field's leading row with a box in it, for an option
                      that is saved with its form. A press on the label or on the line under it ticks
                      the box. An error is drawn under the row in `--destructive` and gives the box a
                      full-strength destructive edge; a reason keeps the box focusable and says why
                      it cannot change."
            >
                <div class="grid max-w-md gap-4">
                    <CheckboxField
                        v-model="notify"
                        label="Notify the customer"
                        description="Sends an email when the job is marked done."
                    />
                    <CheckboxField
                        v-model="terms"
                        label="The customer agreed to the repair quote"
                        error="Confirm the quote before the bike goes on the stand."
                    />
                    <CheckboxField
                        v-model="invoice"
                        label="Send the invoice by post"
                        description="A printed copy goes out with the next delivery."
                        disabled-reason="The customer has no postal address on file."
                    />
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;Label&gt;
    &lt;Checkbox v-model="tell" /&gt;
    Tell the customer when it is done
&lt;/Label&gt;

The tick and the dash are slots, `check` and `indeterminate`:
&lt;Checkbox v-model="tell"&gt;&lt;template #check&gt;…&lt;/template&gt;&lt;/Checkbox&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
