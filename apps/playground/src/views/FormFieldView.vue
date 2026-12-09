<script setup lang="ts">
import { Button, FormField, Input, Label, RadioGroup } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const customer = ref('Ines Carvalho');
const hintTag = ref('');
const stateEmail = ref('not-an-address');
const formTag = ref('');
const formEmail = ref('not-an-address');
const frameSize = ref('');
const invalidFrame = ref('');
const search = ref('');
const handover = ref<string | undefined>(undefined);
const handoverOptions = [
    { value: 'pickup', label: 'Collect from the workshop' },
    { value: 'delivery', label: 'Deliver to the customer' },
];

const emailProblem = (value: string) =>
    /^\S+@\S+\.\S+$/.test(value) ? undefined : 'That is not an e-mail address.';
const stateEmailProblem = computed(() => emailProblem(stateEmail.value));
const formEmailProblem = computed(() => emailProblem(formEmail.value));
const invalidFrameProblem = computed(() =>
    invalidFrame.value.trim() ? undefined : 'Enter a frame size.',
);
</script>

<template>
    <FamilyPage
        family="form-field"
        crumb="Controls · Form field"
        title="Form field"
        lead="A label and its control as one unit. The field hands the control an id and points the
              label at it, so the pair is wired for a click and for a screen reader without the
              caller inventing a name. A hint goes under the control; an error is announced."
    >
        <template #variants>
            <DemoBlock
                title="The two label styles"
                note="`default` is the sentence-case label of a dense screen. `caps` is the small
                      uppercase one of an entry surface; the text in the page stays as written."
            >
                <div class="grid max-w-md gap-4">
                    <FormField v-slot="{ id }" label="Customer name">
                        <Input :id="id" v-model="customer" />
                    </FormField>
                    <FormField v-slot="{ id }" label="Customer name" label-variant="caps">
                        <Input :id="id" v-model="customer" />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A hint and an error"
                note="The hint is the `note` slot. The error is the `error` prop, in the destructive
                      colour and announced as an alert. `describedBy` names both, note first,
                      so a hint is read on focus too — which is why the red edge is bound on the
                      error and not on `describedBy`. Edit the e-mail to a valid address and the
                      error goes away."
            >
                <div class="grid max-w-md gap-4">
                    <FormField label="Tag number">
                        <template #default="{ id, describedBy }">
                            <Input
                                :id="id"
                                v-model="hintTag"
                                :aria-describedby="describedBy"
                                placeholder="W-1054"
                            />
                        </template>
                        <template #note>
                            <p class="text-muted-foreground text-xs">
                                The number written on the tag that hangs off the handlebar.
                            </p>
                        </template>
                    </FormField>
                    <FormField
                        v-slot="{ id, describedBy }"
                        label="Customer e-mail"
                        :error="stateEmailProblem"
                    >
                        <Input
                            :id="id"
                            v-model="stateEmail"
                            type="email"
                            :aria-describedby="describedBy"
                            :aria-invalid="stateEmailProblem ? 'true' : undefined"
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Required and hint"
                note='`required` draws the asterisk after the label, hidden from a screen reader,
                      and puts `aria-required` in `attrs`, never the native `required`. `hint` is
                      the line under the control, named by `describedBy`. The control binds
                      `v-bind="attrs"` and nothing else.'
            >
                <div class="grid max-w-md gap-4">
                    <FormField
                        v-slot="{ attrs }"
                        label="Frame size"
                        required
                        hint="As printed on the frame, in centimetres."
                    >
                        <Input v-bind="attrs" v-model="frameSize" placeholder="54" />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Invalid"
                note="While an error shows, `attrs` carries `aria-invalid`, which draws the red
                      edge, and the hint stays above the error: both are drawn and named, hint
                      first. Type a size and the error goes away."
            >
                <div class="grid max-w-md gap-4">
                    <FormField
                        v-slot="{ attrs }"
                        label="Frame size"
                        required
                        hint="As printed on the frame, in centimetres."
                        :error="invalidFrameProblem"
                    >
                        <Input v-bind="attrs" v-model="invalidFrame" placeholder="54" />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Named without a visible label"
                note="`label-hidden` keeps the label for a screen reader only (`sr-only`), still
                      pointing at the control. Without `label` at all no label is drawn, and the
                      control names itself with its own `aria-label`."
            >
                <div class="grid max-w-md gap-4">
                    <FormField v-slot="{ attrs }" label="Search the parts shelf" label-hidden>
                        <Input
                            v-bind="attrs"
                            v-model="search"
                            placeholder="Search the parts shelf"
                        />
                    </FormField>
                    <FormField v-slot="{ attrs }">
                        <Input
                            v-bind="attrs"
                            aria-label="Search the jobs"
                            placeholder="Search the jobs"
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Optional"
                note="In a form where most fields are required, the few that are not say so:
                      `optional` draws (optional) after the label, in the muted ink, and it is part
                      of the control's name. `optional` and `required` are exclusive."
            >
                <div class="grid max-w-md gap-4">
                    <FormField v-slot="{ attrs }" label="Frame number" optional>
                        <Input v-bind="attrs" placeholder="e.g. WTU123456" />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Disabled"
                note="`disabled` reaches the control through `attrs`, and the control fades
                      itself. The label fades with it; the hint does not, because it is often
                      the reason."
            >
                <div class="grid max-w-md gap-4">
                    <FormField
                        v-slot="{ attrs }"
                        label="Tag number"
                        disabled
                        hint="Given by the front desk; it cannot be changed here."
                    >
                        <Input v-bind="attrs" model-value="W-1054" />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Around a radio group"
                note="A group is no labelable element, so `for` reaches nothing there. `attrs`
                      carries `aria-labelledby`, so the field's label names the group with no
                      `group-label`, and the group takes the hint, `aria-required` and the error
                      from the same object."
            >
                <div class="grid max-w-md gap-4">
                    <FormField
                        v-slot="{ attrs }"
                        label="Handover"
                        required
                        hint="How the bike goes back to the customer."
                    >
                        <RadioGroup v-bind="attrs" v-model="handover" :options="handoverOptions" />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Fields among their neighbours"
                note="Inside the page's form section, so the page-density axis acts on it. On
                      `dense`, from 1280px up, each label moves left of its control; on `compact`
                      the gaps and heights shrink."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField v-slot="{ id }" label="Tag number">
                        <Input :id="id" v-model="formTag" placeholder="W-1054" />
                    </FormField>
                    <FormField
                        v-slot="{ id, describedBy }"
                        label="Customer e-mail"
                        :error="formEmailProblem"
                    >
                        <Input
                            :id="id"
                            v-model="formEmail"
                            type="email"
                            :aria-describedby="describedBy"
                            :aria-invalid="formEmailProblem ? 'true' : undefined"
                        />
                    </FormField>
                    <div class="flex items-center gap-2">
                        <input id="form-field-notify" type="checkbox" checked />
                        <Label for="form-field-notify">Tell the customer when it is done</Label>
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
                ><code>&lt;FormField v-slot="{ id, describedBy }" label="E-mail" :error="problem"&gt;
    &lt;Input
        :id="id"
        v-model="email"
        :aria-describedby="describedBy"
        :aria-invalid="problem ? 'true' : undefined"
    /&gt;
&lt;/FormField&gt;

The control binds `id` (what the label points at) and `describedBy` (the note,
then the error). `aria-invalid` is bound on the error itself, not on `describedBy`:
`describedBy` is set by a note alone, and a hint is not a fault.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
