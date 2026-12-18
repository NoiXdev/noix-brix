// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    sortableListHintCancel,
    sortableListHintDrop,
    sortableListHintMove,
    sortableListKeySpace,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const dashboardGrid = {
    dashboardGridMoveHandle: 'Move {label}, column {column} of {columns}, row {row}',
    dashboardGridResizeHandle: 'Resize {label}, {width} wide, {height} tall',
    dashboardGridMoveInstructions:
        'Space or Enter picks up. Arrow keys move. Space or Enter drops. Escape cancels.',
    dashboardGridResizeInstructions:
        'Space or Enter starts resizing. Arrow keys change the size. Space or Enter ends. Escape cancels.',
    dashboardGridPickedUp: '{label} picked up, column {column} of {columns}, row {row}.',
    dashboardGridMoved: 'Column {column} of {columns}, row {row}.',
    dashboardGridPushed: 'Pushed down: {count}.',
    dashboardGridDropped: '{label} dropped at column {column} of {columns}, row {row}.',
    dashboardGridCancelled:
        'Cancelled. {label} is back at column {column} of {columns}, row {row}.',
    dashboardGridRemoved: '{label} was removed.',
    dashboardGridResizing: 'Resizing {label}, {width} wide, {height} tall.',
    dashboardGridResized: '{width} wide, {height} tall.',
    dashboardGridResizeDone: '{label} is {width} wide, {height} tall.',
    dashboardGridResizeCancelled: 'Cancelled. {label} is back to {width} wide, {height} tall.',
    dashboardGridAtMostWide: '{label} is at most {width} wide.',
    dashboardGridAtMostTall: '{label} is at most {height} tall.',
    dashboardGridAtLeastWide: '{label} is at least {width} wide.',
    dashboardGridAtLeastTall: '{label} is at least {height} tall.',
    dashboardGridAtMost: 'at most',
    dashboardGridAtLeast: 'at least',
    dashboardGridSize: '{width} × {height}',
    dashboardGridSizeLimit: '{width} × {height} · {limit}',
    dashboardGridEmpty: 'No widgets yet.',
    dashboardGridNarrow: 'Moving and resizing needs a wider screen.',
    dashboardGridHintResize: 'resize',
    dashboardGridHintDone: 'done',
    sortableListHintMove,
    sortableListHintDrop,
    sortableListHintCancel,
    sortableListKeySpace,
} satisfies Partial<UiLabels>;

/** The labels the dashboard grid family reads, with their English defaults. */
export const DASHBOARD_GRID_LABELS = Object.freeze(dashboardGrid);

/** The dashboard grid family's labels. */
export type DashboardGridLabels = typeof DASHBOARD_GRID_LABELS;
