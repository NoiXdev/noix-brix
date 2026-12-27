<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    FUNNEL_CHART_LABELS,
    createNumberFormat,
    minusSign,
    formatLabel,
    formatShare,
    funnelChartLayout,
    funnelRows,
} from '@noix-dev/brix-core';
import { computed, ref, useId, useSlots } from 'vue';
import { useUiLanguage } from '../../language';
import { READOUT, READOUT_HEADING, READOUT_VALUE } from '../../lib/chartReadout';
import { useChartListMarks } from '../../lib/chartListMarks';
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
    FUNNEL_BAR,
    FUNNEL_CHART,
    FUNNEL_CHART_ERROR,
    FUNNEL_CHART_HEAD,
    FUNNEL_CHART_LOADING,
    FUNNEL_CHART_LOADING_BAR,
    FUNNEL_CHART_NUMBER,
    FUNNEL_CHART_NUMBER_HEAD,
    FUNNEL_CHART_PLOT,
    FUNNEL_CHART_PRINT_HIDDEN,
    FUNNEL_CHART_RETRY,
    FUNNEL_CHART_ROW,
    FUNNEL_CHART_ROW_LABEL,
    FUNNEL_CHART_STEPS,
    FUNNEL_CHART_TABLE_HIDDEN,
    FUNNEL_CHART_TABLE_PRINT,
    FUNNEL_DROP,
    FUNNEL_FIGURES,
    FUNNEL_LINE,
    FUNNEL_NAME,
    FUNNEL_READOUT_ABOVE,
    FUNNEL_READOUT_BELOW,
    FUNNEL_ROW,
    FUNNEL_SHARE,
    FUNNEL_SPACER,
    FUNNEL_TRACK,
    FUNNEL_VALUE,
} from './funnelClasses';
import type { FunnelChartProps, FunnelStep } from './props';

/**
 * A funnel: how many reach each step of a sequence, a row per step in the caller's order (F-1 A).
 * Each row holds the step's name in a column at the inline start, a `--primary` bar centred in the
 * middle as wide as its share of the largest step (the first, in a funnel that narrows), the 10%
 * `--primary` band from the bar before down to it, and its value with its share of the step before
 * at the inline end (core's `funnelRows`). No text is drawn on a bar. A step larger than the one
 * before is drawn as it is and said in the summary. The rows are HTML laid out by CSS, so nothing is
 * measured: under 480px of the chart's own box (a container query, F-3 A) each step's name and
 * value stand above a bar that starts at the inline start and spans the width at the largest step,
 * and at the touch size a wide row is 44px, a rule of `control-size.css` on the row.
 *
 * The steps are one tab stop with a roving `tabindex`: ArrowUp and ArrowDown go to the step before
 * or after and clamp at the ends, Home and End go to the first and the last, and Enter or Space
 * calls `step-press` where it is listened for (and is otherwise left to the page), as a click does;
 * a step is then a `button`, and otherwise an `img`.
 * Escape lets the held step go and is hidden from a dialog or a panel round the chart (core's
 * `carryEscapeGuard`). A polite status line says the step the keyboard reaches; the held step's
 * readout opens under its bar (over it, for a step in the second half) with its value, its share of
 * the step before and of the first; the focused row takes the recipe's outset focus ring.
 *
 * Behind the drawing a data table holds the same figures; `table="toggle"` adds a Chart and Table
 * choice and `printTable` prints the table under the drawing. `loading`, `error` and a funnel with
 * no step have their own looks; `retry`, where it is listened for, adds "Try again". A server and a
 * client draw the same rows. Right to left the names stand on the right and the values on the
 * left, by the rows' logical properties. Nothing moves.
 */
