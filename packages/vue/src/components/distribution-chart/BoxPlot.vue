<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    BOX_PLOT_OUTLIER_RADIUS,
    DISTRIBUTION_CHART_LABELS,
    boxPlotLayout,
    boxSummary,
    orderedSummary,
    createNumberFormat,
    minusSign,
    formatLabel,
} from '@noix-dev/brix-core';
import type { BoxSummary } from '@noix-dev/brix-core';
import { computed, ref, useId, useSlots } from 'vue';
import { useUiLanguage } from '../../language';
import { CHART_MARK_FOCUS, READOUT, READOUT_HEADING, READOUT_VALUE } from '../../lib/chartReadout';
import { chartReadoutAt, useChartFrame, useChartListMarks } from '../../lib/chartListMarks';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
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
import {
    BOX_BODY,
    BOX_MEDIAN,
    BOX_OUTLIER,
    BOX_WHISKER,
    DISTRIBUTION_CHART,
    DISTRIBUTION_CHART_ERROR,
    DISTRIBUTION_CHART_GRID,
    DISTRIBUTION_CHART_HEAD,
    DISTRIBUTION_CHART_HIT,
    DISTRIBUTION_CHART_LOADING,
    DISTRIBUTION_CHART_LOADING_BAR,
    DISTRIBUTION_CHART_NAME,
    DISTRIBUTION_CHART_NUMBER,
    DISTRIBUTION_CHART_NUMBER_HEAD,
    DISTRIBUTION_CHART_PLOT,
    DISTRIBUTION_CHART_PRINT_HIDDEN,
    DISTRIBUTION_CHART_RETRY,
    DISTRIBUTION_CHART_ROW,
    DISTRIBUTION_CHART_ROW_LABEL,
    DISTRIBUTION_CHART_SVG,
    DISTRIBUTION_CHART_TABLE_HIDDEN,
    DISTRIBUTION_CHART_TABLE_PRINT,
    DISTRIBUTION_CHART_TICK,
} from './distributionClasses';
import type { BoxPlotProps } from './props';

/**
 * A box plot: how the values of each group spread, a box from the first to the third quartile with
 * the median across it, whiskers to the furthest values within 1.5 times the box, and the values
 * past them as hollow circles (core's `boxSummary`, the inclusive quartiles). A group is drawn from
 * its `values` or from the `summary` the caller worked out, in `--series-1` or its own `role`; a
 * column per group, or with `orientation="horizontal"` a row per group; with no `orientation` a box
 * narrower than 480px (a phone) draws rows by itself.
 *
 * The groups are one tab stop with a roving `tabindex`: ArrowLeft and ArrowRight go to the group
 * before or after in the reading direction (ArrowUp and ArrowDown while it draws rows) and clamp at the
 * ends, Home and End go to the first and the last. Escape lets the held group go and is hidden from
 * a dialog or a panel round the chart (core's `carryEscapeGuard`). A polite status line says the
 * group the keyboard reaches; the held group's readout opens beside it with its median, middle half,
 * whiskers and outliers; the focused group takes a ring 6px past its box and whiskers, drawn only
 * once a key has moved the focus. A pointer over another group reads that one and leaves the ring.
 *
 * Behind the drawing a data table holds the same figures; `table="toggle"` adds a Chart and Table
 * choice and `printTable` prints the table under the drawing. `loading`, `error` and a chart with no
 * group to draw have their own looks; `retry`, where it is listened for, adds "Try again". The
 * drawing is laid out at 640px on a server and again at its box's width once mounted. Right to left
 * the axis stands at the inline start and the groups run from there. Nothing moves.
 */
const props = withDefaults(defineProps<BoxPlotProps & /* @vue-ignore */ ElementPassThrough>(), {
    orientation: undefined,
    formatValue: undefined,
    unit: undefined,
    table: 'hidden',
    printTable: false,
    loading: false,
    error: undefined,
    summary: undefined,
    locale: undefined,
    class: undefined,
});

