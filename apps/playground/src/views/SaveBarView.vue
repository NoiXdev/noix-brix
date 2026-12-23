<script setup lang="ts">
import {
    Button,
    FormField,
    Input,
    SaveBar,
    SettingsCard,
    SettingsRow,
    Switch,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

type State = 'clean' | 'dirty' | 'saving' | 'saved' | 'error';

const name = ref('Spoke & Chain');
const saturdays = ref(true);
const state = ref<State>('dirty');
const pressed = ref('');
const drives: State[] = ['clean', 'dirty', 'saving', 'saved', 'error'];

function submit(event: SubmitEvent): void {
    const submitter = event.submitter as HTMLButtonElement | null;
    pressed.value = submitter?.value ?? '';
    state.value = 'saving';
}
</script>

<template>
    <FamilyPage
        family="save-bar"
        crumb="Controls · Save bar"
        title="Save bar"
        lead="The bar at a form's foot that says its changes are not saved: docked at the card's
              last row, sticky to the bottom edge while the card runs past it. It says saving,
              saved (for two seconds) and why saving failed, and keeps the changes."
    >
        <template #variants>
            <DemoBlock
                title="A settings card, dirty"
                note="The bar in the card's footer, inside the form. Each submit carries its intent:
                      the form reads `event.submitter.value`. Drive the states with the buttons
                      above the card."
            >
                <div class="mb-3 flex flex-wrap gap-2">
                    <Button
                        v-for="drive in drives"
                        :key="drive"
                        type="button"
                        size="sm"
                        :variant="state === drive ? 'default' : 'outline'"
                        @click="state = drive"
                        >{{ drive }}</Button
                    >
                </div>
                <form class="max-w-3xl" @submit.prevent="submit">
                    <SettingsCard
                        title="Opening hours"
                        description="Shown on receipts and in the booking confirmation."
                    >
                        <SettingsRow
                            v-slot="{ attrs }"
                            label="Workshop name"
                            hint="Printed at the top of every receipt."
                        >
                            <Input v-bind="attrs" v-model="name" @input="state = 'dirty'" />
                        </SettingsRow>
                        <SettingsRow v-slot="{ id, labelId }" label="Open on Saturdays" align="end">
                            <Switch
                                :id="id"
                                v-model="saturdays"
                                :aria-labelledby="labelId"
                                @update:model-value="state = 'dirty'"
                            />
                        </SettingsRow>
                        <template #footer>
                            <SaveBar
                                :state="state"
                                error="the workshop is offline"
                                save-and-close
                                @discard="state = 'clean'"
                            />
                        </template>
                    </SettingsCard>
                </form>
                <p class="text-muted-foreground mt-2 text-xs">
                    Last submit: {{ pressed || 'none yet' }}
                </p>
            </DemoBlock>
            <DemoBlock
                title="A create form, clean"
                note="`persistent`: the bar is drawn while clean and says nothing; Save is enabled,
                      and the form's own validation answers an empty submit. No Discard."
            >
                <form class="max-w-3xl" @submit.prevent>
                    <SettingsCard title="New customer" description="Who brings the bike in.">
                        <SettingsRow v-slot="{ attrs }" label="Name">
                            <Input v-bind="attrs" placeholder="Full name" />
                        </SettingsRow>
                        <template #footer>
                            <SaveBar state="clean" persistent save-and-close />
                        </template>
                    </SettingsCard>
                </form>
            </DemoBlock>
            <DemoBlock
                title="An edit form, dirty, with Discard"
                note="`persistent discardable`: Discard is drawn while dirty, saving or failed."
            >
                <form class="max-w-3xl" @submit.prevent>
                    <SettingsCard title="Mara Linden" description="Customer since 2019.">
                        <SettingsRow v-slot="{ attrs }" label="Phone">
                            <Input v-bind="attrs" model-value="+44 20 7946 0132" />
                        </SettingsRow>
                        <template #footer>
                            <SaveBar state="dirty" persistent discardable save-and-close />
                        </template>
                    </SettingsCard>
                </form>
            </DemoBlock>
            <DemoBlock
                title="A Delete in secondary"
                note='The `secondary` slot is drawn first in the row. It holds `type="button"`
                      controls only: a submit there would be the form&apos;s default button.'
            >
                <form class="max-w-3xl" @submit.prevent>
                    <SettingsCard title="Mara Linden" description="Customer since 2019.">
                        <SettingsRow v-slot="{ attrs }" label="Phone">
                            <Input v-bind="attrs" model-value="+44 20 7946 0132" />
                        </SettingsRow>
                        <template #footer>
                            <SaveBar state="clean" persistent discardable save-and-close>
                                <template #secondary>
                                    <Button type="button" variant="destructive" size="sm"
                                        >Delete customer</Button
                                    >
                                </template>
                            </SaveBar>
                        </template>
                    </SettingsCard>
                </form>
            </DemoBlock>
            <DemoBlock
                title="A dialog's footer"
                note="`persistent single`: one submit of the value `save-close`, so Enter in a field
                      saves and closes. Cancel sits in `secondary`; the bar drops its top shadow."
            >
                <form
                    class="bg-popover text-popover-foreground max-w-[460px] rounded-2xl shadow-lg ring-1 ring-foreground/10"
                    aria-label="New part"
                    @submit.prevent
                >
                    <div class="px-5 pt-5">
                        <h3 class="text-lg font-semibold">New part</h3>
                        <p class="text-muted-foreground mt-1 text-[13.5px]">
                            It goes on the shelf list at once.
                        </p>
                    </div>
                    <div class="grid grid-cols-2 gap-3 px-5 pt-3.5 pb-[18px]">
                        <FormField v-slot="{ id }" label="Part">
                            <Input :id="id" model-value="Rim strip, 29 inch" />
                        </FormField>
                        <FormField v-slot="{ id }" label="On the shelf">
                            <Input :id="id" model-value="12" />
                        </FormField>
                    </div>
                    <SaveBar state="dirty" persistent single class="rounded-b-2xl">
                        <template #secondary>
                            <Button type="button" variant="outline" size="sm">Cancel</Button>
                        </template>
                    </SaveBar>
                </form>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock title="Saving" note="Every button at the disabled recipe.">
                <SettingsCard title="Receipts"
                    ><template #footer><SaveBar state="saving" /></template
                ></SettingsCard>
            </DemoBlock>
            <DemoBlock title="Saved" note="The bar stays for 2 s, then leaves.">
                <SettingsCard title="Receipts"
                    ><template #footer><SaveBar state="saved" :saved-for="600000" /></template
                ></SettingsCard>
            </DemoBlock>
            <DemoBlock title="Could not save" note="The changes stay; Try again is a Save.">
                <SettingsCard title="Receipts"
                    ><template #footer
                        ><SaveBar state="error" error="the workshop is offline" /></template
                ></SettingsCard>
            </DemoBlock>
        </template>

        <template #form>
            <form @submit.prevent>
                <SettingsCard title="Contact" title-as="h3">
                    <SettingsRow v-slot="{ attrs }" label="Phone">
                        <Input v-bind="attrs" model-value="+44 20 7946 0181" />
                    </SettingsRow>
                    <template #footer><SaveBar state="dirty" /></template>
                </SettingsCard>
            </form>
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;template #footer&gt;
    &lt;SaveBar :state="state" @discard="reset" /&gt;
&lt;/template&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