const props = withDefaults(defineProps<FunnelChartProps & /* @vue-ignore */ ElementPassThrough>(), {
    valueLabel: undefined,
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
    /** A step was pressed, by Enter, Space or a click. */
    (e: 'step-press', step: FunnelStep): void;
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

const labels = useFamilyLabels(FUNNEL_CHART_LABELS);
const language = useUiLanguage();
const listened = useListened();
const summaryId = `${useId()}-summary`;

const root = ref<HTMLElement | null>(null);
const group = ref<HTMLElement | null>(null);
const view = ref<'chart' | 'table'>('chart');
const locale = computed(() => props.locale ?? language.value);

function valueText(value: number): string {
    if (props.formatValue) return props.formatValue(value);
    const number = minusSign(createNumberFormat(locale.value).format(value));
    return props.unit ? `${number} ${props.unit}` : number;
}
// The row prints a whole percent (the page's 92%), rounded once by core; the readout and the table
// keep the tenth.
const whole = (share: number) => formatShare(share, locale.value);

const rows = computed(() => funnelRows(props.steps));

const texts = computed(() =>
    rows.value.map((row) => ({
        value: valueText(row.value),
        rowShare:
            row.ofPreviousWhole === null
                ? null
                : formatLabel(labels.value.funnelRowShare, { share: whole(row.ofPreviousWhole) }),
    })),
);

const layout = computed(() => funnelChartLayout(rows.value));

const marks = computed(() =>
    props.steps.map((step, index) => {
        const row = rows.value[index]!;
        const { value, rowShare } = texts.value[index]!;
        const named = formatLabel(labels.value.funnelStepName, { label: step.label, value });
        const position = formatLabel(labels.value.chartMarkPosition, {
            index: index + 1,
            count: props.steps.length,
        });
        return {
            key: step.id,
            step,
            shape: layout.value[index]!,
            // The row's geometry, percents of its track that the class strings read.
            style: {
                '--funnel-start': `${layout.value[index]!.start}%`,
                '--funnel-width': `${layout.value[index]!.width}%`,
                ...(layout.value[index]!.drop
                    ? { '--funnel-drop': layout.value[index]!.drop }
                    : {}),
            },
            value,
            rowShare,
            // A phone prints the value and the share on one line, above the bar.
            line: row.ofPreviousWhole === null ? value : `${value} · ${whole(row.ofPreviousWhole)}`,
            ofPrevious: row.ofPrevious === null ? '—' : formatShare(row.ofPrevious, locale.value),
            ofFirst: row.ofFirst === null ? '—' : formatShare(row.ofFirst, locale.value),
            name: [named, rowShare, position].filter(Boolean).join(', '),
        };
    }),
);

function press(index: number): void {
    const mark = marks.value[index];
    if (mark && listened('onStepPress')) emit('step-press', mark.step);
}

const list = useChartListMarks({
    count: () => marks.value.length,
    axis: () => 'block',
    rtl: () => false,
    nameOf: (index) => marks.value[index]?.name ?? '',
    canPress: () => listened('onStepPress'),
    press,
    group,
});

const held = computed(() => marks.value[list.active.value] ?? null);
const valueHead = computed(() => props.valueLabel ?? labels.value.funnelValue);

const summaryText = computed(() => {
    if (props.summary !== undefined) return props.summary;
    const count = formatLabel(labels.value.funnelSummary, { count: marks.value.length });
    return rows.value.some((row) => row.larger) ? `${count} ${labels.value.funnelLarger}` : count;
});

const quiet = computed(() => props.loading || Boolean(props.error) || marks.value.length === 0);
</script>

<template>
    <div
        ref="root"
        data-slot="funnel-chart"
        role="group"
        :aria-label="props.label"
        :aria-describedby="quiet ? undefined : summaryId"
        :aria-busy="props.loading ? 'true' : undefined"
        :class="cn(FUNNEL_CHART, props.class)"
    >
        <div
            v-if="props.table === 'toggle' && !quiet"
            data-slot="funnel-chart-head"
            :class="FUNNEL_CHART_HEAD"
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
        <div v-if="props.loading" data-slot="funnel-chart-loading" :class="FUNNEL_CHART_LOADING">
            <span role="status" class="sr-only">{{ labels.chartLoading }}</span>
            <Skeleton shape="block" :class="cn(FUNNEL_CHART_LOADING_BAR, 'w-[90%]')" />
            <Skeleton shape="block" :class="cn(FUNNEL_CHART_LOADING_BAR, 'w-[70%]')" />
            <Skeleton shape="block" :class="cn(FUNNEL_CHART_LOADING_BAR, 'w-[55%]')" />
            <Skeleton shape="block" :class="cn(FUNNEL_CHART_LOADING_BAR, 'w-[45%]')" />
        </div>
        <div
            v-else-if="props.error"
            data-slot="funnel-chart-error"
            role="alert"
            :class="FUNNEL_CHART_ERROR"
        >
            <span>{{ props.error }}</span>
            <button
                v-if="listened('onRetry')"
                type="button"
                :class="FUNNEL_CHART_RETRY"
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
            <p :id="summaryId" data-slot="funnel-chart-summary" class="sr-only">
                {{ summaryText }}
            </p>
            <span
                data-slot="funnel-chart-status"
                role="status"
                aria-live="polite"
                class="sr-only"
                >{{ list.status.value }}</span
            >
            <div v-if="view === 'chart'" data-slot="funnel-chart-plot" :class="FUNNEL_CHART_PLOT">
                <div
                    ref="group"
                    data-slot="funnel-chart-steps"
                    :class="FUNNEL_CHART_STEPS"
                    @keydown="list.onKeydown"
                    @focusout="list.onFocusOut"
                    @pointerdown="list.onPointerDown"
                    @pointerleave="list.onPointerLeave"
                >
                    <div
                        v-for="(mark, index) in marks"
                        :key="mark.key"
                        :ref="(element) => list.markRef(element, index)"
                        data-slot="funnel-chart-step"
                        :data-active="index === list.active.value ? '' : undefined"
                        :role="listened('onStepPress') ? 'button' : 'img'"
                        :aria-label="mark.name"
                        :tabindex="list.tabIndexOf(index)"
                        :class="FUNNEL_ROW"
                        :style="mark.style"
                        @focus="list.onFocus(index)"
                        @pointerenter="list.onPointerEnter(index)"
                        @click="list.onClick(index)"
                    >
                        <span data-slot="funnel-chart-name" aria-hidden="true" :class="FUNNEL_NAME">
                            {{ mark.step.label }}
                        </span>
                        <span aria-hidden="true" :class="FUNNEL_TRACK">
                            <span
                                v-if="mark.shape.drop"
                                data-slot="funnel-chart-drop"
                                :class="FUNNEL_DROP"
                            />
                            <span v-else :class="FUNNEL_SPACER" />
                            <span data-slot="funnel-chart-bar" :class="FUNNEL_BAR" />
                            <span
                                v-if="held === mark"
                                data-slot="funnel-chart-readout"
                                :class="
                                    cn(
                                        READOUT,
                                        index * 2 >= marks.length
                                            ? FUNNEL_READOUT_ABOVE
                                            : FUNNEL_READOUT_BELOW,
                                        FUNNEL_CHART_PRINT_HIDDEN,
                                    )
                                "
                            >
                                <span :class="READOUT_HEADING">{{ mark.step.label }}</span>
                                <span :class="FUNNEL_CHART_ROW">
                                    <span :class="FUNNEL_CHART_ROW_LABEL">{{ valueHead }}</span>
                                    <span dir="ltr" :class="READOUT_VALUE">{{ mark.value }}</span>
                                </span>
                                <span :class="FUNNEL_CHART_ROW">
                                    <span :class="FUNNEL_CHART_ROW_LABEL">{{
                                        labels.funnelOfPrevious
                                    }}</span>
                                    <span dir="ltr" :class="READOUT_VALUE">{{
                                        mark.ofPrevious
                                    }}</span>
                                </span>
                                <span :class="FUNNEL_CHART_ROW">
                                    <span :class="FUNNEL_CHART_ROW_LABEL">{{
                                        labels.funnelOfFirst
                                    }}</span>
                                    <span dir="ltr" :class="READOUT_VALUE">{{ mark.ofFirst }}</span>
                                </span>
                            </span>
                        </span>
                        <span aria-hidden="true" :class="FUNNEL_FIGURES">
                            <span data-slot="funnel-chart-value" dir="ltr" :class="FUNNEL_VALUE">{{
                                mark.value
                            }}</span>
                            <span
                                v-if="mark.rowShare"
                                data-slot="funnel-chart-share"
                                :class="FUNNEL_SHARE"
                                >{{ mark.rowShare }}</span
                            >
                        </span>
                        <span
                            data-slot="funnel-chart-line"
                            aria-hidden="true"
                            :class="FUNNEL_LINE"
                            >{{ mark.line }}</span
                        >
                    </div>
                </div>
            </div>
            <Table
                :container-class="
                    cn(
                        view === 'chart' && FUNNEL_CHART_TABLE_HIDDEN,
                        view === 'chart' && props.printTable && FUNNEL_CHART_TABLE_PRINT,
                    )
                "
            >
                <TableCaption>{{
                    formatLabel(labels.chartTableCaption, { label: props.label })
                }}</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead>{{ labels.funnelStepHead }}</TableHead>
                        <TableHead :class="FUNNEL_CHART_NUMBER_HEAD">{{ valueHead }}</TableHead>
                        <TableHead :class="FUNNEL_CHART_NUMBER_HEAD">{{
                            labels.funnelOfPrevious
                        }}</TableHead>
                        <TableHead :class="FUNNEL_CHART_NUMBER_HEAD">{{
                            labels.funnelOfFirst
                        }}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="mark in marks" :key="mark.key">
                        <TableCell>{{ mark.step.label }}</TableCell>
                        <TableCell :class="FUNNEL_CHART_NUMBER">{{ mark.value }}</TableCell>
                        <TableCell :class="FUNNEL_CHART_NUMBER">{{ mark.ofPrevious }}</TableCell>
                        <TableCell :class="FUNNEL_CHART_NUMBER">{{ mark.ofFirst }}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </template>
    </div>
</template>
