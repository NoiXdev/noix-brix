<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    PIE_CHART_LABELS,
    PIE_CHART_OTHER_INSET,
    PIE_CHART_RADIUS,
    PIE_CHART_RING_OFFSET,
    PIE_CHART_SIZE,
    carryEscapeGuard,
    chartMarkKey,
    createNumberFormat,
    formatLabel,
    formatShare,
    pieChartLayout,
    pieHoleRadius,
    pieReadoutAnchor,
    pieSliceLift,
    pieSlicePath,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, ref, useId, useSlots, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { CHART_MARK_FOCUS, READOUT, READOUT_HEADING, READOUT_VALUE } from '../../lib/chartReadout';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useListened } from '../../lib/listened';
import { EmptyState, Skeleton } from '../empty-state';
import SegmentedChoice from '../segmented-choice/SegmentedChoice.vue';
import {
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
} from '../table';
import type { PieCentre, PieSlice } from './pieSlice';
import {
    PIE_CENTRE_CAPTION,
    PIE_CENTRE_VALUE,
    PIE_CHART,
    PIE_CHART_BODY,
    PIE_CHART_CENTRE_SLOT,
    PIE_CHART_ERROR,
    PIE_CHART_HEAD,
    PIE_CHART_LEGEND,
    PIE_CHART_LEGEND_ITEM,
    PIE_CHART_LEGEND_SHARE,
    PIE_CHART_LEGEND_VALUE,
    PIE_CHART_LOADING,
    PIE_CHART_LOADING_BAR,
    PIE_CHART_LOADING_BARS,
    PIE_CHART_LOADING_RING,
    PIE_CHART_NUMBER,
    PIE_CHART_NUMBER_HEAD,
    PIE_CHART_OTHER_HOLDS,
    PIE_CHART_PLOT,
    PIE_CHART_PRINT_HIDDEN,
    PIE_CHART_RETRY,
    PIE_CHART_SLICES,
    PIE_CHART_SVG,
    PIE_CHART_SWATCH,
    PIE_CHART_SWATCH_OTHER,
    PIE_CHART_TABLE_HIDDEN,
    PIE_CHART_TABLE_PRINT,
    PIE_HATCH_GROUND,
    PIE_HATCH_STRIPE,
    PIE_OTHER,
    PIE_SLICE,
} from './pieChartClasses';

/**
 * A pie, or a donut with `hole`: the parts of one whole as slices, clockwise from twelve in the
 * caller's order, each in a series colour, with a legend beside it and a data table behind it.
 *
 * At most five parts take a colour of their own; with more than `maxCategories` marks (six by
 * default, "Other" counted), the largest keep their colour and the rest fold into one "Other", always
 * last, drawn hatched inside a 1.5px ring of the secondary ink (core's `pieChartLayout`). A part at
 * 0 or under, or not a finite number, is left out and said in the summary. The shares add up to
 * exactly 100 %.
 *
 * The chart is one tab stop with a roving `tabindex` on its slices: the arrows move between them in
 * order and clamp at the ends (ArrowRight and ArrowDown to the next, ArrowLeft and ArrowUp to the
 * one before), Home and End go to the first and the last, and Enter or Space calls `slice-press`
 * where it is listened for (and is otherwise left to the page). Escape lets the held slice go and is
 * hidden from a dialog or a panel around the chart (core's `carryEscapeGuard`); the next Escape is
 * theirs, and the focused slice keeps its ring, from which the arrows go on. A polite status line
 * says the slice the keyboard reaches; the held slice moves 4px out, and the focused one takes a
 * ring past a 1px gap, drawn over every slice; a pointer that moves over another slice lifts that
 * one and leaves the ring where the focus is; the keys act on the focused slice, never the one the
 * pointer lifted. A donut's hole says the total at rest and the held slice's share and value; a pie
 * draws the readout beside the slice instead, on the slice's side. "Other" says what it holds in its
 * name, on a second line of its legend entry (pie and donut alike, and so on paper), in the readout
 * and in the table. The `centre` slot replaces the hole's words.
 *
 * Behind the drawing a data table holds the same list for a screen reader (the legend is hidden
 * from it); `table="toggle"` adds a Chart and Table choice that draws the table in the chart's place,
 * and `printTable` prints the table under the drawing. On paper the chart keeps its colours and
 * leaves off the readout, the focus ring and the choice. `loading`, `error` and a chart with
 * nothing above 0 draw their own states; `retry`, where it is listened for, adds "Try again" to the
 * error. Right to left the slices run anticlockwise and the legend sits on the inline end, as
 * always. Nothing moves: the lift is not animated.
 */
