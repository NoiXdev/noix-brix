<script setup lang="ts" generic="T extends DashboardItem">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    BREAKPOINTS,
    DASHBOARD_GRID_LABELS,
    formatLabel,
    normaliseLayout,
    readingOrder,
    sizeLimits,
    type DashboardGridLabels,
    type DashboardItem,
} from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { GripVerticalIcon } from '../icon';
import {
    DASHBOARD_GRID,
    DASHBOARD_GRID_CHROME,
    DASHBOARD_GRID_CONTENT,
    DASHBOARD_GRID_EDITING,
    DASHBOARD_GRID_EMPTY,
    DASHBOARD_GRID_EMPTY_EDITING,
    DASHBOARD_GRID_GUIDE,
    DASHBOARD_GRID_ITEM,
    DASHBOARD_GRID_ITEM_EDITING,
    DASHBOARD_GRID_MOVE,
    DASHBOARD_GRID_NOTE,
    DASHBOARD_GRID_RESIZE,
    DASHBOARD_GRID_RESIZE_GLYPH,
    DASHBOARD_GRID_ROOT,
    DASHBOARD_GRID_STRIP,
    dashboardGridCollapse,
} from './dashboardGridClasses';

/**
 * A grid of widgets a person arranges: each widget placed on columns and rows with a fixed row
 * height (`{ id, x, y, w, h }` in cells, core's `DashboardItem`), the layout the caller's.
 *
 * In the plain view the grid draws nothing of its own: the widgets are the `item` slot's, each in
 * its cells, and the layout is pure CSS, so it renders on a server as it does in a browser. In edit
 * mode (`editing`) the grid is a named group with a guide down every column; each widget carries a
 * 32px strip above its content with a move handle at its start and the `chrome` slot at its end,
 * and a resize handle in its content's bottom-end corner, unless its size is fixed. The content is
 * inert while editing, and clipped to its cells.
 *
 * Below a width of the grid itself (`collapseBelow`, `md` by default) the widgets are drawn in one
 * column in reading order, each its own height, and the handles and guides are not drawn: a note
 * says moving and resizing needs a wider screen. `narrow` in the `item` slot says so after mount.
 *
 * A layout that overlaps or leaves the columns is drawn normalised (core's `normaliseLayout`), and
 * written back only once a person moves or resizes something.
 */
const props = withDefaults(
    defineProps<
        {
            /** The widgets and their places. The caller owns it and takes the new layout back. */
            modelValue: T[];
            /** The number of columns. */
            columns?: number;
            /** A row's height, in px. */
            rowHeight?: number;
            /** Edit mode: the guides, the strips and the handles. */
            editing?: boolean;
            /** Names the grid for a screen reader in edit mode. */
            label: string;
            /** The width of the grid below which it is drawn in one column; `false` never. */
            collapseBelow?: 'sm' | 'md' | 'lg' | false;
            /** Wording laid over the family's labels key by key. */
            labels?: Partial<DashboardGridLabels>;
            class?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        columns: 12,
        rowHeight: 56,
        editing: false,
        collapseBelow: 'md',
        labels: undefined,
        class: undefined,
    },
);

defineEmits<{
    /** The whole layout, in the model's order, after a drop or a resize that changed it. */
    (e: 'update:modelValue', value: T[]): void;
}>();

defineSlots<{
    /** A widget's content; the widget's label when not given. */
    item?(props: { item: T; editing: boolean; narrow: boolean }): unknown;
    /** The caller's controls at the end of a widget's edit strip. */
    chrome?(props: { item: T }): unknown;
    /** What an empty grid says, inside its box. */
    empty?(props: { editing: boolean }): unknown;
}>();

const contract = useFamilyLabels(DASHBOARD_GRID_LABELS);
const labels = computed<DashboardGridLabels>(() => ({
    ...contract.value,
    // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
    ...Object.fromEntries(Object.entries(props.labels ?? {}).filter(([, v]) => v !== undefined)),
}));
const uid = useId();
const root = ref<HTMLElement | null>(null);

/** The layout as it is drawn: the caller's, made valid. */
const drawn = computed<T[]>(() => normaliseLayout(props.modelValue, props.columns));
/** The widgets in the order they are in the document: reading order. */
const ordered = computed<T[]>(() => readingOrder(drawn.value));
const modelOf = (id: string) => props.modelValue.find((item) => item.id === id);

const collapse = computed(() =>
    props.collapseBelow === false ? null : dashboardGridCollapse(props.collapseBelow),
);

const gridStyle = computed(() => {
    const style: Record<string, string> = {
        '--dashboard-grid-columns': String(props.columns),
        '--dashboard-grid-row-height': `${props.rowHeight}px`,
    };
    if (props.editing) {
        const bottom = drawn.value.reduce((low, item) => Math.max(low, item.y + item.h), 0);
        style['--dashboard-grid-rows'] = String(bottom + 2);
    }
    return style;
});

function itemStyle(item: DashboardItem): Record<string, string> {
    return {
        '--dashboard-grid-column': `${item.x + 1} / span ${item.w}`,
        '--dashboard-grid-row': `${item.y + 1} / span ${item.h}`,
        '--dashboard-grid-span': `span ${item.h}`,
    };
}

