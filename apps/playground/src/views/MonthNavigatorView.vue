<script setup lang="ts">
import { calendarMarks } from '@noix-dev/brix-core';
import { Card } from '@noix-dev/brix-vue';
import {
    CalendarView,
    type CalendarRange,
    type CalendarViewName,
} from '@noix-dev/brix-vue/calendar-view';
import { MonthNavigator } from '@noix-dev/brix-vue/month-navigator';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { benchCalendar, benchNow } from '../fixtures/benchCalendar';

const zone = 'Europe/Berlin';
const marks = calendarMarks(benchCalendar, zone);
const plainDate = ref('2026-12-09');
const weekDate = ref('2026-12-09');
const pickedWeek = ref('none yet');
const largeDate = ref('2026-12-09');
const boundedDate = ref('2026-12-10');
const askedDay = ref('none yet');
const sidebarDate = ref('2026-12-09');

const pairedDate = ref('2026-12-09');
const pairedView = ref<CalendarViewName>('week');
const shown = ref<{ start: string; end: string } | undefined>(undefined);
function onRange(range: CalendarRange): void {
    shown.value = { start: range.start, end: range.end };
}
</script>

<template>
    <FamilyPage
        family="month-navigator"
        crumb="Date & time · Month navigator"
        title="Month navigator"
        lead="A small month beside a larger view: a dot under each day that has something on it, a
              band over the range the view shows, and one tab stop for the whole grid."
    >
        <template #variants>
            <DemoBlock
                title="With marks"
                note="`calendarMarks` turns the bench's bookings into one dot a day, in the most
                      urgent tone among them; a day's name says how many."
            >
                <MonthNavigator
                    v-model:date="plainDate"
                    :marks="marks"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    data-testid="month-navigator-marks"
                />
            </DemoBlock>

            <DemoBlock
                title="Week numbers"
                note="With a `week-select` listener each ISO week number is a button in the grid's
                      tab stop: ArrowLeft on a week's first day reaches it."
            >
                <MonthNavigator
                    v-model:date="weekDate"
                    :marks="marks"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    week-numbers
                    @week-select="(start) => (pickedWeek = start)"
                />
                <p class="text-muted-foreground mt-2 text-sm">
                    Last week asked for: {{ pickedWeek }}
                </p>
            </DemoBlock>

            <DemoBlock title="Large" note="40px days, the date fields' phone sheet size.">
                <MonthNavigator
                    v-model:date="largeDate"
                    :marks="marks"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    large
                />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Bounded"
                note="Days past `min` and `max` are struck through and cannot be pressed; the arrows
                      and the chevrons stop there."
            >
                <MonthNavigator
                    v-model:date="boundedDate"
                    :marks="marks"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    min="2026-12-03"
                    max="2026-12-23"
                />
            </DemoBlock>

            <DemoBlock
                title="Navigation only"
                note="No date is bound, so nothing is filled: a press asks for the day and the host
                  decides what it means. The tab stop rests on today."
            >
                <MonthNavigator
                    data-testid="month-navigator-navigation-only"
                    :now="benchNow"
                    :time-zone="zone"
                    locale="en-GB"
                    @update:date="askedDay = $event"
                />
                <p class="text-muted-foreground mt-2 text-sm">Last day asked for: {{ askedDay }}</p>
            </DemoBlock>

            <DemoBlock
                title="In a navigation column"
                note="The same days on the column's ground, which the contract measures."
            >
                <div
                    class="bg-sidebar text-sidebar-foreground ring-sidebar-border w-64 rounded-xl p-3 ring-1"
                >
                    <MonthNavigator
                        v-model:date="sidebarDate"
                        :marks="marks"
                        :now="benchNow"
                        :time-zone="zone"
                        locale="en-GB"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside the calendar view"
                note="The view reports its range and the navigator draws it as a band; a press on a
                      day moves the view. A band is drawn only for a range shorter than the month."
            >
                <div class="grid items-start gap-6 md:grid-cols-[16rem_minmax(0,1fr)]">
                    <Card class="p-3">
                        <MonthNavigator
                            v-model:date="pairedDate"
                            :visible="shown"
                            :marks="marks"
                            :now="benchNow"
                            :time-zone="zone"
                            locale="en-GB"
                            data-testid="month-navigator-paired"
                        />
                    </Card>
                    <CalendarView
                        v-model:date="pairedDate"
                        v-model:view="pairedView"
                        :events="benchCalendar"
                        :now="benchNow"
                        :time-zone="zone"
                        locale="en-GB"
                        :hours="[7, 19]"
                        @range-change="onRange"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { calendarMarks } from '@noix-dev/brix-core';
import { MonthNavigator } from '@noix-dev/brix-vue/month-navigator';

&lt;MonthNavigator v-model:date="date" v-model:month="month"
    :marks="calendarMarks(events, 'Europe/Berlin')" :visible="range" /&gt;

`marks` are `{ day, tone?, count? }`; `visible` is a calendar view's `range-change`
payload. It is a door: the week start comes from the date fields' calendar, so install
`@internationalized/date` as for the date fields.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