const props = withDefaults(
    defineProps<
        {
            /** The parts, in the order they are drawn. */
            slices: PieSlice[];
            /** The chart's name, which the group, the table's caption and the summary carry. */
            label: string;
            /** `true` draws a donut, a hole at 62 % of the radius; a number is its own share. */
            hole?: boolean | number;
            /** The most marks drawn, "Other" counted; between 2 and 6, and 6 when not given. */
            maxCategories?: number;
            /** Turns a value into text; the number in `locale` when not given. */
            formatValue?: (value: number) => string;
            /** The word under the total in a donut's hole; "Total" when not given. */
            caption?: string;
            /** `toggle` adds the Chart and Table choice; the table is always behind the drawing. */
            table?: 'hidden' | 'toggle';
            /** Prints the data table under the drawing. */
            printTable?: boolean;
            /** Draws the loading look; the chart is busy. */
            loading?: boolean;
            /** Draws the chart's error in its place, the caller's words. */
            error?: string;
            /** The summary a screen reader hears, in place of the one the chart computes. */
            summary?: string;
            /**
             * The locale numbers and shares are written in; the provided language
             * (`createUiLanguage`) when not given, else the runtime's own.
             */
            locale?: string;
            /** Merged over the root's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        hole: false,
        maxCategories: 6,
        formatValue: undefined,
        caption: undefined,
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
    /** A slice was pressed, by Enter, Space or a click; "Other" hands back what it holds. */
    (e: 'slice-press', slice: PieSlice | null, holds: PieSlice[]): void;
    /** The error's "Try again" was pressed. */
    (e: 'retry'): void;
}>();

defineSlots<{
    /** The hole's words, in place of the total and the held slice. */
    centre?: (props: PieCentre) => unknown;
}>();

const labels = useFamilyLabels(PIE_CHART_LABELS);
const language = useUiLanguage();
const listened = useListened();
const slots = useSlots();
const id = useId();
const hatchId = `${id}-hatch`;
const summaryId = `${id}-summary`;

const ROLE = /^--[\w-]+$/;
const HALF = PIE_CHART_SIZE / 2;

const view = ref<'chart' | 'table'>('chart');
/** The slice the keyboard or the pointer holds, lifted and read out; `-1` for none. */
const active = ref(-1);
/** The slice that holds the focus, which takes the ring; `-1` for none. */
const focused = ref(-1);
/** Escape let the focused slice go: the pointer leaving puts nothing back. */
const released = ref(false);
const slicesEl = ref<SVGGElement | null>(null);
/** The slice that takes the tab stop. */
const rover = ref(0);
const focusInside = ref(false);
const byPointer = ref(false);
const status = ref('');
// Keyed by the slice's place, not collected by `v-for`, whose ref array keeps no order.
const sliceEls: Array<SVGPathElement | null> = [];
function sliceRef(element: unknown, index: number): void {
    sliceEls[index] = (element as SVGPathElement | null) ?? null;
}

const locale = computed(() => props.locale ?? language.value);
const layout = computed(() => pieChartLayout(props.slices, props.maxCategories));
const inner = computed(() => pieHoleRadius(props.hole));

function valueText(value: number): string {
    return props.formatValue
        ? props.formatValue(value)
        : createNumberFormat(locale.value).format(value);
}

const marks = computed(() =>
    layout.value.parts.map((part, index) => {
        const other = part.slice === null;
        const label = part.slice?.label ?? labels.value.chartOther;
        const role =
            part.slice?.role !== undefined && ROLE.test(part.slice.role) ? part.slice.role : null;
        const fill = other ? `url(#${hatchId})` : `var(${role ?? `--series-${(index % 5) + 1}`})`;
        const shape = {
            cx: HALF,
            cy: HALF,
            radius: PIE_CHART_RADIUS,
            inner: inner.value,
            start: part.start,
            end: part.end,
        };
        const value = valueText(part.value);
        const share = formatShare(part.share, locale.value);
        const named = formatLabel(labels.value.pieChartSlice, { label, value, share });
        const position = formatLabel(labels.value.chartMarkPosition, {
            index: index + 1,
            count: layout.value.parts.length,
        });
        // "Other" names what it holds: in its name, so the status line says it too, and on a
        // second line of its legend entry, its readout and its table row.
        const holds = other ? part.holds.map((slice) => slice.label).join(', ') : '';
        const said = other
            ? `. ${formatLabel(labels.value.pieChartOtherIncludes, { labels: holds })}`
            : '';
        return {
            part,
            key: part.slice?.id ?? '\u0000other',
            other,
            label,
            fill,
            value,
            share,
            holds,
            name: `${named}, ${position}${said}`,
            path: pieSlicePath(shape) ?? '',
            ring: pieSlicePath(shape, PIE_CHART_RING_OFFSET),
            inset: other ? pieSlicePath(shape, -PIE_CHART_OTHER_INSET) : null,
            lift: pieSliceLift(part.start, part.end),
            anchor: pieReadoutAnchor(part.start, part.end),
        };
    }),
);

const totalText = computed(() => valueText(layout.value.total));

const summaryText = computed(() => {
    if (props.summary !== undefined) return props.summary;
    const said = [
        formatLabel(labels.value.pieChartSummary, {
            count: layout.value.parts.length,
            total: totalText.value,
        }),
    ];
    const other = layout.value.parts.find((part) => part.slice === null);
    if (other) {
        said.push(
            formatLabel(labels.value.pieChartOtherHolds, {
                labels: other.holds.map((slice) => slice.label).join(', '),
            }),
        );
    }
    if (layout.value.left.length > 0) {
        said.push(
            formatLabel(labels.value.pieChartLeftOut, {
                labels: layout.value.left.map((slice) => slice.label).join(', '),
            }),
        );
    }
    return said.join('. ');
});

const held = computed(() => marks.value[active.value] ?? null);

const centre = computed<PieCentre>(() => ({
    total: totalText.value,
    active: held.value
        ? {
              label: held.value.label,
              value: held.value.value,
              share: held.value.share,
              other: held.value.other,
          }
        : null,
}));

/** The focused slice's ring, drawn after every slice, with the slice's lift when it is held. */
const ringMark = computed(() => {
    if (!focusInside.value || byPointer.value) return null;
    const mark = marks.value[focused.value];
    return mark?.ring ? { d: mark.ring, transform: liftOf(focused.value) } : null;
});

function liftOf(index: number): string | undefined {
    if (index !== active.value) return undefined;
    const { dx, dy } = marks.value[index]!.lift;
    return `translate(${dx} ${dy})`;
}

/**
 * The readout's place: beside the slice's outer edge, on the slice's side. The anchor is a share of
 * the drawing in the reading direction (the slices are mirrored right to left), so an end-side
 * readout starts at it and a start-side one ends at it, and neither covers the pie.
 */
function readoutStyle(): Record<string, string> {
    const anchor = held.value!.anchor;
    const along: Record<string, string> =
        anchor.side === 'end'
            ? { insetInlineStart: `${anchor.x * 100}%` }
            : { insetInlineEnd: `${(1 - anchor.x) * 100}%` };
    return { ...along, top: `${anchor.y * 100}%`, transform: 'translateY(-50%)' };
}

function tabIndexOf(index: number): number {
    const stop = Math.min(rover.value, marks.value.length - 1);
    return index === stop ? 0 : -1;
}

function hold(index: number): void {
    active.value = index;
    rover.value = index;
}

function onFocus(index: number): void {
    focusInside.value = true;
    focused.value = index;
    released.value = false;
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
    released.value = true;
    status.value = '';
}

// While the focused slice is held, an Escape lets it go and is hidden from a dialog or a panel
// around the chart; with nothing held the Escape is theirs.
const guard = carryEscapeGuard(
    () => slicesEl.value,
    () => release(),
);
watch(
    () => focusInside.value && active.value >= 0,
    (holding) => (holding ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => guard.dispose());

function press(index: number): void {
    const mark = marks.value[index];
    if (!mark || !listened('onSlicePress')) return;
    emit('slice-press', mark.part.slice, mark.part.holds);
}

function onKeydown(event: KeyboardEvent): void {
    // The keys act on the focused slice, whatever the pointer has lifted, and on the held one only
    // where nothing holds the focus.
    const from = focused.value >= 0 ? focused.value : active.value;
    const action = chartMarkKey(event, from, marks.value.length);
    if (action === null) return;
    if (action.kind === 'release') {
        if (active.value < 0) return;
        event.preventDefault();
        release();
        return;
    }
    // Enter and Space press nothing where `slice-press` is not listened for: they stay the page's.
    if ((action.kind === 'press' || action.kind === 'held') && !listened('onSlicePress')) return;
    event.preventDefault();
    byPointer.value = false;
    if (action.kind === 'move') {
        released.value = false;
        hold(action.index);
        status.value = marks.value[action.index]!.name;
        void nextTick(() => sliceEls[action.index]?.focus());
    } else if (action.kind === 'press') {
        press(from);
    }
}

function onPointerEnter(index: number): void {
    active.value = index;
}

function onPointerLeave(): void {
    active.value = focusInside.value && !released.value ? focused.value : -1;
}
</script>

<template>
    <div
        data-slot="pie-chart"
        role="group"
        :aria-label="props.label"
        :aria-describedby="
            props.loading || props.error || marks.length === 0 ? undefined : summaryId
        "
        :aria-busy="props.loading ? 'true' : undefined"
        :class="cn(PIE_CHART, props.class)"
    >
        <div
            v-if="props.table === 'toggle' && !props.loading && !props.error && marks.length > 0"
            data-slot="pie-chart-head"
            :class="PIE_CHART_HEAD"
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
        <div v-if="props.loading" data-slot="pie-chart-loading" :class="PIE_CHART_LOADING">
            <span role="status" class="sr-only">{{ labels.chartLoading }}</span>
            <svg
                :viewBox="`0 0 ${PIE_CHART_SIZE} ${PIE_CHART_SIZE}`"
                aria-hidden="true"
                :class="PIE_CHART_LOADING_RING"
            >
                <circle :cx="HALF" :cy="HALF" r="74.5" />
            </svg>
            <span :class="PIE_CHART_LOADING_BARS">
                <Skeleton shape="block" :class="cn(PIE_CHART_LOADING_BAR, 'w-[80%]')" />
                <Skeleton shape="block" :class="cn(PIE_CHART_LOADING_BAR, 'w-[65%]')" />
                <Skeleton shape="block" :class="cn(PIE_CHART_LOADING_BAR, 'w-[50%]')" />
            </span>
        </div>
        <div
            v-else-if="props.error"
            data-slot="pie-chart-error"
            role="alert"
            :class="PIE_CHART_ERROR"
        >
            <span>{{ props.error }}</span>
            <button
                v-if="listened('onRetry')"
                type="button"
                :class="PIE_CHART_RETRY"
                @click="emit('retry')"
            >
                {{ labels.statTileRetry }}
            </button>
        </div>
        <EmptyState v-else-if="marks.length === 0" :title="labels.chartEmptyTitle" />
        <template v-else>
            <p :id="summaryId" data-slot="pie-chart-summary" class="sr-only">{{ summaryText }}</p>
            <span data-slot="pie-chart-status" role="status" aria-live="polite" class="sr-only">{{
                status
            }}</span>
            <div v-if="view === 'chart'" data-slot="pie-chart-body" :class="PIE_CHART_BODY">
                <div data-slot="pie-chart-plot" :class="PIE_CHART_PLOT">
                    <svg
                        :viewBox="`0 0 ${PIE_CHART_SIZE} ${PIE_CHART_SIZE}`"
                        :class="PIE_CHART_SVG"
                    >
                        <defs>
                            <pattern
                                :id="hatchId"
                                width="6"
                                height="6"
                                patternUnits="userSpaceOnUse"
                                patternTransform="rotate(45)"
                            >
                                <rect width="6" height="6" :class="PIE_HATCH_GROUND" />
                                <rect
                                    width="2.4"
                                    height="6"
                                    fill-opacity="0.35"
                                    :class="PIE_HATCH_STRIPE"
                                />
                            </pattern>
                        </defs>
                        <g
                            ref="slicesEl"
                            data-slot="pie-chart-slices"
                            :class="PIE_CHART_SLICES"
                            @keydown="onKeydown"
                            @focusout="onFocusOut"
                            @pointerdown="byPointer = true"
                            @pointerleave="onPointerLeave"
                        >
                            <g
                                v-for="(mark, index) in marks"
                                :key="mark.key"
                                :transform="liftOf(index)"
                            >
                                <path
                                    :ref="(element) => sliceRef(element, index)"
                                    data-slot="pie-chart-slice"
                                    :data-other="mark.other ? '' : undefined"
                                    :data-active="index === active ? '' : undefined"
                                    role="img"
                                    :aria-label="mark.name"
                                    :tabindex="tabIndexOf(index)"
                                    :d="mark.path"
                                    :style="{ fill: mark.fill }"
                                    :class="PIE_SLICE"
                                    @focus="onFocus(index)"
                                    @pointerenter="onPointerEnter(index)"
                                    @click="press(index)"
                                />
                                <path
                                    v-if="mark.inset"
                                    data-slot="pie-chart-other-ring"
                                    aria-hidden="true"
                                    :d="mark.inset"
                                    :class="PIE_OTHER"
                                />
                            </g>
                            <path
                                v-if="ringMark"
                                data-slot="pie-chart-focus"
                                aria-hidden="true"
                                :d="ringMark.d"
                                :transform="ringMark.transform"
                                :class="cn(CHART_MARK_FOCUS, PIE_CHART_PRINT_HIDDEN)"
                            />
                        </g>
                        <g v-if="inner > 0" data-slot="pie-chart-centre" aria-hidden="true">
                            <template v-if="!slots.centre">
                                <text
                                    :x="HALF"
                                    :y="HALF + 3"
                                    text-anchor="middle"
                                    :class="PIE_CENTRE_VALUE"
                                >
                                    {{ held ? held.share : totalText }}
                                </text>
                                <text
                                    :x="HALF"
                                    :y="HALF + 21"
                                    text-anchor="middle"
                                    :class="PIE_CENTRE_CAPTION"
                                >
                                    {{
                                        held
                                            ? `${held.label} · ${held.value}`
                                            : (props.caption ?? labels.pieChartTotal)
                                    }}
                                </text>
                            </template>
                        </g>
                    </svg>
                    <div
                        v-if="inner > 0 && slots.centre"
                        data-slot="pie-chart-centre-slot"
                        aria-hidden="true"
                        :class="PIE_CHART_CENTRE_SLOT"
                    >
                        <slot name="centre" v-bind="centre" />
                    </div>
                    <div
                        v-if="inner === 0 && held"
                        data-slot="pie-chart-readout"
                        aria-hidden="true"
                        :class="cn(READOUT, PIE_CHART_PRINT_HIDDEN)"
                        :style="readoutStyle()"
                    >
                        <span :class="READOUT_HEADING">{{ held.label }}</span>
                        <span :class="READOUT_VALUE">{{ held.value }} · {{ held.share }}</span>
                        <span
                            v-if="held.other"
                            data-slot="pie-chart-other-holds"
                            :class="PIE_CHART_OTHER_HOLDS"
                            >{{ held.holds }}</span
                        >
                    </div>
                </div>
                <ul data-slot="pie-chart-legend" aria-hidden="true" :class="PIE_CHART_LEGEND">
                    <li v-for="mark in marks" :key="mark.key" :class="PIE_CHART_LEGEND_ITEM">
                        <span
                            :class="cn(PIE_CHART_SWATCH, mark.other && PIE_CHART_SWATCH_OTHER)"
                            :style="mark.other ? undefined : { background: mark.fill }"
                        />
                        <span
                            >{{ mark.label
                            }}<span
                                v-if="mark.other"
                                data-slot="pie-chart-other-holds"
                                :class="PIE_CHART_OTHER_HOLDS"
                                >{{ mark.holds }}</span
                            ></span
                        >
                        <span :class="PIE_CHART_LEGEND_VALUE">
                            {{ mark.value }} ·
                            <span :class="PIE_CHART_LEGEND_SHARE">{{ mark.share }}</span>
                        </span>
                    </li>
                </ul>
            </div>
            <Table
                :container-class="
                    cn(
                        view === 'chart' && PIE_CHART_TABLE_HIDDEN,
                        view === 'chart' && props.printTable && PIE_CHART_TABLE_PRINT,
                    )
                "
            >
                <TableCaption>{{
                    formatLabel(labels.chartTableCaption, { label: props.label })
                }}</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead>{{ labels.pieChartPart }}</TableHead>
                        <TableHead :class="PIE_CHART_NUMBER_HEAD">{{
                            labels.pieChartValue
                        }}</TableHead>
                        <TableHead :class="PIE_CHART_NUMBER_HEAD">{{
                            labels.pieChartShare
                        }}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="mark in marks" :key="mark.key">
                        <TableCell
                            >{{ mark.label
                            }}<span
                                v-if="mark.other"
                                data-slot="pie-chart-other-holds"
                                :class="PIE_CHART_OTHER_HOLDS"
                                >{{ mark.holds }}</span
                            ></TableCell
                        >
                        <TableCell :class="PIE_CHART_NUMBER">{{ mark.value }}</TableCell>
                        <TableCell :class="PIE_CHART_NUMBER">{{ mark.share }}</TableCell>
                    </TableRow>
                </TableBody>
                <TableFooter>
                    <TableRow>
                        <TableCell>{{ labels.pieChartTotal }}</TableCell>
                        <TableCell :class="PIE_CHART_NUMBER">{{ totalText }}</TableCell>
                        <TableCell :class="PIE_CHART_NUMBER">{{
                            formatShare(1000, locale)
                        }}</TableCell>
                    </TableRow>
                </TableFooter>
            </Table>
        </template>
    </div>
</template>
