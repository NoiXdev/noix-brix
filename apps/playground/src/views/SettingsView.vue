<script setup lang="ts">
import { Input, SettingsCard, SettingsRow, Switch } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const name = ref('Spoke & Chain');
const saturdays = ref(true);
const closing = ref('25:30');
</script>

<template>
    <FamilyPage
        family="settings"
        crumb="Controls · Settings"
        title="Settings"
        lead="A settings row puts a setting's label and a line of help beside its control, with an
              error under the control; a settings card holds the rows under a heading. Below `sm`
              each row stacks, the label first."
    >
        <template #variants>
            <DemoBlock
                title="Workshop settings"
                note="An input that fills its column, a switch at the row's end, and a closing time
                      with an error. The help and the error both describe the control."
            >
                <SettingsCard
                    title="Opening hours"
                    description="Shown on receipts and in the booking confirmation."
                    class="max-w-3xl"
                >
                    <SettingsRow
                        v-slot="{ attrs }"
                        label="Workshop name"
                        help="Printed at the top of every receipt."
                    >
                        <Input v-bind="attrs" v-model="name" />
                    </SettingsRow>
                    <SettingsRow
                        v-slot="{ id, labelId, describedBy }"
                        label="Open on Saturdays"
                        help="Bookings can be made for Saturday mornings."
                        align="end"
                    >
                        <Switch
                            :id="id"
                            v-model="saturdays"
                            :aria-labelledby="labelId"
                            :aria-describedby="describedBy"
                        />
                    </SettingsRow>
                    <SettingsRow
                        v-slot="{ attrs }"
                        label="Closing time"
                        help="The last booking slot ends here."
                        error="Enter a time between 00:00 and 23:59."
                    >
                        <Input v-bind="attrs" v-model="closing" />
                    </SettingsRow>
                </SettingsCard>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Narrow"
                note="At 375px each row stacks: the label and its help above the control."
            >
                <SettingsCard title="Receipts" class="max-w-[375px]">
                    <SettingsRow v-slot="{ attrs }" label="Footer line" help="Under the total.">
                        <Input v-bind="attrs" model-value="Thank you for riding with us" />
                    </SettingsRow>
                </SettingsCard>
            </DemoBlock>
        </template>

        <template #form>
            <SettingsCard title="Contact" title-as="h3">
                <SettingsRow v-slot="{ attrs }" label="Phone">
                    <Input v-bind="attrs" model-value="+44 20 7946 0181" />
                </SettingsRow>
            </SettingsCard>
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;SettingsCard title="Opening hours"&gt;
    &lt;SettingsRow v-slot="{ attrs }" label="Workshop name"&gt;
        &lt;Input v-bind="attrs" /&gt;
    &lt;/SettingsRow&gt;
&lt;/SettingsCard&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
