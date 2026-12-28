<script setup lang="ts">
import {
    Card,
    CardContent,
    ChoiceCards,
    FormField,
    Radio,
    RadioGroup,
    SortableList,
    type RadioOption,
    type SortableItem,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const contactOptions: RadioOption[] = [
    {
        value: 'sms',
        label: 'Text message',
        description: 'Sent as soon as the job is marked ready.',
    },
    {
        value: 'phone',
        label: 'Phone call',
        description: "Shows up on the front desk's call list.",
    },
    {
        value: 'email',
        label: 'Email',
        description: 'A written note with the quote attached.',
        disabled: true,
        reason: 'No email address on file for this customer.',
    },
];
const priorityOptions: RadioOption[] = [
    { value: 'low', label: 'Low' },
    { value: 'normal', label: 'Normal' },
    { value: 'urgent', label: 'Urgent' },
];
const payerOptions: RadioOption[] = [
    { value: 'customer', label: 'Customer' },
    { value: 'warranty', label: 'Warranty' },
    { value: 'workshop', label: 'Workshop' },
];
const kindOptions: RadioOption[] = [
    {
        value: 'repair',
        label: 'Repair',
        badge: 'Most common',
        description: 'Something is broken. You quote after a look at the bike.',
    },
    {
        value: 'service',
        label: 'Service',
        description: 'A fixed list of checks at a fixed price.',
    },
    {
        value: 'build',
        label: 'Custom build',
        description: 'A bike from a frame and a parts list.',
        disabled: true,
        reason: 'Not available: no frames in stock.',
    },
];

interface BenchView extends SortableItem {
    jobs: number;
}
const benchViews = ref<BenchView[]>([
    { id: 'bench', label: 'Bench overview', jobs: 14 },
    { id: 'parts', label: 'Waiting for parts', jobs: 5 },
    { id: 'ready', label: 'Ready for pickup', jobs: 3 },
    { id: 'today', label: 'Due today', jobs: 6 },
]);
const startView = ref('bench');

const contact = ref('sms');
const priority = ref('normal');
const payer = ref('');
const kind = ref('repair');
const nothing = ref('');
const nothingCards = ref('');
</script>

<template>
    <FamilyPage
        family="radio-group"
        crumb="Controls · Radio group"
        title="Radio group"
        lead="One of a few options, each with room for a sentence. A radio group is a list of
              filled circles, and choice cards are the same control as larger targets with a title,
              a description and an optional glyph. Tab lands on the chosen option once, the arrow
              keys move and choose and wrap, Home and End jump, and a disabled option says why."
    >
        <template #variants>
            <DemoBlock
                title="Vertical with descriptions"
                note="The chosen circle is filled with `--primary` as the checkbox beside it is. The
                      disabled option fades its circle and label; its reason is read with it and
                      stays at full strength."
            >
                <Card class="max-w-md">
                    <CardContent>
                        <FormField
                            v-slot="{ id, describedBy }"
                            label="How should we tell the customer?"
                        >
                            <RadioGroup
                                :id="id"
                                v-model="contact"
                                :options="contactOptions"
                                group-label="How should we tell the customer?"
                                :aria-describedby="describedBy"
                            />
                        </FormField>
                    </CardContent>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="Horizontal with a hint"
                note="A row that wraps. The field's note is wired to the group as its description."
            >
                <div class="max-w-md">
                    <FormField label="Priority">
                        <template #default="{ id, describedBy }">
                            <RadioGroup
                                :id="id"
                                v-model="priority"
                                orientation="horizontal"
                                :options="priorityOptions"
                                group-label="Priority"
                                :aria-describedby="describedBy"
                            />
                        </template>
                        <template #note>Urgent jobs go to the top of the bench list.</template>
                    </FormField>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Choice cards"
                note="The whole card is the hit area. A chosen card has a 2px `--primary` edge and the
                      filled radio, with no wash behind its text. The last card is disabled and says
                      why."
            >
                <ChoiceCards
                    v-model="kind"
                    :options="kindOptions"
                    group-label="What kind of job is this?"
                >
                    <template #icon="{ option }">
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            aria-hidden="true"
                        >
                            <path
                                v-if="option.value === 'repair'"
                                d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"
                            />
                            <g v-else-if="option.value === 'service'">
                                <path d="M20 11a8 8 0 1 0-2.3 5.7" />
                                <path d="M20 4v7h-7" />
                            </g>
                            <g v-else>
                                <path d="M21 8 12 3 3 8v8l9 5 9-5z" />
                                <path d="M3 8l9 5 9-5M12 13v8" />
                            </g>
                        </svg>
                    </template>
                </ChoiceCards>
            </DemoBlock>

            <DemoBlock
                title="Across the rows of a list"
                note="Without `options` the group draws free content, and a `Radio` sits in each row of
                      a sortable list of saved bench views, beside the row's drag handle and move
                      buttons. The radios are still one tab stop; the arrows walk them in the order
                      the rows are drawn, so a sorted list is walked as sorted."
            >
                <Card class="max-w-md">
                    <CardContent>
                        <RadioGroup v-model="startView" group-label="Start view">
                            <SortableList
                                :items="benchViews"
                                label="Saved bench views"
                                move-buttons
                                @reorder="benchViews = $event"
                            >
                                <template #item="{ item }">
                                    <Radio
                                        :value="item.id"
                                        :aria-label="`Open ${item.label} at start`"
                                    />
                                    <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
                                    <span class="text-muted-foreground text-xs"
                                        >{{ item.jobs }} jobs</span
                                    >
                                </template>
                            </SortableList>
                        </RadioGroup>
                    </CardContent>
                </Card>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Nothing chosen"
                note="A group with no value: no circle is filled and the first enabled option is the tab
                      stop."
            >
                <div class="grid max-w-md gap-4">
                    <RadioGroup
                        v-model="nothing"
                        :options="priorityOptions"
                        group-label="Priority, nothing chosen"
                    />
                    <ChoiceCards
                        v-model="nothingCards"
                        :options="priorityOptions"
                        group-label="Priority cards, nothing chosen"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Required and invalid"
                note="Nothing is chosen, so the field shows its error and the group is invalid: every
                      circle takes the destructive edge at full strength. Choose one and the error
                      goes."
            >
                <div class="max-w-md">
                    <FormField
                        v-slot="{ id, describedBy }"
                        label="Who pays?"
                        :error="payer ? undefined : 'Choose who pays for this job.'"
                    >
                        <RadioGroup
                            :id="id"
                            v-model="payer"
                            orientation="horizontal"
                            required
                            :options="payerOptions"
                            group-label="Who pays?"
                            :aria-invalid="payer ? undefined : 'true'"
                            :aria-describedby="describedBy"
                        />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;RadioGroup
    v-model="contact"
    :options="[{ value: 'sms', label: 'Text message' }]"
    group-label="How should we tell the customer?"
/&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
