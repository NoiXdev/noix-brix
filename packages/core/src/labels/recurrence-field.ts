// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { cancel } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const recurrenceField = {
    cancel,
    recurrenceNone: 'Does not repeat',
    recurrenceDaily: 'Every day',
    recurrenceEveryDays: 'Daily (every {count})',
    recurrenceWeekly: 'Every week',
    recurrenceEveryWeeks: 'Weekly (every {count})',
    recurrenceMonthly: 'Every month',
    recurrenceEveryMonths: 'Monthly (every {count})',
    recurrenceYearly: 'Every year',
    recurrenceEveryYears: 'Yearly (every {count})',
    recurrenceOnWeekdays: '{rule} on {weekdays}',
    recurrenceOnMonthDay: '{rule} on day {day}',
    recurrenceOnPosition: '{rule} on the {position} {weekday}',
    recurrenceOnPositionOfMonth: '{rule} on the {position} {weekday} of {month}',
    recurrencePositionFirst: 'first',
    recurrencePositionSecond: 'second',
    recurrencePositionThird: 'third',
    recurrencePositionFourth: 'fourth',
    recurrencePositionLast: 'last',
    recurrenceWorkday: 'weekday',
    recurrenceOnDate: '{rule} on {date}',
    recurrenceTimesOne: '{rule}, once',
    recurrenceTimes: '{rule}, {count}×',
    recurrenceUntil: '{rule}, until {date}',
    recurrenceKept: 'This rule cannot be changed here. It is kept as it is.',
    recurrenceCustom: 'Custom…',
    recurrenceBuilderTitle: 'Repeat',
    recurrenceFrequency: 'Repeats',
    recurrenceFrequencyDaily: 'Daily',
    recurrenceFrequencyWeekly: 'Weekly',
    recurrenceFrequencyMonthly: 'Monthly',
    recurrenceFrequencyYearly: 'Yearly',
    recurrenceIntervalDays: 'Interval in days',
    recurrenceIntervalWeeks: 'Interval in weeks',
    recurrenceIntervalMonths: 'Interval in months',
    recurrenceIntervalYears: 'Interval in years',
    recurrenceOn: 'On',
    recurrenceChoiceMonthDay: 'On day {day}',
    recurrenceChoicePosition: 'On the {position} {weekday}',
    recurrenceChoiceDate: 'On {date}',
    recurrenceChoicePositionOfMonth: 'On the {position} {weekday} of {month}',
    recurrenceYearlyNote: 'On {date} every year, from the start date.',
    recurrenceEnds: 'Ends',
    recurrenceEndNever: 'Never',
    recurrenceEndAfter: 'After',
    recurrenceEndOn: 'On a date',
    recurrenceCount: 'Number of times',
    recurrenceLastDate: 'Last date',
    recurrenceSummary: 'Summary',
    recurrenceOffStart:
        'The start, {date}, is not on this pattern. It still counts as the first time.',
    recurrenceSkipsShort: 'Months without day {day} are skipped.',
    recurrenceErrorWhole: 'Enter a whole number from 1 to {max}.',
    recurrenceErrorUntil: 'The last date is before the start, {date}.',
    recurrenceErrorNoDay: 'Choose at least one day.',
    recurrenceApply: 'Apply',
    recurrenceDates: 'Dates',
    recurrenceDatesKept: '{kept} of {count} kept',
    recurrenceDatesLimit: 'Only the first {count} dates are listed.',
    recurrenceDatesShowMore: 'Show {count} more',
} satisfies Partial<UiLabels>;

/** The labels the recurrence field family reads, with their English defaults. */
export const RECURRENCE_FIELD_LABELS = Object.freeze(recurrenceField);

/** The recurrence field family's labels. */
export type RecurrenceFieldLabels = typeof RECURRENCE_FIELD_LABELS;
