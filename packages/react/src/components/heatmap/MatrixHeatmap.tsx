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
import { memo, useId, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import {
    CHART_MARK_FOCUS,
    READOUT,
    READOUT_HEADING,
    READOUT_ROW,
    READOUT_SWATCH,
    READOUT_VALUE,
} from '../../lib/chartReadout';
import { useFamilyLabels } from '../../lib/familyLabels';
import { EmptyState } from '../empty-state';
import { SegmentedChoice } from '../segmented-choice';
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
    HEATMAP_KEY_SWATCH,
    HEATMAP_LOADING_CELL,
    HEATMAP_NO_DATA_SWATCH,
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
import {
    heatmapBoxStyle,
    heatmapLength,
    heatmapNamesWidth,
    heatmapPatternId,
    heatmapRingStyle,
} from './heatmapPlace';
import type { HeatmapCategory } from './heatmapTypes';
import { useHeatmapMarks } from './useHeatmapMarks';

export type MatrixHeatmapProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** What the chart shows when there is no data; an empty state by default. */
    empty?: ReactNode;
    /** The chart's name, which the grid, the table's caption and the summary carry. */
    label: string;
    /** The rows, top to bottom. */
    rows: HeatmapCategory[];
    /** The columns, in the reading direction. */
    columns: HeatmapCategory[];
    /** The values, row-major (`row * columns.length + column`), a number or `null`. */
    values: Array<number | null>;
    /** Prints each value above zero on a card plate over its cell. */
    showValues?: boolean;
    /** Three rising upper bounds of the first three steps; equal ranges when not given. */
    thresholds?: number[];
    /** Turns a value into text; the number in `locale` when not given. */
    formatValue?: (value: number) => string;
    /** The value's name, in the readout; "Value" when not given. */
    valueLabel?: string;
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
     * The locale numbers are written in; the provided language (`UiLanguageProvider`) when not
     * given, else the runtime's own.
     */
    locale?: string;
    /** A cell was pressed, by Enter, Space or a click: its row, its column and its value. */
    onCellPress?: (row: HeatmapCategory, column: HeatmapCategory, value: number | null) => void;
    /** The error's "Try again" was pressed; without it the error draws no button. */
    onRetry?: () => void;
};

const box = (cell: MatrixHeatmapCell) => ({
    x: cell.x,
    y: cell.y,
    width: HEATMAP_CELL_WIDTH,
    height: HEATMAP_CELL_HEIGHT,
});

/** A cell as drawn: its place, its categories, its value, its step and its words. */
interface MatrixCellData {
    cell: MatrixHeatmapCell;
    row: HeatmapCategory;
    column: HeatmapCategory;
    value: number | null;
    step: number;
    text: string;
    heading: string;
    name: string;
}

/** A value on its card plate over its cell, with `showValues`. */
interface MatrixPlate {
    index: number;
    text: string;
    style: Record<string, string>;
}

/**
 * A row of cells, drawn again only with its data, or where the held cell or the tab stop is in
 * it, so a pointer moving over the matrix draws one or two rows, never every cell.
 */
const MatrixRowCells = memo(function MatrixRowCells({
    cells,
    rowIndex,
    active,
    stop,
    hatchId,
    attach,
    onFocus,
    onPointerEnter,
    onClick,
}: {
    cells: MatrixCellData[];
    rowIndex: number;
    /** The held cell and the tab stop where they are in this row, else -1. */
    active: number;
    stop: number;
    hatchId: string;
    attach: (index: number) => ((element: SVGElement | null) => void) | undefined;
    onFocus: (index: number) => void;
    onPointerEnter: (index: number) => void;
    onClick: (index: number) => void;
}) {
    return (
        <g role="row" aria-rowindex={rowIndex + 1}>
            {cells.map((cell) => (
                <rect
                    key={cell.cell.index}
                    ref={attach(cell.cell.index)}
                    data-slot="heatmap-cell"
                    data-step={cell.step}
                    data-active={cell.cell.index === active ? '' : undefined}
                    role="gridcell"
                    aria-colindex={cell.cell.column + 1}
                    aria-label={cell.name}
                    tabIndex={cell.cell.index === stop ? 0 : -1}
                    x={cell.cell.x}
                    y={cell.cell.y}
                    width={HEATMAP_CELL_WIDTH}
                    height={HEATMAP_CELL_HEIGHT}
                    style={cell.step < 0 ? { fill: `url(#${hatchId})` } : undefined}
                    className={cn(HEATMAP_CELL, cell.step >= 0 && HEATMAP_STEP_FILL[cell.step])}
                    onFocus={() => onFocus(cell.cell.index)}
                    onPointerEnter={() => onPointerEnter(cell.cell.index)}
                    onClick={() => onClick(cell.cell.index)}
                />
            ))}
        </g>
    );
});

