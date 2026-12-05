<script setup lang="ts">
import { Button, FormField, Input, SegmentedChoice } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const visibility = [
    { value: 'shop', label: 'Workshop' },
    { value: 'all', label: 'Everyone (internal)' },
    { value: 'customer', label: 'Customer' },
];
const twoWay = [
    { value: 'bench', label: 'On the bench' },
    { value: 'shelf', label: 'On the shelf' },
];
const withOffOne = [
    { value: 'shop', label: 'Workshop' },
    { value: 'all', label: 'Everyone (internal)', disabled: true },
    { value: 'customer', label: 'Customer' },
];

const three = ref('all');
const two = ref('bench');
const focus = ref('shop');
const offOne = ref('shop');
const locked = ref('customer');
const note = ref('');
const formVisibility = ref('shop');
</script>

<template>
    <FamilyPage
        family="segmented-choice"
        crumb="Controls · Segmented choice"
        title="Segmented choice"
        lead="One of a few options, all of them visible, for choices where seeing the alternatives is
              part of making the choice. It is a radio group: Tab lands on the chosen option once,
              and the arrow keys move to the next or previous option and choose it. Past three or
              four options a select is the better tool."
    >
        <template #variants>
            <DemoBlock
                title="Three options, and two"
                note="The chosen option is a wash of the section accent with the primary ink on it, and a
                      `--primary` edge: the wash alone is only 1.1-1.2:1 against the page, too faint
                      to say which is chosen. The others are muted ink."
            >
                <div class="flex flex-wrap items-center gap-4">
                    <SegmentedChoice
                        v-model="three"
                        :options="visibility"
                        group-label="Visibility"
                    />
                    <SegmentedChoice
                        v-model="two"
                        :options="twoWay"
                        group-label="Where the part is"
                        testid-prefix="where"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Focus, one option off, and all of it disabled"
                note="Tab to the first group: the chosen option takes the ring, 2px off its edge on a
                      gap of `--background`. Press the right arrow to move and choose, Home and End to
                      jump. In the second group the arrows step over the disabled option. A disabled
                      group fades to about half strength and takes no keys."
            >
                <div class="grid max-w-xl gap-3">
                    <SegmentedChoice
                        v-model="focus"
                        :options="visibility"
                        group-label="Focus me with the Tab key"
                        testid-prefix="focus"
                    />
                    <SegmentedChoice
                        v-model="offOne"
                        :options="withOffOne"
                        group-label="One option off"
                        testid-prefix="off"
                    />
                    <SegmentedChoice
                        v-model="locked"
                        :options="visibility"
                        group-label="Disabled"
                        disabled
                        testid-prefix="locked"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Among its neighbours"
                note="The group is named by its own group label, so the form field's label is there for
                      the eye; a label cannot point at a group, only at one control."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField v-slot="{ id }" label="Pick-up note">
                        <Input :id="id" v-model="note" placeholder="Call before noon" />
                    </FormField>
                    <FormField v-slot="{ id, describedBy }" label="Who can read this note">
                        <SegmentedChoice
                            :id="id"
                            v-model="formVisibility"
                            :options="visibility"
                            group-label="Who can read this note"
                            :aria-describedby="describedBy"
                            testid-prefix="form"
                        />
                    </FormField>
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
                ><code>&lt;SegmentedChoice
    v-model="visibility"
    :options="[{ value: 'shop', label: 'Workshop' }]"
    group-label="Who can read this note"
/&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
