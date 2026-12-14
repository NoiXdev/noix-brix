<script setup lang="ts">
import {
    Badge,
    Button,
    Input,
    SettingsCard,
    SettingsFigure,
    SettingsRow,
    Switch,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const name = ref('Spoke & Chain');
const saturdays = ref(true);
const closing = ref('25:30');
const twoStep = ref(true);
const reminders = ref(true);
const staffTwoStep = ref(true);
const pickupText = ref(false);
</script>

<template>
    <FamilyPage
        family="settings"
        crumb="Controls · Settings"
        title="Settings"
        lead="A settings row puts a setting's label and a hint beside its control, with an
              error under the control; a settings card holds the rows under a heading. Below `sm`
              each row stacks, the label first."
    >
        <template #variants>
            <DemoBlock
                title="Workshop settings"
                note="An input that fills its column, a switch at the row's end, and a closing time
                      with an error. The hint and the error both describe the control."
            >
                <SettingsCard
                    title="Opening hours"
                    description="Shown on receipts and in the booking confirmation."
                    class="max-w-3xl"
                >
                    <SettingsRow
                        v-slot="{ attrs }"
                        label="Workshop name"
                        hint="Printed at the top of every receipt."
                    >
                        <Input v-bind="attrs" v-model="name" />
                    </SettingsRow>
                    <SettingsRow
                        v-slot="{ id, labelId, describedBy }"
                        label="Open on Saturdays"
                        hint="Bookings can be made for Saturday mornings."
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
                        hint="The last booking slot ends here."
                        error="Enter a time between 00:00 and 23:59."
                    >
                        <Input v-bind="attrs" v-model="closing" />
                    </SettingsRow>
                </SettingsCard>
            </DemoBlock>
            <DemoBlock
                title="A badge beside the title"
                note="A short status after the heading, outside its name. Beside (the default) keeps
                      it on the title's line and drops it under a title that wraps; inline lets it
                      follow the title's last word."
            >
                <div class="grid max-w-3xl gap-4">
                    <SettingsCard title="Two-step sign-in">
                        <template #badge><Badge tone="success">On</Badge></template>
                        <SettingsRow
                            v-slot="{ attrs }"
                            label="Ask for a second step"
                            hint="Every staff account signs in with a code."
                            align="end"
                        >
                            <Switch v-bind="attrs" v-model="twoStep" />
                        </SettingsRow>
                    </SettingsCard>
                    <div class="grid gap-4 sm:grid-cols-2">
                        <SettingsCard
                            title="Reminders for repair jobs that are waiting on parts"
                            class="max-w-[320px]"
                        >
                            <template #badge><Badge tone="warning">2 paused</Badge></template>
                            <SettingsRow v-slot="{ attrs }" label="Send reminders" align="end">
                                <Switch v-bind="attrs" v-model="reminders" />
                            </SettingsRow>
                        </SettingsCard>
                        <SettingsCard
                            title="Reminders for repair jobs that are waiting on parts"
                            badge-layout="inline"
                            class="max-w-[320px]"
                        >
                            <template #badge><Badge tone="warning">2 paused</Badge></template>
                            <SettingsRow v-slot="{ attrs }" label="Send reminders" align="end">
                                <Switch v-bind="attrs" v-model="reminders" />
                            </SettingsRow>
                        </SettingsCard>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock
                title="An aside and a figure"
                note="A badge after a row's label, outside it, so the control's name stays the label
                      alone. A hint that carries a figure draws it in tabular numerals, in the
                      stronger ink."
            >
                <SettingsCard
                    title="Staff sign-in"
                    description="Applies to every account at the workshop."
                    class="max-w-3xl"
                >
                    <SettingsRow
                        label="Two-step sign-in"
                        hint="Every staff account signs in with a second step."
                        align="end"
                    >
                        <template #default="{ attrs }">
                            <Switch v-bind="attrs" v-model="staffTwoStep" />
                        </template>
                        <template #label-aside><Badge tone="neutral">Required</Badge></template>
                    </SettingsRow>
                    <SettingsRow label="Recovery codes" align="end">
                        <template #default="{ describedBy }">
                            <Button variant="outline" :aria-describedby="describedBy"
                                >Make new codes</Button
                            >
                        </template>
                        <template #hint>
                            <SettingsFigure>3</SettingsFigure> of
                            <SettingsFigure>10</SettingsFigure> left. Each code works once.
                        </template>
                    </SettingsRow>
                    <SettingsRow
                        label="Send a text message to the customer when the bike is ready for pickup at the front desk"
                        hint="Uses the number on the repair job."
                        align="end"
                    >
                        <template #default="{ attrs }">
                            <Switch v-bind="attrs" v-model="pickupText" />
                        </template>
                        <template #label-aside><Badge tone="info">New</Badge></template>
                    </SettingsRow>
                </SettingsCard>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Narrow"
                note="At 375px each row stacks: the label and its hint above the control."
            >
                <SettingsCard title="Receipts" class="max-w-[375px]">
                    <SettingsRow v-slot="{ attrs }" label="Footer line" hint="Under the total.">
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
