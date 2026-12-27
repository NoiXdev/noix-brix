<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    SANKEY_CHART_HEIGHT,
    SANKEY_CHART_LABELS,
    SANKEY_CHART_WIDTH,
    SANKEY_NODE_WIDTH,
    SANKEY_RING_OFFSET,
    carryEscapeGuard,
    createNumberFormat,
    formatLabel,
    sankeyKeyAction,
    sankeyLayout,
    sankeyNamed,
    onNextKeydown,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, useSlots, watch } from 'vue';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import {
    CHART_MARK_FOCUS,
    READOUT,
    READOUT_HEADING,
    READOUT_ROW,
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
import type { SankeyChartProps } from './props';
import {
    SANKEY_CHART,
    SANKEY_CHART_ERROR,
    SANKEY_CHART_HEAD,
    SANKEY_CHART_LOADING,
    SANKEY_CHART_MARKS,
    SANKEY_CHART_NUMBER,
    SANKEY_CHART_NUMBER_HEAD,
    SANKEY_CHART_PLOT,
    SANKEY_CHART_PRINT_HIDDEN,
    SANKEY_CHART_RETRY,
    SANKEY_CHART_SVG,
    SANKEY_CHART_TABLE_HIDDEN,
    SANKEY_CHART_TABLE_PRINT,
    SANKEY_HATCH_GROUND,
    SANKEY_HIT,
    SANKEY_HATCH_STRIPE,
    SANKEY_LABEL,
    SANKEY_LABEL_END,
    SANKEY_LINK,
    SANKEY_LINK_LIT,
    SANKEY_NAME,
    SANKEY_NODE,
    SANKEY_OTHER,
    SANKEY_VALUE,
} from './sankeyChartClasses';
import type { SankeyNode } from './sankeyTypes';

/**
 * A sankey: where a flow goes, as nodes in columns joined by bands as wide as their flow, with each
 * node's name and value beside its bar and a data table of the links behind it.
 *
 * Core's `sankeyLayout` puts a node in the column of its longest path from a source and makes it
 * as tall as the larger of its flows in and out; it orders each column by barycentres where that
 * crosses fewer links, and keeps the caller's order otherwise. A link that would close a loop is
 * left out and said in the summary; a link whose value is 0 or under, or not a number, or that
 * names a node not given, is left out, and so is a node no drawn link touches. A bar takes its
 * group's colour: at most five groups keep a series colour and the rest are one hatched "Other"
 * inside a 1.5px ring of the secondary ink (`maxCategories`), whose nodes are named "Other:" with
 * their label; nodes that name no group share the first series colour. A link rests as a 20% wash
 * of the secondary ink over the card; the links of the node held light in a 30% wash of
 * `--sequential`, the sequential scale's first step (a theme's `--primary`, unless it binds that).
 * A crowded column narrows its gaps, and makes the drawing taller where even that cannot hold it,
 * and draws only the names that do not collide, the largest first. Under each bar a transparent
 * hit area takes the pointer, 24px each way where it has room, and a press on it focuses the bar.
 *
 * The chart is one tab stop with a roving `tabindex` on its nodes, clamping on both axes: ArrowUp
 * and ArrowDown move within a column, ArrowLeft and ArrowRight in the reading direction move to the
 * nearest node of the column before or after, Home and End go to the column's first and last node,
 * and Enter or Space calls `node-press` where it is listened for (and is otherwise left to the
 * page). Escape lets the held node go and is hidden from a dialog or a panel around the chart
 * (core's `carryEscapeGuard`); the next Escape is theirs. A polite status line says the node the
 * keyboard reaches with its flows in and out, each link by name; the held node's readout opens
 * beside it, and the focused node takes a ring past a 1px gap, drawn over everything. A pointer
 * over a node holds it and leaves the ring where the focus is; the keys act on the focused node.
 *
 * The chart is laid out at 640 wide on a server and at its measured width once mounted, so a name
 * is never scaled. Narrower than 480 it drops the values beside the bars into the readout, and
 * narrower than 360 the table is the chart. Behind the drawing a data table of the links holds the
 * same flows for a screen reader; `table="toggle"` adds a Chart and Table choice that draws the
 * table in the chart's place, and `printTable` prints the table under the drawing. On paper the
 * chart keeps its colours and leaves off the readout, the focus ring and the choice. `loading`,
 * `error` and a chart with no link to draw draw their own states; `retry`, where it is listened for,
 * adds "Try again" to the error. Right to left the columns run from the right. Nothing moves. The
 * chart belongs on a card, whose colour its links and its hatch are mixed with.
 */
const props = withDefaults(defineProps<SankeyChartProps & /* @vue-ignore */ ElementPassThrough>(), {
    groups: () => [],
    height: SANKEY_CHART_HEIGHT,
    maxCategories: 6,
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
    /** A node was pressed, by Enter, Space or a click. */
    (e: 'node-press', node: SankeyNode): void;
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

const labels = useFamilyLabels(SANKEY_CHART_LABELS);
const language = useUiLanguage();
const listened = useListened();
const id = useId();
const hatchId = `${id}-hatch`;
const summaryId = `${id}-summary`;

const ROLE = /^--[\w-]+$/;
/** Under this width the values beside the bars move into the readout. */
const NARROW = 480;
/** Under this width the table is the chart. */
const TABLE_ONLY = 360;
/** The room between a bar and its name. */
const NAME_GAP = 6;
/** How tall a name stands, with its value under it and without: the room it keeps from the next. */
const NAME_SPACE = 31;
const NAME_SPACE_NARROW = 17;

const root = ref<HTMLElement | null>(null);
const width = ref(SANKEY_CHART_WIDTH);
const view = ref<'chart' | 'table'>('chart');
/** The node the keyboard or the pointer holds, read out and its links lit; `-1` for none. */
const active = ref(-1);
/** The node that holds the focus, which takes the ring; `-1` for none. */
const focused = ref(-1);
/** Escape let the focused node go: the pointer leaving puts nothing back. */
const released = ref(false);
const marksEl = ref<SVGGElement | null>(null);
const rover = ref(-1);
const focusInside = ref(false);
const byPointer = ref(false);
let disarmKey = (): void => {};
/** A pointer going down hides the ring until the next key, a Tab back in included. */
function onPointerDown(): void {
    byPointer.value = true;
    disarmKey();
    disarmKey = onNextKeydown(() => {
        byPointer.value = false;
    });
}
const status = ref('');
const nodeEls: Array<SVGRectElement | null> = [];
function nodeRef(element: unknown, index: number): void {
    nodeEls[index] = (element as SVGRectElement | null) ?? null;
}

let observer: ResizeObserver | null = null;
onMounted(() => {
    const element = root.value;
    if (!element) return;
    const measure = (): void => {
        const measured = Math.round(element.getBoundingClientRect().width);
        if (measured > 0) width.value = measured;
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(measure);
        observer.observe(element);
    }
});
onBeforeUnmount(() => observer?.disconnect());

const locale = computed(() => props.locale ?? language.value);
const layout = computed(() =>
    sankeyLayout(props.nodes, props.links, {
        width: Math.max(width.value, SANKEY_NODE_WIDTH * 4),
        height: props.height,
        groups: props.groups,
        maxCategories: props.maxCategories,
    }),
);
const narrow = computed(() => width.value < NARROW);
const tableOnly = computed(() => width.value < TABLE_ONLY);

function valueText(value: number): string {
    return props.formatValue
        ? props.formatValue(value)
        : createNumberFormat(locale.value).format(value);
}

/** A node's name with the sides that carry flow: a source names no flow in, a sink none out. */
function nodeName(label: string, flowIn: number, flowOut: number): string {
    const template =
        flowIn > 0 && flowOut > 0
            ? labels.value.sankeyNode
            : flowIn > 0
              ? labels.value.sankeyNodeIn
              : flowOut > 0
                ? labels.value.sankeyNodeOut
                : null;
    if (template === null) return label;
    return formatLabel(template, { label, in: valueText(flowIn), out: valueText(flowOut) });
}

const marks = computed(() => {
    const { nodes, links, columns, width: wide, height: tall } = layout.value;
    const last = columns.length - 1;
    // A node folded into "Other" says so wherever it is named.
    const nameOf = (laid: (typeof nodes)[number]): string =>
        laid.colour === 'other'
            ? formatLabel(labels.value.sankeyOtherNode, {
                  label: laid.node.label,
                  other: labels.value.chartOther,
              })
            : laid.node.label;
    const named = sankeyNamed(layout.value, narrow.value ? NAME_SPACE_NARROW : NAME_SPACE);
    return nodes.map((laid, index) => {
        const group = props.groups.find((entry) => entry.id === laid.colourKey);
        const role = group?.role !== undefined && ROLE.test(group.role) ? group.role : null;
        const other = laid.colour === 'other';
        const fill = other
            ? `url(#${hatchId})`
            : `var(${role ?? `--series-${(laid.colour as { series: number }).series}`})`;
        const label = nameOf(laid);
        const flows = (side: 'in' | 'out'): string => {
            const list = side === 'in' ? laid.incoming : laid.outgoing;
            return list
                .map((at) => {
                    const link = links[at]!;
                    const far = nodes[side === 'in' ? link.source : link.target]!;
                    return formatLabel(labels.value.sankeyFlowLink, {
                        label: nameOf(far),
                        value: valueText(link.value),
                    });
                })
                .join(', ');
        };
        const said: string[] = [];
        if (laid.in > 0) {
            said.push(
                formatLabel(labels.value.sankeyFlowIn, {
                    value: valueText(laid.in),
                    links: flows('in'),
                }),
            );
        }
        if (laid.out > 0) {
            said.push(
                formatLabel(labels.value.sankeyFlowOut, {
                    value: valueText(laid.out),
                    links: flows('out'),
                }),
            );
        }
        const rows = [
            ...laid.incoming.map((at) => ({
                key: `in-${at}`,
                name: formatLabel(labels.value.sankeyFrom, {
                    label: nameOf(nodes[links[at]!.source]!),
                }),
                value: valueText(links[at]!.value),
            })),
            ...laid.outgoing.map((at) => ({
                key: `out-${at}`,
                name: formatLabel(labels.value.sankeyTo, {
                    label: nameOf(nodes[links[at]!.target]!),
                }),
                value: valueText(links[at]!.value),
            })),
        ];
        const start = laid.column === last && last > 0;
        const middle = ((laid.y + laid.height / 2) / tall) * 100;
        const along = start
            ? { insetInlineEnd: `${((wide - laid.x + NAME_GAP) / wide) * 100}%` }
            : { insetInlineStart: `${((laid.x + SANKEY_NODE_WIDTH + NAME_GAP) / wide) * 100}%` };
        return {
            laid,
            key: laid.node.id,
            label,
            other,
            fill,
            value: valueText(laid.value),
            name: nodeName(label, laid.in, laid.out),
            status: formatLabel(labels.value.sankeyStatus, { label, flows: said.join('; ') }),
            rows,
            start,
            named: named[index]!,
            place: { ...along, top: `${middle}%` },
        };
    });
});

/** The links, those of the held node last, so their lit wash is drawn over the rest. */
const bands = computed(() => {
    const lit = (link: { source: number; target: number }): boolean =>
        active.value >= 0 && (link.source === active.value || link.target === active.value);
    const all = layout.value.links.map((link, index) => ({
        key: index,
        path: link.path,
        lit: lit(link),
    }));
    return [...all.filter((band) => !band.lit), ...all.filter((band) => band.lit)];
});

const summaryText = computed(() => {
    if (props.summary !== undefined) return props.summary;
    const said = [
        formatLabel(labels.value.sankeySummary, {
            nodes: layout.value.nodes.length,
            links: layout.value.links.length,
        }),
    ];
    if (layout.value.loops.length > 0) said.push(labels.value.sankeyLoop);
    return said.join('. ');
});

const held = computed(() => marks.value[active.value] ?? null);

/** The focused node's ring, drawn after every mark. */
const ringMark = computed(() => {
    if (!focusInside.value || byPointer.value) return null;
    const laid = layout.value.nodes[focused.value];
    if (!laid) return null;
    return {
        x: laid.x - SANKEY_RING_OFFSET,
        y: laid.y - SANKEY_RING_OFFSET,
        width: SANKEY_NODE_WIDTH + SANKEY_RING_OFFSET * 2,
        height: laid.height + SANKEY_RING_OFFSET * 2,
    };
});

/** The readout's place: beside the held node, on the side its name is on. */
function readoutStyle(): Record<string, string> {
    const mark = held.value!;
    const { width: wide } = layout.value;
    const along: Record<string, string> = mark.start
        ? { insetInlineEnd: `${((wide - mark.laid.x + 8) / wide) * 100}%` }
        : { insetInlineStart: `${((mark.laid.x + SANKEY_NODE_WIDTH + 8) / wide) * 100}%` };
    return { ...along, top: mark.place.top, transform: 'translateY(-50%)' };
}

function tabIndexOf(index: number): number {
    const first = layout.value.columns[0]?.[0] ?? 0;
    const stop = rover.value >= 0 && rover.value < marks.value.length ? rover.value : first;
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

// While the focused node is held, an Escape lets it go and is hidden from a dialog or a panel
// around the chart; with nothing held the Escape is theirs.
const guard = carryEscapeGuard(
    () => marksEl.value,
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

// A press on a hit area focuses its bar as a press on the bar does, at the same moment (the
// pointer going down), so the focus never passes through the page and no ring is drawn for it.
function focusFromHit(event: MouseEvent, index: number): void {
    event.preventDefault();
    nodeEls[index]?.focus();
}

function press(index: number): void {
    const mark = marks.value[index];
    if (!mark || !listened('onNodePress')) return;
    emit('node-press', mark.laid.node);
}

function onKeydown(event: KeyboardEvent): void {
    const from = focused.value >= 0 ? focused.value : active.value;
    const rtl = getComputedStyle(event.currentTarget as Element).direction === 'rtl';
    const action = sankeyKeyAction(event, from, layout.value, rtl);
    if (action === null) return;
    if (action.kind === 'release') {
        if (active.value < 0) return;
        event.preventDefault();
        release();
        return;
    }
    // Enter and Space press nothing where `node-press` is not listened for: they stay the page's.
    if ((action.kind === 'press' || action.kind === 'held') && !listened('onNodePress')) return;
    event.preventDefault();
    byPointer.value = false;
    if (action.kind === 'move') {
        released.value = false;
        hold(action.index);
        status.value = marks.value[action.index]!.status;
        void nextTick(() => nodeEls[action.index]?.focus());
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

/** The loading look's bars: three columns, as a sankey stands. */
const LOADING_BARS = [
    [0, 0, 120],
    [0, 130, 60],
    [0, 200, 80],
    [1, 0, 190],
    [1, 200, 80],
    [2, 0, 150],
    [2, 160, 50],
    [2, 220, 60],
];
</script>

<template>
    <div
        ref="root"
        data-slot="sankey-chart"
        role="group"
        :aria-label="props.label"
        :aria-describedby="
            props.loading || props.error || marks.length === 0 ? undefined : summaryId
        "
        :aria-busy="props.loading ? 'true' : undefined"
        :class="cn(SANKEY_CHART, props.class)"
    >
        <div
            v-if="
                props.table === 'toggle' &&
                !tableOnly &&
                !props.loading &&
                !props.error &&
                marks.length > 0
            "
            data-slot="sankey-chart-head"
            :class="SANKEY_CHART_HEAD"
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
        <div v-if="props.loading" data-slot="sankey-chart-loading">
            <span role="status" class="sr-only">{{ labels.chartLoading }}</span>
            <svg
                :viewBox="`0 0 ${SANKEY_CHART_WIDTH} ${SANKEY_CHART_HEIGHT}`"
                aria-hidden="true"
                :class="SANKEY_CHART_LOADING"
            >
                <rect
                    v-for="(bar, index) in LOADING_BARS"
                    :key="index"
                    :x="(bar[0]! * (SANKEY_CHART_WIDTH - SANKEY_NODE_WIDTH)) / 2"
                    :y="bar[1]"
                    :width="SANKEY_NODE_WIDTH"
                    :height="bar[2]"
                    rx="2"
                />
            </svg>
        </div>
        <div
            v-else-if="props.error"
            data-slot="sankey-chart-error"
            role="alert"
            :class="SANKEY_CHART_ERROR"
        >
            <span>{{ props.error }}</span>
            <button
                v-if="listened('onRetry')"
                type="button"
                :class="SANKEY_CHART_RETRY"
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
            <p :id="summaryId" data-slot="sankey-chart-summary" class="sr-only">
                {{ summaryText }}
            </p>
            <span
                data-slot="sankey-chart-status"
                role="status"
                aria-live="polite"
                class="sr-only"
                >{{ status }}</span
            >
            <div
                v-if="view === 'chart' && !tableOnly"
                data-slot="sankey-chart-plot"
                :class="SANKEY_CHART_PLOT"
            >
                <svg :viewBox="`0 0 ${layout.width} ${layout.height}`" :class="SANKEY_CHART_SVG">
                    <defs>
                        <pattern
                            :id="hatchId"
                            width="6"
                            height="6"
                            patternUnits="userSpaceOnUse"
                            patternTransform="rotate(45)"
                        >
                            <rect width="6" height="6" :class="SANKEY_HATCH_GROUND" />
                            <rect
                                width="2.4"
                                height="6"
                                fill-opacity="0.35"
                                :class="SANKEY_HATCH_STRIPE"
                            />
                        </pattern>
                    </defs>
                    <g
                        ref="marksEl"
                        data-slot="sankey-chart-marks"
                        :class="SANKEY_CHART_MARKS"
                        @keydown="onKeydown"
                        @focusout="onFocusOut"
                        @pointerdown="onPointerDown"
                        @pointerleave="onPointerLeave"
                    >
                        <g data-slot="sankey-chart-links" aria-hidden="true">
                            <path
                                v-for="band in bands"
                                :key="band.key"
                                data-slot="sankey-chart-link"
                                :data-lit="band.lit ? '' : undefined"
                                :d="band.path"
                                :class="band.lit ? SANKEY_LINK_LIT : SANKEY_LINK"
                            />
                        </g>
                        <rect
                            v-for="(mark, index) in marks"
                            :key="`hit-${mark.key}`"
                            data-slot="sankey-chart-hit"
                            aria-hidden="true"
                            :x="mark.laid.hit.x"
                            :y="mark.laid.hit.y"
                            :width="mark.laid.hit.width"
                            :height="mark.laid.hit.height"
                            :class="SANKEY_HIT"
                            @pointerenter="onPointerEnter(index)"
                            @mousedown="focusFromHit($event, index)"
                            @click="press(index)"
                        />
                        <template v-for="(mark, index) in marks" :key="mark.key">
                            <rect
                                :ref="(element) => nodeRef(element, index)"
                                data-slot="sankey-chart-node"
                                :data-other="mark.other ? '' : undefined"
                                :data-active="index === active ? '' : undefined"
                                role="img"
                                :aria-label="mark.name"
                                :tabindex="tabIndexOf(index)"
                                :x="mark.laid.x"
                                :y="mark.laid.y"
                                :width="SANKEY_NODE_WIDTH"
                                :height="mark.laid.height"
                                :style="{ fill: mark.fill }"
                                :class="SANKEY_NODE"
                                @focus="onFocus(index)"
                                @pointerenter="onPointerEnter(index)"
                                @click="press(index)"
                            />
                            <rect
                                v-if="mark.other"
                                data-slot="sankey-chart-other-ring"
                                aria-hidden="true"
                                :x="mark.laid.x + 0.75"
                                :y="mark.laid.y + 0.75"
                                :width="SANKEY_NODE_WIDTH - 1.5"
                                :height="Math.max(0, mark.laid.height - 1.5)"
                                rx="1.25"
                                :class="SANKEY_OTHER"
                            />
                        </template>
                        <rect
                            v-if="ringMark"
                            data-slot="sankey-chart-focus"
                            aria-hidden="true"
                            :x="ringMark.x"
                            :y="ringMark.y"
                            :width="ringMark.width"
                            :height="ringMark.height"
                            rx="4"
                            :class="cn(CHART_MARK_FOCUS, SANKEY_CHART_PRINT_HIDDEN)"
                        />
                    </g>
                </svg>
                <div data-slot="sankey-chart-names" aria-hidden="true">
                    <template v-for="mark in marks" :key="mark.key">
                        <span
                            v-if="mark.named"
                            data-slot="sankey-chart-name"
                            :class="cn(SANKEY_LABEL, mark.start && SANKEY_LABEL_END)"
                            :style="mark.place"
                        >
                            <span :class="SANKEY_NAME">{{ mark.label }}</span>
                            <span v-if="!narrow" :class="SANKEY_VALUE">{{ mark.value }}</span>
                        </span>
                    </template>
                </div>
                <div
                    v-if="held"
                    data-slot="sankey-chart-readout"
                    aria-hidden="true"
                    :class="cn(READOUT, SANKEY_CHART_PRINT_HIDDEN)"
                    :style="readoutStyle()"
                >
                    <span :class="READOUT_HEADING">{{ held.label }} · {{ held.value }}</span>
                    <span v-for="row in held.rows" :key="row.key" :class="READOUT_ROW">
                        <span />
                        <span>{{ row.name }}</span>
                        <span :class="READOUT_VALUE">{{ row.value }}</span>
                    </span>
                </div>
            </div>
            <Table
                :container-class="
                    cn(
                        view === 'chart' && !tableOnly && SANKEY_CHART_TABLE_HIDDEN,
                        view === 'chart' &&
                            !tableOnly &&
                            props.printTable &&
                            SANKEY_CHART_TABLE_PRINT,
                    )
                "
            >
                <TableCaption>{{
                    formatLabel(labels.chartTableCaption, { label: props.label })
                }}</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead>{{ labels.sankeyLinkFrom }}</TableHead>
                        <TableHead>{{ labels.sankeyLinkTo }}</TableHead>
                        <TableHead :class="SANKEY_CHART_NUMBER_HEAD">{{
                            labels.sankeyLinkValue
                        }}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="(link, index) in layout.links" :key="index">
                        <TableCell>{{ marks[link.source]!.label }}</TableCell>
                        <TableCell>{{ marks[link.target]!.label }}</TableCell>
                        <TableCell :class="SANKEY_CHART_NUMBER">{{
                            valueText(link.value)
                        }}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </template>
    </div>
</template>
