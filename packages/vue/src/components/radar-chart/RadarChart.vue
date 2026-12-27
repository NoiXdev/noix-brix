<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    RADAR_CHART_HEIGHT,
    RADAR_CHART_LABELS,
    RADAR_CHART_WIDTH,
    carryEscapeGuard,
    chartMarkKey,
    createNumberFormat,
    formatLabel,
    onNextKeydown,
    radarChartLayout,
    radarReadoutPlace,
    seriesShapePath,
    type SeriesShape,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, ref, useId, useSlots, watch } from 'vue';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import {
    LEGEND_BUTTON,
    READOUT,
    READOUT_HEADING,
    READOUT_ROW,
    READOUT_VALUE,
} from '../../lib/chartReadout';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useListened } from '../../lib/listened';
import { EmptyState, Skeleton } from '../empty-state';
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
import type { RadarChartProps } from './props';
import {
    RADAR_AXIS,
    RADAR_CASING,
    RADAR_CHART,
    RADAR_CHART_BODY,
    RADAR_CHART_DRAWING,
    RADAR_CHART_ERROR,
    RADAR_CHART_HEAD,
    RADAR_CHART_LABEL,
    RADAR_CHART_LABEL_ABOVE,
    RADAR_CHART_LABEL_CENTRE,
    RADAR_CHART_LABEL_FOCUS,
    RADAR_CHART_LABEL_MIDDLE,
    RADAR_CHART_LEGEND,
    RADAR_CHART_LOADING,
    RADAR_CHART_LOADING_BAR,
    RADAR_CHART_NUMBER,
    RADAR_CHART_NUMBER_HEAD,
    RADAR_CHART_PLOT,
    RADAR_CHART_PRINT_HIDDEN,
    RADAR_CHART_READOUT_BOTTOM,
    RADAR_CHART_READOUT_TOP,
    RADAR_CHART_RETRY,
    RADAR_CHART_SHAPE,
    RADAR_CHART_SHAPE_OFF,
    RADAR_CHART_SVG,
    RADAR_CHART_TABLE_HIDDEN,
    RADAR_CHART_TABLE_PRINT,
    RADAR_JOIN,
    RADAR_LINE,
    RADAR_POINT,
    RADAR_POINT_CROSS,
    RADAR_RING,
    RADAR_SPOKE,
    RADAR_SPOKE_ACTIVE,
    RADAR_TINT,
} from './radarChartClasses';

/**
 * A radar: series of values over three or more axes, the axes clockwise from twelve in the caller's
 * order, every series a 2px closed line in its colour over its 10% tint, in a casing of the card so
 * each line keeps its ground, with a point of the series' shape (core's `SERIES_SHAPES`) at every
 * axis. The rings and the spokes are the grid's `--border`, the axis names the secondary ink.
 *
 * At most five series are drawn (one per series colour; the rest are ignored), and a series'
 * `role` replaces its colour. Every axis is on one scale, from 0 to the largest `max` (or the
 * largest value where no axis names one), and the readout reads a value against its own axis's top
 * ("3 of 5"). The legend's toggle buttons hide and show a series (`v-model:hidden-series`); the
 * scale never moves when one is hidden.
 *
 * The chart is one tab stop with a roving `tabindex` on its axes: the arrows move between them in
 * order and clamp at the ends (ArrowRight and ArrowDown to the next, ArrowLeft and ArrowUp to the
 * one before), Home and End go to the first and the last. The held axis's spoke turns the secondary
 * ink, and the readout beside the drawing lists every shown series at it; a polite status line says
 * it as the keyboard reaches it. While the keyboard holds the focus, the focused axis's name takes
 * a focus ring (`--ring`, 2px out from the name), never for a pointer's and not on paper. Escape lets the held axis go and is hidden from a dialog or a panel
 * around the chart (core's `carryEscapeGuard`); the next Escape is theirs. A pointer over an axis's
 * wedge holds that axis, while no axis holds the focus.
 *
 * Behind the drawing a data table holds the axes and the shown series for a screen reader;
 * `table="toggle"` adds a Chart and Table choice that draws the table in the chart's place, and
 * `printTable` prints the table under the drawing. On paper the chart keeps its colours and leaves
 * off the readout and the choice. `loading`, `error` and a chart with fewer than three axes or no
 * series draw their own states; `retry`, where it is listened for, adds "Try again" to the error.
 * Right to left the axes run anticlockwise; the names are never mirrored. Nothing moves.
 */