const emit = defineEmits<{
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

const labels = useFamilyLabels(DISTRIBUTION_CHART_LABELS);
const language = useUiLanguage();
const listened = useListened();
const summaryId = `${useId()}-summary`;
const ROLE = /^--[\w-]+$/;

const root = ref<HTMLElement | null>(null);
const group = ref<SVGGElement | null>(null);
const view = ref<'chart' | 'table'>('chart');
const frame = useChartFrame(root);
const locale = computed(() => props.locale ?? language.value);

function valueText(value: number): string {
    if (props.formatValue) return props.formatValue(value);
    const number = minusSign(createNumberFormat(locale.value).format(value));
    return props.unit ? `${number} ${props.unit}` : number;
}

const summaries = computed<(BoxSummary | null)[]>(() =>
    props.groups.map((item) =>
        item.summary ? orderedSummary(item.summary) : boxSummary(item.values ?? []),
    ),
);

const layout = computed(() =>
    boxPlotLayout(summaries.value, {
        width: frame.width.value,
        rtl: frame.rtl.value,
        orientation: props.orientation,
        names: props.groups.map((item) => item.label),
        formatTick: valueText,
    }),
);

const range = (low: number, high: number) =>
    formatLabel(labels.value.boxPlotRange, { low: valueText(low), high: valueText(high) });

const marks = computed(() => {
    const drawn = props.groups.flatMap((item, index) => {
        const summary = summaries.value[index];
        const shape = layout.value.marks[index];
        return summary && shape ? [{ item, summary, shape }] : [];
    });
    return drawn.map(({ item, summary, shape }, index) => {
        const role = item.role !== undefined && ROLE.test(item.role) ? item.role : '--series-1';
        const median = valueText(summary.median);
        const named = formatLabel(labels.value.boxPlotGroup, {
            label: item.label,
            median,
            low: valueText(summary.q1),
            high: valueText(summary.q3),
        });
        const position = formatLabel(labels.value.chartMarkPosition, {
            index: index + 1,
            count: drawn.length,
        });
        return {
            key: item.id,
            label: item.label,
            shape,
            stroke: `var(${role})`,
            wash: `color-mix(in srgb, var(${role}) 10%, var(--card))`,
            name: `${named}, ${position}`,
            median,
            middle: range(summary.q1, summary.q3),
            whiskers: range(summary.low, summary.high),
            outliers:
                summary.outliers.length > 0
                    ? summary.outliers.map(valueText).join(', ')
                    : labels.value.boxPlotNone,
        };
    });
});

const list = useChartListMarks({
    count: () => marks.value.length,
    axis: () => (layout.value.horizontal ? 'block' : 'inline'),
    rtl: () => frame.rtl.value,
    nameOf: (index) => marks.value[index]?.name ?? '',
    canPress: () => false,
    press: () => undefined,
    group,
});

// Rows open the readout under the held row, or over it in the lower half.
const rowsAt = (index: number) => ({
    rtl: frame.rtl.value,
    above: index * 2 >= marks.value.length,
});
const held = computed(() => marks.value[list.active.value] ?? null);
const ringMark = computed(() => marks.value[list.ring.value] ?? null);

const summaryText = computed(() =>
    props.summary !== undefined
        ? props.summary
        : formatLabel(labels.value.boxPlotSummary, { count: marks.value.length }),
);

const quiet = computed(() => props.loading || Boolean(props.error) || marks.value.length === 0);
</script>

<template>
    <div
        ref="root"
        data-slot="box-plot"
        role="group"
        :aria-label="props.label"
        :aria-describedby="quiet ? undefined : summaryId"
        :aria-busy="props.loading ? 'true' : undefined"
        :class="cn(DISTRIBUTION_CHART, props.class)"
    >
        <div
            v-if="props.table === 'toggle' && !quiet"
            data-slot="box-plot-head"
            :class="DISTRIBUTION_CHART_HEAD"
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
        <div v-if="props.loading" data-slot="box-plot-loading" :class="DISTRIBUTION_CHART_LOADING">
            <span role="status" class="sr-only">{{ labels.chartLoading }}</span>
            <Skeleton shape="block" :class="cn(DISTRIBUTION_CHART_LOADING_BAR, 'h-[45%]')" />
            <Skeleton shape="block" :class="cn(DISTRIBUTION_CHART_LOADING_BAR, 'h-[70%]')" />
            <Skeleton shape="block" :class="cn(DISTRIBUTION_CHART_LOADING_BAR, 'h-[55%]')" />
            <Skeleton shape="block" :class="cn(DISTRIBUTION_CHART_LOADING_BAR, 'h-[85%]')" />
        </div>
        <div
            v-else-if="props.error"
            data-slot="box-plot-error"
            role="alert"
            :class="DISTRIBUTION_CHART_ERROR"
        >
            <span>{{ props.error }}</span>
            <button
                v-if="listened('onRetry')"
                type="button"
                :class="DISTRIBUTION_CHART_RETRY"
                @click="emit('retry')"
            >
                {{ labels.statTileRetry }}
            </button>
        </div>
        <template v-else-if="marks.length === 0">
            <slot v-if="showEmptySlot" name="empty" />
            <EmptyState v-else :title="labels.chartEmptyTitle" />
        </template>
        <template v-else>
            <p :id="summaryId" data-slot="box-plot-summary" class="sr-only">{{ summaryText }}</p>
            <span data-slot="box-plot-status" role="status" aria-live="polite" class="sr-only">{{
                list.status.value
            }}</span>
            <div v-if="view === 'chart'" data-slot="box-plot-plot" :class="DISTRIBUTION_CHART_PLOT">
                <svg
                    :viewBox="`0 0 ${layout.width} ${layout.height}`"
                    direction="ltr"
                    :class="DISTRIBUTION_CHART_SVG"
                >
                    <g aria-hidden="true">
                        <template v-for="tick in layout.ticks" :key="tick.value">
                            <line
                                :x1="tick.line.x1"
                                :y1="tick.line.y1"
                                :x2="tick.line.x2"
                                :y2="tick.line.y2"
                                :class="DISTRIBUTION_CHART_GRID"
                            />
                            <text
                                :x="tick.x"
                                :y="tick.y"
                                :text-anchor="tick.anchor"
                                :class="DISTRIBUTION_CHART_TICK"
                            >
                                {{ valueText(tick.value) }}
                            </text>
                        </template>
                    </g>
                    <g
                        ref="group"
                        data-slot="box-plot-groups"
                        @keydown="list.onKeydown"
                        @focusout="list.onFocusOut"
                        @pointerdown="list.onPointerDown"
                        @pointerleave="list.onPointerLeave"
                    >
                        <g v-for="(mark, index) in marks" :key="mark.key">
                            <g aria-hidden="true">
                                <path
                                    :d="mark.shape.whiskers"
                                    :style="{ stroke: mark.stroke }"
                                    :class="BOX_WHISKER"
                                />
                                <rect
                                    data-slot="box-plot-box"
                                    :x="mark.shape.box.x"
                                    :y="mark.shape.box.y"
                                    :width="mark.shape.box.width"
                                    :height="mark.shape.box.height"
                                    rx="2"
                                    :style="{ fill: mark.wash, stroke: mark.stroke }"
                                    :class="BOX_BODY"
                                />
                                <line
                                    data-slot="box-plot-median"
                                    :x1="mark.shape.median.x1"
                                    :y1="mark.shape.median.y1"
                                    :x2="mark.shape.median.x2"
                                    :y2="mark.shape.median.y2"
                                    :class="BOX_MEDIAN"
                                />
                                <circle
                                    v-for="(dot, at) in mark.shape.outliers"
                                    :key="at"
                                    data-slot="box-plot-outlier"
                                    :cx="dot.cx"
                                    :cy="dot.cy"
                                    :r="BOX_PLOT_OUTLIER_RADIUS"
                                    :style="{ stroke: mark.stroke }"
                                    :class="BOX_OUTLIER"
                                />
                                <text
                                    v-for="(line, at) in mark.shape.label.lines"
                                    :key="`name-${at}`"
                                    :x="mark.shape.label.x"
                                    :y="mark.shape.label.y + at * 13"
                                    :text-anchor="mark.shape.label.anchor"
                                    :class="DISTRIBUTION_CHART_NAME"
                                >
                                    {{ line }}
                                </text>
                            </g>
                            <rect
                                :ref="(element) => list.markRef(element, index)"
                                data-slot="box-plot-group"
                                :data-active="index === list.active.value ? '' : undefined"
                                role="img"
                                :aria-label="mark.name"
                                :tabindex="list.tabIndexOf(index)"
                                :x="mark.shape.hit.x"
                                :y="mark.shape.hit.y"
                                :width="mark.shape.hit.width"
                                :height="mark.shape.hit.height"
                                :class="DISTRIBUTION_CHART_HIT"
                                @focus="list.onFocus(index)"
                                @pointerenter="list.onPointerEnter(index)"
                            />
                        </g>
                        <rect
                            v-if="ringMark"
                            data-slot="box-plot-focus"
                            aria-hidden="true"
                            :x="ringMark.shape.ring.x"
                            :y="ringMark.shape.ring.y"
                            :width="ringMark.shape.ring.width"
                            :height="ringMark.shape.ring.height"
                            :rx="ringMark.shape.ring.radius"
                            :class="cn(CHART_MARK_FOCUS, DISTRIBUTION_CHART_PRINT_HIDDEN)"
                        />
                    </g>
                </svg>
                <div
                    v-if="held"
                    data-slot="box-plot-readout"
                    aria-hidden="true"
                    :class="cn(READOUT, DISTRIBUTION_CHART_PRINT_HIDDEN)"
                    :style="
                        chartReadoutAt(
                            held.shape.ring,
                            layout.width,
                            layout.height,
                            layout.horizontal ? rowsAt(list.active.value) : undefined,
                        )
                    "
                >
                    <span :class="READOUT_HEADING">{{ held.label }}</span>
                    <span :class="DISTRIBUTION_CHART_ROW">
                        <span :class="DISTRIBUTION_CHART_ROW_LABEL">{{
                            labels.boxPlotMedian
                        }}</span>
                        <span dir="ltr" :class="READOUT_VALUE">{{ held.median }}</span>
                    </span>
                    <span :class="DISTRIBUTION_CHART_ROW">
                        <span :class="DISTRIBUTION_CHART_ROW_LABEL">{{
                            labels.boxPlotMiddle
                        }}</span>
                        <span dir="ltr" :class="READOUT_VALUE">{{ held.middle }}</span>
                    </span>
                    <span :class="DISTRIBUTION_CHART_ROW">
                        <span :class="DISTRIBUTION_CHART_ROW_LABEL">{{
                            labels.boxPlotWhiskers
                        }}</span>
                        <span dir="ltr" :class="READOUT_VALUE">{{ held.whiskers }}</span>
                    </span>
                    <span :class="DISTRIBUTION_CHART_ROW">
                        <span :class="DISTRIBUTION_CHART_ROW_LABEL">{{
                            labels.boxPlotOutliers
                        }}</span>
                        <span dir="ltr" :class="READOUT_VALUE">{{ held.outliers }}</span>
                    </span>
                </div>
            </div>
            <Table
                :container-class="
                    cn(
                        view === 'chart' && DISTRIBUTION_CHART_TABLE_HIDDEN,
                        view === 'chart' && props.printTable && DISTRIBUTION_CHART_TABLE_PRINT,
                    )
                "
            >
                <TableCaption>{{
                    formatLabel(labels.chartTableCaption, { label: props.label })
                }}</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead>{{ labels.boxPlotGroupHead }}</TableHead>
                        <TableHead :class="DISTRIBUTION_CHART_NUMBER_HEAD">{{
                            labels.boxPlotMedian
                        }}</TableHead>
                        <TableHead :class="DISTRIBUTION_CHART_NUMBER_HEAD">{{
                            labels.boxPlotMiddle
                        }}</TableHead>
                        <TableHead :class="DISTRIBUTION_CHART_NUMBER_HEAD">{{
                            labels.boxPlotWhiskers
                        }}</TableHead>
                        <TableHead :class="DISTRIBUTION_CHART_NUMBER_HEAD">{{
                            labels.boxPlotOutliers
                        }}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="mark in marks" :key="mark.key">
                        <TableCell>{{ mark.label }}</TableCell>
                        <TableCell :class="DISTRIBUTION_CHART_NUMBER">{{ mark.median }}</TableCell>
                        <TableCell :class="DISTRIBUTION_CHART_NUMBER">{{ mark.middle }}</TableCell>
                        <TableCell :class="DISTRIBUTION_CHART_NUMBER">{{
                            mark.whiskers
                        }}</TableCell>
                        <TableCell :class="DISTRIBUTION_CHART_NUMBER">{{
                            mark.outliers
                        }}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </template>
    </div>
</template>
