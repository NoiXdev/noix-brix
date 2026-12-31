<script lang="ts">
import { Chart, LinearScale, LineElement, PointElement, ScatterController } from 'chart.js';

// Module scope, beside the other kinds' registration: it runs once, never per mount.
Chart.register(ScatterController, PointElement, LineElement, LinearScale);
</script>

<script setup lang="ts">
import type { ChartData, ChartOptions } from 'chart.js';
import {
    chartFillFloor,
    CHART_LABELS,
    SCATTER_POINT_SIZE,
    SERIES_SHAPES,
    bubbleRadius,
    carryEscapeGuard,
    createNumberFormat,
    formatLabel,
    scatterKeyAction,
    seriesShapePath,
    type ScatterPlace,
} from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, ref, useId, useSlots, watch } from 'vue';
import { Scatter } from 'vue-chartjs';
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
import type { ElementPassThrough } from '../../lib/passThrough';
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
import { useAppearanceRevision } from './appearanceRevision';
import {
    BAR_PLOT,
    SCATTER_CHART,
    SCATTER_CHART_EMPTY,
    SCATTER_CHART_ERROR,
    SCATTER_CHART_HEAD,
    SCATTER_CHART_KEY,
    SCATTER_CHART_KEY_RING,
    SCATTER_CHART_KEY_RINGS,
    SCATTER_CHART_LEGEND,
    SCATTER_CHART_LOADING,
    SCATTER_CHART_LOADING_BAR,
    SCATTER_CHART_NUMBER,
    SCATTER_CHART_NUMBER_HEAD,
    SCATTER_CHART_PLOT,
    SCATTER_CHART_POINT,
    SCATTER_CHART_POINT_CROSS,
    SCATTER_CHART_PRINT_HIDDEN,
    SCATTER_CHART_RETRY,
    SCATTER_CHART_SHAPE,
    SCATTER_CHART_SHAPE_OFF,
    SCATTER_CHART_TABLE_HIDDEN,
    SCATTER_CHART_TABLE_PRINT,
    SCATTER_CHART_TABLE_FILL,
    CHART_FILL_BOX,
    CHART_FILL_PLOT,
    CHART_FILL_ROOT,
} from './chartClasses';
import { readRoleColor, SERIES_ROLES } from './chartColor';
import type { ScatterChartProps, ScatterPoint } from './props';
import {
    createScatterPlugin,
    nearestMark,
    type ScatterMark,
    type ScatterPaint,
} from './scatterChartPlugins';

/**
 * A scatter chart: points over two value axes, each series in its colour role and its own shape
 * (circle, square, triangle, diamond, cross: core's `SERIES_SHAPES`), every point in a 1px casing
 * of the ground. A point with a `size` makes it a bubble chart: each bubble is its series' 10% tint
 * inside a 1.5px edge in its role, its area in proportion to its size, the largest drawn first, with
 * a size key under the legend. At most five series are drawn; a series' `role` replaces its colour.
 *
 * The plot is one tab stop, an image named by `label` and described by its summary. ArrowLeft and
 * ArrowRight move to the point before or after in x within the active series, ArrowDown and ArrowUp
 * to the nearest point in x of the next and the previous shown series, Home and End to the series'
 * ends, all clamping (core's `scatterKeyAction`). The held point is ringed in `--ring`, the readout
 * beside it says its values, and a polite status line says them as the keyboard reaches it. Escape
 * lets the point go, whether the keys or the pointer hold it, and is hidden from a dialog or a panel
 * around the chart (core's `carryEscapeGuard`); the next Escape is theirs. A pointer over the plot
 * holds the nearest point. The canvas holds no focusable point, so the keys read through the status
 * line only. A hold whose point leaves the series, or whose series is hidden, is let go.
 *
 * A given `xDomain` or `yDomain` fixes an axis: a point outside it is not drawn, walked, pointed at
 * or listed, and every mark is clipped to the plot area.
 *
 * Behind the plot a data table lists every drawn point of the shown series for a screen reader; `table="toggle"` adds a
 * Chart and Table choice, and `printTable` prints the table under the plot. `loading`, `error` and a
 * chart with no point draw their own states; `retry`, where it is listened for, adds "Try again".
 *
 * FILL. With `fill` the chart takes its parent's height, 160px at the least, in place of the
 * fixed 256px: the root becomes a column, and the plot takes what the head, the legend and the
 * size key leave, never under 96px. The loading, error and empty states take the same box, so
 * the chart does not jump between them, and the table view takes the rest of the box and scrolls
 * inside it. The parent needs a definite height (a dashboard grid's widget gives one). A height
 * in `class`, which lands on the plot and on the states' boxes, is taken instead, as far as the box
 * has room for it. On paper the chart is as tall as its content, its table whole; a box of a fixed
 * height round it needs `print:h-auto`.
 * `minHeight` sets another floor than the 160px, and the plot's 96px gives
 * way with it.
 *
 * Known limit: with no document the chart draws its box only, as the line chart does.
 */
