import type { StateTone } from '../badge';

/** How many dates the field's list shows before its "Show more" button. */
export const RECURRENCE_PREVIEW_ROWS = 5;

/** A badge at the end of a date's row: its words and a semantic tone. */
export interface RecurrenceBadge {
    label: string;
    tone: StateTone;
}

/**
 * A date the caller lists (`occurrences`), in the shape the field lists its own: `value` is what
 * unticking it writes into the excluded dates, `date` its day, `time` and `instant` its wall time
 * and instant when it has them. Whether it is excluded is the excluded dates' to say, as for the
 * field's own dates. `badge` is its badge, `null` for none; left out, `occurrenceBadge` is asked.
 * Each `value` is unique in the list: it keys the date's row and names it in the excluded dates.
 */
export interface RecurrenceListedDate {
    value: string;
    date: string;
    time?: string;
    instant?: string;
    badge?: RecurrenceBadge | null;
}
