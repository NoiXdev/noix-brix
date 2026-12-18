import {
    BREAKPOINTS,
    DASHBOARD_GRID_LABELS,
    formatLabel,
    normaliseLayout,
    readingOrder,
    sizeLimits,
    type DashboardCell,
    type DashboardGridLabels,
    type DashboardItem,
    type DashboardSize,
} from '@noix-dev/brix-core';
import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentPropsWithRef, CSSProperties, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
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

export type DashboardGridProps<T extends DashboardItem> = Omit<
    ComponentPropsWithRef<'div'>,
    'children' | 'defaultValue' | 'onChange' | 'onResize'
> & {
    /** The widgets and their places, when the caller owns the layout. */
    value?: T[];
    /** The first layout, when the grid owns it. */
    defaultValue?: T[];
    /** The whole layout, in the model's order, after a drop or a resize that changed it. */
    onValueChange?: (value: T[]) => void;
    /** A widget moved: its id, the cell it left and the cell it was put down on. */
    onMove?: (move: { id: string; from: DashboardCell; to: DashboardCell }) => void;
    /** A widget resized: its id, its size before and after. */
    onResize?: (resize: { id: string; from: DashboardSize; to: DashboardSize }) => void;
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
    /** A widget's content; the widget's label when not given. */
    item?: (item: T, state: { editing: boolean; narrow: boolean }) => ReactNode;
    /** The caller's controls at the end of a widget's edit strip. */
    chrome?: (item: T) => ReactNode;
    /** What an empty grid says, inside its box. */
    empty?: (state: { editing: boolean }) => ReactNode;
};

function itemStyle(item: DashboardItem): CSSProperties {
    return {
        '--dashboard-grid-column': `${item.x + 1} / span ${item.w}`,
        '--dashboard-grid-row': `${item.y + 1} / span ${item.h}`,
        '--dashboard-grid-span': `span ${item.h}`,
    } as CSSProperties;
}

/**
 * A grid of widgets a person arranges: each widget placed on columns and rows with a fixed row
 * height (`{ id, x, y, w, h }` in cells, core's `DashboardItem`), the layout the caller's or the
 * grid's own (`value`, `defaultValue`, `onValueChange`).
 *
 * In the plain view the grid draws nothing of its own: the widgets are `item`'s, each in its
 * cells, and the layout is pure CSS. In edit mode (`editing`) the grid is a named group with a
 * guide down every column; each widget carries a 32px strip above its content with a move handle
 * at its start and `chrome` at its end, and a resize handle in its content's bottom-end corner,
 * unless its size is fixed. The content is inert while editing, and clipped to its cells.
 *
 * Below a width of the grid itself (`collapseBelow`, `md` by default) the widgets are drawn in one
 * column in reading order, each its own height, and the handles and guides are not drawn: a note
 * says moving and resizing needs a wider screen. `narrow` in `item`'s state says so after mount.
 *
 * A layout that overlaps or leaves the columns is drawn normalised (core's `normaliseLayout`), and
 * written back only once a person moves or resizes something.
 */