const props = withDefaults(
    defineProps<ScatterChartProps & /* @vue-ignore */ ElementPassThrough>(),
    {
        xDomain: undefined,
        yDomain: undefined,
        formatX: undefined,
        formatY: undefined,
        sizeLabel: undefined,
        formatSize: undefined,
        hiddenSeries: undefined,
        legend: true,
        ground: '--card',
        summary: undefined,
        locale: undefined,
        table: 'hidden',
        printTable: false,
        loading: false,
        error: undefined,
        fill: false,
        minHeight: undefined,
        class: undefined,
    },
);
/** The floors `minHeight` asks for; `null` keeps those of the classes. */
const floor = computed(() => (props.fill ? chartFillFloor(props.minHeight) : null));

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

const labels = useFamilyLabels(CHART_LABELS);
const language = useUiLanguage();
const listened = useListened();
const summaryId = `${useId()}-summary`;
const ROLE = /^--[\w-]+$/;

const view = ref<'chart' | 'table'>('chart');
const active = ref<ScatterPlace | null>(null);
/** The keys set the active point: it is said, and goes with the focus. */
const keyed = ref(false);
const focusInside = ref(false);
const plotEl = ref<HTMLElement | null>(null);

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
const numberFormat = computed(() => createNumberFormat(locale.value));
const finite = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value);
const xText = (value: number) =>
    props.formatX ? props.formatX(value) : numberFormat.value.format(value);
const yText = (value: number) =>
    props.formatY ? props.formatY(value) : numberFormat.value.format(value);
function sizeText(value: number | undefined): string {
    if (!finite(value) || value <= 0) return '–';
    return props.formatSize ? props.formatSize(value) : numberFormat.value.format(value);
}

const inside = (value: number, domain: [number, number] | undefined) =>
    domain === undefined || (value >= domain[0] && value <= domain[1]);

/**
 * The series drawn: the first five, each with its role, its shape and its finite points inside
 * the given domains.
 */
const drawn = computed(() =>
    props.series.slice(0, SERIES_ROLES.length).map((entry, slot) => ({
        id: entry.id,
        label: entry.label,
        role: entry.role !== undefined && ROLE.test(entry.role) ? entry.role : SERIES_ROLES[slot]!,
        shape: SERIES_SHAPES[slot]!,
        shown: !hiddenSet.value.has(entry.id),
        points: entry.points.filter(
            (point) =>
                finite(point.x) &&
                finite(point.y) &&
                inside(point.x, props.xDomain) &&
                inside(point.y, props.yDomain),
        ),
        swatch: seriesShapePath(SERIES_SHAPES[slot]!, 6, 6, 4.5),
    })),
);
const shownSeries = computed(() => drawn.value.filter((entry) => entry.shown));
const bubble = computed(() =>
    drawn.value.some((entry) => entry.points.some((point) => point.size !== undefined)),
);
const sizes = computed(
    () =>
        drawn.value.flatMap((entry) =>
            entry.points.map((point) => point.size).filter((size) => finite(size) && size > 0),
        ) as number[],
);
const largest = computed(() => (sizes.value.length === 0 ? 0 : Math.max(...sizes.value)));
const empty = computed(() => drawn.value.every((entry) => entry.points.length === 0));
const sizeName = computed(() => props.sizeLabel ?? labels.value.scatterChartSize);

