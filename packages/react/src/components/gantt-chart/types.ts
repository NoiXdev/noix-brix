import type { GanttLink, GanttLinkKind, GanttScale, GanttTaskLike } from '@noix-dev/brix-core';
import type { StateTone } from '../badge';

/** Which columns the column set beside the names shows, in order. */
export type GanttColumn = 'start' | 'end' | 'duration' | 'progress' | 'assignee';

/** A task of the Gantt chart: core's shape with its tone and its assignee. */
export interface GanttTask extends GanttTaskLike {
    /** The bar's tone, a state tone; `info` when unset. */
    tone?: StateTone;
    /** Who does it: the presence face after the bar, and the assignee column. */
    assignee?: { name: string; initials: string; src?: string };
}

/** A row the caller adds to a task's menu, after the chart's own. */
export interface GanttMenuRow {
    label: string;
    handler: () => void;
    disabled?: boolean;
    testid?: string;
}

/** How a change was made. */
export type GanttBy = 'pointer' | 'key';

/** A successor a change pushes, with where it was. */
export interface GanttChartPushed {
    key: string;
    start: string;
    end: string;
    from: { start: string; end: string };
}

/** A change of a task's dates or progress, with every successor it pushes. */
export interface GanttChartChange {
    key: string;
    part: 'dates' | 'start' | 'end' | 'progress';
    start: string;
    end: string;
    progress: number;
    by: GanttBy;
    from: { start: string; end: string; progress: number };
    pushed: GanttChartPushed[];
}

/** A move of a task in the plan: its new parent (`null` for the top) and its index there. */
export interface GanttChartMove {
    key: string;
    parentKey: string | null;
    index: number;
    by: GanttBy;
    from: { parentKey: string | null; index: number };
}

/** A dependency added, changed or removed: `to` comes after `from`. */
export interface GanttChartLink {
    action: 'add' | 'change' | 'remove';
    from: string;
    to: string;
    kind: GanttLinkKind;
    lag: number;
    by: GanttBy;
    /** What it was, for a change and a removal. */
    was?: { kind: GanttLinkKind; lag: number };
    /** The successors an added or changed link pushes (none when the chart schedules freely). */
    pushed?: GanttChartPushed[];
}

/** A task typed in the column; the caller writes it into `tasks`. */
export interface GanttChartAdd {
    parentKey: string | null;
    index: number;
    label: string;
    start: string;
    end: string;
    by: GanttBy;
}

/**
 * The caller's answer: `true` or nothing keeps it, `false` puts it back, a string puts it back and
 * is said as the reason, and a promise is waited for.
 */
export type GanttChartAnswer = boolean | string | void | Promise<boolean | string | void>;

/** What the chart's range change reports: the days drawn and the scale. */
export interface GanttChartRange {
    start: string;
    end: string;
    scale: GanttScale;
}

/** What the `task` and `bar` props' functions are given. */
export interface GanttTaskScope<T extends GanttTask = GanttTask> {
    task: T;
    /** Its dates where it is drawn now, 'YYYY-MM-DD'; none when it is not planned. */
    start?: string;
    end?: string;
    /** Whether a carry or a pointer moves it now. */
    moving: boolean;
}

export type { GanttLink, GanttLinkKind, GanttScale };
