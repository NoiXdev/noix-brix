// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { RecurrenceBadge, RecurrenceListedDate } from './preview';
import type {
    RecurrenceEnd,
    RecurrenceFrequency,
    RecurrenceOccurrence,
    WeekStart,
} from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface RecurrenceFieldProps {
    /** The rule's text; `''` is no repeat. Leave it out and the field keeps its own. */
    modelValue?: string;
    /**
     * The event's start: `'YYYY-MM-DD'`, a wall date and time, or an instant. The presets, the
     * monthly choices, the first weekday, the warning and the last date's form follow from it.
     */
    start: string;
    /** The zone a start with a time is read in and the last date is written from. */
    timeZone?: string;
    /** The language of the weekday names and the dates. */
    locale?: string;
    /** The first weekday chip and the order of a sentence's weekdays; Monday when not given. */
    weekStart?: WeekStart;
    /** Lists the presets that follow from the start; `false` lists only none, the rule and Custom. */
    presets?: boolean;
    /** The frequencies the builder offers; every one when not given. A rule outside them is kept. */
    frequencies?: RecurrenceFrequency[];
    /** The ways a rule may end; every one when not given. A rule outside them is kept. */
    ends?: RecurrenceEnd['kind'][];
    /** Lists the dates the rule falls on under the field, each with a checkbox. */
    preview?: boolean;
    /**
     * The excluded dates (`EXDATE`), which unticking a date writes in the start's kind and
     * its ISO form (`'2027-01-26'`, `'2027-01-26T18:00'` or an instant), not iCalendar's.
     * Leave it out and the field keeps its own.
     */
    exdates?: string[];
    /**
     * A badge at the end of a date's row, in a semantic tone, or `null` for none. Called
     * for the dates shown only: five, then every listed date once the rest is shown.
     */
    occurrenceBadge?: (occurrence: RecurrenceOccurrence) => RecurrenceBadge | null;
    /**
     * The dates to list, in order, from the caller's own service: given, the field expands
     * nothing. A date is excluded when `exdates` names it. Pass `[]` with
     * `occurrencesPending` while the first list is fetched. A new array shows the first
     * five again.
     */
    occurrences?: readonly RecurrenceListedDate[];
    /** The caller stopped listing before the rule did: draws the limit line. */
    occurrencesLimited?: boolean;
    /** The caller is fetching new dates: the old ones stay, their boxes disabled. */
    occurrencesPending?: boolean;
    /**
     * The caller could not list the dates: the error line, with "Try again", whose press
     * moves the focus to the dates' group.
     */
    occurrencesError?: boolean;
    /**
     * Rewrites the rule when `start` moves (core's `followStart`); `false` leaves its text
     * as it is and writes nothing, for an event whose stored rule must keep its days.
     */
    followStart?: boolean;
    /** Greys the field out; nothing opens. */
    disabled?: boolean;
    class?: HTMLAttributes['class'];
}
