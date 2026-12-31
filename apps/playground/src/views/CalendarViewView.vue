<script setup lang="ts">
import { Badge, FormField, SegmentedChoice, SwitchField } from '@noix-dev/brix-vue';
import {
    CalendarView,
    type CalendarEvent,
    type CalendarEventChange,
    type CalendarRangeSelect,
    type CalendarViewName,
} from '@noix-dev/brix-vue/calendar-view';
import { DatePicker } from '@noix-dev/brix-vue/date-picker';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import {
    benchCalendar,
    benchCalendarDetails,
    benchCalendarEditing,
    benchCalendarPhone,
    benchDayHeaders,
    benchLongDayHeaders,
    benchNotes,
    benchNow,
} from '../fixtures/benchCalendar';
import { categoryCalendar } from '../fixtures/jobCategories';

const zone = 'Europe/Berlin';
const monthDate = ref('2026-12-09');
const weekDate = ref('2026-12-09');
const weekView = ref<CalendarViewName>('week');
const agendaDate = ref('2026-12-09');
const agendaView = ref<CalendarViewName>('agenda');
const emptyDate = ref('2026-12-30');
const emptyView = ref<CalendarViewName>('agenda');
const sundayDate = ref('2026-12-09');
const sundayView = ref<CalendarViewName>('month');
const opened = ref('none yet');
const jumpDate = ref('2026-12-09');
const linkedDate = ref('2026-12-09');
const phoneDate = ref('2026-12-10');
const colourMonthDate = ref('2026-12-14');
const colourWeekDate = ref('2026-12-14');
const colourWeekView = ref<CalendarViewName>('week');
const detailDate = ref('2026-12-09');
const detailView = ref<CalendarViewName>('month');
const detailLines = ref<'1' | '2'>('2');
const notesDate = ref('2026-12-09');
const notesView = ref<CalendarViewName>('month');
const notesViews: CalendarViewName[] = ['week', 'month'];
const growDate = ref('2026-12-09');
const growView = ref<CalendarViewName>('month');
const growViews: CalendarViewName[] = ['workweek', 'month', 'agenda'];
const monthAgendaDate = ref('2026-12-09');
const newJobDate = ref('2026-12-09');
const spanDate = ref('2026-12-09');
const spanView = ref<CalendarViewName>('days');
const spanViews: CalendarViewName[] = ['day', 'days', 'week'];
const newJob = ref('none yet');
const tallDate = ref('2026-12-09');
const tallView = ref<CalendarViewName>('workweek');
const tallViews: CalendarViewName[] = ['day', 'workweek', 'week'];
const hourHeight = ref<'40' | '56'>('56');
const hourHeights = [
    { value: '40', label: '40px' },
    { value: '56', label: '56px' },
];
const editDate = ref('2026-12-09');
const editView = ref<CalendarViewName>('workweek');
const editViews: CalendarViewName[] = ['day', 'workweek', 'week'];
const editable = ref(true);
const selectable = ref(true);
const editEvents = ref<CalendarEvent[]>(benchCalendarEditing);
const editLog = ref('nothing yet');
/** The page is the caller: it takes the change into its own events and writes what it was given. */
function changeEvent({ event, start, end, kind, by }: CalendarEventChange) {
    editEvents.value = editEvents.value.map((one) =>
        one.id === event.id ? { ...one, start, end } : one,
    );
    editLog.value = `${kind} by ${by}: ${event.title}, ${start} to ${end}`;
}
function selectRange({ start, end, by }: CalendarRangeSelect) {
    editLog.value = `range by ${by}: ${start} to ${end}`;
}
const lineOptions = [
    { value: '1', label: 'One line' },
    { value: '2', label: 'Two lines' },
];

/** The bench a booking is on, read by its id: the calendar's events carry no such field. */
const benches = new Map(benchCalendar.map((booking) => [booking.id, booking.bench]));
const benchOf = (event: CalendarEvent) => benches.get(String(event.id));
const linkedLabel = ({ event, name }: { event: CalendarEvent; name: string }) => {
    const bench = benchOf(event);
    return bench === undefined ? name : `${name}, ${bench}`;
};
/** A job's record: the playground has one, for #1042. */
const linkedHref = (event: CalendarEvent) =>
    event.title.includes('#1042') ? '/jobs/w-1042' : undefined;
</script>

