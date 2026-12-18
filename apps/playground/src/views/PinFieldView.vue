<script setup lang="ts">
import { Button, FormField, PinField } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const partial = ref('48');
const empty = ref('');
const shown = ref('1234');
const four = ref('');
const done = ref('none yet');

const readOnly = '482916';
const readOnlyShown = '482916';
const frozen = '37';

const lock = ref('');
const lockDone = ref('none yet');
const oneTime = ref('');

const lockerPin = ref('');
const lockerSet = ref('not yet');
const lockerMismatches = ref(0);
const benchPin = ref('');

const code = ref('');
const saved = ref('none yet');
const workshopPin = ref('');
const pairing = ref('');
const paired = ref('none yet');
</script>

<template>
    <FamilyPage
        family="pin-field"
        crumb="More pickers · PIN field"
        title="PIN field"
        lead="A short code, numeric by default, one box a character. Interactive, it takes typing, a paste across the
              boxes, Backspace to step back and the arrow keys; read-only, it draws the same boxes
              as a readout and says in words how many are filled. Masked by default, because a PIN
              is a secret. The model is the characters as a string."
    >
        <template #variants>
            <DemoBlock
                title="Interactive and read-only, side by side"
                note="The left column takes input; the right draws the same value as a readout,
                      with the digits hidden behind dots. Unmasked, both show the digits."
            >
                <div class="grid max-w-3xl gap-6 sm:grid-cols-2">
                    <div class="grid gap-4">
                        <PinField v-model="partial" label="Door code" @complete="done = $event" />
                        <PinField v-model="empty" label="Empty code" />
                        <PinField v-model="shown" label="Unmasked" :masked="false" />
                        <PinField v-model="four" label="Four digits" :length="4" />
                    </div>
                    <div class="grid gap-4">
                        <PinField :model-value="readOnly" label="Door code" :interactive="false" />
                        <PinField :model-value="''" label="Empty code" :interactive="false" />
                        <PinField
                            :model-value="readOnlyShown"
                            label="Unmasked"
                            :masked="false"
                            :interactive="false"
                        />
                    </div>
                </div>
                <p class="text-muted-foreground mt-2 text-xs">Last completed code: {{ done }}</p>
            </DemoBlock>
            <DemoBlock
                title="A stored PIN, and a one-time code"
                note="The bench lock's PIN is one input under four drawn boxes, so a password
                      manager sees one field. The one-time code keeps its boxes and lets the
                      platform fill the whole code into the first."
            >
                <div class="grid gap-4">
                    <PinField
                        v-model="lock"
                        label="Bench lock PIN"
                        :length="4"
                        variant="single"
                        autocomplete="current-password"
                        @complete="lockDone = $event.replace(/./g, '•')"
                    />
                    <PinField
                        v-model="oneTime"
                        label="Pick-up code"
                        :masked="false"
                        autocomplete="one-time-code"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-xs">Lock PIN entered: {{ lockDone }}</p>
            </DemoBlock>
            <DemoBlock
                title="Letters and digits"
                note="With the alphanumeric `charset` the boxes take letters as well as
                      digits, and `uppercase` capitalises them as they are typed or pasted. Paste
                      `k7rx-2m4q` to see the dash dropped and the letters raised."
            >
                <PinField
                    v-model="pairing"
                    label="Bench display pairing code"
                    :length="8"
                    charset="alphanumeric"
                    uppercase
                    :masked="false"
                    @complete="paired = $event"
                />
                <p class="text-muted-foreground mt-2 text-xs">Pairing code entered: {{ paired }}</p>
            </DemoBlock>
            <DemoBlock
                title="A new PIN, asked twice"
                note="With `confirm` a second row asks for the code again. It waits, faded, until
                      the first row is whole, then takes the focus. Two equal codes complete the
                      field and say so; two different ones clear the second row and say that."
            >
                <div class="grid gap-6 sm:grid-cols-2">
                    <PinField
                        v-model="lockerPin"
                        label="New bike locker PIN"
                        :length="4"
                        confirm
                        autocomplete="new-password"
                        @complete="lockerSet = 'set'"
                        @mismatch="lockerMismatches += 1"
                    />
                    <PinField
                        v-model="benchPin"
                        label="New bench lock PIN"
                        :length="4"
                        variant="single"
                        confirm
                        autocomplete="new-password"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-xs">
                    Locker PIN: {{ lockerSet }}. Codes that did not match: {{ lockerMismatches }}.
                </p>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Disabled"
                note="A disabled field keeps its digits and takes none. The readout fades to half."
            >
                <div class="grid max-w-3xl gap-4 sm:grid-cols-2">
                    <PinField :model-value="frozen" label="Locked" disabled />
                    <PinField
                        :model-value="frozen"
                        label="Locked readout"
                        disabled
                        :interactive="false"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock title="A PIN in a form" note="The field carries its own label.">
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = 'Saved'">
                    <PinField v-model="code" label="Confirmation code" />
                    <div class="flex items-center gap-2">
                        <Button type="submit">Save</Button>
                        <Button type="button" variant="outline" @click="saved = 'Cancelled'"
                            >Cancel</Button
                        >
                    </div>
                    <p class="text-muted-foreground text-xs">Last action: {{ saved }}</p>
                </form>
            </DemoBlock>
            <DemoBlock
                title="Inside a form field"
                note="Inside a `FormField` the field draws the label, the hint, the marker and the
                      error, and the PIN field draws none of its own: the field's label names the
                      boxes and every box draws the error's edge."
            >
                <FormField
                    label="Workshop PIN"
                    hint="Four digits, for the door to the back store."
                    required
                    :error="workshopPin.length === 4 ? undefined : 'Enter all four digits.'"
                >
                    <PinField v-model="workshopPin" :length="4" />
                </FormField>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { PinField } from '@noix-dev/brix-vue';

&lt;PinField v-model="pin" label="Door code" @complete="check" /&gt;
&lt;PinField :model-value="pin" :interactive="false" /&gt;

`complete` fires once the last box is filled. `length` defaults to six and `masked` to true.
It is on the root barrel: no subpath is needed.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
