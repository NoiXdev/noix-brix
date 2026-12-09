<script setup lang="ts">
import {
    Button,
    Card,
    CardAction,
    CardContent,
    CardHeader,
    CardTitle,
    FormField,
    Input,
    Label,
    Switch,
    SwitchField,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const off = ref(false);
const on = ref(true);
const focusOn = ref(true);
const small = ref(true);

const remind = ref(true);
const express = ref(false);
const note = ref('');

const textDone = ref(true);
const photos = ref(false);
const loanBike = ref(false);
const bookings = ref(true);
const settingsText = ref(true);
const settingsSignature = ref(false);
</script>

<template>
    <FamilyPage
        family="switch"
        crumb="Controls · Switch"
        title="Switch"
        lead="An on-or-off setting that takes effect as it is flipped. Picking items from a list, or
              agreeing to something, stays a checkbox; a switch is for a single setting."
    >
        <template #variants>
            <DemoBlock
                title="Off and on, in both sizes"
                note="The on track is `--primary`; the thumb on it is `--primary-foreground`, so in
                      dark mode it is a light track with a dark thumb. The off track is
                      `--muted-foreground`, and the off thumb is `--background`."
            >
                <div class="grid gap-4">
                    <div class="flex items-center gap-6">
                        <Switch v-model="off" aria-label="Off" />
                        <Switch v-model="on" aria-label="On" />
                        <span class="text-muted-foreground text-xs">size="default" — 36 by 20</span>
                    </div>
                    <div class="flex items-center gap-6">
                        <Switch v-model="off" size="sm" aria-label="Off, small" />
                        <Switch v-model="small" size="sm" aria-label="On, small" />
                        <span class="text-muted-foreground text-xs">size="sm" — 28 by 16</span>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock
                title="With a label and a description"
                note="`SwitchField` with `side` set to `start` puts the switch in the leading column of a
                      row, with its label and a line under it, as a checkbox lines up in a form. A
                      press on the label or on the line toggles it; the line is the switch's
                      description. The last row is the small switch, which sits on the label line."
            >
                <div class="grid max-w-md gap-4">
                    <SwitchField
                        v-model="textDone"
                        side="start"
                        label="Text the customer"
                        description="Sent once, when the job is marked done."
                    />
                    <SwitchField
                        :model-value="loanBike"
                        side="start"
                        label="Offer a loan bike"
                        description="The loan fleet is out for service this week."
                        disabled
                    />
                    <SwitchField
                        v-model="photos"
                        size="sm"
                        side="start"
                        label="Attach photos of the repair"
                        description="Added to the invoice."
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Settings row"
                note="The default side, `end`: label and description first, the switch at the row's
                      end, where a stack of rows lines its switches up. The card draws the rules and
                      the padding. Tab to the second switch to see the ring. The third is disabled
                      with a reason: it stays focusable, ignores presses, and its reason is read as
                      its description, at full strength."
            >
                <Card class="max-w-md py-0">
                    <CardContent class="divide-border divide-y">
                        <SwitchField
                            v-model="settingsText"
                            label="Text the customer when the job is done"
                            description="Sends one message to the phone number on the job."
                        />
                        <SwitchField
                            v-model="settingsSignature"
                            label="Ask for a signature on pick-up"
                        />
                        <SwitchField
                            :model-value="true"
                            label="Add the safety check to every job"
                            disabled-reason="Always on for warranty jobs. Change it in the warranty settings."
                        />
                    </CardContent>
                </Card>
            </DemoBlock>
            <DemoBlock
                title="Without a visible label"
                note="A switch in a card header, named by `aria-label` alone: the `SwitchField` draws
                      no label and no row press, so only the switch toggles."
            >
                <Card class="max-w-md">
                    <CardHeader>
                        <CardTitle>Online bookings</CardTitle>
                        <CardAction>
                            <SwitchField v-model="bookings" aria-label="Take online bookings" />
                        </CardAction>
                    </CardHeader>
                    <CardContent class="text-muted-foreground text-sm">
                        Customers can book a slot on the bench from the website.
                    </CardContent>
                </Card>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Focus, disabled, and disabled and on"
                note="Tab to the first two switches to see the ring. `--ring` is the same colour as the on
                      track in most themes, so the ring sits 2px off the switch, on a gap of
                      `--background`; the second switch is on so you can see it hold. A disabled switch
                      fades to about half strength in either position."
            >
                <div class="grid max-w-sm gap-3">
                    <Label>
                        <Switch v-model="off" />
                        Focus me with the Tab key
                    </Label>
                    <Label>
                        <Switch v-model="focusOn" />
                        Focus me too, I am already on
                    </Label>
                    <div class="flex items-center gap-2">
                        <Switch id="switch-locked" :model-value="false" disabled class="peer" />
                        <Label for="switch-locked">Workshop closed on Mondays</Label>
                    </div>
                    <div class="flex items-center gap-2">
                        <Switch id="switch-locked-on" :model-value="true" disabled class="peer" />
                        <Label for="switch-locked-on">Always remind on the day</Label>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A switch inside its label, among fields"
                note="Wrapped by its label, the whole line toggles it. The second pairing is a form
                      field that hands the switch its `id`, with the label above."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField v-slot="{ id }" label="Pick-up note">
                        <Input :id="id" v-model="note" placeholder="Call before noon" />
                    </FormField>
                    <Label>
                        <Switch v-model="remind" />
                        Text the customer the day before
                    </Label>
                    <FormField v-slot="{ id }" label="Express service">
                        <Switch :id="id" v-model="express" />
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
                ><code>&lt;Label&gt;
    &lt;Switch v-model="remind" /&gt;
    Text the customer the day before
&lt;/Label&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
