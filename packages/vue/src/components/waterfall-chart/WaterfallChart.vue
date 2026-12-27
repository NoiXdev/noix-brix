<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    WATERFALL_CHART_LABELS,
    createNumberFormat,
    minusSign,
    formatLabel,
    waterfallBars,
    waterfallChartLayout,
    waterfallGlyph,
    waterfallSign,
} from '@noix-dev/brix-core';
import type { WaterfallBar } from '@noix-dev/brix-core';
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
    WATERFALL_CHART,
    WATERFALL_CHART_ERROR,
    WATERFALL_CHART_GRID,
    WATERFALL_CHART_HEAD,
    WATERFALL_CHART_HIT,
    WATERFALL_CHART_LOADING,
    WATERFALL_CHART_LOADING_BAR,
    WATERFALL_CHART_NAME,
    WATERFALL_CHART_NUMBER,
    WATERFALL_CHART_NUMBER_HEAD,
    WATERFALL_CHART_PLOT,
    WATERFALL_CHART_PRINT_HIDDEN,
    WATERFALL_CHART_RETRY,
    WATERFALL_CHART_ROW,
    WATERFALL_CHART_ROW_LABEL,
    WATERFALL_CHART_SVG,
    WATERFALL_CHART_TABLE_HIDDEN,
    WATERFALL_CHART_TABLE_PRINT,
    WATERFALL_CHART_TICK,
    WATERFALL_FALL,
    WATERFALL_LEGEND,
    WATERFALL_LEGEND_ITEM,
    WATERFALL_LINK,
    WATERFALL_RISE,
    WATERFALL_SWATCH,
    WATERFALL_SWATCH_FALL,
    WATERFALL_SWATCH_RISE,
    WATERFALL_SWATCH_TOTAL,
    WATERFALL_TOTAL,
    WATERFALL_VALUE,
    WATERFALL_VALUE_TOTAL,
} from './waterfallClasses';
import type { WaterfallChartProps } from './props';

/**
 * A waterfall: how a total is built up step by step (V-1 A). Each change floats from the running
 * total, a rise in `--success` and a fall in `--destructive`, and a `total` step (a subtotal or the
 * end) draws the running total at that point from zero in `--foreground` (core's `waterfallBars`);
 * a dashed line runs from each bar's level to the next. Hue is not enough, so every change prints
 * its sign and a ▲ or ▼ above its bar, and a legend under the drawing names the three colours.
 * Under 480px the steps are rows, their bars running in the reading direction.
 *
 * The steps are one tab stop with a roving `tabindex`: ArrowLeft and ArrowRight go to the step
 * before or after in the reading direction (ArrowUp and ArrowDown on a phone's rows, the box
 * plot's rows' keys) and clamp at the ends; Home and End go to the first and the last. Escape lets the held step go and is hidden from a dialog or a
 * panel round the chart (core's `carryEscapeGuard`). A polite status line says the step the
 * keyboard reaches; the held step's readout opens beside its bar with its change and the running
 * total; the focused step takes a ring 3px past its bar, drawn only once a key has moved the focus.
 * No step takes a press: Enter and Space stay the page's.
 *
 * Behind the drawing a data table holds the same figures; `table="toggle"` adds a Chart and Table
 * choice and `printTable` prints the table under the drawing. `loading`, `error` and a waterfall
 * with no step have their own looks; `retry`, where it is listened for, adds "Try again". The
 * drawing is laid out at 640px on a server and again at its box's width once mounted. Right to
 * left the axis stands on the right and the steps run from there. Nothing moves.
 */
