<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    HEATMAP_DAY_RADIUS,
    HEATMAP_DAY_SIZE,
    HEATMAP_GAP,
    HEATMAP_LABELS,
    HEATMAP_RING_OFFSET,
    HEATMAP_TOP,
    calendarHeatmapKeyAction,
    calendarHeatmapWeeks,
    createNumberFormat,
    formatLabel,
    heatmapStep,
    heatmapStepRange,
    heatmapSteps,
} from '@noix-dev/brix-core';
import { computed, ref, useId, useSlots, watch } from 'vue';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import {
    CHART_MARK_FOCUS,
    READOUT,
    READOUT_HEADING,
    READOUT_ROW,
    READOUT_SWATCH,
    READOUT_VALUE,
} from '../../lib/chartReadout';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useListened } from '../../lib/listened';
import { EmptyState } from '../empty-state';
import SegmentedChoice from '../segmented-choice/SegmentedChoice.vue';
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '../table';
import {
    HEATMAP,
    HEATMAP_BODY,
    HEATMAP_BOX,
    HEATMAP_CELLS,
    HEATMAP_COLUMN_NAME,
    HEATMAP_DAY,
    HEATMAP_ERROR,
    HEATMAP_HATCH_GROUND,
    HEATMAP_HATCH_STRIPE,
    HEATMAP_HEAD,
    HEATMAP_KEY,
    HEATMAP_KEY_NO_DATA,
    HEATMAP_NO_DATA_SWATCH,
    HEATMAP_KEY_SWATCH,
    HEATMAP_LOADING_CELL,
    HEATMAP_NUMBER,
    HEATMAP_NUMBER_HEAD,
    HEATMAP_PLOT,
    HEATMAP_PRINT_HIDDEN,
    HEATMAP_READOUT_STEP,
    HEATMAP_RING,
    HEATMAP_RETRY,
    HEATMAP_ROW_NAME,
    HEATMAP_ROW_NAMES,
    HEATMAP_SCROLL,
    HEATMAP_STEP_FILL,
    HEATMAP_STEP_SWATCH,
    HEATMAP_SVG,
    HEATMAP_TABLE_BUTTON,
    HEATMAP_TABLE_HIDDEN,
    HEATMAP_TABLE_PRINT,
} from './heatmapClasses';
import { useHeatmapMarks } from './heatmapMarks';
import {
    heatmapLength,
    heatmapNamesWidth,
    heatmapPatternId,
    heatmapRingStyle,
} from './heatmapPlace';
import type { CalendarHeatmapProps } from './props';

/**
 * A calendar heatmap: a number for each day from `start` to `end`, drawn as weeks (the columns, in
 * the reading direction) of weekdays (the rows, from `weekStart`), the months named above, on its
 * own card box. Each day takes a step of the sequential scale: zero is `--muted`, the four steps
 * above it `--sequential` at 30, 53, 77 and 100 % over the card (a theme's `--primary`, unless it
 * binds that optional role), as equal ranges of the largest value
 * or by the caller's three `thresholds` (core's `heatmapSteps`); a day given as `null` has no data
 * and is drawn hatched, and a day of the range that is missing is zero. No day carries text; the
 * key under the drawing reads Less, the five steps, More and No data.
 *
 * The days are one tab stop, a grid with a roving `tabindex`: ArrowUp and ArrowDown move a day
 * within its week, ArrowLeft and ArrowRight a week in the reading direction, PageUp and PageDown a
 * month, Home and End to the range's first and last day, all clamping (core's
 * `calendarHeatmapKeyAction`); Enter or Space calls `day-press` once, where it is listened for, and
 * is otherwise left to the page. Escape lets the held day go and is hidden from a dialog or a panel
 * round the chart; the next Escape is theirs. The tab stop starts on the range's last day. A polite
 * status line says the day the keyboard reaches ("Thursday, 24 October 2026: 7"); the held day's
 * readout opens beside it with its value and its step ("Step: 5 to 6 of 9"), and the focused day
 * takes a 2px ring past a 1px gap of the card, drawn over every day. A pointer reads a day out and
 * says nothing. At the touch size the days are 24px, the weeks scroll sideways with the newest in
 * view and the weekday names stay put.
 *
 * Behind the drawing a data table lists every day for a screen reader; where `day-press` is
 * listened for, each day in it is a button, out of the tab order while the table is hidden.
 * `table="toggle"` adds a Chart and Table choice that draws the table in the chart's place, and
 * `printTable` prints it under the drawing. On paper the chart keeps its colours and leaves off the
 * readout, the ring and the choice. `loading`, `error` and a range with no value given draw their
 * own states; `retry`, where it is listened for, adds "Try again" to the error. Nothing moves.
 */
