<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    PIE_CHART_OTHER_INSET,
    PIE_CHART_RING_OFFSET,
    SUNBURST_SIZE,
    TREEMAP_CHART_LABELS,
    createNumberFormat,
    formatLabel,
    formatShare,
    pieSlicePath,
    shareTree,
    shareTreeShown,
    sunburstArcs,
    sunburstCentreFit,
} from '@noix-dev/brix-core';
import { computed, ref, shallowRef, useId, useSlots, watch } from 'vue';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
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
import type { SunburstChartProps } from './props';
import { useShareMarks } from './shareMarks';
import type { ShareLevel } from './shareMarks';
import type { ShareNode } from './shareNode';
import {
    SUNBURST_ARC,
    SUNBURST_CENTRE,
    SUNBURST_CENTRE_NAME,
    SUNBURST_CENTRE_VALUE,
    SUNBURST_CENTRE_NAME_SIZE,
    SUNBURST_CENTRE_VALUE_SIZE,
    SUNBURST_CHART_ARCS,
    SUNBURST_CHART_BODY,
    SUNBURST_CHART_LOADING_RING,
    SUNBURST_CHART_PLOT,
    SUNBURST_CHART_SVG,
    SUNBURST_LEGEND,
    SUNBURST_LEGEND_ITEM,
    SUNBURST_LEGEND_SHARE,
    SUNBURST_LEGEND_VALUE,
    SUNBURST_OTHER,
    SUNBURST_SWATCH,
    SUNBURST_SWATCH_OTHER,
    TREEMAP_CHART,
    TREEMAP_CHART_ERROR,
    TREEMAP_CHART_HEAD,
    TREEMAP_CHART_HOLDS,
    TREEMAP_CHART_NUMBER,
    TREEMAP_CHART_NUMBER_HEAD,
    TREEMAP_CHART_PRINT_HIDDEN,
    TREEMAP_CHART_RETRY,
    TREEMAP_CHART_TABLE_HIDDEN,
    TREEMAP_CHART_TABLE_PRINT,
    TREEMAP_HATCH_GROUND,
    TREEMAP_HATCH_STRIPE,
} from './treemapChartClasses';

/**
 * A sunburst: the shares of a hierarchy as two rings round a hole, the shown part's children on
 * the inner ring and theirs on the outer, clockwise from twelve in the caller's order with "Other"
 * last (core's `sunburstArcs`), each child inside its parent's angle.
 *
 * Each level keeps five colours at most, as the treemap's do: the smallest fold into one hatched
 * "Other". An arc is its top-level group's full series fill, 2px apart from its neighbours, and
 * carries no words: the hole names the shown part and its value at rest, and the held arc's name,
 * value and share. A legend beside the drawing lists the inner ring with each part's value and
 * share.
 *
 * An arc with children goes into them when pressed (`path`, a named model: the ids below the root
 * to the shown part); once drilled, the centre is a button that goes up a level. The chart is one
 * tab stop with a roving `tabindex` on its arcs, the tree view pattern over the drawn rings:
 * ArrowUp and ArrowDown walk the arcs depth first (an inner arc, then its own) and clamp, Home and
 * End go to the first and the last, ArrowRight in the reading direction enters an arc's first
 * child on the outer ring or goes into an outer arc's children, ArrowLeft climbs to the inner arc
 * that holds it or goes up a level from the inner ring, focusing the arc it left, a printable key
 * is type-ahead over the names, and Enter or Space goes into a branch and presses a leaf
 * (`arc-press`, where it is listened for). A held key never goes into or up a level. Escape lets the
 * held arc go and is hidden from a dialog around the chart. A polite status line says the arc the
 * keyboard reaches, and the focused arc takes a ring past a 1px gap.
 *
 * Behind the drawing a data table holds every drawn arc for a screen reader; `table="toggle"` adds
 * a Chart and Table choice, and `printTable` prints the table under the drawing. `loading`, `error`
 * and a part with nothing above 0 draw their own states. Right to left the arcs run anticlockwise.
 * Nothing moves.
 */
