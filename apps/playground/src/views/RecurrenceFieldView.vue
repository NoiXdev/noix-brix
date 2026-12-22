<script setup lang="ts">
import { mergeUiLabels } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { Button, FormField, provideUiLabels } from '@noix-dev/brix-vue';
import { RecurrenceField } from '@noix-dev/brix-vue/recurrence-field';
import type { RecurrenceOccurrence } from '@noix-dev/brix-core';
import { defineComponent, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { closeRecurrenceBuilder, openRecurrenceBuilder } from '../lib/popoverDrive';

// The bench clean starts on Monday 18 January 2027; every rule on the page counts from it.
const START = '2027-01-18';

const none = ref('');
const weekly = ref('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630');
const monthly = ref('FREQ=MONTHLY;BYDAY=3MO');
const kept = ref('FREQ=MONTHLY;BYMONTHDAY=1,15');
const german = ref('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630');

const moved = ref('FREQ=WEEKLY;BYDAY=MO');
const movedStart = ref(START);

// The evening repair course: ten Tuesdays at 18:00 from 19 January 2027, one of them called off.
const COURSE_START = '2027-01-19T18:00';
const course = ref('FREQ=WEEKLY;BYDAY=TU;COUNT=10');
const courseOff = ref(['2027-01-26T18:00']);

/** The workshop's own calendar: the days it is shut, and the days the bench is booked. */
function courseBadge(occurrence: RecurrenceOccurrence) {
    if (occurrence.date === '2027-02-09') return { label: 'Closed', tone: 'danger' as const };
    if (occurrence.date === '2027-02-16') return { label: 'Bench busy', tone: 'warning' as const };
    return null;
}

// The open bench every Saturday, with no end: weekly only, and never ending.
const slot = ref('FREQ=WEEKLY;BYDAY=SA');

// The season opens on the last Saturday of March, 27 March in 2027.
const season = ref('FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA');

const inspection = ref('FREQ=YEARLY');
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
 * - **A weekly rule**: the builder open on two weekdays and a last date.
 * - **A monthly rule**: the builder open on the monthly choices.
 *
 * Each opens as a pointer does, a press on the field's trigger and a release on "Custom…", and
 * closes through the dialog's cross. A dialog that does not appear throws, naming it.
 */
const openStates: OpenState[] = [
    {
        name: 'the builder open on a weekly rule',
        open: () => openRecurrenceBuilder('Clean the workbench'),
        close: () => closeRecurrenceBuilder(),
    },
    {
        name: 'the builder open on a monthly rule',
        open: () => openRecurrenceBuilder('Check the compressor'),
        close: () => closeRecurrenceBuilder(),
    },
];

function moveStart(): void {
    movedStart.value = movedStart.value === START ? '2027-01-26' : START;
}
</script>

<template>
    <FamilyPage
        family="recurrence-field"
        crumb="Date & time · Recurrence"
        title="Recurrence"
        :open-states="openStates"
        lead="A field for the rule an event repeats by: a subset of the iCalendar repeat rule, held
              as its text. The presets follow from the start; Custom opens a builder of the
              frequency, the interval, the days and how it ends. A rule the field cannot edit is
              shown as it is written and kept."
    >
        <template #variants>
            <DemoBlock
                title="No repeat"
                note="An empty rule. The list offers the presets that follow from the start: every
                      day, every week on its weekday, every month on its place in the month, every
                      year on its date."
            >
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Service the lathe">
                        <RecurrenceField
                            v-bind="attrs"
                            v-model="none"
                            :start="START"
                            locale="en-GB"
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A weekly rule"
                note="Two weekdays every second week, until a last date. A rule that is none of the
                      presets is listed under them, checked."
            >
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Clean the workbench">
                        <RecurrenceField
                            v-bind="attrs"
                            v-model="weekly"
                            :start="START"
                            locale="en-GB"
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A monthly rule"
                note="The third Monday, which the start falls on. The builder offers the day of the
                      month and the place of the weekday."
            >
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Check the compressor">
                        <RecurrenceField
                            v-bind="attrs"
                            v-model="monthly"
                            :start="START"
                            locale="en-GB"
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A course with its dates"
                note="Ten Tuesday evenings, listed under the field. Unticking a date excludes it;
                      the workshop's calendar badges the days it is closed or the bench is busy."
            >
                <div class="grid max-w-md gap-2">
                    <FormField v-slot="{ attrs }" label="Evening repair course">
                        <RecurrenceField
                            v-bind="attrs"
                            v-model="course"
                            v-model:exdates="courseOff"
                            :start="COURSE_START"
                            time-zone="Europe/Berlin"
                            locale="en-GB"
                            preview
                            :occurrence-badge="courseBadge"
                        />
                    </FormField>
                    <span class="text-muted-foreground text-xs">
                        Excluded: {{ courseOff.join(', ') || 'none' }}
                    </span>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A standing slot"
                note="Weekly only, and never ending: the builder offers neither a frequency nor an
                      end, only the days."
            >
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Open bench">
                        <RecurrenceField
                            v-bind="attrs"
                            v-model="slot"
                            start="2027-01-23"
                            locale="en-GB"
                            :frequencies="['weekly']"
                            :ends="['never']"
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A yearly place in a month"
                note="The last Saturday of March, which the start falls on. The builder offers the
                      start's date and its place in the month."
            >
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Open the season">
                        <RecurrenceField
                            v-bind="attrs"
                            v-model="season"
                            start="2027-03-27"
                            locale="en-GB"
                        />
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A rule the field cannot edit"
                note="Two days of the month in one rule. It is shown as written, with a note, and
                      kept until a preset or the builder replaces it."
            >
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Order inner tubes">
                        <RecurrenceField
                            v-bind="attrs"
                            v-model="kept"
                            :start="START"
                            locale="en-GB"
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A moved start"
                note="The weekday came from the start, so it follows the start when it moves."
            >
                <div class="grid max-w-md gap-2">
                    <FormField v-slot="{ attrs }" label="Sharpen the chisels">
                        <RecurrenceField
                            v-bind="attrs"
                            v-model="moved"
                            :start="movedStart"
                            locale="en-GB"
                        />
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Button type="button" variant="outline" @click="moveStart">
                            Move the start
                        </Button>
                        <span class="text-muted-foreground text-xs">
                            Start {{ movedStart }}, rule {{ moved }}
                        </span>
                    </div>
                </div>
            </DemoBlock>
            <DemoBlock title="Disabled" note="Faded, and nothing opens.">
                <div class="grid max-w-md">
                    <FormField v-slot="{ attrs }" label="Locked rule" disabled>
                        <RecurrenceField
                            v-bind="attrs"
                            model-value="FREQ=DAILY"
                            :start="START"
                            locale="en-GB"
                            disabled
                        />
                    </FormField>
                </div>
            </DemoBlock>
            <DemoBlock
                title="German wording"
                note="The same field under the German catalogue, with German names and dates."
            >
                <GermanWording>
                    <div class="grid max-w-md">
                        <FormField v-slot="{ attrs }" label="Werkbank reinigen">
                            <RecurrenceField
                                v-bind="attrs"
                                v-model="german"
                                :start="START"
                                locale="de-DE"
                            />
                        </FormField>
                    </div>
                </GermanWording>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A rule in a form"
                note="The form saves the rule's text as the field holds it."
            >
                <form
                    class="grid max-w-xl gap-3"
                    @submit.prevent="saved = inspection || 'no repeat'"
                >
                    <FormField v-slot="{ attrs }" label="Yearly safety inspection">
                        <RecurrenceField
                            v-bind="attrs"
                            v-model="inspection"
                            :start="START"
                            locale="en-GB"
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
                ><code>import { RecurrenceField } from '@noix-dev/brix-vue/recurrence-field';
import { describeRecurrence, parseRecurrence } from '@noix-dev/brix-core';

&lt;FormField v-slot="{ attrs }" label="Clean the workbench"&gt;
    &lt;RecurrenceField v-bind="attrs" v-model="rule" start="2027-01-18" /&gt;
&lt;/FormField&gt;

The value is the rule's text, '' for no repeat. Core's parseRecurrence, formatRecurrence and
describeRecurrence do the same work outside the field.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