const props = withDefaults(defineProps<RadarChartProps & /* @vue-ignore */ ElementPassThrough>(), {
    hiddenSeries: undefined,
    formatValue: undefined,
    table: 'hidden',
    printTable: false,
    loading: false,
    error: undefined,
    summary: undefined,
    locale: undefined,
    class: undefined,
});

const emit = defineEmits<{
    /** A legend press asks for this list of hidden series ids. */
    'update:hiddenSeries': [ids: string[]];
    /** The error's "Try again" was pressed. */
    retry: [];
}>();

defineSlots<{
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: () => unknown;
}>();
const slots = useSlots();
/** A slot of only whitespace or comments draws the default, as the line chart's does. */
const showEmptySlot = computed(() => hasContent(slots.empty));

const labels = useFamilyLabels(RADAR_CHART_LABELS);
const language = useUiLanguage();
const listened = useListened();
const summaryId = `${useId()}-summary`;

const ROLE = /^--[\w-]+$/;

const view = ref<'chart' | 'table'>('chart');
/** The axis the keyboard or the pointer holds, its spoke lit and read out; `-1` for none. */
const active = ref(-1);
/** The axis that holds the focus; `-1` for none. */
const focused = ref(-1);
const axesEl = ref<SVGGElement | null>(null);
/** The axis that takes the tab stop. */
const rover = ref(0);
const focusInside = ref(false);
/** A pointer went down on the axes: the focused name takes no ring until the next key. */
const byPointer = ref(false);
let disarmKey = (): void => {};
/** Any next key, a Tab back into the chart included, gives the ring back (`onNextKeydown`). */
function onPointerDown(): void {
    byPointer.value = true;
    disarmKey();
    disarmKey = onNextKeydown(() => {
        byPointer.value = false;
    });
}
const status = ref('');
const axisEls: Array<SVGPathElement | null> = [];
function axisRef(element: unknown, index: number): void {
    axisEls[index] = (element as SVGPathElement | null) ?? null;
}

const own = ref<string[]>([]);
const hidden = computed(() => props.hiddenSeries ?? own.value);
const hiddenSet = computed(() => new Set(hidden.value));

function toggle(id: string): void {
    const next = hiddenSet.value.has(id)
        ? hidden.value.filter((entry) => entry !== id)
        : [...hidden.value, id];
    if (props.hiddenSeries === undefined) own.value = next;
    emit('update:hiddenSeries', next);
}

const locale = computed(() => props.locale ?? language.value);
const layout = computed(() => radarChartLayout(props.axes, props.series));

function valueText(value: number | undefined): string {
    if (typeof value !== 'number' || !Number.isFinite(value)) return '–';
    return props.formatValue
        ? props.formatValue(value)
        : createNumberFormat(locale.value).format(value);
}

function pointOf(shape: SeriesShape, x: number, y: number, size: number) {
    return seriesShapePath(shape, x, y, size);
}

/** Every series drawn, shown or hidden, with its colour and its shape. */
const lines = computed(() =>
    layout.value.series.map((line) => {
        const role =
            line.series.role !== undefined && ROLE.test(line.series.role)
                ? line.series.role
                : `--series-${line.slot + 1}`;
        return {
            ...line,
            id: line.series.id,
            label: line.series.label,
            colour: `var(${role})`,
            tint: `color-mix(in srgb, var(${role}) 10%, var(--card))`,
            shown: !hiddenSet.value.has(line.series.id),
            marks: line.points.map((point) => pointOf(line.shape, point.x, point.y, 3.4)),
            swatch: pointOf(line.shape, 6, 6, 4.5),
        };
    }),
);
const shownLines = computed(() => lines.value.filter((line) => line.shown));

const axisMarks = computed(() =>
    layout.value.axes.map((entry, index) => {
        const max = valueText(entry.max);
        const rows = shownLines.value.map((line) => ({
            id: line.id,
            label: line.label,
            colour: line.colour,
            swatch: line.swatch,
            stroked: line.swatch.stroked,
            text: formatLabel(labels.value.radarChartOf, {
                value: valueText(line.series.values[index]),
                max,
            }),
        }));
        const said = formatLabel(labels.value.radarChartAxis, {
            axis: entry.axis.label,
            values: rows.map((row) => `${row.label} ${row.text}`).join(', '),
        });
        const position = formatLabel(labels.value.chartMarkPosition, {
            index: index + 1,
            count: layout.value.axes.length,
        });
        return { ...entry, rows, said, name: `${said}, ${position}` };
    }),
);

