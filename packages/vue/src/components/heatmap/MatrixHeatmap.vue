<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    HEATMAP_CELL_HEIGHT,
    HEATMAP_CELL_RADIUS,
    HEATMAP_CELL_WIDTH,
    HEATMAP_LABELS,
    HEATMAP_RING_OFFSET,
    createNumberFormat,
    formatLabel,
    heatmapKeyAction,
    heatmapStep,
    heatmapStepRange,
    heatmapSteps,
    matrixHeatmapCells,
    matrixHeatmapLabelEvery,
} from '@noix-dev/brix-core';
import type { MatrixHeatmapCell } from '@noix-dev/brix-core';
import { computed, ref, useId, useSlots } from 'vue';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import {
    CHART_MARK_FOCUS,
    READOUT,
    READOUT_HEADING,
    READOUT_ROW,
    READOUT_SWATCH,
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
import {
    HEATMAP,
    HEATMAP_BODY,
    HEATMAP_BOX,
    HEATMAP_CELL,
    HEATMAP_CELLS,
    HEATMAP_COLUMN_NAME,
    HEATMAP_COLUMN_NAME_CENTRED,
    HEATMAP_ERROR,
    HEATMAP_HATCH_GROUND,
    HEATMAP_HATCH_STRIPE,
    HEATMAP_HEAD,
    HEATMAP_KEY,
    HEATMAP_KEY_NO_DATA,
    HEATMAP_NO_DATA_SWATCH,
    HEATMAP_KEY_SWATCH,
    HEATMAP_LOADING_CELL,
    HEATMAP_NUMBER,
    HEATMAP_NUMBER_HEAD,
    HEATMAP_PLATE,
    HEATMAP_PLOT,
    HEATMAP_PRINT_HIDDEN,
    HEATMAP_READOUT_STEP,
    HEATMAP_RING,
    HEATMAP_RETRY,
    HEATMAP_ROW_NAME,
    HEATMAP_ROW_NAMES,
    HEATMAP_SCROLL,
    HEATMAP_STEP_FILL,
    HEATMAP_STEP_SWATCH,
    HEATMAP_SVG,
    HEATMAP_TABLE_BUTTON,
    HEATMAP_TABLE_HIDDEN,
    HEATMAP_TABLE_PRINT,
    HEATMAP_VALUES,
    HEATMAP_VALUE_CELL,
} from './heatmapClasses';
import { useHeatmapMarks } from './heatmapMarks';
import {
    heatmapBoxStyle,
    heatmapLength,
    heatmapNamesWidth,
    heatmapPatternId,
    heatmapRingStyle,
} from './heatmapPlace';
import type { HeatmapCategory } from './heatmapTypes';
import type { MatrixHeatmapProps } from './props';

/**
 * A matrix heatmap: a number for each pair of two categories (a weekday by an hour, a part by a
 * bench), the rows down its side and the columns across its top in the reading direction, on its
 * own card box. Each cell takes a step of the sequential scale: zero is `--muted`, the four steps
 * above it `--sequential` at 30, 53, 77 and 100 % over the card (a theme's `--primary`, unless it
 * binds that optional role), as equal ranges of the largest value
 * or by the caller's three `thresholds` (core's `heatmapSteps`); a `null` cell has no data and is
 * drawn hatched, and a cell missing from `values` is zero. No cell carries text unless
 * `showValues` prints each value above zero on a card plate over its cell, because no ink is
 * readable on every step. The key under the drawing reads Less, the five steps, More and No data.
 *
 * The cells are one tab stop, a grid with a roving `tabindex` that starts on the first cell: the
 * arrows move a cell (ArrowLeft and ArrowRight in the reading direction), Home and End go to the
 * row's ends and Ctrl with them to the first and the last cell, all clamping (core's
 * `heatmapKeyAction`); Enter or Space calls `cell-press` once, where it is listened for, and is
 * otherwise left to the page. Escape lets the held cell go and is hidden from a dialog or a panel
 * round the chart; the next Escape is theirs. A polite status line says the cell the keyboard
 * reaches ("Tuesday, 11: 6"); the held cell's readout opens beside it with its value and its step,
 * and the focused cell takes a 2px ring past a 1px gap of the card, drawn over every cell. A pointer
 * reads a cell out and says nothing. At the touch size the cells are at least 44 by 36px and the
 * columns scroll sideways while the row names stay put.
 *
 * Behind the drawing a data table holds every value, a row per row, for a screen reader; where
 * `cell-press` is listened for, each value in it is a button, out of the tab order while the table
 * is hidden. `table="toggle"` adds a Chart and Table choice that draws the table in the chart's
 * place, and `printTable` prints it under the drawing. On paper the chart keeps its colours and
 * leaves off the readout, the ring and the choice. `loading`, `error` and a matrix with no row or
 * no column draw their own states; `retry`, where it is listened for, adds "Try again" to the
 * error. Nothing moves.
 */
const props = withDefaults(
    defineProps<MatrixHeatmapProps & /* @vue-ignore */ ElementPassThrough>(),
    {
        showValues: false,
        thresholds: undefined,
        formatValue: undefined,
        valueLabel: undefined,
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
    /** A cell was pressed, by Enter, Space or a click: its row, its column and its value. */
    (e: 'cell-press', row: HeatmapCategory, column: HeatmapCategory, value: number | null): void;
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

const labels = useFamilyLabels(HEATMAP_LABELS);
const language = useUiLanguage();
const listened = useListened();
const id = useId();
const hatchId = heatmapPatternId(id);
const summaryId = `${hatchId}-summary`;

const view = ref<'chart' | 'table'>('chart');
const grid = ref<SVGGElement | null>(null);
const boxEl = ref<HTMLElement | null>(null);
const scroller = ref<HTMLElement | null>(null);

const locale = computed(() => props.locale ?? language.value);
const layout = computed(() => matrixHeatmapCells(props.rows.length, props.columns.length));
const numbers = computed(() => createNumberFormat(locale.value));

/** A cell's value: its number, `null` for no data, and 0 for a cell missing from `values`. */
function valueOf(index: number): number | null {
    if (index >= props.values.length) return 0;
    const value = props.values[index];
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

const scale = computed(() =>
    heatmapSteps(
        layout.value.cells.map((cell) => valueOf(cell.index)),
        props.thresholds,
    ),
);

function valueText(value: number | null): string {
    if (value === null) return labels.value.heatmapNoData;
    return props.formatValue ? props.formatValue(value) : numbers.value.format(value);
}

const cells = computed(() =>
    layout.value.cells.map((cell) => {
        const value = valueOf(cell.index);
        const row = props.rows[cell.row]!;
        const column = props.columns[cell.column]!;
        const text = valueText(value);
        const step = heatmapStep(value, scale.value);
        return {
            cell,
            row,
            column,
            value,
            step,
            text,
            // A plate is worked out once with the data, never while a pointer moves: zero has
            // none, because the `--muted` step under it is its own answer (X-4 A).
            plate:
                props.showValues && step > 0
                    ? {
                          text,
                          style: heatmapBoxStyle(
                              box(cell),
                              layout.value.width,
                              layout.value.height,
                          ),
                      }
                    : null,
            heading: formatLabel(labels.value.heatmapCellHeading, {
                row: row.label,
                column: column.label,
            }),
            name: formatLabel(labels.value.heatmapCell, {
                row: row.label,
                column: column.label,
                value: text,
            }),
        };
    }),
);

const gridRows = computed(() =>
    props.rows.map((_row, index) =>
        cells.value.slice(index * props.columns.length, (index + 1) * props.columns.length),
    ),
);

const every = computed(() => matrixHeatmapLabelEvery(props.columns.map((column) => column.label)));

const marks = useHeatmapMarks({
    count: computed(() => cells.value.length),
    initial: computed(() => 0),
    keyAction: (event, from, rtl) =>
        heatmapKeyAction(
            event,
            from,
            { rows: props.rows.length, columns: props.columns.length },
            rtl,
        ),
    nameOf: (index) => cells.value[index]?.name ?? '',
    canPress: () => listened('onCellPress'),
    press: (index) => {
        const cell = cells.value[index];
        if (cell) emit('cell-press', cell.row, cell.column, cell.value);
    },
    grid,
    box: boxEl,
    scroller,
});

const empty = computed(() => props.rows.length === 0 || props.columns.length === 0);

const summaryText = computed(() =>
    props.summary !== undefined
        ? props.summary
        : formatLabel(labels.value.heatmapMatrixSummary, {
              rows: props.rows.length,
              columns: props.columns.length,
              max: valueText(scale.value.max),
          }),
);

const held = computed(() => cells.value[marks.active.value] ?? null);
const heldStep = computed(() => {
    const cell = held.value;
    if (!cell || cell.step < 1) return null;
    const range = heatmapStepRange(cell.step, scale.value);
    return range
        ? formatLabel(labels.value.heatmapStep, {
              from: numbers.value.format(range.from),
              to: numbers.value.format(range.to),
              max: numbers.value.format(scale.value.max),
          })
        : null;
});

function box(cell: MatrixHeatmapCell) {
    return { x: cell.x, y: cell.y, width: HEATMAP_CELL_WIDTH, height: HEATMAP_CELL_HEIGHT };
}

const ringCell = computed(() => cells.value[marks.ring.value] ?? null);

/**
 * A cell's index where it is in the row, else -1: a row is drawn again only with its data, or where
 * the held cell or the tab stop is in it, so a pointer moving over the matrix draws one or two rows.
 */
function inRow(index: number, row: number): number {
    return Math.floor(index / props.columns.length) === row && index >= 0 ? index : -1;
}

function fillOf(step: number): string | undefined {
    return step < 0 ? `url(#${hatchId})` : undefined;
}

const loadingLayout = computed(() =>
    layout.value.cells.length > 0 ? layout.value : matrixHeatmapCells(6, 11),
);
</script>

<template>
    <div
        data-slot="matrix-heatmap"
        role="group"
        :aria-label="props.label"
        :aria-describedby="props.loading || props.error || empty ? undefined : summaryId"
        :aria-busy="props.loading ? 'true' : undefined"
        :class="cn(HEATMAP, props.class)"
    >
        <div
            v-if="props.table === 'toggle' && !props.loading && !props.error && !empty"
            data-slot="heatmap-head"
            :class="HEATMAP_HEAD"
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
        <div v-if="props.loading" data-slot="heatmap-loading" :class="HEATMAP_BOX">
            <span role="status" class="sr-only">{{ labels.chartLoading }}</span>
            <svg
                :viewBox="`0 0 ${loadingLayout.width} ${loadingLayout.height}`"
                aria-hidden="true"
                :class="HEATMAP_SVG"
                :style="{
                    width: heatmapLength(loadingLayout.width),
                    height: heatmapLength(loadingLayout.height),
                }"
            >
                <rect
                    v-for="cell in loadingLayout.cells"
                    :key="cell.index"
                    :x="cell.x"
                    :y="cell.y"
                    :width="HEATMAP_CELL_WIDTH"
                    :height="HEATMAP_CELL_HEIGHT"
                    :class="cn(HEATMAP_CELL, HEATMAP_LOADING_CELL)"
                />
            </svg>
        </div>
        <div
            v-else-if="props.error"
            data-slot="heatmap-error"
            role="alert"
            :class="cn(HEATMAP_BOX, HEATMAP_ERROR)"
        >
            <span>{{ props.error }}</span>
            <button
                v-if="listened('onRetry')"
                type="button"
                :class="HEATMAP_RETRY"
                @click="emit('retry')"
            >
                {{ labels.statTileRetry }}
            </button>
        </div>
        <template v-else-if="empty">
            <slot v-if="showEmptySlot" name="empty" />
            <EmptyState v-else :title="labels.chartEmptyTitle" />
        </template>
        <template v-else>
            <p :id="summaryId" data-slot="heatmap-summary" class="sr-only">{{ summaryText }}</p>
            <span data-slot="heatmap-status" role="status" aria-live="polite" class="sr-only">{{
                marks.status.value
            }}</span>
            <div v-if="view === 'chart'" ref="boxEl" data-slot="heatmap-box" :class="HEATMAP_BOX">
                <div :class="HEATMAP_BODY">
                    <div
                        data-slot="heatmap-row-names"
                        aria-hidden="true"
                        :class="HEATMAP_ROW_NAMES"
                        :style="{
                            width: heatmapNamesWidth(props.rows.map((row) => row.label)),
                            height: heatmapLength(layout.height),
                        }"
                    >
                        <span
                            v-for="(row, index) in props.rows"
                            :key="row.id"
                            :class="HEATMAP_ROW_NAME"
                            :style="{
                                top: `${((cells[index * props.columns.length]!.cell.y + HEATMAP_CELL_HEIGHT / 2) / layout.height) * 100}%`,
                            }"
                            >{{ row.label }}</span
                        >
                    </div>
                    <div ref="scroller" data-slot="heatmap-scroll" :class="HEATMAP_SCROLL">
                        <div
                            data-slot="heatmap-plot"
                            :class="HEATMAP_PLOT"
                            :style="{
                                width: heatmapLength(layout.width),
                                height: heatmapLength(layout.height),
                            }"
                        >
                            <template v-for="(column, index) in props.columns" :key="column.id">
                                <span
                                    v-if="index % every === 0"
                                    aria-hidden="true"
                                    :class="cn(HEATMAP_COLUMN_NAME, HEATMAP_COLUMN_NAME_CENTRED)"
                                    :style="{
                                        insetInlineStart: `${(cells[index]!.cell.x / layout.width) * 100}%`,
                                        width: `${(HEATMAP_CELL_WIDTH / layout.width) * 100}%`,
                                    }"
                                    >{{ column.label }}</span
                                >
                            </template>
                            <svg
                                :viewBox="`0 0 ${layout.width} ${layout.height}`"
                                :class="HEATMAP_SVG"
                            >
                                <defs>
                                    <pattern
                                        :id="hatchId"
                                        width="6"
                                        height="6"
                                        patternUnits="userSpaceOnUse"
                                        patternTransform="rotate(45)"
                                    >
                                        <rect width="6" height="6" :class="HEATMAP_HATCH_GROUND" />
                                        <rect
                                            width="2.4"
                                            height="6"
                                            fill-opacity="0.35"
                                            :class="HEATMAP_HATCH_STRIPE"
                                        />
                                    </pattern>
                                </defs>
                                <g :class="HEATMAP_CELLS">
                                    <g
                                        ref="grid"
                                        data-slot="heatmap-grid"
                                        role="grid"
                                        :aria-label="props.label"
                                        :aria-rowcount="props.rows.length"
                                        :aria-colcount="props.columns.length"
                                        @keydown="marks.onKeydown"
                                        @focusout="marks.onFocusOut"
                                        @pointerdown="marks.onPointerDown"
                                        @pointerleave="marks.onPointerLeave"
                                    >
                                        <g
                                            v-for="(row, rowIndex) in gridRows"
                                            :key="props.rows[rowIndex]!.id"
                                            v-memo="[
                                                row,
                                                inRow(marks.active.value, rowIndex),
                                                inRow(marks.stop.value, rowIndex),
                                            ]"
                                            role="row"
                                            :aria-rowindex="rowIndex + 1"
                                        >
                                            <rect
                                                v-for="cell in row"
                                                :key="cell.cell.index"
                                                :ref="
                                                    (element) =>
                                                        marks.markRef(element, cell.cell.index)
                                                "
                                                data-slot="heatmap-cell"
                                                :data-step="cell.step"
                                                :data-active="
                                                    cell.cell.index === marks.active.value
                                                        ? ''
                                                        : undefined
                                                "
                                                role="gridcell"
                                                :aria-colindex="cell.cell.column + 1"
                                                :aria-label="cell.name"
                                                :tabindex="marks.tabIndexOf(cell.cell.index)"
                                                :x="cell.cell.x"
                                                :y="cell.cell.y"
                                                :width="HEATMAP_CELL_WIDTH"
                                                :height="HEATMAP_CELL_HEIGHT"
                                                :style="{ fill: fillOf(cell.step) }"
                                                :class="
                                                    cn(
                                                        HEATMAP_CELL,
                                                        cell.step >= 0 &&
                                                            HEATMAP_STEP_FILL[cell.step],
                                                    )
                                                "
                                                @focus="marks.onFocus(cell.cell.index)"
                                                @pointerenter="
                                                    marks.onPointerEnter(cell.cell.index)
                                                "
                                                @click="marks.onClick(cell.cell.index)"
                                            />
                                        </g>
                                    </g>
                                    <rect
                                        v-if="ringCell"
                                        data-slot="heatmap-focus"
                                        aria-hidden="true"
                                        :x="ringCell.cell.x - HEATMAP_RING_OFFSET"
                                        :y="ringCell.cell.y - HEATMAP_RING_OFFSET"
                                        :width="HEATMAP_CELL_WIDTH + HEATMAP_RING_OFFSET * 2"
                                        :height="HEATMAP_CELL_HEIGHT + HEATMAP_RING_OFFSET * 2"
                                        rx="4.5"
                                        :style="
                                            heatmapRingStyle(
                                                box(ringCell.cell),
                                                HEATMAP_RING_OFFSET,
                                                HEATMAP_CELL_RADIUS,
                                                4.5,
                                            )
                                        "
                                        :class="
                                            cn(CHART_MARK_FOCUS, HEATMAP_RING, HEATMAP_PRINT_HIDDEN)
                                        "
                                    />
                                </g>
                            </svg>
                            <template v-if="props.showValues">
                                <!-- Drawn again only with the data, never while a pointer moves. -->
                                <div
                                    v-memo="[cells]"
                                    data-slot="heatmap-values"
                                    aria-hidden="true"
                                    :class="HEATMAP_VALUES"
                                >
                                    <template v-for="cell in cells" :key="cell.cell.index">
                                        <span
                                            v-if="cell.plate"
                                            :class="HEATMAP_VALUE_CELL"
                                            :style="cell.plate.style"
                                        >
                                            <span
                                                data-slot="heatmap-plate"
                                                :class="HEATMAP_PLATE"
                                                >{{ cell.plate.text }}</span
                                            >
                                        </span>
                                    </template>
                                </div>
                            </template>
                        </div>
                    </div>
                </div>
                <div
                    v-if="held"
                    data-slot="heatmap-readout"
                    aria-hidden="true"
                    :class="cn(READOUT, HEATMAP_PRINT_HIDDEN)"
                    :style="marks.readoutStyle.value"
                >
                    <span :class="READOUT_HEADING">{{ held.heading }}</span>
                    <span :class="READOUT_ROW">
                        <span
                            :class="
                                cn(
                                    READOUT_SWATCH,
                                    held.step >= 0
                                        ? HEATMAP_STEP_SWATCH[held.step]
                                        : HEATMAP_NO_DATA_SWATCH,
                                )
                            "
                        />
                        <span>{{ props.valueLabel ?? labels.heatmapValue }}</span>
                        <span :class="READOUT_VALUE">{{ held.text }}</span>
                    </span>
                    <span v-if="heldStep" :class="HEATMAP_READOUT_STEP">{{ heldStep }}</span>
                </div>
                <div data-slot="heatmap-key" aria-hidden="true" :class="HEATMAP_KEY">
                    <span>{{ labels.heatmapLess }}</span>
                    <span
                        v-for="(swatch, step) in HEATMAP_STEP_SWATCH"
                        :key="step"
                        :class="cn(HEATMAP_KEY_SWATCH, swatch)"
                    />
                    <span>{{ labels.heatmapMore }}</span>
                    <span
                        :class="cn(HEATMAP_KEY_SWATCH, HEATMAP_NO_DATA_SWATCH, HEATMAP_KEY_NO_DATA)"
                    />
                    <span>{{ labels.heatmapNoData }}</span>
                </div>
            </div>
            <!-- Drawn again only with the data and the view, never while a pointer moves. -->
            <Table
                v-memo="[
                    cells,
                    gridRows,
                    view,
                    props.printTable,
                    props.label,
                    labels,
                    listened('onCellPress'),
                ]"
                :container-class="
                    cn(
                        view === 'chart' && HEATMAP_TABLE_HIDDEN,
                        view === 'chart' && props.printTable && HEATMAP_TABLE_PRINT,
                    )
                "
            >
                <TableCaption>{{
                    formatLabel(labels.chartTableCaption, { label: props.label })
                }}</TableCaption>
                <TableHeader>
                    <TableRow>
                        <TableCell />
                        <TableHead
                            v-for="column in props.columns"
                            :key="column.id"
                            :class="HEATMAP_NUMBER_HEAD"
                            >{{ column.label }}</TableHead
                        >
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="(row, rowIndex) in gridRows" :key="props.rows[rowIndex]!.id">
                        <TableHead>{{ props.rows[rowIndex]!.label }}</TableHead>
                        <TableCell
                            v-for="cell in row"
                            :key="cell.cell.index"
                            :class="HEATMAP_NUMBER"
                        >
                            <button
                                v-if="listened('onCellPress')"
                                type="button"
                                :aria-label="cell.name"
                                :tabindex="view === 'chart' ? -1 : undefined"
                                :class="HEATMAP_TABLE_BUTTON"
                                @click="emit('cell-press', cell.row, cell.column, cell.value)"
                            >
                                {{ cell.text }}
                            </button>
                            <template v-else>{{ cell.text }}</template>
                        </TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </template>
    </div>
</template>
