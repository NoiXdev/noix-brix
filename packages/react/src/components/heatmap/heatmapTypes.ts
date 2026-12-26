/** A matrix heatmap's row or column. */
export interface HeatmapCategory {
    /** Says which row or column it is, unique among its kind; what `cell-press` hands back. */
    id: string;
    /** Its name, beside or above the drawing, in the table and in what a screen reader hears. */
    label: string;
}

/**
 * A calendar heatmap's values: a 'YYYY-MM-DD' day to its number, or `null` for a day with no
 * data. A day of the range that is missing is zero.
 */
export type CalendarHeatmapDays = Record<string, number | null>;
