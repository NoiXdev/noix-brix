<script setup lang="ts">
import { Button, Card, FormField, Slider } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const months = (value: number) => `${value} ${value === 1 ? 'month' : 'months'}`;
const days = (value: number) => `${value} ${value === 1 ? 'day' : 'days'}`;
const percent = (value: number) => `${value}%`;

const tubes = ref(6);
const keep = ref(18);
const pickWindow = ref<[number, number]>([10, 40]);
const met = ref<[number, number]>([30, 30]);
const discount = ref(15);
const stock = ref(25);

const invalid = ref(2);
const focus = ref(40);

const keepJobs = ref(12);
const pickUp = ref<[number, number]>([2, 5]);
const lastCommit = ref<string>('nothing yet');

const pressure = ref(4);
const priceBand = ref<[number, number]>([300, 1200]);
</script>

<template>
    <FamilyPage
        family="slider"
        crumb="Controls · Slider"
        title="Slider"
        lead="A number in a range, picked on a track: one thumb for a value, two for a range. The
              value is written with its unit beside the label, and the ends of the range under the
              track."
    >
        <template #variants>
            <DemoBlock
                title="One thumb, two, and a marker"
                note="The track is `--muted` and the filled part `--primary`; the thumb is a
                      `--background` face with a 2px `--primary` edge drawn inside it. Two thumbs
                      fill the track between them, may meet, and never pass each other. The marker
                      is a tick across the track at a value of note, with its caption under it; a
                      caption near an end hides that end's label rather than overlap it."
            >
                <div class="grid max-w-md gap-6">
                    <Slider v-model="tubes" :max="20" aria-label="Spare tubes to keep" />
                    <Slider
                        v-model="keep"
                        :min="1"
                        :max="24"
                        :format="months"
                        :marker="{ value: 12, label: 'Default: 12 months' }"
                        aria-label="Keep finished jobs for"
                    />
                    <Slider
                        v-model="pickWindow"
                        :max="60"
                        :format="days"
                        aria-label="Pick-up window"
                    />
                    <Slider
                        v-model="met"
                        :max="60"
                        :format="days"
                        aria-label="Two thumbs that have met"
                    />
                    <Slider
                        v-model="discount"
                        :max="50"
                        :step="5"
                        :format="percent"
                        ticks
                        aria-label="Discount on parts"
                    />
                    <Slider
                        v-model="stock"
                        :format="percent"
                        :marker="{ value: 0, label: 'Reorder at 0%' }"
                        aria-label="Shelf stock"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Focus, invalid, disabled"
                note="Tab to a thumb: it takes the recipe's `--ring` outside a gap of `--background`.
                      The arrows step, Page Up and Page Down and a shifted arrow take ten steps, Home
                      and End go to the ends. Under the pointer the thumb takes a 4px wash of
                      `--primary`, and a 6px one while it is dragged. Invalid, its edge turns
                      `--destructive` with the halo; disabled, the whole slider fades by half."
            >
                <div class="grid max-w-md gap-6">
                    <Slider v-model="focus" aria-label="Focus me with the Tab key" />
                    <Slider
                        v-model="invalid"
                        :max="10"
                        aria-invalid="true"
                        aria-label="Invalid: too few tubes"
                    />
                    <Slider :model-value="30" disabled aria-label="Disabled" />
                    <Slider :model-value="[20, 70]" disabled aria-label="Disabled range" />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a form field"
                note="Inside a `FormField` the value moves to the end of the label's line, and the
                      thumb is named by the field's label and described by its hint. A range's two
                      thumbs are named From and To, and the field's label names the group."
            >
                <Card class="grid max-w-xl gap-5 p-5">
                    <FormField
                        v-slot="{ attrs }"
                        label="Keep finished jobs for"
                        hint="Older jobs move to the archive."
                    >
                        <Slider
                            v-bind="attrs"
                            v-model="keepJobs"
                            :min="1"
                            :max="24"
                            :format="months"
                            :marker="{ value: 12, label: 'Default: 12 months' }"
                            @commit="(value) => (lastCommit = String(value))"
                        />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Pick-up window">
                        <Slider
                            v-bind="attrs"
                            v-model="pickUp"
                            :min="1"
                            :max="14"
                            :format="days"
                            @commit="(value) => (lastCommit = String(value))"
                        />
                    </FormField>
                    <p class="text-muted-foreground text-xs">Last commit: {{ lastCommit }}</p>
                    <div class="flex items-center gap-2">
                        <Button>Save</Button>
                        <Button variant="outline">Cancel</Button>
                    </div>
                </Card>
            </DemoBlock>
            <DemoBlock
                title="Editable value"
                note="With `editable` a number field takes the value's place at the end of the row,
                      for a person who knows the exact value. Typing reports nothing: Enter or
                      leaving the field commits, clamped and snapped to the step; Escape puts the
                      value back; the arrows step, Shift and the page keys by ten. A text that is
                      not a number is named once the field is left. A range draws From before the
                      track and To after it. `unit` is drawn in the field and read after the
                      number."
            >
                <Card class="grid max-w-xl gap-5 p-5">
                    <FormField v-slot="{ attrs }" label="Tyre pressure" hint="Lower for gravel.">
                        <Slider
                            v-bind="attrs"
                            v-model="pressure"
                            :min="2"
                            :max="8"
                            :step="0.5"
                            unit="bar"
                            editable
                        />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Price band">
                        <Slider
                            v-bind="attrs"
                            v-model="priceBand"
                            :max="3000"
                            :step="50"
                            unit="EUR"
                            editable
                        />
                    </FormField>
                </Card>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;FormField v-slot="{ attrs }" label="Keep finished jobs for"&gt;
  &lt;Slider v-bind="attrs" v-model="months" :min="1" :max="24" :format="formatMonths" /&gt;
&lt;/FormField&gt;
&lt;Slider v-model="pickWindow" :max="60" aria-label="Pick-up window" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
