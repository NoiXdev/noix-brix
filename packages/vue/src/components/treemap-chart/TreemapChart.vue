<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    TREEMAP_CHART_HEIGHT,
    TREEMAP_CHART_LABELS,
    TREEMAP_CHART_WIDTH,
    TREEMAP_RING_OFFSET,
    TREEMAP_WORDS_INSET,
    createNumberFormat,
    formatLabel,
    formatShare,
    heatmapStep,
    heatmapSteps,
    shareTree,
    shareTreeShown,
    treemapTileWords,
    treemapTiles,
} from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useId, useSlots, watch } from 'vue';
import { useUiLanguage } from '../../language';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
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
    TableHead,
    TableHeader,
    TableRow,
} from '../table';
import type { TreemapChartProps } from './props';
import { useShareMarks } from './shareMarks';
import type { ShareMarkView } from './shareMarks';
import type { ShareNode } from './shareNode';
import {
    TREEMAP_CHART,
    TREEMAP_CHART_ERROR,
    TREEMAP_CHART_HEAD,
    TREEMAP_CHART_HOLDS,
    TREEMAP_CHART_LOADING,
    TREEMAP_CHART_LOADING_TILE,
    TREEMAP_CHART_NUMBER,
    TREEMAP_CHART_NUMBER_HEAD,
    TREEMAP_CHART_PLOT,
    TREEMAP_CHART_PRINT_HIDDEN,
    TREEMAP_CHART_RETRY,
    TREEMAP_CHART_SVG,
    TREEMAP_CHART_TABLE_HIDDEN,
    TREEMAP_CHART_TABLE_PRINT,
    TREEMAP_CHART_TILES,
    TREEMAP_EDGE,
    TREEMAP_HATCH_GROUND,
    TREEMAP_HATCH_STRIPE,
    TREEMAP_NAME,
    TREEMAP_OTHER,
    TREEMAP_STEP_FILL,
    TREEMAP_TILE,
    TREEMAP_TRAIL,
    TREEMAP_TRAIL_CURRENT,
    TREEMAP_TRAIL_ITEM,
    TREEMAP_TRAIL_LINK,
    TREEMAP_TRAIL_LIST,
    TREEMAP_TRAIL_SEPARATOR,
    TREEMAP_VALUE,
    TREEMAP_WORDS,
} from './treemapChartClasses';

/**
 * A treemap: the shares of a hierarchy as tiles, one level at a time, largest first from the
 * inline start, "Other" last, each tile's area its share of the level (core's squarified
 * `treemapTiles`).
 *
 * Each level keeps five colours at most: past `maxCategories` marks (six by default, "Other"
 * counted) the smallest fold into one "Other", drawn hatched inside a 1.5px ring of the secondary
 * ink, and a tile that would be drawn under 6px on a side is folded into it too. A tile takes its
 * top-level group's 10% tint over the card with a 3px start edge in the group's series role, and
 * its name and value in the foreground ink; a tile under 56 by 34, or one whose words would not fit
 * by core's estimate, draws no words. `colourBy="value"` draws the tiles on the sequential scale
 * instead, with no words and no edge.
 *
 * A tile with children goes into them when pressed (`path`, a named model: the ids below the root
 * to the shown part); a trail above the drawing leads back up. The chart is one tab stop with a
 * roving `tabindex` on its tiles, the tree view pattern over the shown level: ArrowUp and ArrowDown
 * walk the tiles in size order and clamp, Home and End go to the first and the last, ArrowRight in
 * the reading direction goes into a tile with children and focuses its first child, ArrowLeft goes
 * up a level and focuses the tile it left, a printable key is type-ahead over the names, and Enter
 * or Space goes into a branch and presses a leaf (`tile-press`, where it is listened for). A held
 * key never goes into or up a level. Escape lets the held tile go and is hidden from a dialog around
 * the chart; the next Escape is theirs. A polite status line says the tile the keyboard reaches;
 * the focused tile takes a ring past a 1px gap and the held one a readout beside it.
 *
 * Behind the drawing a data table holds the shown level for a screen reader; `table="toggle"` adds
 * a Chart and Table choice, and `printTable` prints the table under the drawing. On paper the chart
 * keeps its colours and leaves off the readout, the ring and the choice. `loading`, `error` and a
 * level with nothing above 0 draw their own states. The drawing is laid out at `width` until its
 * box is measured, then at the box's width; right to left the tiles start on the right. Nothing
 * moves: a new level is drawn at once.
 */
