/** A Gantt chart: tasks in phases over calendar days, with dependencies, to plan and reschedule. */
export { default as GanttChart } from './GanttChart.vue';
export type { GanttChartProps } from './props';
export type {
    GanttBy,
    GanttChartAdd,
    GanttChartAnswer,
    GanttChartChange,
    GanttChartLink,
    GanttChartMove,
    GanttChartPushed,
    GanttChartRange,
    GanttColumn,
    GanttMenuRow,
    GanttTask,
    GanttTaskScope,
} from './types';

// The attribute types a consumer's strict template check asks for (ADR 0037).
import type {} from '../../attributes';