const props = withDefaults(
    defineProps<SunburstChartProps & /* @vue-ignore */ ElementPassThrough>(),
    {
        path: undefined,
        maxCategories: 6,
        formatValue: undefined,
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
    /** An arc with no children was pressed, by Enter, Space or a click; "Other" hands back what it holds. */
    (e: 'arc-press', node: ShareNode | null, holds: ShareNode[]): void;
    /** The shown level changed: the ids below the root to the shown part. */
    (e: 'update:path', path: string[]): void;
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

const labels = useFamilyLabels(TREEMAP_CHART_LABELS);
const language = useUiLanguage();
const listened = useListened();
const id = useId();
const hatchId = `${id}-hatch`;
const summaryId = `${id}-summary`;
const HALF = SUNBURST_SIZE / 2;
const view = ref<'chart' | 'table'>('chart');

// The chart's own path, which follows a given one: a parent that stops giving `path` leaves the
// level it last gave, as React's twin keeps it.
const ownPath = shallowRef<string[]>(props.path ?? []);
watch(
    () => props.path,
    (given) => {
        if (given !== undefined) ownPath.value = given;
    },
);
const tree = computed(() => shareTree(props.root, props.maxCategories));
const shown = computed(() => shareTreeShown(tree.value, props.path ?? ownPath.value));
const shownNode = computed(() => shown.value.chain.at(-1)!);
function writePath(path: string[]): void {
    if (props.path === undefined) ownPath.value = path;
    emit('update:path', path);
}

const locale = computed(() => props.locale ?? language.value);
const arcs = computed(() => sunburstArcs(shownNode.value));

function valueText(value: number): string {
    return props.formatValue
        ? props.formatValue(value)
        : createNumberFormat(locale.value).format(value);
}

const nameOf = (source: ShareNode | null): string => source?.label ?? labels.value.chartOther;

const marks = computed(() =>
    arcs.value.map((arc, index) => {
        const node = arc.node;
        const other = node.source === null;
        const label = nameOf(node.source);
        const value = valueText(node.value);
        const share = formatShare(arc.share, locale.value);
        const branch = !other && node.children.length > 0;
        const holds = other ? node.holds.map((part) => part.label).join(', ') : '';
        const inside = branch
            ? formatLabel(labels.value.treemapHolds, { count: node.children.length })
            : '';
        const parent = arcs.value[arc.parent];
        const named = [
            formatLabel(labels.value.treemapTile, { label, value, share }),
            formatLabel(labels.value.chartMarkPosition, {
                index: index + 1,
                count: arcs.value.length,
            }),
            ...(parent ? [nameOf(parent.node.source)] : []),
            ...(inside ? [inside] : []),
        ].join(', ');
        const said = other
            ? `. ${formatLabel(labels.value.treemapOtherIncludes, { labels: holds })}`
            : '';
        const shape = {
            cx: HALF,
            cy: HALF,
            radius: arc.outer,
            inner: arc.inner,
            start: arc.start,
            end: arc.end,
        };
        return {
            arc,
            key: node.key,
            label,
            value,
            share,
            other,
            branch,
            holds,
            inside,
            group: parent ? nameOf(parent.node.source) : '',
            name: `${named}${said}`,
            parent: arc.parent,
            child: arc.child,
            fill: node.colour === null ? `url(#${hatchId})` : `var(${node.colour})`,
            path: pieSlicePath(shape) ?? '',
            ring: pieSlicePath(shape, PIE_CHART_RING_OFFSET),
            inset: other ? pieSlicePath(shape, -PIE_CHART_OTHER_INSET) : null,
        };
    }),
);

const canUp = computed(() => shown.value.path.length > 0);

function intoPath(index: number): ShareLevel | null {
    const mark = marks.value[index];
    if (!mark?.branch) return null;
    const parent = marks.value[mark.parent];
    const path = [...shown.value.path, ...(parent ? [parent.key] : []), mark.key];
    writePath(path);
    return { key: null, path };
}

function goUp(): ShareLevel {
    const left = shown.value.path.at(-1) ?? null;
    const path = shown.value.path.slice(0, -1);
    writePath(path);
    return { key: left, path };
}

const levelWords = (): string => shownNode.value.source?.label ?? '';

const keys = useShareMarks({
    marks: computed(() => marks.value),
    path: computed(() => shown.value.path),
    canUp,
    pressListened: () => listened('onArcPress'),
    into: intoPath,
    up: goUp,
    press: (index) => press(index),
    level: levelWords,
    upWords: () => labels.value.treemapUp,
});

function press(index: number): void {
    const mark = marks.value[index];
    if (!mark) return;
    if (mark.branch) {
        // A press that drills (a click, or a screen reader's activation) takes the focus to the
        // new level when it was on the marks, which the old level's removal would drop.
        const inside = keys.groupEl.value?.contains(document.activeElement) ?? false;
        const level = intoPath(index);
        if (inside) keys.focusKey(level, levelWords, true);
        return;
    }
    if (!listened('onArcPress')) return;
    emit('arc-press', mark.arc.node.source, mark.arc.node.holds);
}

function onCentre(): void {
    const last = shown.value.path.length === 1;
    const level = goUp();
    // The centre stays a button while there is a level above, and keeps the focus, so the status
    // line says where it went; at the root it is gone, so the focus goes to the arc it left.
    if (last) keys.focusKey(level, () => labels.value.treemapUp, true);
    else keys.sayLevel(level.path, () => `${labels.value.treemapUp}. ${levelWords()}`);
}

const held = computed(() => marks.value[keys.active.value] ?? null);
const ringPath = computed(() => marks.value[keys.ringIndex.value]?.ring ?? null);
const firstRing = computed(() => marks.value.filter((mark) => mark.arc.depth === 1));
const above = computed(() => {
    const node = shown.value.chain.at(-2);
    return node ? (node.source?.label ?? '') : '';
});

const summaryText = computed(() => {
    if (props.summary !== undefined) return props.summary;
    return formatLabel(labels.value.treemapSummary, {
        count: firstRing.value.length,
        total: valueText(shownNode.value.value),
    });
});
</script>

<template>
    <div
        data-slot="sunburst-chart"
        role="group"
        :aria-label="props.label"
        :aria-describedby="
            props.loading || props.error || marks.length === 0 ? undefined : summaryId
        "
        :aria-busy="props.loading ? 'true' : undefined"
        :class="cn(TREEMAP_CHART, props.class)"
    >
        <div
            v-if="props.table === 'toggle' && !props.loading && !props.error && marks.length > 0"
            data-slot="sunburst-chart-head"
            :class="TREEMAP_CHART_HEAD"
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
        <div v-if="props.loading" data-slot="sunburst-chart-loading">
            <span role="status" class="sr-only">{{ labels.chartLoading }}</span>
            <svg
                :viewBox="`0 0 ${SUNBURST_SIZE} ${SUNBURST_SIZE}`"
                aria-hidden="true"
                :class="SUNBURST_CHART_LOADING_RING"
            >
                <circle :cx="HALF" :cy="HALF" r="78" />
            </svg>
        </div>
        <div
            v-else-if="props.error"
            data-slot="sunburst-chart-error"
            role="alert"
            :class="TREEMAP_CHART_ERROR"
        >
            <span>{{ props.error }}</span>
            <button
                v-if="listened('onRetry')"
                type="button"
                :class="TREEMAP_CHART_RETRY"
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
            <p :id="summaryId" data-slot="sunburst-chart-summary" class="sr-only">
                {{ summaryText }}
            </p>
            <span
                data-slot="sunburst-chart-status"
                role="status"
                aria-live="polite"
                class="sr-only"
                >{{ keys.status.value }}</span
            >
            <div
                v-if="view === 'chart'"
                data-slot="sunburst-chart-body"
                :class="SUNBURST_CHART_BODY"
            >
                <div data-slot="sunburst-chart-plot" :class="SUNBURST_CHART_PLOT">
                    <svg
                        :viewBox="`0 0 ${SUNBURST_SIZE} ${SUNBURST_SIZE}`"
                        :class="SUNBURST_CHART_SVG"
                    >
                        <defs>
                            <pattern
                                :id="hatchId"
                                width="6"
                                height="6"
                                patternUnits="userSpaceOnUse"
                                patternTransform="rotate(45)"
                            >
                                <rect width="6" height="6" :class="TREEMAP_HATCH_GROUND" />
                                <rect
                                    width="2.4"
                                    height="6"
                                    fill-opacity="0.35"
                                    :class="TREEMAP_HATCH_STRIPE"
                                />
                            </pattern>
                        </defs>
                        <g
                            :ref="(element) => (keys.groupEl.value = element as SVGGElement | null)"
                            data-slot="sunburst-chart-arcs"
                            :class="SUNBURST_CHART_ARCS"
                            @keydown="keys.onKeydown"
                            @focusout="keys.onFocusOut"
                            @pointerdown="keys.onPointerDown"
                            @pointerleave="keys.onPointerLeave"
                        >
                            <g v-for="(mark, index) in marks" :key="mark.key">
                                <path
                                    :ref="(element) => keys.markRef(element, index)"
                                    data-slot="sunburst-chart-arc"
                                    :data-depth="mark.arc.depth"
                                    :data-other="mark.other ? '' : undefined"
                                    :data-active="index === keys.active.value ? '' : undefined"
                                    role="img"
                                    :aria-label="mark.name"
                                    :tabindex="keys.tabIndexOf(index)"
                                    :d="mark.path"
                                    :style="{ fill: mark.fill }"
                                    :class="SUNBURST_ARC"
                                    @focus="keys.onFocus(index)"
                                    @pointerenter="keys.onPointerEnter(index)"
                                    @click="press(index)"
                                />
                                <path
                                    v-if="mark.inset"
                                    data-slot="sunburst-chart-other-ring"
                                    aria-hidden="true"
                                    :d="mark.inset"
                                    :class="SUNBURST_OTHER"
                                />
                            </g>
                            <path
                                v-if="ringPath"
                                data-slot="sunburst-chart-focus"
                                aria-hidden="true"
                                :d="ringPath"
                                :class="cn(CHART_MARK_FOCUS, TREEMAP_CHART_PRINT_HIDDEN)"
                            />
                        </g>
                        <g data-slot="sunburst-chart-centre-words" aria-hidden="true">
                            <text
                                :x="HALF"
                                :y="HALF - 2"
                                text-anchor="middle"
                                :class="SUNBURST_CENTRE_NAME"
                            >
                                {{
                                    sunburstCentreFit(
                                        held ? held.label : nameOf(shownNode.source),
                                        SUNBURST_CENTRE_NAME_SIZE,
                                    )
                                }}
                            </text>
                            <text
                                :x="HALF"
                                :y="HALF + 14"
                                text-anchor="middle"
                                :class="SUNBURST_CENTRE_VALUE"
                            >
                                {{
                                    sunburstCentreFit(
                                        held
                                            ? `${held.value} · ${held.share}`
                                            : valueText(shownNode.value),
                                        SUNBURST_CENTRE_VALUE_SIZE,
                                    )
                                }}
                            </text>
                        </g>
                    </svg>
                    <button
                        v-if="canUp"
                        type="button"
                        data-slot="sunburst-chart-centre"
                        :aria-label="formatLabel(labels.sunburstCentreUp, { label: above })"
                        :class="SUNBURST_CENTRE"
                        @click="onCentre"
                    />
                </div>
                <ul data-slot="sunburst-chart-legend" aria-hidden="true" :class="SUNBURST_LEGEND">
                    <li v-for="mark in firstRing" :key="mark.key" :class="SUNBURST_LEGEND_ITEM">
                        <span
                            :class="cn(SUNBURST_SWATCH, mark.other && SUNBURST_SWATCH_OTHER)"
                            :style="mark.other ? undefined : { background: mark.fill }"
                        />
                        <span
                            >{{ mark.label
                            }}<span
                                v-if="mark.other"
                                data-slot="sunburst-chart-holds"
                                :class="TREEMAP_CHART_HOLDS"
                                >{{ mark.holds }}</span
                            ></span
                        >
                        <span :class="SUNBURST_LEGEND_VALUE">
                            {{ mark.value }} ·
                            <span :class="SUNBURST_LEGEND_SHARE">{{ mark.share }}</span>
                        </span>
                    </li>
                </ul>
            </div>
            <Table
                :container-class="
                    cn(
                        view === 'chart' && TREEMAP_CHART_TABLE_HIDDEN,
                        view === 'chart' && props.printTable && TREEMAP_CHART_TABLE_PRINT,
                    )
                "
            >
                <TableCaption>{{
                    formatLabel(labels.chartTableCaption, { label: props.label })
                }}</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableHead>{{ labels.treemapPart }}</TableHead>
                        <TableHead>{{ labels.treemapGroup }}</TableHead>
                        <TableHead :class="TREEMAP_CHART_NUMBER_HEAD">{{
                            labels.treemapValue
                        }}</TableHead>
                        <TableHead :class="TREEMAP_CHART_NUMBER_HEAD">{{
                            labels.treemapShare
                        }}</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="mark in marks" :key="mark.key">
                        <TableCell
                            >{{ mark.label
                            }}<span
                                v-if="mark.other"
                                data-slot="sunburst-chart-holds"
                                :class="TREEMAP_CHART_HOLDS"
                                >{{ mark.holds }}</span
                            ></TableCell
                        >
                        <TableCell>{{ mark.group }}</TableCell>
                        <TableCell :class="TREEMAP_CHART_NUMBER">{{ mark.value }}</TableCell>
                        <TableCell :class="TREEMAP_CHART_NUMBER">{{ mark.share }}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </template>
    </div>
</template>
