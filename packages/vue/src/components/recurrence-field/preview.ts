import type { StateTone } from '../badge';

/** How many dates the field's list shows before its "Show more" button. */
export const RECURRENCE_PREVIEW_ROWS = 5;

/** A badge at the end of a date's row: its words and a semantic tone. */
export interface RecurrenceBadge {
    label: string;
    tone: StateTone;
}