<template>
    <FamilyPage
        family="calendar-view"
        crumb="Date & time · Calendar view"
        title="Calendar view"
        lead="A month, week or agenda over the caller's events, which the reader may move when the
              caller lets them. One zone decides every day, one language writes every word, and the
              range belongs to the caller."
    >
        <template #variants>
            <DemoBlock
                title="Month"
                note="Three rows a day; a crowded day draws two and '+n more'. A span is one bar,
                      drawn as a piece per day so each day holds its own copy. The arrow keys walk
                      the days, Tab walks the active day's events."
            >
                <CalendarView
                    v-model:date="monthDate"
                    :events="benchCalendar"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    week-numbers
                    data-testid="calendar-month"
                    @event-open="(event) => (opened = event.title)"
                />
                <p class="text-muted-foreground mt-2 text-sm">Last opened: {{ opened }}</p>
            </DemoBlock>

            <DemoBlock
                title="Week"
                note="The hours from 7 to 19; overlapping jobs sit side by side and the now line
                      marks 10:40. All-day bookings are bars above the hours."
            >
                <CalendarView
                    v-model:date="weekDate"
                    v-model:view="weekView"
                    :events="benchCalendar"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    :hours="[7, 19]"
                />
            </DemoBlock>

            <DemoBlock
                title="Agenda with status badges"
                note="No grid: a heading per day that has events and a list of buttons, each with
                      the caller's status at its end."
            >
                <CalendarView
                    v-model:date="agendaDate"
                    v-model:view="agendaView"
                    :events="benchCalendar"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                >
                    <template #event-status="{ event }">
                        <Badge v-if="event.status" :tone="event.tone ?? 'neutral'">
                            {{ event.status }}
                        </Badge>
                    </template>
                </CalendarView>
            </DemoBlock>

            <DemoBlock
                title="Linked jobs with their bench"
                note="Every booking of a day is listed, its bench is drawn after its title and read
                      in its name, and a job is a link to its record."
            >
                <CalendarView
                    v-model:date="linkedDate"
                    :events="benchCalendar"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    show-all-events
                    :event-label="linkedLabel"
                    :event-href="linkedHref"
                    data-testid="calendar-linked"
                >
                    <template #event-content="{ event }">
                        {{ benchOf(event) ? `${event.title} · ${benchOf(event)}` : event.title }}
                    </template>
                </CalendarView>
            </DemoBlock>

            <DemoBlock
                title="On a phone"
                note="Below 640px the view draws this by itself: the week's days with a dot per event,
                      then the chosen day's events. A job over several days is listed from 00:00 and
                      until 24:00, and a day in the middle of it reads all day. The chosen day is the
                      date model."
            >
                <div class="max-w-[375px]" data-testid="calendar-phone">
                    <CalendarView
                        v-model:date="phoneDate"
                        layout="compact"
                        :events="benchCalendarPhone"
                        :now="benchNow"
                        :time-zone="zone"
                        locale="en-GB"
                    >
                        <template #event-status="{ event }">
                            <Badge v-if="event.status" :tone="event.tone ?? 'neutral'">
                                {{ event.status }}
                            </Badge>
                        </template>
                    </CalendarView>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="An empty week"
                note="The agenda of a week with nothing booked says so, with the range in words."
            >
                <CalendarView
                    v-model:view="emptyView"
                    v-model:date="emptyDate"
                    :events="[]"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                />
            </DemoBlock>

            <DemoBlock
                title="Sunday first"
                note='`week-start="sun"` moves the first column; without it the week
                      starts where the date fields start it, on Monday.'
            >
                <CalendarView
                    v-model:date="sundayDate"
                    v-model:view="sundayView"
                    :events="benchCalendar"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    week-start="sun"
                />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a date field"
                note="The field and the calendar share one date: typing a day moves the range, and
                      Previous and Next move the field."
            >
                <div class="grid gap-4">
                    <FormField v-slot="{ id }" label="Go to day" class="w-64">
                        <DatePicker :id="id" v-model="jumpDate" data-testid="calendar-jump" />
                    </FormField>
                    <CalendarView
                        v-model:date="jumpDate"
                        :events="benchCalendar"
                        :now="benchNow"
                        :time-zone="zone"
                        locale="en-GB"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock
                title="Colour tones"
                note="Each booking in its job category's colour, `tone: { colour }`, with the
                      category's word in `status`, read in the event's name. A timed row draws the
                      derived mark as its dot; a bar and a block draw the 10% wash, the derived ink
                      and a start edge in the mark, each with its own value in dark."
            >
                <div class="grid gap-4" data-testid="calendar-colour-tones">
                    <CalendarView
                        v-model:date="colourMonthDate"
                        :events="categoryCalendar"
                        :now="benchNow"
                        :time-zone="zone"
                        locale="en-GB"
                        data-testid="calendar-colour-month"
                    />
                    <CalendarView
                        v-model:date="colourWeekDate"
                        v-model:view="colourWeekView"
                        :events="categoryCalendar"
                        :now="benchNow"
                        :time-zone="zone"
                        locale="en-GB"
                        :hours="[8, 16]"
                        data-testid="calendar-colour-week"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Day header and details"
                note="A `day-header` slot writes above two days, beside the month's number, under
                      the week's weekday and on a line beneath the agenda's and the '+n more' panel's
                      day name; the day is described by it. Four bookings carry their bench as `detail`,
                      read in the name and drawn under the title with `event-lines` 2, in a tall
                      enough week block and in the agenda."
            >
                <div class="grid gap-3" data-testid="calendar-day-header">
                    <SegmentedChoice
                        :model-value="detailLines"
                        :options="lineOptions"
                        group-label="Event lines"
                        testid-prefix="calendar-lines"
                        @update:model-value="(value: string) => (detailLines = value as '1' | '2')"
                    />
                    <CalendarView
                        v-model:date="detailDate"
                        v-model:view="detailView"
                        :events="benchCalendarDetails"
                        :now="benchNow"
                        :time-zone="zone"
                        locale="en-GB"
                        :event-lines="detailLines === '2' ? 2 : 1"
                        data-testid="calendar-details"
                    >
                        <template #day-header="{ day }">{{ benchDayHeaders[day] }}</template>
                    </CalendarView>
                </div>
            </DemoBlock>

            <DemoBlock
                title="A day header that grows"
                note="A header longer than a line wraps with no cap. In the month the week row
                      carries the tracks and its cells take them as a subgrid, so Wednesday's three
                      lines set the week's head and every lane of the week moves down with it; the
                      course bar stays one bar. The work week's heads grow to the tallest, never
                      under 52px, and in the agenda the header is a line of its own beneath the
                      day's heading."
            >
                <CalendarView
                    v-model:date="growDate"
                    v-model:view="growView"
                    :views="growViews"
                    :events="benchCalendar"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    data-testid="calendar-grow"
                >
                    <template #day-header="{ day }">{{ benchLongDayHeaders[day] }}</template>
                </CalendarView>
            </DemoBlock>

            <DemoBlock
                title="On a wall"
                note="With `layout` set to `wall` the view's days are columns with nothing to press: the
                      week at 18px, the work week at 15px, and a box under 9em a day, which stacks its
                      days, right to left. Today's day takes the bar, an ended job is muted and the
                      one under way says Now."
            >
                <div class="grid gap-6" data-testid="calendar-wall">
                    <div class="text-[18px]">
                        <CalendarView
                            :events="benchCalendar"
                            view="week"
                            layout="wall"
                            date="2026-12-09"
                            :now="benchNow"
                            :time-zone="zone"
                            locale="en-GB"
                            week-numbers
                            data-testid="calendar-wall-week"
                        >
                            <template #day-header="{ day }">{{
                                benchLongDayHeaders[day]
                            }}</template>
                        </CalendarView>
                    </div>
                    <div class="text-[15px]">
                        <CalendarView
                            :events="benchCalendar"
                            view="workweek"
                            layout="wall"
                            date="2026-12-09"
                            :now="benchNow"
                            :time-zone="zone"
                            locale="en-GB"
                            title-as="h3"
                            data-testid="calendar-wall-work"
                        />
                    </div>
                    <div class="w-full max-w-[360px] text-[15px]" dir="rtl">
                        <CalendarView
                            :events="benchCalendar"
                            view="days"
                            :days="3"
                            layout="wall"
                            date="2026-12-08"
                            :now="benchNow"
                            :time-zone="zone"
                            locale="en-GB"
                            title-as="h3"
                            data-testid="calendar-wall-narrow"
                        />
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Editing"
                note="Week 50 in the day, work week and week views. With `editable` a timed block
                      moves by pointer and by keyboard (Space lifts it, the arrows move it by
                      `step`, Shift with ArrowUp or ArrowDown changes its end) and its grip changes
                      its end; with `selectable` a drag on empty time marks a range and a press
                      names one step. The tentative test ride moves; the cancelled service stays.
                      The page takes each change into its own events."
            >
                <div class="grid gap-3" data-testid="calendar-editing">
                    <div class="flex flex-wrap items-center gap-4">
                        <SwitchField v-model="editable" label="Editable" />
                        <SwitchField v-model="selectable" label="Selectable" />
                    </div>
                    <CalendarView
                        v-model:date="editDate"
                        v-model:view="editView"
                        :views="editViews"
                        :events="editEvents"
                        :now="benchNow"
                        :time-zone="zone"
                        locale="en-GB"
                        :hours="[7, 19]"
                        :editable="editable"
                        :selectable="selectable"
                        data-testid="calendar-edit"
                        @event-change="changeEvent"
                        @range-select="selectRange"
                    />
                    <p class="text-muted-foreground text-sm" data-testid="calendar-edit-log">
                        Last change: {{ editLog }}
                    </p>
                </div>
            </DemoBlock>

            <DemoBlock
                title="An agenda over a month"
                note="`agenda-range` 'month' lists every day of December that has a booking, day by
                      day, under the month's title; Previous and Next move a month."
            >
                <CalendarView
                    v-model:date="monthAgendaDate"
                    view="agenda"
                    :views="['agenda']"
                    agenda-range="month"
                    :events="benchCalendar"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    data-testid="calendar-month-agenda"
                />
            </DemoBlock>

            <DemoBlock
                title="A press on a day starts a job"
                note="With a `day-open` listener a press on a day's empty area, its number or its
                      header calls it, as Enter does; a press on a booking still opens the booking
                      and '+n more' still opens the day's list."
            >
                <CalendarView
                    v-model:date="newJobDate"
                    :views="['month']"
                    :events="benchCalendar"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    data-testid="calendar-new-job"
                    @day-open="(day: string) => (newJob = day)"
                />
                <p class="text-muted-foreground mt-2 text-sm" data-testid="calendar-new-job-log">
                    New job on: {{ newJob }}
                </p>
            </DemoBlock>

            <DemoBlock
                title="Three days of the bench"
                note="The `days` view draws the hours of `days` days from the date, whatever the
                      week start: here three, from Wednesday. Previous and Next move three days,
                      and an arrow past either end turns the span by three."
            >
                <CalendarView
                    v-model:date="spanDate"
                    v-model:view="spanView"
                    :views="spanViews"
                    :days="3"
                    :events="benchCalendar"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    :hours="[7, 19]"
                    data-testid="calendar-span"
                />
            </DemoBlock>

            <DemoBlock
                title="Three lines: the job, its time and bench, its note"
                note="With `event-lines` 3 a month row and a week block draw the title at weight
                      500, the time and the bench, and a third line the `event-content` slot fills
                      where its scope says `area: 'note'`: here the workshop's note. Each line is
                      cut with an ellipsis; the month's cells grow to every row, and a block shows
                      the lines its height holds."
            >
                <CalendarView
                    v-model:date="notesDate"
                    v-model:view="notesView"
                    :views="notesViews"
                    :events="benchCalendarDetails"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    :event-lines="3"
                    :hours="[7, 19]"
                    data-testid="calendar-notes"
                >
                    <template #event-content="{ event, area }">{{
                        area === 'note' ? (benchNotes[String(event.id)] ?? '') : event.title
                    }}</template>
                </CalendarView>
            </DemoBlock>

            <DemoBlock
                title="Taller hours: a one-hour job with its bench"
                note="`hour-height` is the px of an hour in the hours views, 40 when not given and
                      never less. At 40 a one-hour block holds its title and its time; at 56 it holds
                      the bench as well. A change keeps the hour at the top where it was."
            >
                <div class="grid gap-3">
                    <SegmentedChoice
                        :model-value="hourHeight"
                        :options="hourHeights"
                        group-label="Height of an hour"
                        testid-prefix="calendar-hour-height"
                        @update:model-value="(value: string) => (hourHeight = value as '40' | '56')"
                    />
                    <CalendarView
                        v-model:date="tallDate"
                        v-model:view="tallView"
                        :views="tallViews"
                        :events="benchCalendarDetails"
                        :now="benchNow"
                        :time-zone="zone"
                        locale="en-GB"
                        :hours="[7, 19]"
                        :hour-height="Number(hourHeight)"
                        data-testid="calendar-hour-height"
                    />
                </div>
            </DemoBlock>

            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { CalendarView, type CalendarEvent } from '@noix-dev/brix-vue/calendar-view';

&lt;CalendarView v-model:date="date" v-model:view="view" :events="events"
    time-zone="Europe/Berlin" @range-change="load" @event-open="open" /&gt;

`events` are `{ id, start, end?, title, allDay?, tone?, status? }`. `range-change` gives the
first and last day on mount and on every change, so the caller loads only what is shown.
It is a door: the week start comes from the date fields' calendar, so install
`@internationalized/date` as for the date fields.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