function heading(series: { label: string }, point: ScatterPoint, spoken: boolean): string {
    if (point.label === undefined) return series.label;
    const template = spoken
        ? labels.value.scatterChartPointSpoken
        : labels.value.scatterChartPointName;
    return formatLabel(template, { point: point.label, series: series.label });
}

const hasDocument = typeof document !== 'undefined';
const revision = useAppearanceRevision();
const colours = computed(() => {
    void revision.value;
    const read = (role: string) => readRoleColor(role, props.ground);
    return {
        series: drawn.value.map((entry) => read(entry.role)),
        ground: read(props.ground),
        grid: read('--border'),
        tick: read('--muted-foreground'),
        ring: read('--ring'),
    };
});

/** Every mark, across the drawn series, in the order the data holds them. */
const marks = computed<ScatterMark[]>(() =>
    drawn.value.flatMap((entry, dataset) =>
        entry.points.map((point, index) => ({
            dataset,
            index,
            x: point.x,
            y: point.y,
            colour: colours.value.series[dataset]!,
            shape: entry.shape,
            radius: bubble.value ? bubbleRadius(point.size, largest.value) : null,
        })),
    ),
);
const activeMark = computed(() => {
    const place = active.value;
    if (place === null) return null;
    const at = marks.value.findIndex(
        (mark) => mark.dataset === place.series && mark.index === place.point,
    );
    return at === -1 ? null : at;
});

const chartData = computed<ChartData<'scatter', { x: number; y: number }[]>>(() => ({
    datasets: drawn.value.map((entry) => ({
        label: entry.label,
        data: entry.points.map((point) => ({ x: point.x, y: point.y })),
        hidden: !entry.shown,
        // The plugin draws every point; chart.js only lays out the scales.
        pointRadius: 0,
        pointHoverRadius: 0,
    })),
}));

const chartOptions = computed<ChartOptions<'scatter'>>(() => {
    const axis = (
        title: string,
        domain: [number, number] | undefined,
        write: (value: number) => string,
        grid: boolean,
    ) => ({
        type: 'linear' as const,
        min: domain?.[0],
        max: domain?.[1],
        grace: bubble.value && domain === undefined ? '8%' : 0,
        grid: grid ? { color: colours.value.grid } : { display: false },
        border: grid ? { display: false } : { color: colours.value.grid },
        title: { display: true, text: title, color: colours.value.tick },
        ticks: {
            color: colours.value.tick,
            maxRotation: 0,
            callback: (value: number | string) => write(Number(value)),
        },
    });
    return {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        // The component reads the pointer itself; chart.js listens to nothing.
        events: [],
        layout: { padding: bubble.value ? 4 : 8 },
        plugins: {
            legend: { display: false },
            tooltip: { enabled: false },
        },
        scales: {
            x: axis(props.xLabel, props.xDomain, xText, false),
            y: axis(props.yLabel, props.yDomain, yText, true),
        },
    };
});

const chartRef = ref<{ chart: Chart<'scatter'> | null } | null>(null);

/** What the plugin paints. It is read at each draw, never handed to chart.js's options. */
const paint = computed<ScatterPaint>(() => ({
    marks: marks.value,
    ground: colours.value.ground,
    ring: colours.value.ring,
    active: activeMark.value,
    size: SCATTER_POINT_SIZE,
}));
const plugins = [createScatterPlugin(() => paint.value)];
// A held point that moves repaints the canvas and lays nothing out again; a change of data or
// colours updates the chart through its options as well, and this draws after that update.
watch(paint, () => chartRef.value?.chart?.draw(), { flush: 'post' });

