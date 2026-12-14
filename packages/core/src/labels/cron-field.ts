// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { COMMON_LABELS } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const cronField = {
    ...COMMON_LABELS,
    cronFieldMinute: 'Minute',
    cronFieldHour: 'Hour',
    cronFieldDayOfMonth: 'Day of the month',
    cronFieldMonth: 'Month',
    cronFieldDayOfWeek: 'Day of the week',
    cronEveryMinute: 'every minute',
    cronEveryMinutes: 'every {count} minutes',
    cronHourlyAt: 'every hour at :{minute}',
    cronAt: 'at {time}',
    cronEveryDay: 'every day',
    cronMonthDays: 'on day {days} of the month',
    cronDayOfMonth: '{day}',
    cronDaysOr: '{days} or {weekdays}',
    cronDayRange: '{from} to {to}',
    cronSentenceAt: '{days} {time}',
    cronSentenceEvery: '{days}, {time}',
    cronInMonths: '{schedule}, in {months}',
    cronFieldByField:
        'minute {minute}, hour {hour}, day of the month {day}, month {month}, day of the week {weekday}',
    cronAny: 'any',
    cronErrorEmpty: 'Enter a schedule.',
    cronErrorFieldCount:
        'A schedule has five fields: minute, hour, day of the month, month and day of the week. This one has {count}.',
    cronErrorInvalid: '{field}: {value} cannot be read.',
    cronErrorOutOfRange: '{field}: {value} is outside {min} to {max}.',
    cronErrorBadStep: '{field}: the step {value} must be from 1 to {max}.',
    cronErrorBadRange: '{field}: the range {value} runs backwards.',
    cronErrorUnknownName: '{field}: {value} is not a name this field knows.',
    cronErrorUnknownMacro: '{value} is not a known shorthand.',
    cronErrorSeconds: 'Seconds are not supported: use five fields.',
    cronErrorYear: 'A year field is not supported: use five fields.',
    cronErrorLast: '{field}: L (the last day) is not supported.',
    cronErrorWeekday: '{field}: W (the nearest weekday) is not supported.',
    cronErrorNth: '{field}: # (the nth weekday) is not supported.',
    cronErrorAny: '{field}: ? is not supported; use *.',
    cronErrorReboot: '@reboot is not supported: it names no time.',
    cronErrorNeverRuns: 'This schedule never runs: none of its months has day {value}.',
    cronFieldBuilder: 'Open the schedule builder',
    cronFieldBuilderTitle: 'Set the schedule',
    cronPresetGroup: 'Kind of schedule',
    cronPresetMinutely: 'Every minute',
    cronPresetHourly: 'Hourly',
    cronPresetDaily: 'Daily',
    cronPresetWeekly: 'Weekly',
    cronPresetMonthly: 'Monthly',
    cronPresetCustom: 'Custom',
    cronBuilderAtMinute: 'At minute',
    cronBuilderAt: 'at',
    cronBuilderOn: 'On',
    cronBuilderOnDay: 'On day',
    cronBuilderRange: '{min} to {max}',
    cronBuilderExpression: 'Expression',
    cronBuilderNoDay: 'Choose at least one day.',
    cronFieldApply: 'Apply',
    cronFieldNextRuns: 'Next runs ({zone})',
    cronFieldNoRuns: 'No run in the next {years} years.',
} satisfies Partial<UiLabels>;

/** The labels the cron field family reads, with their English defaults. */
export const CRON_FIELD_LABELS = Object.freeze(cronField);

/** The cron field family's labels. */
export type CronFieldLabels = typeof CRON_FIELD_LABELS;