/** The plates, drawn again only with the data, never while a pointer moves. */
const MatrixPlates = memo(function MatrixPlates({ plates }: { plates: MatrixPlate[] }) {
    return (
        <div data-slot="heatmap-values" aria-hidden="true" className={HEATMAP_VALUES}>
            {plates.map((plate) => (
                <span key={plate.index} className={HEATMAP_VALUE_CELL} style={plate.style}>
                    <span data-slot="heatmap-plate" className={HEATMAP_PLATE}>
                        {plate.text}
                    </span>
                </span>
            ))}
        </div>
    );
});

/** The data table, drawn again only with the data and the view, never while a pointer moves. */
const MatrixTable = memo(function MatrixTable({
    caption,
    columns,
    rows,
    gridRows,
    view,
    printTable,
    onCellPress,
}: {
    caption: string;
    columns: HeatmapCategory[];
    rows: HeatmapCategory[];
    gridRows: MatrixCellData[][];
    view: 'chart' | 'table';
    printTable: boolean;
    onCellPress: MatrixHeatmapProps['onCellPress'];
}) {
    return (
        <Table
            containerClass={cn(
                view === 'chart' && HEATMAP_TABLE_HIDDEN,
                view === 'chart' && printTable && HEATMAP_TABLE_PRINT,
            )}
        >
            <TableCaption>{caption}</TableCaption>
            <TableHeader>
                <TableRow>
                    <TableCell />
                    {columns.map((column) => (
                        <TableHead key={column.id} className={HEATMAP_NUMBER_HEAD}>
                            {column.label}
                        </TableHead>
                    ))}
                </TableRow>
            </TableHeader>
            <TableBody>
                {gridRows.map((row, rowIndex) => (
                    <TableRow key={rows[rowIndex]!.id}>
                        <TableHead>{rows[rowIndex]!.label}</TableHead>
                        {row.map((cell) => (
                            <TableCell key={cell.cell.index} className={HEATMAP_NUMBER}>
                                {onCellPress ? (
                                    <button
                                        type="button"
                                        aria-label={cell.name}
                                        tabIndex={view === 'chart' ? -1 : undefined}
                                        className={HEATMAP_TABLE_BUTTON}
                                        onClick={() =>
                                            onCellPress(cell.row, cell.column, cell.value)
                                        }
                                    >
                                        {cell.text}
                                    </button>
                                ) : (
                                    cell.text
                                )}
                            </TableCell>
                        ))}
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
});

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
 * The cells are one tab stop, a grid with a roving `tabIndex` that starts on the first cell: the
 * arrows move a cell (ArrowLeft and ArrowRight in the reading direction), Home and End go to the
 * row's ends and Ctrl with them to the first and the last cell, all clamping (core's
 * `heatmapKeyAction`); Enter or Space calls `onCellPress` once, where it is given, and is otherwise
 * left to the page. Escape lets the held cell go and is hidden from a dialog or a panel round the
 * chart; the next Escape is theirs. A polite status line says the cell the keyboard reaches
 * ("Tuesday, 11: 6"); the held cell's readout opens beside it with its value and its step, and the
 * focused cell takes a 2px ring past a 1px gap of the card, drawn over every cell. A pointer reads
 * a cell out and says nothing. At the touch size the cells are at least 44 by 36px and the columns
 * scroll sideways while the row names stay put.
 *
 * Behind the drawing a data table holds every value, a row per row, for a screen reader; where
 * `onCellPress` is given, each value in it is a button, out of the tab order while the table is
 * hidden. `table="toggle"` adds a Chart and Table choice that draws the table in the chart's place,
 * and `printTable` prints it under the drawing. On paper the chart keeps its colours and leaves off
 * the readout, the ring and the choice. `loading`, `error` and a matrix with no row or no column
 * draw their own states; `onRetry` adds "Try again" to the error. Nothing moves.
 *
 * Give `values`, `rows`, `columns`, `thresholds` and `formatValue` as stable references (state, a
 * memo or a module constant): the chart draws a row of cells again only when its data changes, and
 * an inline array or function is new data on every render of the parent, which draws every row
 * again.
 */
export function MatrixHeatmap({
    label,
    rows,
    columns,
    values,
    showValues = false,
    thresholds,
    formatValue,
    valueLabel,
    table = 'hidden',
    printTable = false,
    loading = false,
    error,
    summary,
    locale: localeProp,
    onCellPress,
    onRetry,
    empty: emptyNode,
    className,
    ...rest
}: MatrixHeatmapProps) {
    const labels = useFamilyLabels(HEATMAP_LABELS);
    const provided = useUiLanguage();
    const locale = localeProp ?? provided;
    const hatchId = heatmapPatternId(useId());
    const summaryId = `${hatchId}-summary`;

    const [view, setView] = useState<'chart' | 'table'>('chart');
    const grid = useRef<SVGGElement | null>(null);
    const boxEl = useRef<HTMLDivElement | null>(null);

    const layout = useMemo(
        () => matrixHeatmapCells(rows.length, columns.length),
        [rows.length, columns.length],
    );
    const numbers = useMemo(() => createNumberFormat(locale), [locale]);

    // The data is worked out once for each change of it, never while a pointer moves.
    const { scale, cells } = useMemo(() => {
        /** A cell's value: its number, `null` for no data, and 0 for one missing from `values`. */
        const valueOf = (index: number): number | null => {
            if (index >= values.length) return 0;
            const value = values[index];
            return typeof value === 'number' && Number.isFinite(value) ? value : null;
        };
        const textOf = (value: number | null): string => {
            if (value === null) return labels.heatmapNoData;
            return formatValue ? formatValue(value) : numbers.format(value);
        };
        const steps = heatmapSteps(
            layout.cells.map((cell) => valueOf(cell.index)),
            thresholds,
        );
        const drawn: MatrixCellData[] = layout.cells.map((cell) => {
            const value = valueOf(cell.index);
            const row = rows[cell.row]!;
            const column = columns[cell.column]!;
            const text = textOf(value);
            const step = heatmapStep(value, steps);
            return {
                cell,
                row,
                column,
                value,
                step,
                text,
                heading: formatLabel(labels.heatmapCellHeading, {
                    row: row.label,
                    column: column.label,
                }),
                name: formatLabel(labels.heatmapCell, {
                    row: row.label,
                    column: column.label,
                    value: text,
                }),
            };
        });
        return { scale: steps, cells: drawn };
    }, [layout, values, thresholds, rows, columns, labels, formatValue, numbers]);
    const valueText = (value: number | null): string => {
        if (value === null) return labels.heatmapNoData;
        return formatValue ? formatValue(value) : numbers.format(value);
    };

    const gridRows = useMemo(
        () =>
            rows.map((_, index) =>
                cells.slice(index * columns.length, (index + 1) * columns.length),
            ),
        [cells, rows, columns.length],
    );
    // A plate is worked out once with the data: zero has none, because the `--muted` step under it
    // is its own answer (X-4 A).
    const plates = useMemo(
        () =>
            showValues
                ? cells
                      .filter((cell) => cell.step > 0)
                      .map((cell) => ({
                          index: cell.cell.index,
                          text: cell.text,
                          style: heatmapBoxStyle(box(cell.cell), layout.width, layout.height),
                      }))
                : [],
        [cells, showValues, layout],
    );
    const every = matrixHeatmapLabelEvery(columns.map((column) => column.label));

    const marks = useHeatmapMarks({
        count: cells.length,
        initial: 0,
        keyAction: (event, from, rtl) =>
            heatmapKeyAction(event, from, { rows: rows.length, columns: columns.length }, rtl),
        nameOf: (index) => cells[index]?.name ?? '',
        press: onCellPress
            ? (index) => {
                  const cell = cells[index];
                  if (cell) onCellPress(cell.row, cell.column, cell.value);
              }
            : undefined,
        grid,
        box: boxEl,
    });
    const { attachScroller } = marks;

    const empty = rows.length === 0 || columns.length === 0;
    const summaryText =
        summary !== undefined
            ? summary
            : formatLabel(labels.heatmapMatrixSummary, {
                  rows: rows.length,
                  columns: columns.length,
                  max: valueText(scale.max),
              });

    const held = cells[marks.active] ?? null;
    const heldRange = held && held.step >= 1 ? heatmapStepRange(held.step, scale) : null;
    const heldStep = heldRange
        ? formatLabel(labels.heatmapStep, {
              from: numbers.format(heldRange.from),
              to: numbers.format(heldRange.to),
              max: numbers.format(scale.max),
          })
        : null;
    const ringCell = cells[marks.ring] ?? null;
    const loadingLayout = layout.cells.length > 0 ? layout : matrixHeatmapCells(6, 11);

    let body: ReactNode;
    if (loading) {
        body = (
            <div data-slot="heatmap-loading" className={HEATMAP_BOX}>
                <span role="status" className="sr-only">
                    {labels.chartLoading}
                </span>
                <svg
                    viewBox={`0 0 ${loadingLayout.width} ${loadingLayout.height}`}
                    aria-hidden="true"
                    className={HEATMAP_SVG}
                    style={{
                        width: heatmapLength(loadingLayout.width),
                        height: heatmapLength(loadingLayout.height),
                    }}
                >
                    {loadingLayout.cells.map((cell) => (
                        <rect
                            key={cell.index}
                            x={cell.x}
                            y={cell.y}
                            width={HEATMAP_CELL_WIDTH}
                            height={HEATMAP_CELL_HEIGHT}
                            className={cn(HEATMAP_CELL, HEATMAP_LOADING_CELL)}
                        />
                    ))}
                </svg>
            </div>
        );
    } else if (error) {
        body = (
            <div data-slot="heatmap-error" role="alert" className={cn(HEATMAP_BOX, HEATMAP_ERROR)}>
                <span>{error}</span>
                {onRetry ? (
                    <button type="button" className={HEATMAP_RETRY} onClick={() => onRetry()}>
                        {labels.statTileRetry}
                    </button>
                ) : null}
            </div>
        );
    } else if (empty) {
        body = nodeOr(emptyNode, <EmptyState title={labels.chartEmptyTitle} />);
    } else {
        body = (
            <>
                <p id={summaryId} data-slot="heatmap-summary" className="sr-only">
                    {summaryText}
                </p>
                <span
                    data-slot="heatmap-status"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {marks.status}
                </span>
                {view === 'chart' ? (
                    <div ref={boxEl} data-slot="heatmap-box" className={HEATMAP_BOX}>
                        <div className={HEATMAP_BODY}>
                            <div
                                data-slot="heatmap-row-names"
                                aria-hidden="true"
                                className={HEATMAP_ROW_NAMES}
                                style={{
                                    width: heatmapNamesWidth(rows.map((row) => row.label)),
                                    height: heatmapLength(layout.height),
                                }}
                            >
                                {rows.map((row, index) => (
                                    <span
                                        key={row.id}
                                        className={HEATMAP_ROW_NAME}
                                        style={{
                                            top: `${((cells[index * columns.length]!.cell.y + HEATMAP_CELL_HEIGHT / 2) / layout.height) * 100}%`,
                                        }}
                                    >
                                        {row.label}
                                    </span>
                                ))}
                            </div>
                            <div
                                ref={attachScroller}
                                data-slot="heatmap-scroll"
                                className={HEATMAP_SCROLL}
                            >
                                <div
                                    data-slot="heatmap-plot"
                                    className={HEATMAP_PLOT}
                                    style={{
                                        width: heatmapLength(layout.width),
                                        height: heatmapLength(layout.height),
                                    }}
                                >
                                    {columns.map((column, index) =>
                                        index % every === 0 ? (
                                            <span
                                                key={column.id}
                                                aria-hidden="true"
                                                className={cn(
                                                    HEATMAP_COLUMN_NAME,
                                                    HEATMAP_COLUMN_NAME_CENTRED,
                                                )}
                                                style={{
                                                    insetInlineStart: `${(cells[index]!.cell.x / layout.width) * 100}%`,
                                                    width: `${(HEATMAP_CELL_WIDTH / layout.width) * 100}%`,
                                                }}
                                            >
                                                {column.label}
                                            </span>
                                        ) : null,
                                    )}
                                    <svg
                                        viewBox={`0 0 ${layout.width} ${layout.height}`}
                                        className={HEATMAP_SVG}
                                    >
                                        <defs>
                                            <pattern
                                                id={hatchId}
                                                width="6"
                                                height="6"
                                                patternUnits="userSpaceOnUse"
                                                patternTransform="rotate(45)"
                                            >
                                                <rect
                                                    width="6"
                                                    height="6"
                                                    className={HEATMAP_HATCH_GROUND}
                                                />
                                                <rect
                                                    width="2.4"
                                                    height="6"
                                                    fillOpacity="0.35"
                                                    className={HEATMAP_HATCH_STRIPE}
                                                />
                                            </pattern>
                                        </defs>
                                        <g className={HEATMAP_CELLS}>
                                            <g
                                                ref={grid}
                                                data-slot="heatmap-grid"
                                                role="grid"
                                                aria-label={label}
                                                aria-rowcount={rows.length}
                                                aria-colcount={columns.length}
                                                onKeyDown={marks.onKeyDown}
                                                onBlur={marks.onBlur}
                                                onPointerDown={marks.onPointerDown}
                                                onPointerLeave={marks.onPointerLeave}
                                            >
                                                {gridRows.map((row, rowIndex) => {
                                                    const first = rowIndex * columns.length;
                                                    const inRow = (index: number) =>
                                                        index >= first &&
                                                        index < first + columns.length
                                                            ? index
                                                            : -1;
                                                    return (
                                                        <MatrixRowCells
                                                            key={rows[rowIndex]!.id}
                                                            cells={row}
                                                            rowIndex={rowIndex}
                                                            active={inRow(marks.active)}
                                                            stop={inRow(marks.stop)}
                                                            hatchId={hatchId}
                                                            attach={marks.markRef}
                                                            onFocus={marks.onFocus}
                                                            onPointerEnter={marks.onPointerEnter}
                                                            onClick={marks.onClick}
                                                        />
                                                    );
                                                })}
                                            </g>
                                            {ringCell ? (
                                                <rect
                                                    data-slot="heatmap-focus"
                                                    aria-hidden="true"
                                                    x={ringCell.cell.x - HEATMAP_RING_OFFSET}
                                                    y={ringCell.cell.y - HEATMAP_RING_OFFSET}
                                                    width={
                                                        HEATMAP_CELL_WIDTH + HEATMAP_RING_OFFSET * 2
                                                    }
                                                    height={
                                                        HEATMAP_CELL_HEIGHT +
                                                        HEATMAP_RING_OFFSET * 2
                                                    }
                                                    rx="4.5"
                                                    style={heatmapRingStyle(
                                                        box(ringCell.cell),
                                                        HEATMAP_RING_OFFSET,
                                                        HEATMAP_CELL_RADIUS,
                                                        4.5,
                                                    )}
                                                    className={cn(
                                                        CHART_MARK_FOCUS,
                                                        HEATMAP_RING,
                                                        HEATMAP_PRINT_HIDDEN,
                                                    )}
                                                />
                                            ) : null}
                                        </g>
                                    </svg>
                                    {showValues ? <MatrixPlates plates={plates} /> : null}
                                </div>
                            </div>
                        </div>
                        {held ? (
                            <div
                                data-slot="heatmap-readout"
                                aria-hidden="true"
                                className={cn(READOUT, HEATMAP_PRINT_HIDDEN)}
                                style={marks.readoutStyle}
                            >
                                <span className={READOUT_HEADING}>{held.heading}</span>
                                <span className={READOUT_ROW}>
                                    <span
                                        className={cn(
                                            READOUT_SWATCH,
                                            held.step >= 0
                                                ? HEATMAP_STEP_SWATCH[held.step]
                                                : HEATMAP_NO_DATA_SWATCH,
                                        )}
                                    />
                                    <span>{valueLabel ?? labels.heatmapValue}</span>
                                    <span className={READOUT_VALUE}>{held.text}</span>
                                </span>
                                {heldStep ? (
                                    <span className={HEATMAP_READOUT_STEP}>{heldStep}</span>
                                ) : null}
                            </div>
                        ) : null}
                        <div data-slot="heatmap-key" aria-hidden="true" className={HEATMAP_KEY}>
                            <span>{labels.heatmapLess}</span>
                            {HEATMAP_STEP_SWATCH.map((swatch, step) => (
                                <span key={step} className={cn(HEATMAP_KEY_SWATCH, swatch)} />
                            ))}
                            <span>{labels.heatmapMore}</span>
                            <span
                                className={cn(
                                    HEATMAP_KEY_SWATCH,
                                    HEATMAP_NO_DATA_SWATCH,
                                    HEATMAP_KEY_NO_DATA,
                                )}
                            />
                            <span>{labels.heatmapNoData}</span>
                        </div>
                    </div>
                ) : null}
                <MatrixTable
                    caption={formatLabel(labels.chartTableCaption, { label })}
                    columns={columns}
                    rows={rows}
                    gridRows={gridRows}
                    view={view}
                    printTable={printTable}
                    onCellPress={onCellPress}
                />
            </>
        );
    }

    return (
        <div
            {...rest}
            data-slot="matrix-heatmap"
            role="group"
            aria-label={label}
            aria-describedby={loading || error || empty ? undefined : summaryId}
            aria-busy={loading ? 'true' : undefined}
            className={cn(HEATMAP, className)}
        >
            {table === 'toggle' && !loading && !error && !empty ? (
                <div data-slot="heatmap-head" className={HEATMAP_HEAD}>
                    <SegmentedChoice
                        value={view}
                        onValueChange={setView}
                        groupLabel={labels.chartViewLabel}
                        options={[
                            { value: 'chart', label: labels.chartShowChart },
                            { value: 'table', label: labels.chartShowTable },
                        ]}
                    />
                </div>
            ) : null}
            {body}
        </div>
    );
}
