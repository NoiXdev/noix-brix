<script setup lang="ts">
import { Button, FormField, Input, Label } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const customer = ref('Ines Carvalho');
const hintTag = ref('');
const stateEmail = ref('not-an-address');
const formTag = ref('');
const formEmail = ref('not-an-address');

const emailProblem = (value: string) =>
    /^\S+@\S+\.\S+$/.test(value) ? undefined : 'That is not an e-mail address.';
const stateEmailProblem = computed(() => emailProblem(stateEmail.value));
const formEmailProblem = computed(() => emailProblem(formEmail.value));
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