const props = withDefaults(
    defineProps<CalendarHeatmapProps & /* @vue-ignore */ ElementPassThrough>(),
    {
        weekStart: 1,
        thresholds: undefined,
        formatValue: undefined,
        valueLabel: undefined,
        table: 'hidden',
        printTable: false,
        loading: false,
        error: undefined,
        summary: undefined,
        locale: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** A day was pressed, by Enter, Space or a click: its date and its value, `null` for no data. */
    (e: 'day-press', date: string, value: number | null): void;
    /** The error's "Try again" was pressed. */
    (e: 'retry'): void;
}>();

defineSlots<{
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: () => unknown;
}>();
const slots = useSlots();
/** A slot of only whitespace or comments draws the default, as the line chart's does. */
const showEmptySlot = computed(() => hasContent(slots.empty));

const labels = useFamilyLabels(HEATMAP_LABELS);
const language = useUiLanguage();
const listened = useListened();
const id = useId();
const hatchId = heatmapPatternId(id);
const summaryId = `${hatchId}-summary`;

const view = ref<'chart' | 'table'>('chart');
const grid = ref<SVGGElement | null>(null);
const boxEl = ref<HTMLElement | null>(null);
const scroller = ref<HTMLElement | null>(null);

const locale = computed(() => props.locale ?? language.value);
const layout = computed(() => calendarHeatmapWeeks(props.start, props.end, props.weekStart));

/** A day's value: its number, `null` for no data, and 0 for a day that is missing. */
function valueOf(date: string): number | null {
    if (!Object.prototype.hasOwnProperty.call(props.days, date)) return 0;
    const value = props.days[date];
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

const values = computed(() => (layout.value?.days ?? []).map((day) => valueOf(day.date)));
const scale = computed(() => heatmapSteps(values.value, props.thresholds));
const given = computed(() =>
    (layout.value?.days ?? []).filter((day) =>
        Object.prototype.hasOwnProperty.call(props.days, day.date),
    ),
);

const numbers = computed(() => createNumberFormat(locale.value));
const longDate = computed(
    () =>
        new Intl.DateTimeFormat(locale.value, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
        }),
);
const plainDate = computed(
    () =>
        new Intl.DateTimeFormat(locale.value, {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            timeZone: 'UTC',
        }),
);
const monthName = computed(
    () => new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' }),
);
const weekdayName = computed(
    () => new Intl.DateTimeFormat(locale.value, { weekday: 'short', timeZone: 'UTC' }),
);

const utc = (date: string): Date => new Date(`${date}T00:00:00Z`);

function valueText(value: number | null): string {
    if (value === null) return labels.value.heatmapNoData;
    return props.formatValue ? props.formatValue(value) : numbers.value.format(value);
}

const cells = computed(() =>
    (layout.value?.days ?? []).map((day, index) => {
        const value = values.value[index]!;
        const step = heatmapStep(value, scale.value);
        const date = longDate.value.format(utc(day.date));
        return {
            day,
            value,
            step,
            date,
            text: valueText(value),
            name: formatLabel(labels.value.heatmapDay, { date, value: valueText(value) }),
        };
    }),
);

/** The days grouped by weekday, the grid's rows, each in week order. */
const rows = computed(() => {
    const grouped: Array<Array<(typeof cells.value)[number]>> = Array.from({ length: 7 }, () => []);
    for (const cell of cells.value) grouped[cell.day.row]!.push(cell);
    return grouped;
});

const weekdayNames = computed(() => {
    const at = layout.value;
    if (!at) return [];
    // A Sunday in January 1970 is the 4th; the week's names in order from the first row.
    return at.weekdays.map((weekday, row) => ({
        row,
        name: weekdayName.value.format(utc(`1970-01-${String(4 + weekday).padStart(2, '0')}`)),
        // The middle of the row's days, as a share of the drawing's height.
        top: `${((HEATMAP_TOP + row * (HEATMAP_DAY_SIZE + HEATMAP_GAP) + HEATMAP_DAY_SIZE / 2) / at.height) * 100}%`,
    }));
});

const marks = useHeatmapMarks({
    count: computed(() => cells.value.length),
    initial: computed(() => cells.value.length - 1),
    keyAction: (event, from, rtl) =>
        layout.value ? calendarHeatmapKeyAction(event, from, layout.value, rtl) : null,
    nameOf: (index) => cells.value[index]?.name ?? '',
    canPress: () => listened('onDayPress'),
    press: (index) => {
        const cell = cells.value[index];
        if (cell) emit('day-press', cell.day.date, cell.value);
    },
    grid,
    box: boxEl,
    scroller,
});

const empty = computed(() => layout.value === null || given.value.length === 0);

const summaryText = computed(() => {
    if (props.summary !== undefined) return props.summary;
    return formatLabel(labels.value.heatmapSummary, {
        start: plainDate.value.format(utc(props.start)),
        end: plainDate.value.format(utc(props.end)),
        count: given.value.filter((day) => valueOf(day.date) !== null).length,
    });
});

const held = computed(() => cells.value[marks.active.value] ?? null);
const heldStep = computed(() => {
    const cell = held.value;
    if (!cell || cell.step < 1) return null;
    const range = heatmapStepRange(cell.step, scale.value);
    return range
        ? formatLabel(labels.value.heatmapStep, {
              from: numbers.value.format(range.from),
              to: numbers.value.format(range.to),
              max: numbers.value.format(scale.value.max),
          })
        : null;
});

const ringCell = computed(() => cells.value[marks.ring.value] ?? null);

/**
 * A day's index where it is in the weekday's row, else -1: a row is drawn again only with its data,
 * or where the held day or the tab stop is in it, so a pointer moving over the weeks draws one or
 * two rows.
 */
function inRow(index: number, row: number): number {
    return cells.value[index]?.day.row === row ? index : -1;
}

// A range that cannot be read still loads as a grid: 26 weeks, the matrix's 6 by 11 restated.
const loadingLayout = computed(
    () => layout.value ?? calendarHeatmapWeeks('1970-01-04', '1970-07-04', 0)!,
);

function fillOf(step: number): string | undefined {
    return step < 0 ? `url(#${hatchId})` : undefined;
}

// The newest week is scrolled into view whenever the drawing is drawn: at mount, once a load
// ends, back from the table, and when the range or the week start moves. A range wider than its
// box starts at its end.
watch(
    [scroller, layout],
    ([element]) => {
        if (!element) return;
        const rtl = getComputedStyle(element).direction === 'rtl';
        element.scrollLeft = rtl ? -element.scrollWidth : element.scrollWidth;
    },
    { flush: 'post' },
);
</script>

<template>
    <div
        data-slot="calendar-heatmap"
        role="group"
        :aria-label="props.label"
        :aria-describedby="props.loading || props.error || empty ? undefined : summaryId"
        :aria-busy="props.loading ? 'true' : undefined"
        :class="cn(HEATMAP, props.class)"
    >
        <div
            v-if="props.table === 'toggle' && !props.loading && !props.error && !empty"
            data-slot="heatmap-head"
            :class="HEATMAP_HEAD"
        >
            <SegmentedChoice
                v-model="view"
                :group-label="labels.chartViewLabel"
                :options="[
                    { value: 'chart', label: labels.chartShowChart },
                    { value: 'table', label: labels.chartShowTable },
                ]"
            />
        </div>
        <div v-if="props.loading" data-slot="heatmap-loading" :class="HEATMAP_BOX">
            <span role="status" class="sr-only">{{ labels.chartLoading }}</span>
            <svg
                :viewBox="`0 0 ${loadingLayout.width} ${loadingLayout.height}`"
                aria-hidden="true"
                :class="HEATMAP_SVG"
                :style="{
                    width: heatmapLength(loadingLayout.width),
                    height: heatmapLength(loadingLayout.height),
                }"
            >
                <rect
                    v-for="day in loadingLayout.days"
                    :key="day.date"
                    :x="day.x"
                    :y="day.y"
                    :width="HEATMAP_DAY_SIZE"
                    :height="HEATMAP_DAY_SIZE"
                    :class="cn(HEATMAP_DAY, HEATMAP_LOADING_CELL)"
                />
            </svg>
        </div>
        <div
            v-else-if="props.error"
            data-slot="heatmap-error"
            role="alert"
            :class="cn(HEATMAP_BOX, HEATMAP_ERROR)"
        >
            <span>{{ props.error }}</span>
            <button
                v-if="listened('onRetry')"
                type="button"
                :class="HEATMAP_RETRY"
                @click="emit('retry')"
            >
                {{ labels.statTileRetry }}
            </button>
        </div>
        <template v-else-if="empty">
            <slot v-if="showEmptySlot" name="empty" />
            <EmptyState v-else :title="labels.chartEmptyTitle" />
        </template>
        <template v-else-if="layout">
            <p :id="summaryId" data-slot="heatmap-summary" class="sr-only">{{ summaryText }}</p>
            <span data-slot="heatmap-status" role="status" aria-live="polite" class="sr-only">{{
                marks.status.value
            }}</span>
            <div v-if="view === 'chart'" ref="boxEl" data-slot="heatmap-box" :class="HEATMAP_BOX">
                <div :class="HEATMAP_BODY">
                    <div
                        data-slot="heatmap-row-names"
                        aria-hidden="true"
                        :class="HEATMAP_ROW_NAMES"
                        :style="{
                            width: heatmapNamesWidth(weekdayNames.map((weekday) => weekday.name)),
                            height: heatmapLength(layout.height),
                        }"
                    >
                        <template v-for="weekday in weekdayNames" :key="weekday.row">
                            <span
                                v-if="weekday.row % 2 === 0 && weekday.row < 6"
                                :class="HEATMAP_ROW_NAME"
                                :style="{ top: weekday.top }"
                                >{{ weekday.name }}</span
                            >
                        </template>
                    </div>
                    <div ref="scroller" data-slot="heatmap-scroll" :class="HEATMAP_SCROLL">
                        <div
                            data-slot="heatmap-plot"
                            :class="HEATMAP_PLOT"
                            :style="{
                                width: heatmapLength(layout.width),
                                height: heatmapLength(layout.height),
                            }"
                        >
                            <span
                                v-for="month in layout.months"
                                :key="`${month.year}-${month.month}`"
                                aria-hidden="true"
                                :class="HEATMAP_COLUMN_NAME"
                                :style="{
                                    insetInlineStart: `${(month.x / layout.width) * 100}%`,
                                }"
                                >{{
                                    monthName.format(new Date(Date.UTC(month.year, month.month, 1)))
                                }}</span
                            >
                            <svg
                                :viewBox="`0 0 ${layout.width} ${layout.height}`"
                                :class="HEATMAP_SVG"
                            >
                                <defs>
                                    <pattern
                                        :id="hatchId"
                                        width="6"
                                        height="6"
                                        patternUnits="userSpaceOnUse"
                                        patternTransform="rotate(45)"
                                    >
                                        <rect width="6" height="6" :class="HEATMAP_HATCH_GROUND" />
                                        <rect
                                            width="2.4"
                                            height="6"
                                            fill-opacity="0.35"
                                            :class="HEATMAP_HATCH_STRIPE"
                                        />
                                    </pattern>
                                </defs>
                                <g :class="HEATMAP_CELLS">
                                    <g
                                        ref="grid"
                                        data-slot="heatmap-grid"
                                        role="grid"
                                        :aria-label="props.label"
                                        aria-rowcount="7"
                                        :aria-colcount="layout.weeks"
                                        @keydown="marks.onKeydown"
                                        @focusout="marks.onFocusOut"
                                        @pointerdown="marks.onPointerDown"
                                        @pointerleave="marks.onPointerLeave"
                                    >
                                        <g
                                            v-for="(row, rowIndex) in rows"
                                            :key="rowIndex"
                                            v-memo="[
                                                row,
                                                inRow(marks.active.value, rowIndex),
                                                inRow(marks.stop.value, rowIndex),
                                            ]"
                                            role="row"
                                            :aria-rowindex="rowIndex + 1"
                                        >
                                            <rect
                                                v-for="cell in row"
                                                :key="cell.day.date"
                                                :ref="
                                                    (element) =>
                                                        marks.markRef(element, cell.day.index)
                                                "
                                                data-slot="heatmap-cell"
                                                :data-step="cell.step"
                                                :data-active="
                                                    cell.day.index === marks.active.value
                                                        ? ''
                                                        : undefined
                                                "
                                                role="gridcell"
                                                :aria-colindex="cell.day.column + 1"
                                                :aria-label="cell.name"
                                                :tabindex="marks.tabIndexOf(cell.day.index)"
                                                :x="cell.day.x"
                                                :y="cell.day.y"
                                                :width="HEATMAP_DAY_SIZE"
                                                :height="HEATMAP_DAY_SIZE"
                                                :style="{ fill: fillOf(cell.step) }"
                                                :class="
                                                    cn(
                                                        HEATMAP_DAY,
                                                        cell.step >= 0 &&
                                                            HEATMAP_STEP_FILL[cell.step],
                                                    )
                                                "
                                                @focus="marks.onFocus(cell.day.index)"
                                                @pointerenter="marks.onPointerEnter(cell.day.index)"
                                                @click="marks.onClick(cell.day.index)"
                                            />
                                        </g>
                                    </g>
                                    <rect
                                        v-if="ringCell"
                                        data-slot="heatmap-focus"
                                        aria-hidden="true"
                                        :x="ringCell.day.x - HEATMAP_RING_OFFSET"
                                        :y="ringCell.day.y - HEATMAP_RING_OFFSET"
                                        :width="HEATMAP_DAY_SIZE + HEATMAP_RING_OFFSET * 2"
                                        :height="HEATMAP_DAY_SIZE + HEATMAP_RING_OFFSET * 2"
                                        rx="3.5"
                                        :style="
                                            heatmapRingStyle(
                                                {
                                                    x: ringCell.day.x,
                                                    y: ringCell.day.y,
                                                    width: HEATMAP_DAY_SIZE,
                                                    height: HEATMAP_DAY_SIZE,
                                                },
                                                HEATMAP_RING_OFFSET,
                                                HEATMAP_DAY_RADIUS,
                                                3.5,
                                            )
                                        "
                                        :class="
                                            cn(CHART_MARK_FOCUS, HEATMAP_RING, HEATMAP_PRINT_HIDDEN)
                                        "
                                    />
                                </g>
                            </svg>
                        </div>
                    </div>
                </div>
                <div
                    v-if="held"
                    data-slot="heatmap-readout"
                    aria-hidden="true"
                    :class="cn(READOUT, HEATMAP_PRINT_HIDDEN)"
                    :style="marks.readoutStyle.value"
                >
                    <span :class="READOUT_HEADING">{{ held.date }}</span>
                    <span :class="READOUT_ROW">
                        <span
                            :class="
                                cn(
                                    READOUT_SWATCH,
                                    held.step >= 0
                                        ? HEATMAP_STEP_SWATCH[held.step]
                                        : HEATMAP_NO_DATA_SWATCH,
                                )
                            "
                        />
                        <span>{{ props.valueLabel ?? labels.heatmapValue }}</span>
                        <span :class="READOUT_VALUE">{{ held.text }}</span>
                    </span>
                    <span v-if="heldStep" :class="HEATMAP_READOUT_STEP">{{ heldStep }}</span>
                </div>
                <div data-slot="heatmap-key" aria-hidden="true" :class="HEATMAP_KEY">
                    <span>{{ labels.heatmapLess }}</span>
                    <span
                        v-for="(swatch, step) in HEATMAP_STEP_SWATCH"
                        :key="step"
                        :class="cn(HEATMAP_KEY_SWATCH, swatch)"
                    />
                    <span>{{ labels.heatmapMore }}</span>
                    <span
                        :class="cn(HEATMAP_KEY_SWATCH, HEATMAP_NO_DATA_SWATCH, HEATMAP_KEY_NO_DATA)"
                    />
                    <span>{{ labels.heatmapNoData }}</span>
                </div>
            </div>
            <!-- Drawn again only with the data and the view, never while a pointer moves. -->
            <Table
                v-memo="[
                    cells,
                    view,
                    props.printTable,
                    props.label,
                    props.valueLabel,
                    labels,
                    listened('onDayPress'),
                ]"
                :container-class="
                    cn(
                        view === 'chart' && HEATMAP_TABLE_HIDDEN,
                        view === 'chart' && props.printTable && HEATMAP_TABLE_PRINT,
                    )
                "
            >
                <TableCaption>{{
                    formatLabel(labels.chartTableCaption, { label: props.label })
                }}</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead>{{ labels.heatmapDate }}</TableHead>
                        <TableHead :class="HEATMAP_NUMBER_HEAD">{{
                            props.valueLabel ?? labels.heatmapValue
                        }}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="cell in cells" :key="cell.day.date">
                        <TableCell>
                            <button
                                v-if="listened('onDayPress')"
                                type="button"
                                :tabindex="view === 'chart' ? -1 : undefined"
                                :class="HEATMAP_TABLE_BUTTON"
                                @click="emit('day-press', cell.day.date, cell.value)"
                            >
                                {{ cell.date }}
                            </button>
                            <template v-else>{{ cell.date }}</template>
                        </TableCell>
                        <TableCell :class="HEATMAP_NUMBER">{{ cell.text }}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </template>
    </div>
</template>
