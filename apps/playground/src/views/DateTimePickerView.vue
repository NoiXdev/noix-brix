<script setup lang="ts">
import { Button, FormField } from '@noix-dev/brix-vue';
import { DateTimePicker } from '@noix-dev/brix-vue/date-time-picker';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { closeCalendar, inLayer, inPanel, openCalendar } from '../lib/calendarDrive';
import type { OpenState } from '../lib/measureContrast';

/** A local wall-clock moment as the instant the model carries. */
const local = (year: number, month: number, day: number, hour: number, minute: number): string =>
    new Date(year, month - 1, day, hour, minute).toISOString();

const empty = ref<string | null>(null);
const chosen = ref<string | null>(local(2026, 11, 12, 14, 30));
const unset = ref<string | null>(null);
const invalid = ref<string | null>(null);
const appointment = ref<string | null>(null);

const saved = ref('none yet');

/**
 * The calendar and its time list are one popover portaled to `document.body`, owned by the
 * picker, so these states click the field's own open button (see `calendarDrive.ts`).
 *
 * - **A day and a time chosen**: the filled day and the filled time row, side by side, which
 *   are two different surfaces of `--primary` and `--primary-foreground`.
 * - **Nothing chosen**: the resting panel, whose time list starts scrolled to 08:00 with no
 *   row filled.
 *
 * Each looks its surface up when driven and throws, naming it, when it is absent.
 */
const openStates: OpenState[] = [
    {
        name: 'the calendar open, a day and a time chosen',
        open: async () => {
            await openCalendar('date-time-measured');
            inPanel('[data-selected]', 'selected day');
            inLayer('[data-time][aria-pressed="true"]', 'selected time row');
        },
        close: () => closeCalendar('date-time-measured'),
    },
    {
        name: 'the calendar open, nothing chosen',
        open: async () => {
            await openCalendar('date-time-unset');
            inLayer('[data-time]', 'time row');
        },
        close: () => closeCalendar('date-time-unset'),
    },
];
</script>

<template>
    <FamilyPage
        family="date-time-picker"
        crumb="Date & time · Date + time"
        title="Date + time"
        :open-states="openStates"
        lead="A date and a time of day in one field. Type DD.MM.YYYY HH:MM, where any minute is
              allowed and a date alone means 09:00, or pick a day and then a time from the list
              beside the calendar, in quarter hours. The model is an ISO 8601 instant, or
              null when there is none; the field shows and takes local time."
    >
        <template #variants>
            <DemoBlock
                title="Empty, and with a moment chosen"
                note="Picking a day commits it and keeps the calendar open for the time; picking
                      a time commits and closes. A time picked before any day waits for the day."
            >
                <div class="grid max-w-xl gap-4">
                    <DateTimePicker
                        v-model="empty"
                        aria-label="An empty date and time"
                        class="w-72"
                    />
                    <!-- Carries the first open state: a day and a time are both filled. -->
                    <DateTimePicker
                        v-model="chosen"
                        data-testid="date-time-measured"
                        aria-label="A date and time"
                        class="w-72"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-xs">
                    Model: {{ empty ?? 'null' }} · {{ chosen ?? 'null' }}
                </p>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Nothing chosen, and invalid"
                note="An empty field opens on today's month with the time list at 08:00.
                      `aria-invalid` is the destructive edge, and text that is not a date and
                      time shows the field's own error as well."
            >
                <div class="grid max-w-xl gap-4">
                    <!-- Carries the second open state. -->
                    <DateTimePicker
                        v-model="unset"
                        data-testid="date-time-unset"
                        aria-label="Open me with nothing chosen"
                        class="w-72"
                    />
                    <DateTimePicker
                        v-model="invalid"
                        aria-invalid="true"
                        aria-label="An invalid date and time"
                        class="w-72"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A date and time among its neighbours"
                note="The field hands the picker its id, which lands on the text input, so a click
                      on the label focuses it."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = 'Saved'">
                    <FormField v-slot="{ id, describedBy }" label="Appointment">
                        <DateTimePicker
                            :id="id"
                            v-model="appointment"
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
                ><code>import { DateTimePicker } from '@noix-dev/brix-vue/date-time-picker';

&lt;DateTimePicker v-model="appointment" /&gt;

The family is published on its own subpath, not through the root, because its calendar
needs the optional peer `@internationalized/date`. The model is an instant, so it is
the same moment for everyone and local only where it is shown.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
