<script setup lang="ts">
import { Button, FormField } from '@noix-dev/brix-vue';
import { DatePicker, UntilDatePicker } from '@noix-dev/brix-vue/date-picker';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { closeCalendar, inPanel, openCalendar } from '../lib/calendarDrive';
import type { OpenState } from '../lib/measureContrast';

const plain = ref('');
const chosen = ref('2026-11-12');
const bounded = ref('2026-11-12');
const disabled = ref('2026-11-12');
const invalid = ref('');
const until = ref('');
const untilOpen = ref(true);
const arrival = ref('');
const pickupGerman = ref('2026-12-24');
const pickupUs = ref('2026-12-24');
const pickupIso = ref('2026-12-24');
const warranty = ref('');
const warrantyOpen = ref(false);

const saved = ref('none yet');

/**
 * The calendar is a popover portaled to `document.body`, owned by the picker: nothing outside
 * it can flip it open, so these two states click the field's own open button (see
 * `calendarDrive.ts`) and read what the panel draws.
 *
 * - **A day selected**: the filled day (`--primary` under `--primary-foreground`), the orange
 *   ring on today, the muted days of the neighbouring months and the two footer buttons.
 * - **A day out of bounds**: the struck-through days outside `min` and `max`, which draw
 *   their own, fainter ink and are not covered by the exemption for faded controls, because
 *   they are not faded: they are a colour.
 *
 * Both look their surface up when driven and throw, naming it, when it is absent. The hover
 * wash on a day is a CSS `:hover` and cannot be set from a script: that figure is taken by hand.
 */
const openStates: OpenState[] = [
    {
        name: 'the calendar open, a day selected',
        open: async () => {
            await openCalendar('date-picker-measured');
            inPanel('[data-selected]', 'selected day');
        },
        close: () => closeCalendar('date-picker-measured'),
    },
    {
        name: 'the calendar open, days outside min and max',
        open: async () => {
            await openCalendar('date-picker-bounded');
            inPanel('[data-date][disabled]', 'day out of bounds');
        },
        close: () => closeCalendar('date-picker-bounded'),
    },
];
</script>

<template>
    <FamilyPage
        family="date-picker"
        crumb="Date & time · Date picker"
        title="Date picker"
        :open-states="openStates"
        lead="One date, typed or picked. Type DD.MM.YYYY and the dots go in by themselves, or open
              the calendar from the button or with the down arrow. The model is an ISO date, an
              empty string when there is none. A date that does not parse, or lies outside the
              bounds, keeps its text, shows an error and leaves the model alone."
    >
        <template #variants>
            <DemoBlock
                title="A date field, and one that ends at today"
                note="`DatePicker` takes `v-model` as `YYYY-MM-DD`. `UntilDatePicker` is the same
                      field with an extra switch for an open end: while it is on, the model is
                      empty and the field shows today's label instead."
            >
                <div class="grid max-w-xl gap-4">
                    <DatePicker v-model="plain" aria-label="A date" class="w-64" />
                    <!-- Carries the first open state: a day is selected, so it is drawn. -->
                    <DatePicker
                        v-model="chosen"
                        data-testid="date-picker-measured"
                        aria-label="A date with a day chosen"
                        class="w-64"
                    />
                    <UntilDatePicker
                        v-model="until"
                        v-model:open-end="untilOpen"
                        aria-label="Valid until"
                        class="w-80"
                    />
                </div>
                <p class="text-muted-foreground mt-2 text-xs">
                    Model: {{ plain || 'empty' }} · {{ chosen || 'empty' }} ·
                    {{ untilOpen ? 'open end' : until || 'empty' }}
                </p>
            </DemoBlock>
            <DemoBlock
                title="Locale and format"
                note="`format` sets the typed and shown order, or `'locale'` for the one `locale`
                      writes; `week-start` sets the calendar's first column, or `'locale'` for the
                      language's own. Without them a field keeps DD.MM.YYYY and Monday. Typed ISO
                      (2026-03-05) is read in every format."
            >
                <div class="grid max-w-3xl gap-4 sm:grid-cols-3">
                    <div class="grid gap-1">
                        <DatePicker v-model="pickupGerman" aria-label="Pickup (German)" />
                        <p class="text-muted-foreground text-xs">
                            Pickup (German): {{ pickupGerman || 'empty' }}
                        </p>
                    </div>
                    <div class="grid gap-1">
                        <DatePicker
                            v-model="pickupUs"
                            format="locale"
                            locale="en-US"
                            week-start="locale"
                            aria-label="Pickup (US)"
                        />
                        <p class="text-muted-foreground text-xs">
                            Pickup (US): {{ pickupUs || 'empty' }}
                        </p>
                    </div>
                    <div class="grid gap-1">
                        <DatePicker
                            v-model="pickupIso"
                            format="YYYY-MM-DD"
                            aria-label="Pickup (ISO)"
                        />
                        <p class="text-muted-foreground text-xs">
                            Pickup (ISO): {{ pickupIso || 'empty' }}
                        </p>
                    </div>
                </div>
                <UntilDatePicker
                    v-model="warranty"
                    v-model:open-end="warrantyOpen"
                    locale="en-GB"
                    week-start="sun"
                    aria-label="Warranty until"
                    class="mt-4 w-80"
                />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Bounds, disabled and invalid"
                note="Days outside `min` and `max` are struck through and cannot be picked or
                      typed. A disabled field locks both buttons. `aria-invalid` is the
                      destructive edge; typing something that is not a date shows the field's
                      own error as well. A date that reads but lies outside the bounds names the limit it
                      broke, in the field's format."
            >
                <div class="grid max-w-xl gap-4">
                    <!-- Carries the second open state: the 5th to the 25th, so days on both
                         sides of the window are out of bounds. -->
                    <DatePicker
                        v-model="bounded"
                        min="2026-11-05"
                        max="2026-11-25"
                        data-testid="date-picker-bounded"
                        aria-label="A date between the 5th and the 25th"
                        class="w-64"
                    />
                    <DatePicker
                        v-model="disabled"
                        disabled
                        aria-label="A disabled date"
                        class="w-64"
                    />
                    <DatePicker
                        v-model="invalid"
                        aria-invalid="true"
                        aria-label="An invalid date"
                        class="w-64"
                    />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A date among its neighbours"
                note="The field hands the picker its id, which lands on the text input, so a click
                      on the label focuses it. Enter in the field commits what is typed and then
                      submits the form."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent="saved = 'Saved'">
                    <FormField v-slot="{ id, describedBy }" label="Arrival date">
                        <DatePicker
                            :id="id"
                            v-model="arrival"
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
                ><code>import { DatePicker } from '@noix-dev/brix-vue/date-picker';

&lt;DatePicker v-model="arrival" min="2026-01-01" /&gt;

The family is published on its own subpath, not through the root, because its calendar
needs the optional peer `@internationalized/date`. The calendar names its months and
weekdays after `&lt;html lang&gt;`, and falls back to German where that is empty.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
