<script setup lang="ts">
import {
    AvailabilityGrid,
    Button,
    FormField,
    Input,
    type AvailabilityBlockPress,
    type AvailabilityDraft,
    type AvailabilitySlot,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import {
    availabilityBenchDraft,
    availabilityBenchRows,
    availabilityDay,
    availabilityDetailRows,
    availabilityDraft,
    availabilityMonthFittedRows,
    availabilityMonthMarkedRows,
    availabilityMonthNoticeRows,
    availabilityMonthRows,
    availabilityNow,
    availabilityRows,
    availabilityStateRows,
    availabilitySuggestion,
    availabilityWeekRows,
    availabilityZone,
} from '../fixtures/availability';

const date = ref(availabilityDay);
const draft = ref<AvailabilityDraft | null>({ ...availabilityDraft });
const used = ref('none yet');
const weekDate = ref(availabilityDay);
const weekDraft = ref<AvailabilityDraft | null>({ ...availabilityDraft });
const phoneDraft = ref<AvailabilityDraft | null>({ ...availabilityDraft });
const retried = ref('none yet');
const subject = ref('Frame respray, #1052');
const formDraft = ref<AvailabilityDraft | null>({ ...availabilityDraft });
const benchDraft = ref<AvailabilityDraft | null>({ ...availabilityBenchDraft });
const created = ref('none yet');
const monthDate = ref(availabilityDay);
const monthCreated = ref('none yet');
const monthOpened = ref('none yet');
const labelledDate = ref(availabilityDay);
const openWeek = ref('2026-12-07');
const openMonth = ref(availabilityDay);
const noticeCreated = ref('none yet');
const labelledOpened = ref('none yet');
const phoneOpened = ref('none yet');
const plainDate = ref(availabilityDay);
/** The page's own period control: five days back or on, as the grid would step them. */
const stepPlain = (by: number) => {
    const day = new Date(`${plainDate.value}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + by * 5);
    plainDate.value = day.toISOString().slice(0, 10);
};
const said = (slot: AvailabilitySlot) => `${slot.rowId} at ${slot.start}`;
const opened = (press: AvailabilityBlockPress) =>
    `${press.row.name}, ${press.block.start} to ${press.block.end}`;
</script>

<template>
    <FamilyPage
        family="availability-grid"
        crumb="Date & time · Availability grid"
        title="Availability grid"
        lead="Free and busy time of people and resources side by side, with a proposed meeting to
              move: two handles, a band to drag, and a summary of who is free."
    >
        <template #variants>
            <DemoBlock
                title="One day"
                note="The proposed meeting is 15:00 to 16:00; the suggestion, 13:00 to 14:00, is the
                      next hour everyone shown is free. Use this time moves the range there."
            >
                <AvailabilityGrid
                    v-model:date="date"
                    v-model:draft="draft"
                    :rows="availabilityRows"
                    :suggestion="availabilitySuggestion"
                    :now="availabilityNow"
                    :time-zone="availabilityZone"
                    locale="en-GB"
                    layout="full"
                    data-testid="availability-grid-day"
                    @suggestion-use="used = `${$event.start} to ${$event.end}`"
                />
                <p class="text-muted-foreground mt-2 text-sm">Suggestion used: {{ used }}</p>
            </DemoBlock>

            <DemoBlock
                title="Several days"
                note="Three days at 40px an hour, scrolled sideways under the names; a day's first
                      hour is its name. Previous and Next step by the three days shown."
            >
                <AvailabilityGrid
                    v-model:date="weekDate"
                    v-model:draft="weekDraft"
                    :rows="availabilityWeekRows"
                    :days="3"
                    :now="availabilityNow"
                    :time-zone="availabilityZone"
                    locale="en-GB"
                    layout="full"
                    data-testid="availability-grid-days"
                />
            </DemoBlock>

            <DemoBlock
                title="A wider hour"
                note="`hourWidth` at 72: the same three days with an hour wide enough to read a name; a block prints its title from 28px of room at any width."
            >
                <AvailabilityGrid
                    :date="weekDate"
                    :rows="availabilityWeekRows"
                    :days="3"
                    :hour-width="72"
                    :now="availabilityNow"
                    :time-zone="availabilityZone"
                    locale="en-GB"
                    layout="full"
                    data-testid="availability-grid-hour-width"
                />
            </DemoBlock>

            <DemoBlock
                title="Without its toolbar"
                note="`toolbar` off: the page draws its own period control and moves the grid
                      through `v-model:date`. The table's caption still names the days and the
                      zone."
            >
                <div class="mb-2 flex items-center gap-2">
                    <Button variant="outline" size="sm" @click="stepPlain(-1)">Earlier</Button>
                    <Button variant="outline" size="sm" @click="stepPlain(1)">Later</Button>
                    <span class="text-muted-foreground text-sm">From {{ plainDate }}</span>
                </div>
                <AvailabilityGrid
                    v-model:date="plainDate"
                    :toolbar="false"
                    :rows="availabilityWeekRows"
                    :days="5"
                    :draft="null"
                    :now="availabilityNow"
                    :time-zone="availabilityZone"
                    locale="en-GB"
                    layout="full"
                    data-testid="availability-grid-no-toolbar"
                />
            </DemoBlock>

            <DemoBlock
                title="Benches, a closed morning and an overlap"
                note="Bench 2 is closed until 11:00 for floor cleaning: a hatched band with no words,
                      its reason in the tooltip. The booking, 10:30 to 11:30, overlaps bench 1's, so
                      both take the danger ring and the summary names it. A press on empty time
                      creates a booking there instead of moving the range."
            >
                <AvailabilityGrid
                    v-model:draft="benchDraft"
                    :date="availabilityDay"
                    :rows="availabilityBenchRows"
                    :now="availabilityNow"
                    :time-zone="availabilityZone"
                    locale="en-GB"
                    layout="full"
                    data-testid="availability-grid-benches"
                    @slot-press="created = said($event)"
                />
                <p class="text-muted-foreground mt-2 text-sm">Created: {{ created }}</p>
            </DemoBlock>

            <DemoBlock
                title="A month in day columns"
                note="One column per day of December for each bench: a bar as tall as the share of
                      the working day that is taken, the holidays hatched, the weekends as time
                      outside working hours. With a block listener a day draws its bookings as
                      entries in place of the bar, and the 15th, with three, its first and +2. The
                      arrows move between days; Tab walks a day's entries; Enter or a press on the
                      rest of the day creates, on Bench 2's fully booked 11th too, with
                      press-covered-days."
            >
                <AvailabilityGrid
                    v-model:date="monthDate"
                    :rows="availabilityMonthRows"
                    :now="availabilityNow"
                    :time-zone="availabilityZone"
                    :hours="[8, 18]"
                    scale="days"
                    locale="en-GB"
                    layout="full"
                    press-covered-days
                    data-testid="availability-grid-month"
                    @slot-press="monthCreated = said($event)"
                    @block-press="monthOpened = opened($event)"
                />
                <p class="text-muted-foreground mt-2 text-sm">Created: {{ monthCreated }}</p>
                <p class="text-muted-foreground mt-1 text-sm">Opened: {{ monthOpened }}</p>
            </DemoBlock>

            <DemoBlock
                title="A month with labels and marks"
                note="Each entry prints its start, and the second day of the frame respray prints
                      cont.; the columns widen to 56px for it. Four places a day: the 15th, with
                      four bookings, draws them all. A day with a mark draws a dot in its foot
                      corner, in the most urgent tone, and its tooltip and +n list name it."
            >
                <AvailabilityGrid
                    v-model:date="labelledDate"
                    :rows="availabilityMonthMarkedRows"
                    :now="availabilityNow"
                    :time-zone="availabilityZone"
                    :hours="[8, 18]"
                    scale="days"
                    day-label="start"
                    :day-entries="4"
                    locale="en-GB"
                    layout="full"
                    data-testid="availability-grid-month-labelled"
                    @block-press="labelledOpened = opened($event)"
                />
                <p class="text-muted-foreground mt-1 text-sm">Opened: {{ labelledOpened }}</p>
            </DemoBlock>

            <DemoBlock
                title="A week that opens at today"
                note="Seven days from Monday, 06:00 to 24:00, are wider than the box. `initial-scroll` at `now` opens the grid on today rather than on Monday, and again in each week that holds today; scrolling a week is left alone."
            >
                <AvailabilityGrid
                    v-model:date="openWeek"
                    :rows="availabilityWeekRows"
                    :days="7"
                    :hours="[6, 24]"
                    :hour-width="56"
                    initial-scroll="now"
                    :now="availabilityNow"
                    :time-zone="availabilityZone"
                    locale="en-GB"
                    layout="full"
                    data-testid="availability-grid-open-week"
                />
            </DemoBlock>

            <DemoBlock
                title="A month under a row of notices"
                note="The first row is no bench: with `pressable: false` its days take no press, show no pointer and do not say they are free, and the tab stop starts in the first bench. The month opens on today."
            >
                <AvailabilityGrid
                    v-model:date="openMonth"
                    :rows="availabilityMonthNoticeRows"
                    scale="days"
                    day-label="start"
                    initial-scroll="now"
                    :now="availabilityNow"
                    :time-zone="availabilityZone"
                    locale="en-GB"
                    layout="full"
                    data-testid="availability-grid-notices"
                    @slot-press="noticeCreated = said($event)"
                />
                <p class="text-muted-foreground mt-1 text-sm">Create: {{ noticeCreated }}</p>
            </DemoBlock>

            <DemoBlock
                title="A month whose quiet rows stay low"
                note="fit-day-rows with six places a day: each bench is only as tall as its fullest
                      day needs. Today, the 10th, has a bar over its head and a faint column; the
                      weekend is grey in the head and half as grey in the rows of a bench that
                      works it."
            >
                <AvailabilityGrid
                    :date="availabilityDay"
                    :rows="availabilityMonthFittedRows"
                    :now="availabilityNow"
                    :time-zone="availabilityZone"
                    :hours="[8, 18]"
                    scale="days"
                    :day-entries="6"
                    fit-day-rows
                    locale="en-GB"
                    layout="full"
                    data-testid="availability-grid-month-fitted"
                    @block-press="labelledOpened = opened($event)"
                />
            </DemoBlock>

            <DemoBlock
                title="A second line on a booking"
                note="`detail` stands under the title where the title fits; it is in the block's
                      words and its tooltip everywhere."
            >
                <AvailabilityGrid
                    :date="availabilityDay"
                    :rows="availabilityDetailRows"
                    :days="2"
                    :hour-width="64"
                    :now="availabilityNow"
                    :time-zone="availabilityZone"
                    locale="en-GB"
                    layout="full"
                    data-testid="availability-grid-detail"
                />
            </DemoBlock>

            <DemoBlock
                title="On a phone, with the names above"
                note="compact-layout stacked: the hours take the whole width, and each name's line
                      stays in view while they scroll."
            >
                <div class="max-w-[375px]">
                    <AvailabilityGrid
                        :date="availabilityDay"
                        :rows="availabilityDetailRows"
                        :days="3"
                        :now="availabilityNow"
                        :time-zone="availabilityZone"
                        locale="en-GB"
                        layout="compact"
                        compact-layout="stacked"
                        data-testid="availability-grid-stacked"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="On a phone"
                note="One bar per row fits 08:00 to 18:00 to the width; Earlier, Later, Shorter and
                      Longer move the range. Each block is a button: a tap beside one, within a
                      third of the gap, takes it, and rings it while the finger is down."
            >
                <div class="max-w-[375px]">
                    <AvailabilityGrid
                        v-model:draft="phoneDraft"
                        :date="availabilityDay"
                        :rows="availabilityRows"
                        :now="availabilityNow"
                        :time-zone="availabilityZone"
                        locale="en-GB"
                        layout="compact"
                        data-testid="availability-grid-phone"
                        @block-press="phoneOpened = opened($event)"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-sm">Opened: {{ phoneOpened }}</p>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Rows that show no blocks"
                note="Loading, an error with Try again, and no permission; each counts as not shown."
            >
                <AvailabilityGrid
                    :date="availabilityDay"
                    :draft="availabilityDraft"
                    :rows="availabilityStateRows"
                    :now="availabilityNow"
                    :time-zone="availabilityZone"
                    locale="en-GB"
                    layout="full"
                    data-testid="availability-grid-states"
                    @retry="retried = $event"
                />
                <p class="text-muted-foreground mt-2 text-sm">Last retry: {{ retried }}</p>
            </DemoBlock>

            <DemoBlock
                title="Read-only, disabled and invalid"
                note="Without a draft the grid is a picture; disabled fades the handles; invalid draws
                      the slider's invalid edge."
            >
                <div class="grid gap-6">
                    <AvailabilityGrid
                        :date="availabilityDay"
                        :rows="availabilityRows.slice(0, 2)"
                        :now="availabilityNow"
                        :time-zone="availabilityZone"
                        locale="en-GB"
                        layout="full"
                        data-testid="availability-grid-read-only"
                    />
                    <AvailabilityGrid
                        :date="availabilityDay"
                        :draft="availabilityDraft"
                        :rows="availabilityRows.slice(0, 2)"
                        :now="availabilityNow"
                        :time-zone="availabilityZone"
                        locale="en-GB"
                        layout="full"
                        disabled
                    />
                    <AvailabilityGrid
                        :date="availabilityDay"
                        :draft="availabilityDraft"
                        :rows="availabilityRows.slice(0, 2)"
                        :now="availabilityNow"
                        :time-zone="availabilityZone"
                        locale="en-GB"
                        layout="full"
                        invalid
                    />
                </div>
            </DemoBlock>

            <DemoBlock title="No one added yet" note="The empty state, restated small in the box.">
                <AvailabilityGrid
                    :date="availabilityDay"
                    :rows="[]"
                    :time-zone="availabilityZone"
                    locale="en-GB"
                    layout="full"
                />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a subject field"
                note="The grid is the form's time: its draft is the value the form submits."
            >
                <div class="grid gap-4">
                    <FormField v-slot="{ id }" label="Subject" class="w-80">
                        <Input :id="id" v-model="subject" />
                    </FormField>
                    <AvailabilityGrid
                        v-model:draft="formDraft"
                        :date="availabilityDay"
                        :rows="availabilityRows.slice(0, 3)"
                        :now="availabilityNow"
                        :time-zone="availabilityZone"
                        locale="en-GB"
                        layout="full"
                        title-as="h3"
                        data-testid="availability-grid-form"
                    />
                    <p class="text-muted-foreground text-sm">
                        {{ subject }}: {{ formDraft?.start }} to {{ formDraft?.end }}
                    </p>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { AvailabilityGrid } from '@noix-dev/brix-vue';

&lt;AvailabilityGrid v-model:date="date" v-model:draft="draft" :rows="rows"
    :suggestion="suggestion" time-zone="Europe/Berlin" @suggestion-use="book" /&gt;

A row is `{ id, name, secondary?, kind?, presence?, access?, blocks?, workingHours?,
closures? }`; a block is `{ start, end, kind?, title?, tone? }`, a closure `{ start, end,
label? }`. `@slot-press` turns a press on empty time into `{ rowId, start, day }`, and
`scale="days"` draws one column per day. `draft` is two instants; the grid
emits a new one once per key, button or drag, and counts who is free in it.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
