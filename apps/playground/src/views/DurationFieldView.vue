<script setup lang="ts">
import { Button, DurationField, FormField } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const labour = ref<number | null>(90);
const labourRefusal = ref<string | null>(null);
const empty = ref<number | null>(null);

const capped = ref<number | null>(600);
const cappedRefusal = ref<string | null>(null);
const unreadable = ref<number | null>(30);
const unreadableRefusal = ref<string | null>(null);
const rounded = ref<number | null>(null);
const roundedRefusal = ref<string | null>(null);

const interval = ref<number | null>(90);
const intervalRefusal = ref<string | null>(null);

const booked = ref<number | null>(45);
const bookedRefusal = ref<string | null>(null);
const saved = ref('none yet');

const minutes = (value: number | null) => (value === null ? 'empty' : `${value} minutes`);
</script>

<template>
    <FamilyPage
        family="duration-field"
        crumb="Controls · Duration field"
        title="Duration field"
        lead="A text field for hours and minutes. It reads what people type, 1:30, 1,5, 1.5, 90m or
              1h 30m, and writes h:mm when the field is left. While a typed form differs from what it
              will become, the unit beside the text shows the reading. The model is whole minutes,
              or null while the field is empty."
    >
        <template #variants>
            <DemoBlock
                title="Labour time"
                note="Type 90m or 1,5 and watch the unit turn into the reading; leave the field and the
                      text becomes 1:30. 1.30 is a decimal, 78 minutes: only a colon separates hours
                      from minutes. Hours past 24 stay hours."
            >
                <div class="grid max-w-3xl gap-4 sm:grid-cols-2">
                    <FormField
                        v-slot="{ attrs }"
                        label="Labour time"
                        :error="labourRefusal ?? undefined"
                    >
                        <DurationField
                            v-bind="attrs"
                            v-model="labour"
                            @refusal-change="labourRefusal = $event"
                        />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Waiting time" optional>
                        <DurationField v-bind="attrs" v-model="empty" placeholder="0:00" />
                    </FormField>
                </div>
                <p class="text-muted-foreground mt-2 text-xs">
                    Labour time: {{ minutes(labour) }} · Waiting time: {{ minutes(empty) }}
                </p>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Down to the second"
                note="It takes whole seconds and reads every number with its unit: 30s, 1m 30s, 5m,
                      1h or 1d. Type 90s and leave the field, and the text becomes 1m 30s. A bare 30 is
                      refused, because it does not say what it counts. The value is seconds; here
                      from ten seconds to a day."
            >
                <div class="grid max-w-xs">
                    <FormField
                        v-slot="{ attrs }"
                        label="Check the compressor every"
                        :error="intervalRefusal ?? undefined"
                    >
                        <DurationField
                            v-bind="attrs"
                            v-model="interval"
                            unit="seconds"
                            :min="10"
                            :max="86_400"
                            @refusal-change="intervalRefusal = $event"
                        />
                    </FormField>
                </div>
                <p class="text-muted-foreground mt-2 text-xs">
                    Interval: {{ interval === null ? 'empty' : `${interval} seconds` }}
                </p>
            </DemoBlock>
            <DemoBlock
                title="Refused and rounded"
                note="A refusal keeps the text as typed and the value as it was, draws the invalid
                      edge and hands the message to the form field. Leave each field to see it.
                      The rounding is said under the box, never silent."
            >
                <div class="grid max-w-3xl gap-4 sm:grid-cols-3">
                    <FormField
                        v-slot="{ attrs }"
                        label="Unreadable"
                        hint="Try 1h 75."
                        :error="unreadableRefusal ?? undefined"
                    >
                        <DurationField
                            v-bind="attrs"
                            v-model="unreadable"
                            @refusal-change="unreadableRefusal = $event"
                        />
                    </FormField>
                    <FormField
                        v-slot="{ attrs }"
                        label="At most twelve hours"
                        hint="Try 14:00."
                        :error="cappedRefusal ?? undefined"
                    >
                        <DurationField
                            v-bind="attrs"
                            v-model="capped"
                            :max="720"
                            @refusal-change="cappedRefusal = $event"
                        />
                    </FormField>
                    <FormField
                        v-slot="{ attrs }"
                        label="In quarter hours"
                        hint="Try 0:38."
                        :error="roundedRefusal ?? undefined"
                    >
                        <DurationField
                            v-bind="attrs"
                            v-model="rounded"
                            :step="15"
                            @refusal-change="roundedRefusal = $event"
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock title="Disabled" note="The box fades to half; the text stays.">
                <div class="grid max-w-xs">
                    <FormField v-slot="{ attrs }" label="Booked time" disabled>
                        <DurationField v-bind="attrs" :model-value="120" />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A duration in a form"
                note="Enter writes the duration, as a blur does. While the duration is refused, Save is
                      blocked: the field never posts the duration it showed before."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = minutes(booked)">
                    <FormField
                        v-slot="{ attrs }"
                        label="Time on the stand"
                        required
                        :error="bookedRefusal ?? undefined"
                    >
                        <DurationField
                            v-bind="attrs"
                            v-model="booked"
                            name="standTime"
                            @refusal-change="bookedRefusal = $event"
                        />
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Button type="submit">Save</Button>
                    </div>
                    <p class="text-muted-foreground text-xs">Last saved: {{ saved }}</p>
                </form>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { DurationField, FormField } from '@noix-dev/brix-vue';
import { formatDuration, parseDuration } from '@noix-dev/brix-core';

&lt;FormField v-slot="{ attrs }" label="Labour time" :error="refusal ?? undefined"&gt;
    &lt;DurationField v-bind="attrs" v-model="minutes" :max="720" @refusal-change="refusal = $event" /&gt;
&lt;/FormField&gt;

The value is whole minutes or null. `min`, `max` and `step` are minutes,
or all are seconds with `unit="seconds"` (`parseDurationSeconds`, `formatDurationSeconds`). The parser and the
writer are core's `parseDuration` and `formatDuration`, for a table cell that writes the same.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