const held = computed(() => {
    const place = active.value;
    if (place === null) return null;
    const series = drawn.value[place.series];
    const point = series?.points[place.point];
    if (!series || !series.shown || !point) return null;
    const rows = [
        { label: props.xLabel, text: xText(point.x) },
        { label: props.yLabel, text: yText(point.y) },
        ...(bubble.value ? [{ label: sizeName.value, text: sizeText(point.size) }] : []),
    ];
    return {
        series,
        point,
        heading: heading(series, point, false),
        spoken: heading(series, point, true),
        rows,
    };
});

const status = computed(() => {
    if (!keyed.value || held.value === null) return '';
    const { spoken: name, rows } = held.value;
    const said = rows.map((row) => `${row.label} ${row.text}`);
    return bubble.value
        ? formatLabel(labels.value.scatterChartPointSize, {
              label: name,
              x: said[0]!,
              y: said[1]!,
              size: said[2]!,
          })
        : formatLabel(labels.value.scatterChartPoint, { label: name, x: said[0]!, y: said[1]! });
});

const summaryText = computed(() => {
    if (props.summary !== undefined) return props.summary;
    return formatLabel(labels.value.scatterChartSummary, {
        count: numberFormat.value.format(
            shownSeries.value.reduce((sum, entry) => sum + entry.points.length, 0),
        ),
        series: shownSeries.value.length,
    });
});

/** Where the readout sits: beside the held point, on the side with more room. */
const readoutStyle = computed(() => {
    void revision.value;
    const chart = chartRef.value?.chart;
    const at = activeMark.value;
    if (!chart || at === null) return { left: '0px', top: '0px' };
    const mark = marks.value[at]!;
    const x = chart.scales.x?.getPixelForValue(mark.x) ?? 0;
    const y = chart.scales.y?.getPixelForValue(mark.y) ?? 0;
    const reach = (mark.radius ?? SCATTER_POINT_SIZE) + 12;
    const top = `${Math.max(0, y - 40)}px`;
    if (x > chart.width / 2) return { right: `${chart.width - x + reach}px`, top };
    return { left: `${x + reach}px`, top };
});

const sizeKey = computed(() => {
    if (!bubble.value || sizes.value.length === 0) return null;
    return formatLabel(labels.value.scatterChartSizeRange, {
        min: sizeText(Math.min(...sizes.value)),
        max: sizeText(largest.value),
    });
});

const tableRows = computed(() =>
    shownSeries.value.flatMap((entry) =>
        entry.points.map((point, index) => ({
            key: `${entry.id}-${index}`,
            series: entry.label,
            point: point.label ?? '–',
            x: xText(point.x),
            y: yText(point.y),
            size: sizeText(point.size),
        })),
    ),
);

/** The held point as the data names it, so a new `series` keeps the hold on the same point. */
let heldKey: { id: string; x: number; y: number } | null = null;

function hold(place: ScatterPlace): void {
    const point = drawn.value[place.series]?.points[place.point];
    heldKey = point ? { id: drawn.value[place.series]!.id, x: point.x, y: point.y } : null;
    active.value = place;
}

function release(): void {
    active.value = null;
    keyed.value = false;
    heldKey = null;
}

// A change of series finds the held point again by its series and its values, and lets it go
// when it is gone or its series is hidden: a stale hold would swallow an Escape.
watch(drawn, (list) => {
    if (active.value === null) return;
    const key = heldKey;
    const series = key === null ? -1 : list.findIndex((entry) => entry.id === key.id);
    const entry = list[series];
    const point =
        entry && entry.shown && key
            ? entry.points.findIndex((each) => each.x === key.x && each.y === key.y)
            : -1;
    if (point === -1) release();
    else active.value = { series, point };
});