export function DashboardGrid<T extends DashboardItem>({
    value,
    defaultValue,
    onValueChange,
    onMove,
    onResize,
    columns = 12,
    rowHeight = 56,
    editing = false,
    label,
    collapseBelow = 'md',
    labels: given,
    item: renderItem,
    chrome,
    empty,
    className,
    ref,
    ...rest
}: DashboardGridProps<T>) {
    void onMove;
    void onResize;
    const contract = useFamilyLabels(DASHBOARD_GRID_LABELS);
    const labels: DashboardGridLabels = {
        ...contract,
        // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
        ...Object.fromEntries(Object.entries(given ?? {}).filter(([, v]) => v !== undefined)),
    };
    const [model] = useControllableState<T[]>({
        value,
        defaultValue: defaultValue ?? [],
        onChange: onValueChange,
    });
    const uid = useId();
    const root = useRef<HTMLDivElement | null>(null);

    /** The layout as it is drawn: the caller's, made valid. */
    const drawn = normaliseLayout(model, columns);
    /** The widgets in the order they are in the document: reading order. */
    const ordered = readingOrder(drawn);
    const modelOf = (id: string) => model.find((entry) => entry.id === id);
    const collapse = collapseBelow === false ? null : dashboardGridCollapse(collapseBelow);

    const gridStyle = {
        '--dashboard-grid-columns': String(columns),
        '--dashboard-grid-row-height': `${rowHeight}px`,
        ...(editing
            ? {
                  '--dashboard-grid-rows': String(
                      drawn.reduce((low, entry) => Math.max(low, entry.y + entry.h), 0) + 2,
                  ),
              }
            : {}),
    } as CSSProperties;

    const resizable = (entry: DashboardItem) => {
        const { minW, maxW, minH, maxH } = sizeLimits(entry, columns);
        return minW !== maxW || minH !== maxH;
    };

    /** Whether the grid is drawn in one column, measured after mount; never on a server. */
    const [measured, setMeasured] = useState<number | null>(null);
    const narrow =
        collapseBelow !== false && measured !== null && measured < BREAKPOINTS[collapseBelow];
    useEffect(() => {
        const element = root.current;
        if (element === null || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver((entries) => {
            setMeasured(entries[entries.length - 1]?.contentRect.width ?? null);
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    return (
        <div
            {...rest}
            ref={(node) => {
                root.current = node;
                if (typeof ref === 'function') ref(node);
                else if (ref) ref.current = node;
            }}
            data-slot="dashboard-grid"
            className={cn(DASHBOARD_GRID_ROOT, className)}
        >
            {editing && collapse !== null ? (
                <p
                    data-slot="dashboard-grid-note"
                    className={cn(DASHBOARD_GRID_NOTE, collapse.note)}
                >
                    {labels.dashboardGridNarrow}
                </p>
            ) : null}
            <div
                data-slot="dashboard-grid-grid"
                role={editing ? 'group' : undefined}
                aria-label={editing ? label : undefined}
                className={cn(
                    DASHBOARD_GRID,
                    editing ? DASHBOARD_GRID_EDITING : undefined,
                    collapse?.grid,
                )}
                style={gridStyle}
            >
                {editing
                    ? Array.from({ length: columns }, (_, column) => (
                          <div
                              key={`guide-${column + 1}`}
                              data-slot="dashboard-grid-guide"
                              aria-hidden="true"
                              className={cn(DASHBOARD_GRID_GUIDE, collapse?.wide)}
                              style={{ gridColumn: String(column + 1) }}
                          />
                      ))
                    : null}
                {ordered.length === 0 ? (
                    <div
                        data-slot="dashboard-grid-empty"
                        className={cn(
                            DASHBOARD_GRID_EMPTY,
                            editing ? DASHBOARD_GRID_EMPTY_EDITING : undefined,
                        )}
                    >
                        {empty ? empty({ editing }) : labels.dashboardGridEmpty}
                    </div>
                ) : null}
                {ordered.map((entry) => {
                    const own = modelOf(entry.id) ?? entry;
                    return (
                        <div
                            key={entry.id}
                            data-slot="dashboard-grid-item"
                            data-item={entry.id}
                            className={cn(
                                DASHBOARD_GRID_ITEM,
                                editing ? DASHBOARD_GRID_ITEM_EDITING : undefined,
                                collapse?.item,
                            )}
                            style={itemStyle(entry)}
                        >
                            {editing ? (
                                <div
                                    data-slot="dashboard-grid-strip"
                                    className={DASHBOARD_GRID_STRIP}
                                >
                                    <button
                                        type="button"
                                        data-slot="dashboard-grid-move"
                                        aria-label={formatLabel(labels.dashboardGridMoveHandle, {
                                            label: entry.label,
                                            column: entry.x + 1,
                                            columns,
                                            row: entry.y + 1,
                                        })}
                                        aria-describedby={`${uid}-move`}
                                        className={cn(DASHBOARD_GRID_MOVE, collapse?.wide)}
                                    >
                                        <GripVerticalIcon />
                                    </button>
                                    <div
                                        data-slot="dashboard-grid-chrome"
                                        className={DASHBOARD_GRID_CHROME}
                                    >
                                        {chrome ? chrome(own) : null}
                                    </div>
                                </div>
                            ) : null}
                            <div
                                data-slot="dashboard-grid-content"
                                inert={editing || undefined}
                                className={DASHBOARD_GRID_CONTENT}
                            >
                                {renderItem ? renderItem(own, { editing, narrow }) : entry.label}
                            </div>
                            {editing && resizable(entry) ? (
                                <button
                                    type="button"
                                    data-slot="dashboard-grid-resize"
                                    aria-label={formatLabel(labels.dashboardGridResizeHandle, {
                                        label: entry.label,
                                        width: entry.w,
                                        height: entry.h,
                                    })}
                                    aria-describedby={`${uid}-resize`}
                                    className={cn(DASHBOARD_GRID_RESIZE, collapse?.wide)}
                                >
                                    <svg
                                        viewBox="0 0 12 12"
                                        aria-hidden="true"
                                        className={DASHBOARD_GRID_RESIZE_GLYPH}
                                    >
                                        <path d="M11 4L4 11M11 8L8 11" />
                                    </svg>
                                </button>
                            ) : null}
                        </div>
                    );
                })}
            </div>
            {editing ? (
                <>
                    <span id={`${uid}-move`} className="sr-only">
                        {labels.dashboardGridMoveInstructions}
                    </span>
                    <span id={`${uid}-resize`} className="sr-only">
                        {labels.dashboardGridResizeInstructions}
                    </span>
                    <span
                        data-slot="dashboard-grid-live"
                        role="status"
                        aria-live="polite"
                        aria-atomic="true"
                        className="sr-only"
                    />
                </>
            ) : null}
        </div>
    );
}
