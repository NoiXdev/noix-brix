<script setup lang="ts">
import { Button, FormField, provideUiLabels } from '@noix-dev/brix-vue';
import { DateRangePicker } from '@noix-dev/brix-vue/date-range-picker';
import { defineComponent, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { closeCalendar, inPanel, openCalendar, panel } from '../lib/calendarDrive';
import type { OpenState } from '../lib/measureContrast';

const emptyFrom = ref('');
const emptyTo = ref('');
const measuredFrom = ref('2026-11-09');
const measuredTo = ref('2026-11-17');
const stepFrom = ref('');
const stepTo = ref('');
const openFrom = ref('2026-11-01');
const openTo = ref('');
const disabledFrom = ref('2026-11-09');
const disabledTo = ref('2026-11-17');
const invalidFrom = ref('');
const invalidTo = ref('');
const formFrom = ref('');
const formTo = ref('');

const saved = ref('none yet');
const usFrom = ref('2026-12-01');
const usTo = ref('2026-12-15');
const wordedFrom = ref('');
const wordedTo = ref('');

/** A section of the page whose catalogue words an open start as "starting {date}". */
const StartingWords = defineComponent({
    setup(_, { slots }) {
        provideUiLabels({ dateRangeFrom: 'starting {date}' });
        return () => slots.default?.();
    },
});

/**
 * The calendar is a popover portaled to `document.body`, owned by the picker, so these states
 * click the field's own open button (see `calendarDrive.ts`).
 *
 * - **A range chosen**: both ends filled, the wash over the days between, and the presets down
 *   the side.
 * - **The second step**: the first click only starts a range, and nothing is committed until
 *   the second. The picker then shows the start alone and says what to do next in the
 *   panel's hint line, which is its own ink on the popover. The state clicks a real day to
 *   get there, and **closing it commits the half-picked start** (that is the component's own
 *   rule for a calendar closed after one click), so `close` puts the model back to empty.
 *
 * Each looks its surface up when driven and throws, naming it, when it is absent.
 */
const openStates: OpenState[] = [
    {
        name: 'the calendar open, a range chosen',
        open: async () => {
            await openCalendar('date-range-measured');
            inPanel('[data-range-start]', 'range start day');
            inPanel('[data-in-range]', 'day inside the range');
        },
        close: () => closeCalendar('date-range-measured'),
    },
    {
        name: 'the calendar open, the start picked and the end to come',
        open: async () => {
            await openCalendar('date-range-step');
            // Any day of the month on show: the empty field opens on today's month, so a fixed
            // date would be missing from the panel whenever today is in another month.
            inPanel('[data-date]:not([disabled])', 'a day of the shown month').click();
            await new Promise((resolve) => setTimeout(resolve, 32));
            // A start, not a commit: no day lies inside a range, and the panel's hint line is
            // asking for the end, which is what this state is named after.
            inPanel('[data-range-start]', 'range start day after the first click');
            if (panel()?.querySelector('[data-in-range]')) {
                throw new Error('the first click committed a range: [data-in-range] is present');
            }
            if (!panel()?.textContent?.includes('pick the end')) {
                throw new Error('no second-step hint ("pick the end") in the open calendar');
            }
        },
        close: async () => {
            await closeCalendar('date-range-step');
            stepFrom.value = '';
            stepTo.value = '';
        },
    },
];
</script>

<template>
    <FamilyPage
        family="date-range-picker"
        crumb="Date & time · Date range"
        title="Date range"
        :open-states="openStates"
        lead="A from and to date in one field, for list filters. Type 01.10.2026 – 31.10.2026, or
              just a start or an end, or open a calendar of two months with presets beside it.
              Either side may stay empty. Nothing is committed on the first click, so a filter
              does not reload on a half-finished choice."
    >
        <template #variants>
            <DemoBlock
                title="Empty, and with a range"
                note="The models are two ISO dates, bound as `v-model:from` and `v-model:to`. A
                      filter that wants both at once listens for `update:range`, which fires once
                      per commit."
            >
                <div class="grid max-w-xl gap-4">
                    <DateRangePicker
                        v-model:from="emptyFrom"
                        v-model:to="emptyTo"
                        aria-label="An empty range"
                        class="w-96"
                    />
                    <!-- Carries the first open state: both ends and the days between them. -->
                    <DateRangePicker
                        v-model:from="measuredFrom"
                        v-model:to="measuredTo"
                        data-testid="date-range-measured"
                        aria-label="A range"
                        class="w-96"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-xs">
                    Range: {{ emptyFrom || '…' }} – {{ emptyTo || '…' }} · {{ measuredFrom }} –
                    {{ measuredTo }}
                </p>
            </DemoBlock>
            <DemoBlock
                title="Locale and wording"
                note="`format`, `locale` and `week-start` work as on the date picker; This week counts
                      from the week's first day. Typed text in the catalogue's own words for an open
                      start or end (`dateRangeFrom`, `dateRangeTo`) is read back: type
                      'starting 05.03.2026' into the second field."
            >
                <div class="grid max-w-xl gap-4">
                    <DateRangePicker
                        v-model:from="usFrom"
                        v-model:to="usTo"
                        format="locale"
                        locale="en-US"
                        week-start="locale"
                        aria-label="Repair jobs between"
                        class="w-96"
                    />
                    <StartingWords>
                        <DateRangePicker
                            v-model:from="wordedFrom"
                            v-model:to="wordedTo"
                            aria-label="Repair jobs, worded"
                            class="w-96"
                        />
                    </StartingWords>
                </div>
                <p class="text-muted-foreground mt-2 text-xs">
                    Range: {{ usFrom || '…' }} – {{ usTo || '…' }} · {{ wordedFrom || '…' }} –
                    {{ wordedTo || '…' }}
                </p>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Two steps, one end, disabled and invalid"
                note="Open the first field and click a day: the field shows the start and the
                      panel asks for the end. A range with only a start reads `from …`. A
                      disabled field locks the buttons, and `aria-invalid` is the destructive
                      edge."
            >
                <div class="grid max-w-xl gap-4">
                    <!-- Carries the second open state, which clicks a day to start a range. -->
                    <DateRangePicker
                        v-model:from="stepFrom"
                        v-model:to="stepTo"
                        data-testid="date-range-step"
                        aria-label="Pick a start, then an end"
                        class="w-96"
                    />
                    <DateRangePicker
                        v-model:from="openFrom"
                        v-model:to="openTo"
                        aria-label="A range with only a start"
                        class="w-96"
                    />
                    <DateRangePicker
                        v-model:from="disabledFrom"
                        v-model:to="disabledTo"
                        disabled
                        aria-label="A disabled range"
                        class="w-96"
                    />
                    <DateRangePicker
                        v-model:from="invalidFrom"
                        v-model:to="invalidTo"
                        aria-invalid="true"
                        aria-label="An invalid range"
                        class="w-96"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A range among its neighbours"
                note="The field hands the picker its id, which lands on the text input, so a click
                      on the label focuses it."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = 'Saved'">
                    <FormField v-slot="{ id, describedBy }" label="Booking period">
                        <DateRangePicker
                            :id="id"
                            v-model:from="formFrom"
                            v-model:to="formTo"
                            :aria-describedby="describedBy"
                            class="w-full"
                        />
                    </FormField>
                    <div class="flex items-center gap-2">
                        <Button type="submit">Save</Button>
                        <Button type="button" variant="outline" @click="saved = 'Cancelled'"
                            >Cancel</Button
                        >
                    </div>
                    <p class="text-muted-foreground text-xs">Last action: {{ saved }}</p>
                </form>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { DateRangePicker } from '@noix-dev/brix-vue/date-range-picker';

&lt;DateRangePicker v-model:from="from" v-model:to="to" /&gt;

The family is published on its own subpath, not through the root, because its calendar
needs the optional peer `@internationalized/date`. Below 768px the calendar opens as a
sheet from the bottom of the screen instead of a popover.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