// While a point is held, by the keys or the pointer, with the focus on the plot, an Escape lets it
// go and is hidden from a dialog or a panel around the chart; with nothing held it is theirs.
const guard = carryEscapeGuard(
    () => plotEl.value,
    () => release(),
);
watch(
    () => focusInside.value && held.value !== null,
    (holding) => (holding ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => guard.dispose());

function onKeydown(event: KeyboardEvent): void {
    const action = scatterKeyAction(
        event,
        active.value,
        drawn.value,
        drawn.value.map((entry) => entry.shown),
    );
    if (action === null) return;
    event.preventDefault();
    if (action.kind === 'release') {
        release();
        return;
    }
    hold(action.place);
    keyed.value = true;
}

function onPointermove(event: PointerEvent): void {
    const chart = chartRef.value?.chart;
    if (!chart) return;
    const box = chart.canvas.getBoundingClientRect();
    const shown = marks.value.filter((mark) => drawn.value[mark.dataset]!.shown);
    const at = nearestMark(chart, shown, event.clientX - box.left, event.clientY - box.top);
    if (at === -1) return;
    hold({ series: shown[at]!.dataset, point: shown[at]!.index });
    keyed.value = false;
}

function onPointerleave(): void {
    if (keyed.value) return;
    release();
}

function onFocusin(): void {
    focusInside.value = true;
}

/** A point the keys set goes with the focus, so the readout does not stay over the plot. */
function onFocusout(): void {
    focusInside.value = false;
    if (keyed.value) release();
}
</script>

<template>
    <div
        data-slot="scatter-chart"
        :aria-busy="props.loading ? 'true' : undefined"
        :class="cn(SCATTER_CHART, props.fill && CHART_FILL_ROOT)"
        :style="floor?.box"
    >
        <div
            v-if="props.table === 'toggle' && !props.loading && !props.error && !empty"
            data-slot="scatter-chart-head"
            :class="SCATTER_CHART_HEAD"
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
        <div
            v-if="props.loading"
            data-slot="scatter-chart-loading"
            :class="cn(SCATTER_CHART_LOADING, props.fill && CHART_FILL_BOX, props.class)"
            :style="floor?.box"
        >
            <span role="status" class="sr-only">{{ labels.chartLoading }}</span>
            <Skeleton shape="block" :class="cn(SCATTER_CHART_LOADING_BAR, 'w-[80%]')" />
            <Skeleton shape="block" :class="cn(SCATTER_CHART_LOADING_BAR, 'w-[65%]')" />
            <Skeleton shape="block" :class="cn(SCATTER_CHART_LOADING_BAR, 'w-[50%]')" />
        </div>
        <div
            v-else-if="props.error"
            data-slot="scatter-chart-error"
            role="alert"
            :class="
                cn(SCATTER_CHART_ERROR, props.fill && CHART_FILL_BOX, props.fill && props.class)
            "
            :style="floor?.box"
        >
            <span>{{ props.error }}</span>
            <button
                v-if="listened('onRetry')"
                type="button"
                :class="SCATTER_CHART_RETRY"
                @click="emit('retry')"
            >
                {{ labels.statTileRetry }}
            </button>
        </div>
        <div
            v-else-if="empty"
            data-slot="scatter-chart-plot"
            role="group"
            :aria-label="props.label"
            :class="cn(SCATTER_CHART_EMPTY, props.fill && CHART_FILL_BOX, props.class)"
            :style="floor?.box"
        >
            <slot v-if="showEmptySlot" name="empty" />
            <EmptyState v-else :title="labels.chartEmptyTitle" />
        </div>
        <template v-else>
            <p :id="summaryId" data-slot="scatter-chart-summary" class="sr-only">
                {{ summaryText }}
            </p>
            <span
                data-slot="scatter-chart-status"
                role="status"
                aria-live="polite"
                class="sr-only"
                >{{ status }}</span
            >
            <template v-if="view === 'chart'">
                <div
                    ref="plotEl"
                    data-slot="scatter-chart-plot"
                    role="img"
                    tabindex="0"
                    :aria-label="props.label"
                    :aria-describedby="summaryId"
                    :class="
                        cn(BAR_PLOT, SCATTER_CHART_PLOT, props.fill && CHART_FILL_PLOT, props.class)
                    "
                    :style="floor?.plot"
                    @keydown="onKeydown"
                    @pointermove="onPointermove"
                    @pointerleave="onPointerleave"
                    @focusin="onFocusin"
                    @focusout="onFocusout"
                >
                    <Scatter
                        v-if="hasDocument"
                        ref="chartRef"
                        data-slot="scatter-chart-canvas"
                        :data="chartData"
                        :options="chartOptions"
                        :plugins="plugins"
                    />
                    <div
                        v-if="held"
                        data-slot="scatter-chart-readout"
                        aria-hidden="true"
                        :class="cn(READOUT, SCATTER_CHART_PRINT_HIDDEN)"
                        :style="readoutStyle"
                    >
                        <span :class="READOUT_HEADING">{{ held.heading }}</span>
                        <span v-for="row in held.rows" :key="row.label" :class="READOUT_ROW">
                            <span />
                            <span>{{ row.label }}</span>
                            <span :class="READOUT_VALUE">{{ row.text }}</span>
                        </span>
                    </div>
                </div>
                <div
                    v-if="props.legend"
                    data-slot="scatter-chart-legend"
                    role="group"
                    :aria-label="labels.lineChartSeries"
                    :class="SCATTER_CHART_LEGEND"
                >
                    <button
                        v-for="entry in drawn"
                        :key="entry.id"
                        type="button"
                        data-slot="scatter-chart-series"
                        :data-series="entry.id"
                        :aria-pressed="entry.shown ? 'true' : 'false'"
                        :class="LEGEND_BUTTON"
                        @click="toggle(entry.id)"
                    >
                        <svg viewBox="0 0 12 12" aria-hidden="true" :class="SCATTER_CHART_SHAPE">
                            <path
                                v-if="entry.shown"
                                :d="entry.swatch.d"
                                :style="
                                    entry.swatch.stroked
                                        ? { stroke: `var(${entry.role})` }
                                        : { fill: `var(${entry.role})` }
                                "
                                :class="
                                    entry.swatch.stroked
                                        ? SCATTER_CHART_POINT_CROSS
                                        : SCATTER_CHART_POINT
                                "
                            />
                            <circle v-else cx="6" cy="6" r="3.5" :class="SCATTER_CHART_SHAPE_OFF" />
                        </svg>
                        {{ entry.label }}
                    </button>
                </div>
                <div
                    v-if="sizeKey"
                    data-slot="scatter-chart-key"
                    aria-hidden="true"
                    :class="SCATTER_CHART_KEY"
                >
                    <span>{{ sizeName }}</span>
                    <svg viewBox="0 0 44 26" aria-hidden="true" :class="SCATTER_CHART_KEY_RINGS">
                        <circle cx="10" cy="15" r="7" :class="SCATTER_CHART_KEY_RING" />
                        <circle cx="33" cy="13" r="10" :class="SCATTER_CHART_KEY_RING" />
                    </svg>
                    <span>{{ sizeKey }}</span>
                </div>
            </template>
            <Table
                :container-class="
                    cn(
                        view === 'chart' && SCATTER_CHART_TABLE_HIDDEN,
                        view === 'chart' && props.printTable && SCATTER_CHART_TABLE_PRINT,
                        view !== 'chart' && props.fill && SCATTER_CHART_TABLE_FILL,
                    )
                "
            >
                <TableCaption>{{
                    formatLabel(labels.chartTableCaption, { label: props.label })
                }}</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead>{{ labels.lineChartSeries }}</TableHead>
                        <TableHead>{{ labels.scatterChartPointHead }}</TableHead>
                        <TableHead :class="SCATTER_CHART_NUMBER_HEAD">{{ props.xLabel }}</TableHead>
                        <TableHead :class="SCATTER_CHART_NUMBER_HEAD">{{ props.yLabel }}</TableHead>
                        <TableHead v-if="bubble" :class="SCATTER_CHART_NUMBER_HEAD">{{
                            sizeName
                        }}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="row in tableRows" :key="row.key">
                        <TableCell>{{ row.series }}</TableCell>
                        <TableCell>{{ row.point }}</TableCell>
                        <TableCell :class="SCATTER_CHART_NUMBER">{{ row.x }}</TableCell>
                        <TableCell :class="SCATTER_CHART_NUMBER">{{ row.y }}</TableCell>
                        <TableCell v-if="bubble" :class="SCATTER_CHART_NUMBER">{{
                            row.size
                        }}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </template>
    </div>
</template>
