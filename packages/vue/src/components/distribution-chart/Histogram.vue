<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    DISTRIBUTION_CHART_LABELS,
    createNumberFormat,
    minusSign,
    formatLabel,
    formatShare,
    histogramBins,
    histogramLayout,
} from '@noix-dev/brix-core';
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
    HISTOGRAM_BAND,
    HISTOGRAM_BAR,
} from './distributionClasses';
import type { HistogramProps } from './props';

/**
 * A histogram: how many values fall in each bin, a `--primary` bar per bin, 1px apart, from the
 * count axis up its inline start. The bins are of a round width by default (core's `histogramBins`,
 * Freedman and Diaconis's rule rounded to 1, 2, 2.5 or 5 times a power of ten), or `bins` of equal
 * width for a count, or between the edges a list gives. Each bin's share of the values counted adds
 * up to exactly 100 %.
 *
 * The bins are one tab stop with a roving `tabindex`: ArrowLeft and ArrowRight go to the bin before
 * or after in the reading direction and clamp at the ends, Home and End go to the first and the
 * last. Escape lets the held bin go and is hidden from a dialog or a panel round the chart (core's
 * `carryEscapeGuard`). A polite status line says the bin the keyboard reaches; the held bin takes a
 * band of `--muted` behind it the plot's full height and its readout opens beside it with its range,
 * count and share; the focused bin takes a ring 2px past its bar, drawn only once a key has moved
 * the focus. A pointer over another bin reads that one and leaves the ring.
 *
 * Behind the drawing a data table holds the same bins; `table="toggle"` adds a Chart and Table
 * choice and `printTable` prints the table under the drawing. `loading`, `error` and a chart with no
 * value have their own looks; `retry`, where it is listened for, adds "Try again". The drawing is
 * laid out at 640px on a server and again at its box's width once mounted. Right to left the bins
 * run from the inline start, the axis beside them. Nothing moves.
 */