const empty = computed(() => layout.value.axes.length === 0 || layout.value.series.length === 0);

const summaryText = computed(() => {
    if (props.summary !== undefined) return props.summary;
    return formatLabel(labels.value.radarChartSummary, {
        axes: layout.value.axes.length,
        count: shownLines.value.length,
    });
});

const held = computed(() => axisMarks.value[active.value] ?? null);

function labelStyle(place: { x: number; y: number; side: string }): Record<string, string> {
    const top = `${place.y * 100}%`;
    return place.side === 'start'
        ? { insetInlineEnd: `${(1 - place.x) * 100}%`, top }
        : { insetInlineStart: `${place.x * 100}%`, top };
}

function labelClass(place: { side: string; place: string }, index: number): string {
    return cn(
        RADAR_CHART_LABEL,
        index === ringed.value && RADAR_CHART_LABEL_FOCUS,
        place.side === 'middle' && RADAR_CHART_LABEL_MIDDLE,
        place.place === 'above' && RADAR_CHART_LABEL_ABOVE,
        place.place === 'centre' && RADAR_CHART_LABEL_CENTRE,
    );
}

/** The axis whose name takes the focus ring: the focused one, while the keyboard holds it. */
const ringed = computed(() => (focusInside.value && !byPointer.value ? focused.value : -1));

/**
 * The readout sits in the corner diagonally across from the held axis's name, clear of the name and
 * its focus ring, whether the keys or the pointer hold the axis.
 */
const readoutPlace = computed(() => (held.value ? radarReadoutPlace(held.value.label) : null));

function readoutStyle(): Record<string, string> {
    return readoutPlace.value?.inline === 'start'
        ? { insetInlineStart: '0' }
        : { insetInlineEnd: '0' };
}

function tabIndexOf(index: number): number {
    const stop = Math.min(rover.value, axisMarks.value.length - 1);
    return index === stop ? 0 : -1;
}

function hold(index: number): void {
    active.value = index;
    rover.value = index;
}

function onFocus(index: number): void {
    focusInside.value = true;
    focused.value = index;
    hold(index);
}

function onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && (event.currentTarget as Node).contains(next)) return;
    focusInside.value = false;
    focused.value = -1;
    byPointer.value = false;
    active.value = -1;
}

function release(): void {
    active.value = -1;
    status.value = '';
}

