// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type {
    GanttChartAdd,
    GanttChartAnswer,
    GanttChartChange,
    GanttChartLink,
    GanttChartMove,
    GanttMenuRow,
    GanttTask,
} from './types';
import type { WeekStart } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export type Answer<E> = (event: E) => GanttChartAnswer;

export interface GanttChartProps<T extends GanttTask = GanttTask> {
    /** The tasks, flat, each under a phase by `parentKey`, in the order they are drawn. */
    tasks: T[];
    /** The task column's name, and the head's title. */
    label?: string;
    /** Whether tasks can be moved, resized, linked, moved in the plan and added. */
    editable?: boolean;
    /** The days shown; unset, the tasks' span with a week either side. */
    range?: { start: string; end: string };
    /** Where an edit may reach; unset, anywhere. */
    bounds?: { start?: string; end?: string };
    /** Today, 'YYYY-MM-DD'; unset, the clock in `timeZone`. */
    today?: string;
    /** The IANA zone today is read in; the runtime's when unset. */
    timeZone?: string;
    /** The language dates are written in; the page's when unset. */
    locale?: string;
    /** The day a week starts on, for the week scale's marks; the locale's when unset. */
    weekStart?: WeekStart;
    /** The open weekdays, 0 Sunday to 6 Saturday; Monday to Friday when unset. */
    workWeek?: number[];
    /** The closed dates, or a test of a date. */
    closed?: string[] | ((date: string) => boolean);
    /** Whether a change pushes its successors (`push`) or leaves them (`free`). */
    scheduling?: 'push' | 'free';
    /** What the box stands on: a card (the default) or the page's own ground. */
    surface?: 'card' | 'page';
    /** More rows in a task's menu, after the chart's own. */
    menuRows?: (task: T) => GanttMenuRow[];
    /** Whether the built-in head is drawn; without it the models are the caller's to drive. */
    toolbar?: boolean;
    /** The task's dates or progress changed (written `@change`). */
    onChange?: Answer<GanttChartChange>;
    /** A task moved in the plan (written `@move`). */
    onMove?: Answer<GanttChartMove>;
    /** A dependency was added, changed or removed (written `@link`). */
    onLink?: Answer<GanttChartLink>;
    /** A task was typed in the column (written `@add`); the caller writes it into `tasks`. */
    onAdd?: Answer<GanttChartAdd>;
    class?: HTMLAttributes['class'];
}