const props = withDefaults(
    defineProps<TreemapChartProps & /* @vue-ignore */ ElementPassThrough>(),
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
        colourBy: 'group',
        width: TREEMAP_CHART_WIDTH,
        height: TREEMAP_CHART_HEIGHT,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** A tile with no children was pressed, by Enter, Space or a click; "Other" hands back what it holds. */
    (e: 'tile-press', node: ShareNode | null, holds: ShareNode[]): void;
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
const view = ref<'chart' | 'table'>('chart');
const plotEl = ref<HTMLElement | null>(null);
const measured = ref(0);
let observer: ResizeObserver | undefined;

// The plot is drawn only once there is something to draw, and again after Table, so the box is
// watched wherever it is drawn, from mounting on (a server has no observer).
onMounted(() => {
    if (typeof ResizeObserver === 'undefined') return;
    observer = new ResizeObserver(() => {
        const width = Math.round(plotEl.value?.clientWidth ?? 0);
        if (width > 0) measured.value = width;
    });
    watch(
        plotEl,
        (box) => {
            observer?.disconnect();
            if (box) observer?.observe(box);
        },
        { immediate: true },
    );
});
onBeforeUnmount(() => observer?.disconnect());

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
const W = computed(() => (measured.value > 0 ? measured.value : props.width));
const H = computed(() => props.height);
const tiles = computed(() => treemapTiles(shownNode.value, W.value, H.value));

function valueText(value: number): string {
    return props.formatValue
        ? props.formatValue(value)
        : createNumberFormat(locale.value).format(value);
}

const scale = computed(() => heatmapSteps(tiles.value.map((tile) => tile.node.value)));

const marks = computed(() =>
    tiles.value.map((tile, index) => {
        const node = tile.node;
        const other = node.source === null;
        const label = node.source?.label ?? labels.value.chartOther;
        const value = valueText(node.value);
        const share = formatShare(tile.share, locale.value);
        const branch = !other && node.children.length > 0;
        const byValue = props.colourBy === 'value';
        const holds = other ? node.holds.map((part) => part.label).join(', ') : '';
        const inside = branch
            ? formatLabel(labels.value.treemapHolds, { count: node.children.length })
            : '';
        const named = [
            formatLabel(labels.value.treemapTile, { label, value, share }),
            formatLabel(labels.value.chartMarkPosition, {
                index: index + 1,
                count: tiles.value.length,
            }),
            ...(inside ? [inside] : []),
        ].join(', ');
        const said = other
            ? `. ${formatLabel(labels.value.treemapOtherIncludes, { labels: holds })}`
            : '';
        return {
            tile,
            key: node.key,
            label,
            value,
            share,
            other,
            branch,
            holds,
            inside,
            name: `${named}${said}`,
            parent: -1,
            child: -1,
            fill: other
                ? `url(#${hatchId})`
                : byValue
                  ? undefined
                  : `color-mix(in srgb, var(${node.colour}) 10%, var(--card))`,
            step:
                other || !byValue ? null : TREEMAP_STEP_FILL[heatmapStep(node.value, scale.value)],
            edge: other || byValue ? null : `var(${node.colour})`,
            words:
                !byValue && treemapTileWords(tile.width, tile.height, label, value)
                    ? {
                          x: tile.x + TREEMAP_WORDS_INSET,
                          name: tile.y + 18,
                          value: tile.y + 33,
                      }
                    : null,
        };
    }),
);

const keys = useShareMarks({
    marks: computed<ShareMarkView[]>(() => marks.value),
    path: computed(() => shown.value.path),
    canUp: computed(() => shown.value.path.length > 0),
    pressListened: () => listened('onTilePress'),
    into: (index) => {
        const mark = marks.value[index];
        if (!mark?.branch) return null;
        const path = [...shown.value.path, mark.key];
        writePath(path);
        return { key: null, path };
    },
    up: () => {
        const left = shown.value.path.at(-1) ?? null;
        const path = shown.value.path.slice(0, -1);
        writePath(path);
        return { key: left, path };
    },
    press: (index) => press(index),
    level: () => shownNode.value.source?.label ?? '',
    upWords: () => labels.value.treemapUp,
});

function press(index: number): void {
    const mark = marks.value[index];
    if (!mark) return;
    if (mark.branch) {
        // A press that drills (a click, or a screen reader's activation) takes the focus to the
        // new level when it was on the marks, which the old level's removal would drop.
        const inside = keys.groupEl.value?.contains(document.activeElement) ?? false;
        const path = [...shown.value.path, mark.key];
        writePath(path);
        if (inside)
            keys.focusKey({ key: null, path }, () => shownNode.value.source?.label ?? '', true);
        return;
    }
    if (!listened('onTilePress')) return;
    emit('tile-press', mark.tile.node.source, mark.tile.node.holds);
}

function crumb(depth: number): void {
    const left = shown.value.path[depth] ?? null;
    const path = shown.value.path.slice(0, depth);
    writePath(path);
    keys.focusKey({ key: left, path }, () => '', true);
}

const crumbs = computed(() =>
    shown.value.chain.map((node) => node.source?.label ?? labels.value.chartOther),
);

const held = computed(() => marks.value[keys.active.value] ?? null);

const ringMark = computed(() => {
    const mark = marks.value[keys.ringIndex.value];
    if (!mark) return null;
    const { x, y, width, height } = mark.tile;
    const o = TREEMAP_RING_OFFSET;
    return { x: x - o, y: y - o, width: width + o * 2, height: height + o * 2, rx: 3 + o };
});

/** The readout's place: beside the held tile, on the side with room, inside the drawing. */
const readoutStyle = computed(() => {
    const mark = held.value;
    if (!mark) return {};
    const { x, y, width } = mark.tile;
    const room = W.value - (x + width);
    const along: Record<string, string> =
        room >= 180 || room >= x
            ? { insetInlineStart: `${((x + width) / W.value) * 100}%`, marginInlineStart: '8px' }
            : { insetInlineEnd: `${((W.value - x) / W.value) * 100}%`, marginInlineEnd: '8px' };
    return { ...along, top: `${(Math.min(y, H.value * 0.6) / H.value) * 100}%` };
});

const summaryText = computed(() => {
    if (props.summary !== undefined) return props.summary;
    return formatLabel(labels.value.treemapSummary, {
        count: tiles.value.length,
        total: valueText(shownNode.value.value),
    });
});
</script>

<template>
    <div
        data-slot="treemap-chart"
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
            data-slot="treemap-chart-head"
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
        <div v-if="props.loading" data-slot="treemap-chart-loading" :class="TREEMAP_CHART_LOADING">
            <span role="status" class="sr-only">{{ labels.chartLoading }}</span>
            <Skeleton shape="block" :class="cn(TREEMAP_CHART_LOADING_TILE, 'row-span-2')" />
            <Skeleton shape="block" :class="TREEMAP_CHART_LOADING_TILE" />
            <Skeleton shape="block" :class="TREEMAP_CHART_LOADING_TILE" />
        </div>
        <div
            v-else-if="props.error"
            data-slot="treemap-chart-error"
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
            <p :id="summaryId" data-slot="treemap-chart-summary" class="sr-only">
                {{ summaryText }}
            </p>
            <span
                data-slot="treemap-chart-status"
                role="status"
                aria-live="polite"
                class="sr-only"
                >{{ keys.status.value }}</span
            >
            <nav
                v-if="crumbs.length > 1"
                data-slot="treemap-chart-trail"
                :aria-label="labels.treemapPath"
                :class="TREEMAP_TRAIL"
            >
                <ol :class="TREEMAP_TRAIL_LIST">
                    <li
                        v-for="(name, depth) in crumbs"
                        :key="depth"
                        data-slot="treemap-chart-crumb"
                        :class="TREEMAP_TRAIL_ITEM"
                    >
                        <template v-if="depth < crumbs.length - 1">
                            <button type="button" :class="TREEMAP_TRAIL_LINK" @click="crumb(depth)">
                                {{ name }}
                            </button>
                            <span aria-hidden="true" :class="TREEMAP_TRAIL_SEPARATOR"
                                ><CaretGlyph direction="right" class="size-[13px]"
                            /></span>
                        </template>
                        <span v-else aria-current="location" :class="TREEMAP_TRAIL_CURRENT">{{
                            name
                        }}</span>
                    </li>
                </ol>
            </nav>
            <div
                v-if="view === 'chart'"
                ref="plotEl"
                data-slot="treemap-chart-plot"
                :class="TREEMAP_CHART_PLOT"
            >
                <svg :viewBox="`0 0 ${W} ${H}`" :class="TREEMAP_CHART_SVG">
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
                        data-slot="treemap-chart-tiles"
                        :class="TREEMAP_CHART_TILES"
                        @keydown="keys.onKeydown"
                        @focusout="keys.onFocusOut"
                        @pointerdown="keys.onPointerDown"
                        @pointerleave="keys.onPointerLeave"
                    >
                        <g v-for="(mark, index) in marks" :key="mark.key">
                            <rect
                                :ref="(element) => keys.markRef(element, index)"
                                data-slot="treemap-chart-tile"
                                :data-other="mark.other ? '' : undefined"
                                :data-branch="mark.branch ? '' : undefined"
                                :data-active="index === keys.active.value ? '' : undefined"
                                role="img"
                                :aria-label="mark.name"
                                :tabindex="keys.tabIndexOf(index)"
                                :x="mark.tile.x"
                                :y="mark.tile.y"
                                :width="mark.tile.width"
                                :height="mark.tile.height"
                                :style="mark.fill ? { fill: mark.fill } : undefined"
                                :class="cn(TREEMAP_TILE, mark.step)"
                                @focus="keys.onFocus(index)"
                                @pointerenter="keys.onPointerEnter(index)"
                                @click="press(index)"
                            />
                            <rect
                                v-if="mark.edge"
                                data-slot="treemap-chart-edge"
                                aria-hidden="true"
                                :x="mark.tile.x"
                                :y="mark.tile.y"
                                width="3"
                                :height="mark.tile.height"
                                :style="{ fill: mark.edge }"
                                :class="TREEMAP_EDGE"
                            />
                            <rect
                                v-if="mark.other && mark.tile.width > 3 && mark.tile.height > 3"
                                data-slot="treemap-chart-other-ring"
                                aria-hidden="true"
                                :x="mark.tile.x + 0.75"
                                :y="mark.tile.y + 0.75"
                                :width="mark.tile.width - 1.5"
                                :height="mark.tile.height - 1.5"
                                :class="TREEMAP_OTHER"
                            />
                            <template v-if="mark.words">
                                <text
                                    data-slot="treemap-chart-name"
                                    aria-hidden="true"
                                    :x="mark.words.x"
                                    :y="mark.words.name"
                                    :class="cn(TREEMAP_NAME, TREEMAP_WORDS)"
                                >
                                    {{ mark.label }}
                                </text>
                                <text
                                    data-slot="treemap-chart-value"
                                    aria-hidden="true"
                                    :x="mark.words.x"
                                    :y="mark.words.value"
                                    :class="cn(TREEMAP_VALUE, TREEMAP_WORDS)"
                                >
                                    {{ mark.value }}
                                </text>
                            </template>
                        </g>
                        <rect
                            v-if="ringMark"
                            data-slot="treemap-chart-focus"
                            aria-hidden="true"
                            :x="ringMark.x"
                            :y="ringMark.y"
                            :width="ringMark.width"
                            :height="ringMark.height"
                            :rx="ringMark.rx"
                            :class="cn(CHART_MARK_FOCUS, TREEMAP_CHART_PRINT_HIDDEN)"
                        />
                    </g>
                </svg>
                <div
                    v-if="held"
                    data-slot="treemap-chart-readout"
                    aria-hidden="true"
                    :class="cn(READOUT, TREEMAP_CHART_PRINT_HIDDEN)"
                    :style="readoutStyle"
                >
                    <span :class="READOUT_HEADING">{{ held.label }}</span>
                    <span :class="READOUT_VALUE">{{ held.value }} · {{ held.share }}</span>
                    <span
                        v-if="held.other || held.branch"
                        data-slot="treemap-chart-holds"
                        :class="TREEMAP_CHART_HOLDS"
                        >{{ held.other ? held.holds : held.inside }}</span
                    >
                </div>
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
                                v-if="mark.other || mark.branch"
                                data-slot="treemap-chart-holds"
                                :class="TREEMAP_CHART_HOLDS"
                                >{{ mark.other ? mark.holds : mark.inside }}</span
                            ></TableCell
                        >
                        <TableCell :class="TREEMAP_CHART_NUMBER">{{ mark.value }}</TableCell>
                        <TableCell :class="TREEMAP_CHART_NUMBER">{{ mark.share }}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </template>
    </div>
</template>
