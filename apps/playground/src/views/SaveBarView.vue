<script setup lang="ts">
import { Button, Input, SaveBar, SettingsCard, SettingsRow, Switch } from '@noix-dev/brix-vue';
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
                            help="Printed at the top of every receipt."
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