function resizable(item: DashboardItem): boolean {
    const { minW, maxW, minH, maxH } = sizeLimits(item, props.columns);
    return minW !== maxW || minH !== maxH;
}

function moveName(item: DashboardItem): string {
    return formatLabel(labels.value.dashboardGridMoveHandle, {
        label: item.label,
        column: item.x + 1,
        columns: props.columns,
        row: item.y + 1,
    });
}

function resizeName(item: DashboardItem): string {
    return formatLabel(labels.value.dashboardGridResizeHandle, {
        label: item.label,
        width: item.w,
        height: item.h,
    });
}

/** Whether the grid is drawn in one column, measured after mount; never on a server. */
const measured = ref<number | null>(null);
const narrow = computed(() => {
    const below = props.collapseBelow;
    return below !== false && measured.value !== null && measured.value < BREAKPOINTS[below];
});
let observer: ResizeObserver | null = null;
onMounted(() => {
    const element = root.value;
    if (element === null || typeof ResizeObserver === 'undefined') return;
    observer = new ResizeObserver((entries) => {
        measured.value = entries[entries.length - 1]?.contentRect.width ?? null;
    });
    observer.observe(element);
});
onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
});
</script>

<template>
    <div ref="root" data-slot="dashboard-grid" :class="cn(DASHBOARD_GRID_ROOT, props.class)">
        <p
            v-if="props.editing && collapse !== null"
            data-slot="dashboard-grid-note"
            :class="cn(DASHBOARD_GRID_NOTE, collapse.note)"
        >
            {{ labels.dashboardGridNarrow }}
        </p>
        <div
            data-slot="dashboard-grid-grid"
            :role="props.editing ? 'group' : undefined"
            :aria-label="props.editing ? props.label : undefined"
            :class="
                cn(
                    DASHBOARD_GRID,
                    props.editing ? DASHBOARD_GRID_EDITING : undefined,
                    collapse?.grid,
                )
            "
            :style="gridStyle"
        >
            <template v-if="props.editing">
                <div
                    v-for="column in props.columns"
                    :key="`guide-${column}`"
                    data-slot="dashboard-grid-guide"
                    aria-hidden="true"
                    :class="cn(DASHBOARD_GRID_GUIDE, collapse?.wide)"
                    :style="{ gridColumn: String(column) }"
                />
            </template>
            <div
                v-if="ordered.length === 0"
                data-slot="dashboard-grid-empty"
                :class="
                    cn(
                        DASHBOARD_GRID_EMPTY,
                        props.editing ? DASHBOARD_GRID_EMPTY_EDITING : undefined,
                    )
                "
            >
                <slot name="empty" :editing="props.editing">{{ labels.dashboardGridEmpty }}</slot>
            </div>
            <div
                v-for="item in ordered"
                :key="item.id"
                data-slot="dashboard-grid-item"
                :data-item="item.id"
                :class="
                    cn(
                        DASHBOARD_GRID_ITEM,
                        props.editing ? DASHBOARD_GRID_ITEM_EDITING : undefined,
                        collapse?.item,
                    )
                "
                :style="itemStyle(item)"
            >
                <div
                    v-if="props.editing"
                    data-slot="dashboard-grid-strip"
                    :class="DASHBOARD_GRID_STRIP"
                >
                    <button
                        type="button"
                        data-slot="dashboard-grid-move"
                        :aria-label="moveName(item)"
                        :aria-describedby="`${uid}-move`"
                        :class="cn(DASHBOARD_GRID_MOVE, collapse?.wide)"
                    >
                        <GripVerticalIcon />
                    </button>
                    <div data-slot="dashboard-grid-chrome" :class="DASHBOARD_GRID_CHROME">
                        <slot name="chrome" :item="modelOf(item.id) ?? item" />
                    </div>
                </div>
                <div
                    data-slot="dashboard-grid-content"
                    :inert="props.editing || undefined"
                    :class="DASHBOARD_GRID_CONTENT"
                >
                    <slot
                        name="item"
                        :item="modelOf(item.id) ?? item"
                        :editing="props.editing"
                        :narrow="narrow"
                        >{{ item.label }}</slot
                    >
                </div>
                <button
                    v-if="props.editing && resizable(item)"
                    type="button"
                    data-slot="dashboard-grid-resize"
                    :aria-label="resizeName(item)"
                    :aria-describedby="`${uid}-resize`"
                    :class="cn(DASHBOARD_GRID_RESIZE, collapse?.wide)"
                >
                    <svg
                        viewBox="0 0 12 12"
                        aria-hidden="true"
                        :class="DASHBOARD_GRID_RESIZE_GLYPH"
                    >
                        <path d="M11 4L4 11M11 8L8 11" />
                    </svg>
                </button>
            </div>
        </div>
        <template v-if="props.editing">
            <span :id="`${uid}-move`" class="sr-only">{{
                labels.dashboardGridMoveInstructions
            }}</span>
            <span :id="`${uid}-resize`" class="sr-only">{{
                labels.dashboardGridResizeInstructions
            }}</span>
            <span
                data-slot="dashboard-grid-live"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                class="sr-only"
            />
        </template>
    </div>
</template>