const props = withDefaults(
    defineProps<WaterfallChartProps & /* @vue-ignore */ ElementPassThrough>(),
    {
        start: 0,
        formatValue: undefined,
        unit: undefined,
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

const labels = useFamilyLabels(WATERFALL_CHART_LABELS);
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

/** A change as the readout and the table write it: its sign, a space, its size ("− EUR 30"). */
function changeText(bar: WaterfallBar): string {
    return `${waterfallSign(bar)} ${valueText(Math.abs(bar.change ?? 0))}`;
}

const bars = computed(() => waterfallBars(props.steps, props.start));

const drawnValues = computed(() =>
    bars.value.map((bar) =>
        bar.kind === 'total'
            ? valueText(bar.total)
            : `${waterfallGlyph(bar)} ${waterfallSign(bar)}${valueText(Math.abs(bar.change ?? 0))}`,
    ),
);

const layout = computed(() =>
    waterfallChartLayout(bars.value, {
        width: frame.width.value,
        rtl: frame.rtl.value,
        start: props.start,
        names: props.steps.map((step) => step.label),
        values: drawnValues.value,
        formatTick: valueText,
    }),
);

const FILL = { rise: WATERFALL_RISE, fall: WATERFALL_FALL, total: WATERFALL_TOTAL } as const;

const marks = computed(() =>
    props.steps.map((step, index) => {
        const bar = bars.value[index]!;
        const total = valueText(bar.total);
        const change = bar.kind === 'total' ? null : changeText(bar);
        const named =
            change === null
                ? formatLabel(labels.value.waterfallTotalName, { label: step.label, total })
                : formatLabel(labels.value.waterfallStepName, { label: step.label, change, total });
        const position = formatLabel(labels.value.chartMarkPosition, {
            index: index + 1,
            count: props.steps.length,
        });
        return {
            key: step.id,
            step,
            bar,
            shape: layout.value.marks[index]!,
            fill: FILL[bar.kind],
            drawn: drawnValues.value[index]!,
            change,
            total,
            name: `${named}, ${position}`,
        };
    }),
);

const list = useChartListMarks({
    count: () => marks.value.length,
    axis: () => (layout.value.narrow ? 'block' : 'inline'),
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

const summaryText = computed(() => {
    if (props.summary !== undefined) return props.summary;
    const last = bars.value.at(-1);
    return formatLabel(labels.value.waterfallSummary, {
        count: marks.value.length,
        total: valueText(last ? last.total : props.start),
    });
});

const quiet = computed(() => props.loading || Boolean(props.error) || marks.value.length === 0);
</script>

<template>
    <div
        ref="root"
        data-slot="waterfall-chart"
        role="group"
        :aria-label="props.label"
        :aria-describedby="quiet ? undefined : summaryId"
        :aria-busy="props.loading ? 'true' : undefined"
        :class="cn(WATERFALL_CHART, props.class)"
    >
        <div
            v-if="props.table === 'toggle' && !quiet"
            data-slot="waterfall-chart-head"
            :class="WATERFALL_CHART_HEAD"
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
            data-slot="waterfall-chart-loading"
            :class="WATERFALL_CHART_LOADING"
        >
            <span role="status" class="sr-only">{{ labels.chartLoading }}</span>
            <Skeleton shape="block" :class="cn(WATERFALL_CHART_LOADING_BAR, 'h-[60%]')" />
            <Skeleton shape="block" :class="cn(WATERFALL_CHART_LOADING_BAR, 'h-[35%]')" />
            <Skeleton shape="block" :class="cn(WATERFALL_CHART_LOADING_BAR, 'h-[20%]')" />
            <Skeleton shape="block" :class="cn(WATERFALL_CHART_LOADING_BAR, 'h-[80%]')" />
        </div>
        <div
            v-else-if="props.error"
            data-slot="waterfall-chart-error"
            role="alert"
            :class="WATERFALL_CHART_ERROR"
        >
            <span>{{ props.error }}</span>
            <button
                v-if="listened('onRetry')"
                type="button"
                :class="WATERFALL_CHART_RETRY"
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
            <p :id="summaryId" data-slot="waterfall-chart-summary" class="sr-only">
                {{ summaryText }}
            </p>
            <span
                data-slot="waterfall-chart-status"
                role="status"
                aria-live="polite"
                class="sr-only"
                >{{ list.status.value }}</span
            >
            <div
                v-if="view === 'chart'"
                data-slot="waterfall-chart-plot"
                :class="WATERFALL_CHART_PLOT"
            >
                <svg
                    :viewBox="`0 0 ${layout.width} ${layout.height}`"
                    direction="ltr"
                    :class="WATERFALL_CHART_SVG"
                >
                    <g aria-hidden="true">
                        <template v-for="tick in layout.ticks" :key="tick.value">
                            <line
                                :x1="tick.line.x1"
                                :y1="tick.line.y1"
                                :x2="tick.line.x2"
                                :y2="tick.line.y2"
                                :class="WATERFALL_CHART_GRID"
                            />
                            <text
                                :x="tick.x"
                                :y="tick.y"
                                :text-anchor="tick.anchor"
                                :class="WATERFALL_CHART_TICK"
                            >
                                {{ valueText(tick.value) }}
                            </text>
                        </template>
                    </g>
                    <g
                        ref="group"
                        data-slot="waterfall-chart-steps"
                        @keydown="list.onKeydown"
                        @focusout="list.onFocusOut"
                        @pointerdown="list.onPointerDown"
                        @pointerleave="list.onPointerLeave"
                    >
                        <g v-for="(mark, index) in marks" :key="mark.key">
                            <g aria-hidden="true">
                                <line
                                    v-if="mark.shape.link"
                                    data-slot="waterfall-chart-link"
                                    :x1="mark.shape.link.x1"
                                    :y1="mark.shape.link.y1"
                                    :x2="mark.shape.link.x2"
                                    :y2="mark.shape.link.y2"
                                    :class="WATERFALL_LINK"
                                />
                                <rect
                                    data-slot="waterfall-chart-bar"
                                    :data-kind="mark.bar.kind"
                                    :x="mark.shape.bar.x"
                                    :y="mark.shape.bar.y"
                                    :width="mark.shape.bar.width"
                                    :height="mark.shape.bar.height"
                                    rx="2"
                                    :class="mark.fill"
                                />
                                <text
                                    data-slot="waterfall-chart-value"
                                    :x="mark.shape.value.x"
                                    :y="mark.shape.value.y"
                                    :text-anchor="mark.shape.value.anchor"
                                    :class="
                                        cn(
                                            WATERFALL_VALUE,
                                            mark.bar.kind === 'total' && WATERFALL_VALUE_TOTAL,
                                        )
                                    "
                                >
                                    {{ mark.drawn }}
                                </text>
                                <text
                                    v-for="(line, at) in mark.shape.name.lines"
                                    :key="`name-${at}`"
                                    :x="mark.shape.name.x"
                                    :y="mark.shape.name.y + at * 13"
                                    :text-anchor="mark.shape.name.anchor"
                                    :class="WATERFALL_CHART_NAME"
                                >
                                    {{ line }}
                                </text>
                            </g>
                            <rect
                                :ref="(element) => list.markRef(element, index)"
                                data-slot="waterfall-chart-step"
                                :data-active="index === list.active.value ? '' : undefined"
                                role="img"
                                :aria-label="mark.name"
                                :tabindex="list.tabIndexOf(index)"
                                :x="mark.shape.hit.x"
                                :y="mark.shape.hit.y"
                                :width="mark.shape.hit.width"
                                :height="mark.shape.hit.height"
                                :class="WATERFALL_CHART_HIT"
                                @focus="list.onFocus(index)"
                                @pointerenter="list.onPointerEnter(index)"
                            />
                        </g>
                        <rect
                            v-if="ringMark"
                            data-slot="waterfall-chart-focus"
                            aria-hidden="true"
                            :x="ringMark.shape.ring.x"
                            :y="ringMark.shape.ring.y"
                            :width="ringMark.shape.ring.width"
                            :height="ringMark.shape.ring.height"
                            :rx="ringMark.shape.ring.radius"
                            :class="cn(CHART_MARK_FOCUS, WATERFALL_CHART_PRINT_HIDDEN)"
                        />
                    </g>
                </svg>
                <div
                    v-if="held"
                    data-slot="waterfall-chart-readout"
                    aria-hidden="true"
                    :class="cn(READOUT, WATERFALL_CHART_PRINT_HIDDEN)"
                    :style="
                        chartReadoutAt(
                            held.shape.ring,
                            layout.width,
                            layout.height,
                            layout.narrow ? rowsAt(list.active.value) : undefined,
                        )
                    "
                >
                    <span :class="READOUT_HEADING">{{ held.step.label }}</span>
                    <span v-if="held.change !== null" :class="WATERFALL_CHART_ROW">
                        <span :class="WATERFALL_CHART_ROW_LABEL">{{ labels.waterfallChange }}</span>
                        <span dir="ltr" :class="READOUT_VALUE">{{ held.change }}</span>
                    </span>
                    <span :class="WATERFALL_CHART_ROW">
                        <span :class="WATERFALL_CHART_ROW_LABEL">{{
                            labels.waterfallRunningTotal
                        }}</span>
                        <span dir="ltr" :class="READOUT_VALUE">{{ held.total }}</span>
                    </span>
                </div>
            </div>
            <ul
                v-if="view === 'chart'"
                data-slot="waterfall-chart-legend"
                aria-hidden="true"
                :class="WATERFALL_LEGEND"
            >
                <li :class="WATERFALL_LEGEND_ITEM">
                    <span :class="cn(WATERFALL_SWATCH, WATERFALL_SWATCH_RISE)" />
                    <span>{{ labels.waterfallRise }}</span>
                </li>
                <li :class="WATERFALL_LEGEND_ITEM">
                    <span :class="cn(WATERFALL_SWATCH, WATERFALL_SWATCH_FALL)" />
                    <span>{{ labels.waterfallFall }}</span>
                </li>
                <li :class="WATERFALL_LEGEND_ITEM">
                    <span :class="cn(WATERFALL_SWATCH, WATERFALL_SWATCH_TOTAL)" />
                    <span>{{ labels.waterfallTotal }}</span>
                </li>
            </ul>
            <Table
                :container-class="
                    cn(
                        view === 'chart' && WATERFALL_CHART_TABLE_HIDDEN,
                        view === 'chart' && props.printTable && WATERFALL_CHART_TABLE_PRINT,
                    )
                "
            >
                <TableCaption>{{
                    formatLabel(labels.chartTableCaption, { label: props.label })
                }}</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead>{{ labels.waterfallStepHead }}</TableHead>
                        <TableHead :class="WATERFALL_CHART_NUMBER_HEAD">{{
                            labels.waterfallChange
                        }}</TableHead>
                        <TableHead :class="WATERFALL_CHART_NUMBER_HEAD">{{
                            labels.waterfallRunningTotal
                        }}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="mark in marks" :key="mark.key">
                        <TableCell>{{ mark.step.label }}</TableCell>
                        <TableCell :class="WATERFALL_CHART_NUMBER">{{
                            mark.change ?? labels.waterfallTotal
                        }}</TableCell>
                        <TableCell :class="WATERFALL_CHART_NUMBER">{{ mark.total }}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </template>
    </div>
</template>