const props = withDefaults(defineProps<HistogramProps & /* @vue-ignore */ ElementPassThrough>(), {
    bins: undefined,
    formatBin: undefined,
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

function edgeText(value: number): string {
    return props.formatBin ? props.formatBin(value) : valueText(value);
}

function countText(value: number): string {
    return createNumberFormat(locale.value).format(value);
}

const bins = computed(() => histogramBins(props.values, props.bins));
const layout = computed(() =>
    histogramLayout(bins.value, {
        width: frame.width.value,
        rtl: frame.rtl.value,
        formatTick: countText,
        formatEdge: edgeText,
    }),
);

const marks = computed(() =>
    bins.value.map((bin, index) => {
        const range = formatLabel(labels.value.histogramBin, {
            from: edgeText(bin.from),
            to: edgeText(bin.to),
        });
        const count = countText(bin.count);
        const share = formatShare(bin.share, locale.value);
        const named = formatLabel(labels.value.histogramBinName, { range, count, share });
        const position = formatLabel(labels.value.chartMarkPosition, {
            index: index + 1,
            count: bins.value.length,
        });
        return {
            key: `${bin.from}`,
            range,
            count,
            share,
            shape: layout.value.marks[index]!,
            name: `${named}, ${position}`,
        };
    }),
);

const list = useChartListMarks({
    count: () => marks.value.length,
    axis: () => 'inline',
    rtl: () => frame.rtl.value,
    nameOf: (index) => marks.value[index]?.name ?? '',
    canPress: () => false,
    press: () => undefined,
    group,
});

const held = computed(() => marks.value[list.active.value] ?? null);
const ringMark = computed(() => marks.value[list.ring.value] ?? null);

const summaryText = computed(() =>
    props.summary !== undefined
        ? props.summary
        : formatLabel(labels.value.histogramSummary, {
              count: countText(bins.value.reduce((sum, bin) => sum + bin.count, 0)),
              bins: bins.value.length,
          }),
);

const quiet = computed(() => props.loading || Boolean(props.error) || marks.value.length === 0);
</script>

<template>
    <div
        ref="root"
        data-slot="histogram"
        role="group"
        :aria-label="props.label"
        :aria-describedby="quiet ? undefined : summaryId"
        :aria-busy="props.loading ? 'true' : undefined"
        :class="cn(DISTRIBUTION_CHART, props.class)"
    >
        <div
            v-if="props.table === 'toggle' && !quiet"
            data-slot="histogram-head"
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
        <div v-if="props.loading" data-slot="histogram-loading" :class="DISTRIBUTION_CHART_LOADING">
            <span role="status" class="sr-only">{{ labels.chartLoading }}</span>
            <Skeleton shape="block" :class="cn(DISTRIBUTION_CHART_LOADING_BAR, 'h-[45%]')" />
            <Skeleton shape="block" :class="cn(DISTRIBUTION_CHART_LOADING_BAR, 'h-[70%]')" />
            <Skeleton shape="block" :class="cn(DISTRIBUTION_CHART_LOADING_BAR, 'h-[55%]')" />
            <Skeleton shape="block" :class="cn(DISTRIBUTION_CHART_LOADING_BAR, 'h-[85%]')" />
        </div>
        <div
            v-else-if="props.error"
            data-slot="histogram-error"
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
            <p :id="summaryId" data-slot="histogram-summary" class="sr-only">{{ summaryText }}</p>
            <span data-slot="histogram-status" role="status" aria-live="polite" class="sr-only">{{
                list.status.value
            }}</span>
            <div
                v-if="view === 'chart'"
                data-slot="histogram-plot"
                :class="DISTRIBUTION_CHART_PLOT"
            >
                <svg
                    :viewBox="`0 0 ${layout.width} ${layout.height}`"
                    direction="ltr"
                    :class="DISTRIBUTION_CHART_SVG"
                >
                    <rect
                        v-if="held"
                        data-slot="histogram-band"
                        aria-hidden="true"
                        :x="held.shape.hit.x"
                        :y="held.shape.hit.y"
                        :width="held.shape.hit.width"
                        :height="held.shape.hit.height"
                        :class="cn(HISTOGRAM_BAND, DISTRIBUTION_CHART_PRINT_HIDDEN)"
                    />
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
                                {{ countText(tick.value) }}
                            </text>
                        </template>
                        <text
                            v-for="edge in layout.edges"
                            :key="`edge-${edge.value}`"
                            :x="edge.x"
                            :y="edge.y"
                            :text-anchor="edge.anchor"
                            :class="DISTRIBUTION_CHART_NAME"
                        >
                            {{ edgeText(edge.value) }}
                        </text>
                    </g>
                    <g
                        ref="group"
                        data-slot="histogram-bins"
                        @keydown="list.onKeydown"
                        @focusout="list.onFocusOut"
                        @pointerdown="list.onPointerDown"
                        @pointerleave="list.onPointerLeave"
                    >
                        <g v-for="(mark, index) in marks" :key="mark.key">
                            <rect
                                data-slot="histogram-bar"
                                aria-hidden="true"
                                :x="mark.shape.bar.x"
                                :y="mark.shape.bar.y"
                                :width="mark.shape.bar.width"
                                :height="mark.shape.bar.height"
                                :class="HISTOGRAM_BAR"
                            />
                            <rect
                                :ref="(element) => list.markRef(element, index)"
                                data-slot="histogram-bin"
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
                            data-slot="histogram-focus"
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
                    data-slot="histogram-readout"
                    aria-hidden="true"
                    :class="cn(READOUT, DISTRIBUTION_CHART_PRINT_HIDDEN)"
                    :style="chartReadoutAt(held.shape.hit, layout.width, layout.height)"
                >
                    <span dir="ltr" :class="READOUT_HEADING">{{ held.range }}</span>
                    <span :class="DISTRIBUTION_CHART_ROW">
                        <span :class="DISTRIBUTION_CHART_ROW_LABEL">{{
                            labels.histogramCount
                        }}</span>
                        <span dir="ltr" :class="READOUT_VALUE">{{ held.count }}</span>
                    </span>
                    <span :class="DISTRIBUTION_CHART_ROW">
                        <span :class="DISTRIBUTION_CHART_ROW_LABEL">{{
                            labels.histogramShare
                        }}</span>
                        <span dir="ltr" :class="READOUT_VALUE">{{ held.share }}</span>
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
                        <TableHead>{{ labels.histogramBinHead }}</TableHead>
                        <TableHead :class="DISTRIBUTION_CHART_NUMBER_HEAD">{{
                            labels.histogramCount
                        }}</TableHead>
                        <TableHead :class="DISTRIBUTION_CHART_NUMBER_HEAD">{{
                            labels.histogramShare
                        }}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="mark in marks" :key="mark.key">
                        <TableCell>{{ mark.range }}</TableCell>
                        <TableCell :class="DISTRIBUTION_CHART_NUMBER">{{ mark.count }}</TableCell>
                        <TableCell :class="DISTRIBUTION_CHART_NUMBER">{{ mark.share }}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </template>
    </div>
</template>