// While the focused axis is held, an Escape lets it go and is hidden from a dialog or a panel
// around the chart; with nothing held the Escape is theirs.
const guard = carryEscapeGuard(
    () => axesEl.value,
    () => release(),
);
watch(
    () => focusInside.value && active.value >= 0,
    (holding) => (holding ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => {
    guard.dispose();
    disarmKey();
});

function onKeydown(event: KeyboardEvent): void {
    const from = focused.value >= 0 ? focused.value : active.value;
    const action = chartMarkKey(event, from, axisMarks.value.length);
    // An axis has no press: Enter and Space stay the page's.
    if (action === null || action.kind === 'press' || action.kind === 'held') return;
    if (action.kind === 'release') {
        if (active.value < 0) return;
        event.preventDefault();
        release();
        return;
    }
    event.preventDefault();
    byPointer.value = false;
    hold(action.index);
    status.value = axisMarks.value[action.index]!.said;
    void nextTick(() => axisEls[action.index]?.focus());
}

// While an axis holds the focus the pointer lights no spoke, so the readout and the status line
// read one axis: the focused one, or none after Escape.
function onPointerEnter(index: number): void {
    if (!focusInside.value) active.value = index;
}

function onPointerLeave(): void {
    if (!focusInside.value) active.value = -1;
}

/** Whether an axis's spoke is lit: the held one, and the one that holds the focus. */
function lit(index: number): boolean {
    return index === active.value || (focusInside.value && index === focused.value);
}
</script>

<template>
    <div
        data-slot="radar-chart"
        role="group"
        :aria-label="props.label"
        :aria-describedby="props.loading || props.error || empty ? undefined : summaryId"
        :aria-busy="props.loading ? 'true' : undefined"
        :class="cn(RADAR_CHART, props.class)"
    >
        <div
            v-if="props.table === 'toggle' && !props.loading && !props.error && !empty"
            data-slot="radar-chart-head"
            :class="RADAR_CHART_HEAD"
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
        <div v-if="props.loading" data-slot="radar-chart-loading" :class="RADAR_CHART_LOADING">
            <span role="status" class="sr-only">{{ labels.chartLoading }}</span>
            <Skeleton shape="block" :class="cn(RADAR_CHART_LOADING_BAR, 'w-[80%]')" />
            <Skeleton shape="block" :class="cn(RADAR_CHART_LOADING_BAR, 'w-[65%]')" />
            <Skeleton shape="block" :class="cn(RADAR_CHART_LOADING_BAR, 'w-[50%]')" />
        </div>
        <div
            v-else-if="props.error"
            data-slot="radar-chart-error"
            role="alert"
            :class="RADAR_CHART_ERROR"
        >
            <span>{{ props.error }}</span>
            <button
                v-if="listened('onRetry')"
                type="button"
                :class="RADAR_CHART_RETRY"
                @click="emit('retry')"
            >
                {{ labels.statTileRetry }}
            </button>
        </div>
        <template v-else-if="empty">
            <slot v-if="showEmptySlot" name="empty" />
            <EmptyState v-else :title="labels.chartEmptyTitle" />
        </template>
        <template v-else>
            <p :id="summaryId" data-slot="radar-chart-summary" class="sr-only">
                {{ summaryText }}
            </p>
            <span data-slot="radar-chart-status" role="status" aria-live="polite" class="sr-only">{{
                status
            }}</span>
            <div v-if="view === 'chart'" data-slot="radar-chart-body" :class="RADAR_CHART_BODY">
                <div data-slot="radar-chart-plot" :class="RADAR_CHART_PLOT">
                    <svg
                        :viewBox="`0 0 ${RADAR_CHART_WIDTH} ${RADAR_CHART_HEIGHT}`"
                        :class="RADAR_CHART_SVG"
                    >
                        <g :class="RADAR_CHART_DRAWING">
                            <path
                                v-for="(ring, index) in layout.rings"
                                :key="`ring-${index}`"
                                data-slot="radar-chart-ring"
                                aria-hidden="true"
                                :d="ring"
                                :class="RADAR_RING"
                            />
                            <path
                                v-for="(axis, index) in axisMarks"
                                :key="`spoke-${axis.axis.id}`"
                                data-slot="radar-chart-spoke"
                                :data-active="lit(index) ? '' : undefined"
                                aria-hidden="true"
                                :d="axis.spoke"
                                :class="lit(index) ? RADAR_SPOKE_ACTIVE : RADAR_SPOKE"
                            />
                            <path
                                v-for="line in shownLines"
                                :key="`tint-${line.id}`"
                                data-slot="radar-chart-tint"
                                aria-hidden="true"
                                :d="line.path"
                                :style="{ fill: line.tint }"
                                :class="RADAR_TINT"
                            />
                            <g
                                v-for="line in shownLines"
                                :key="`line-${line.id}`"
                                data-slot="radar-chart-series"
                                :data-series="line.id"
                                aria-hidden="true"
                            >
                                <path :d="line.path" :class="cn(RADAR_CASING, RADAR_JOIN)" />
                                <path
                                    data-slot="radar-chart-line"
                                    :d="line.path"
                                    :style="{ stroke: line.colour }"
                                    :class="cn(RADAR_LINE, RADAR_JOIN)"
                                />
                                <path
                                    v-for="(mark, at) in line.marks"
                                    :key="at"
                                    data-slot="radar-chart-point"
                                    :d="mark.d"
                                    :style="
                                        mark.stroked
                                            ? { stroke: line.colour }
                                            : { fill: line.colour }
                                    "
                                    :class="mark.stroked ? RADAR_POINT_CROSS : RADAR_POINT"
                                />
                            </g>
                            <g
                                ref="axesEl"
                                data-slot="radar-chart-axes"
                                @keydown="onKeydown"
                                @focusout="onFocusOut"
                                @pointerdown="onPointerDown"
                                @pointerleave="onPointerLeave"
                            >
                                <path
                                    v-for="(axis, index) in axisMarks"
                                    :key="axis.axis.id"
                                    :ref="(element) => axisRef(element, index)"
                                    data-slot="radar-chart-axis"
                                    :data-active="index === active ? '' : undefined"
                                    role="img"
                                    :aria-label="axis.name"
                                    :tabindex="tabIndexOf(index)"
                                    :d="axis.wedge"
                                    :class="RADAR_AXIS"
                                    @focus="onFocus(index)"
                                    @pointerenter="onPointerEnter(index)"
                                />
                            </g>
                        </g>
                    </svg>
                    <span
                        v-for="(axis, index) in axisMarks"
                        :key="`name-${axis.axis.id}`"
                        data-slot="radar-chart-axis-name"
                        :data-focus="index === ringed ? '' : undefined"
                        aria-hidden="true"
                        :class="labelClass(axis.label, index)"
                        :style="labelStyle(axis.label)"
                        >{{ axis.axis.label }}</span
                    >
                    <div
                        v-if="held"
                        data-slot="radar-chart-readout"
                        aria-hidden="true"
                        :class="
                            cn(
                                READOUT,
                                readoutPlace?.block === 'top'
                                    ? RADAR_CHART_READOUT_TOP
                                    : RADAR_CHART_READOUT_BOTTOM,
                                RADAR_CHART_PRINT_HIDDEN,
                            )
                        "
                        :style="readoutStyle()"
                    >
                        <span :class="READOUT_HEADING">{{ held.axis.label }}</span>
                        <span v-for="row in held.rows" :key="row.id" :class="READOUT_ROW">
                            <svg viewBox="0 0 12 12" aria-hidden="true" :class="RADAR_CHART_SHAPE">
                                <path
                                    :d="row.swatch.d"
                                    :style="
                                        row.stroked ? { stroke: row.colour } : { fill: row.colour }
                                    "
                                    :class="row.stroked ? RADAR_POINT_CROSS : RADAR_POINT"
                                />
                            </svg>
                            <span>{{ row.label }}</span>
                            <span :class="READOUT_VALUE">{{ row.text }}</span>
                        </span>
                    </div>
                </div>
                <div
                    data-slot="radar-chart-legend"
                    role="group"
                    :aria-label="labels.radarChartSeries"
                    :class="RADAR_CHART_LEGEND"
                >
                    <button
                        v-for="line in lines"
                        :key="line.id"
                        type="button"
                        data-slot="radar-chart-legend-series"
                        :data-series="line.id"
                        :aria-pressed="line.shown ? 'true' : 'false'"
                        :class="LEGEND_BUTTON"
                        @click="toggle(line.id)"
                    >
                        <svg viewBox="0 0 12 12" aria-hidden="true" :class="RADAR_CHART_SHAPE">
                            <path
                                v-if="line.shown"
                                :d="line.swatch.d"
                                :style="
                                    line.swatch.stroked
                                        ? { stroke: line.colour }
                                        : { fill: line.colour }
                                "
                                :class="line.swatch.stroked ? RADAR_POINT_CROSS : RADAR_POINT"
                            />
                            <circle v-else cx="6" cy="6" r="3.5" :class="RADAR_CHART_SHAPE_OFF" />
                        </svg>
                        {{ line.label }}
                    </button>
                </div>
            </div>
            <Table
                :container-class="
                    cn(
                        view === 'chart' && RADAR_CHART_TABLE_HIDDEN,
                        view === 'chart' && props.printTable && RADAR_CHART_TABLE_PRINT,
                    )
                "
            >
                <TableCaption>{{
                    formatLabel(labels.chartTableCaption, { label: props.label })
                }}</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead>{{ labels.radarChartAxisHead }}</TableHead>
                        <TableHead
                            v-for="line in shownLines"
                            :key="line.id"
                            :class="RADAR_CHART_NUMBER_HEAD"
                            >{{ line.label }}</TableHead
                        >
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="axis in axisMarks" :key="axis.axis.id">
                        <TableCell>{{ axis.axis.label }}</TableCell>
                        <TableCell
                            v-for="row in axis.rows"
                            :key="row.id"
                            :class="RADAR_CHART_NUMBER"
                            >{{ row.text }}</TableCell
                        >
                    </TableRow>
                </TableBody>
            </Table>
        </template>
    </div>
</template>
