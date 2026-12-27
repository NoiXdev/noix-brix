<script setup lang="ts">
import { CalendarHeatmap, MatrixHeatmap, type HeatmapCategory } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { benchCheckIns, benchHours, benchWeekdays, jobsFinished } from '../fixtures/heatmaps';

const jobs = (value: number) => (value === 1 ? '1 job' : `${value} jobs`);
const pressed = ref('Nothing pressed yet.');
function onDay(date: string, value: number | null): void {
    pressed.value = `Pressed ${date}: ${value ?? 'no data'}.`;
}
function onCell(row: HeatmapCategory, column: HeatmapCategory, value: number | null): void {
    pressed.value = `Pressed ${row.label} ${column.label}: ${value ?? 'no data'}.`;
}
const retries = ref(0);
</script>

<template>
    <FamilyPage
        family="heatmap"
        crumb="Data · Heatmap"
        title="Heatmap"
        lead="A number for each day of a calendar, or for each pair of two categories, on a
              sequential scale of `--sequential` (the primary, while a theme leaves it unbound)
              over its own card, with a data table behind it. Drawn in SVG, in the barrel."
    >
        <template #variants>
            <DemoBlock
                title="A calendar"
                note="Repair jobs finished a day, July to December, Monday first. Zero is muted,
                      the four steps above it are the caller's thresholds 2, 4 and 6; two days in
                      August have no data and are hatched. The keyboard moves a day, a week with
                      the side arrows and a month with Page Up and Page Down."
            >
                <CalendarHeatmap
                    label="Repair jobs finished"
                    :days="jobsFinished"
                    start="2026-07-01"
                    end="2026-12-22"
                    :thresholds="[2, 4, 6]"
                    :format-value="jobs"
                    value-label="Jobs finished"
                    locale="en-GB"
                    data-testid="heatmap-calendar"
                />
            </DemoBlock>

            <DemoBlock
                title="A matrix with its values"
                note="Bicycles checked in at the bench by weekday and hour, each value on a card
                      plate because no ink reads on every step. Saturday afternoon has no data."
            >
                <MatrixHeatmap
                    label="Bench check-ins"
                    :rows="benchWeekdays"
                    :columns="benchHours"
                    :values="benchCheckIns"
                    value-label="Bikes checked in"
                    show-values
                    locale="en-GB"
                    data-testid="heatmap-matrix"
                />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock title="Loading" note="Every cell muted; the chart is busy.">
                <MatrixHeatmap
                    label="Bench check-ins"
                    :rows="benchWeekdays"
                    :columns="benchHours"
                    :values="[]"
                    locale="en-GB"
                    loading
                />
            </DemoBlock>
            <DemoBlock
                title="Could not load"
                note="The caller's words, and Try again because a retry is listened for."
            >
                <CalendarHeatmap
                    label="Repair jobs finished"
                    :days="{}"
                    start="2026-12-01"
                    end="2026-12-22"
                    locale="en-GB"
                    error="The jobs did not load."
                    data-testid="heatmap-error"
                    @retry="retries += 1"
                />
            </DemoBlock>
            <DemoBlock title="Nothing to draw" note="No day of the range has a value.">
                <CalendarHeatmap
                    label="Repair jobs finished"
                    :days="{}"
                    start="2026-12-01"
                    end="2026-12-22"
                    locale="en-GB"
                />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Chart or table, and a press"
                note='`table="toggle"` adds the Chart and Table choice. Enter on a day or a cell, or
                      a click, calls `day-press` or `cell-press`.'
            >
                <div class="grid gap-3">
                    <CalendarHeatmap
                        label="Repair jobs finished"
                        :days="jobsFinished"
                        start="2026-11-01"
                        end="2026-12-22"
                        locale="en-GB"
                        table="toggle"
                        print-table
                        data-testid="heatmap-toggle"
                        @day-press="onDay"
                    />
                    <MatrixHeatmap
                        label="Bench check-ins"
                        :rows="benchWeekdays.slice(0, 3)"
                        :columns="benchHours.slice(0, 6)"
                        :values="benchCheckIns"
                        locale="en-GB"
                        data-testid="heatmap-press"
                        @cell-press="onCell"
                    />
                    <p class="text-muted-foreground text-xs" data-testid="heatmap-pressed">
                        {{ pressed }}
                    </p>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { CalendarHeatmap, MatrixHeatmap } from '@noix-dev/brix-vue';

&lt;CalendarHeatmap label="Repair jobs finished" :days="days" start="2026-07-01"
    end="2026-12-22" :thresholds="[2, 4, 6]" @day-press="openDay" /&gt;
&lt;MatrixHeatmap label="Bench check-ins" :rows="weekdays" :columns="hours"
    :values="counts" show-values @cell-press="openSlot" /&gt;

`days` maps 'YYYY-MM-DD' to a number or null; a missing day is 0. `values` are row-major.
`thresholds` are three rising upper bounds; equal ranges of the largest value otherwise.
`table="toggle"` draws the Chart and Table choice, `printTable` prints the table.
`loading`, `error` and `@retry` draw the states.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
