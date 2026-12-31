<script setup lang="ts">
import { mergeUiLabels, type CronValidity } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { Button, CronField, FormField, provideUiLabels } from '@noix-dev/brix-vue';
import { defineComponent, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { closeCronBuilder, openCronBuilder } from '../lib/popoverDrive';

/** The moment every preview on this page counts from, so the page reads the same on every load. */
const NOW = new Date('2026-12-10T12:00:00Z');

const plain = ref('0 18 * * 1-5');
const described = ref('30 7 * * 1-5');
const previewed = ref('0 2 * * *');
const built = ref('');
const together = ref('0 6 1 * *');
const anyDay = ref('0 7 ? * 1-5');
const invalid = ref('30 25 * * 1-5');
const unsupported = ref('0 0 L * *');
const german = ref('30 7 * * 1-5');
const germanInvalid = ref('30 25 * * 1-5');

const stockCount = ref('0 22 * * *');
const stockValidity = ref<CronValidity | null>(null);
const saved = ref('none yet');

/** The German catalogue for the one block that shows it; the rest of the page stays English. */
const GermanWording = defineComponent({
    setup(_, { slots }) {
        provideUiLabels(mergeUiLabels(de));
        return () => slots.default?.();
    },
});

/**
 * What the page hands the contrast instrument on top of the resting page. The builder's dialog is
 * drawn only while open and is portalled to `document.body`.
 *
 * - **On a preset**: the builder open on the weekly preset, its chips and its time row drawn.
 * - **On custom**: the builder open on an expression no preset fits, its five rows filled.
 *
 * Each opens by a click on the field's own builder button, found by the field's label, and
 * closes through the dialog's cross. A dialog that does not appear throws, naming it.
 */
const openStates: OpenState[] = [
    {
        name: 'the builder open on the weekly preset',
        open: () => openCronBuilder('Pick-up reminders'),
        close: () => closeCronBuilder(),
    },
    {
        name: 'the builder open on custom rows',
        open: () => openCronBuilder('Nightly parts stock count'),
        close: () => closeCronBuilder(),
    },
];

function save(): void {
    saved.value = stockValidity.value?.valid
        ? (stockValidity.value.normalized ?? stockCount.value)
        : 'refused: the schedule is not valid';
}
</script>

<template>
    <FamilyPage
        family="cron-field"
        crumb="Controls · Cron field"
        title="Cron field"
        :open-states="openStates"
        lead="A text field for a cron expression: the classic five fields, minute, hour, day of the
              month, month and day of the week, or a shorthand such as @daily. It validates while
              typing and names the field that is wrong. Three parts are opt-in: the schedule in
              plain words, the next runs in a time zone, and a builder dialog of presets."
    >
        <template #variants>
            <DemoBlock
                title="A validated field"
                note="With all three parts off it is a text field that checks what is typed. The
                      text is never rewritten."
            >
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Close the till" hint="Five fields">
                        <CronField v-bind="attrs" v-model="plain" />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="With the description"
                note="The schedule in plain words under the box, from the label contract's wording
                      and the language's own names and times."
            >
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Send open job reminders">
                        <CronField v-bind="attrs" v-model="described" describe locale="en-GB" />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="With the preview"
                note="The next five runs in the zone named, counted from a fixed moment on this
                      page. 02:30 does not exist in Berlin on the last Sunday of March; a time the
                      clocks repeat in October runs once."
            >
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Back up the workshop ledger">
                        <CronField
                            v-bind="attrs"
                            v-model="previewed"
                            preview
                            time-zone="Europe/Berlin"
                            locale="en-GB"
                            :now="NOW"
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="With the builder"
                note="The button at the end of the box opens the builder. An empty field opens on
                      the daily preset; Apply writes the normalised expression."
            >
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Pick-up reminders">
                        <CronField
                            v-bind="attrs"
                            v-model="built"
                            builder
                            placeholder="30 7 * * 1-5"
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="All together"
                note="Builder, description and preview on one field. The builder shows the draft's
                      words and runs as they change."
            >
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Order brake pads">
                        <CronField
                            v-bind="attrs"
                            v-model="together"
                            builder
                            describe
                            preview
                            :preview-count="3"
                            time-zone="Europe/Berlin"
                            locale="en-GB"
                            :now="NOW"
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A server that writes a question mark"
                note="`allowAny` reads a `?` alone in the day of the month or the day of the week
                      as a star, and keeps it as written, through the builder too. It is refused
                      by default and in every other field."
            >
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Order inner tubes">
                        <CronField
                            v-bind="attrs"
                            v-model="anyDay"
                            allow-any
                            builder
                            describe
                            locale="en-GB"
                        />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Invalid"
                note="An hour of 25, and the L of other cron dialects, which this field refuses by
                      name. The invalid edge is at full strength and the line names the field."
            >
                <div class="grid max-w-3xl gap-4 sm:grid-cols-2">
                    <FormField v-slot="{ attrs }" label="Out of range">
                        <CronField v-bind="attrs" v-model="invalid" />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Not supported">
                        <CronField v-bind="attrs" v-model="unsupported" />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Disabled and read-only"
                note="Disabled fades the box and its button; read-only keeps the text and draws no
                      builder button."
            >
                <div class="grid max-w-3xl gap-4 sm:grid-cols-2">
                    <FormField v-slot="{ attrs }" label="Locked schedule" disabled>
                        <CronField v-bind="attrs" model-value="0 8 * * 1" builder />
                    </FormField>
                    <FormField v-slot="{ attrs }" label="Set by the head office">
                        <CronField
                            v-bind="attrs"
                            model-value="0 8 * * 1"
                            builder
                            describe
                            readonly
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="German wording"
                note="The same field under the German catalogue, with German names and times."
            >
                <GermanWording>
                    <div class="grid max-w-3xl gap-4 sm:grid-cols-2">
                        <FormField v-slot="{ attrs }" label="Erinnerung an offene Aufträge">
                            <CronField
                                v-bind="attrs"
                                v-model="german"
                                builder
                                describe
                                preview
                                :preview-count="3"
                                time-zone="Europe/Berlin"
                                locale="de-DE"
                                :now="NOW"
                            />
                        </FormField>
                        <FormField v-slot="{ attrs }" label="Ungültig">
                            <CronField v-bind="attrs" v-model="germanInvalid" locale="de-DE" />
                        </FormField>
                    </div>
                </GermanWording>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A schedule in a form"
                note="The form reads the field's validity and refuses to save a schedule that is
                      not valid; it saves the normalised form."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="save">
                    <FormField v-slot="{ attrs }" label="Nightly parts stock count" required>
                        <CronField
                            v-bind="attrs"
                            v-model="stockCount"
                            builder
                            describe
                            locale="en-GB"
                            @validity="stockValidity = $event"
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
                ><code>import { CronField, FormField } from '@noix-dev/brix-vue';
import { describeCron, nextCronRuns, parseCron } from '@noix-dev/brix-core';

&lt;FormField v-slot="{ attrs }" label="Send pick-up reminders"&gt;
    &lt;CronField v-bind="attrs" v-model="schedule" builder describe preview time-zone="Europe/Berlin" /&gt;
&lt;/FormField&gt;

The value is the text as typed. `@validity` reports { valid, error?, normalized? }. Core's
parseCron, describeCron and nextCronRuns do the same work outside the field.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
