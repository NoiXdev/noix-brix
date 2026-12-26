// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { MonthMark, WeekStart } from '@noix-dev/brix-core';

export interface MonthNavigatorProps {
    /** The selected day ('YYYY-MM-DD'), as `v-model:date`; none when not given. */
    date?: string;
    /** The month on show ('YYYY-MM'), as `v-model:month`; the date's, else today's. */
    month?: string;
    /** The range the main view shows, drawn as a band; none when not given. */
    visible?: { start: string; end: string };
    /** The days that have something on them. Give a new array to change them. */
    marks?: MonthMark[];
    /** The first available day ('YYYY-MM-DD'). */
    min?: string;
    /** The last available day ('YYYY-MM-DD'). */
    max?: string;
    /** The first column of a week; the date defaults' (Monday), `'locale'` for the language's. */
    weekStart?: WeekStart;
    /** Draws the ISO week numbers in front of each week; pressable when `week-select` has a listener. */
    weekNumbers?: boolean;
    /** 40px days, the date fields' phone sheet size. */
    large?: boolean;
    /** The language of the title, the weekdays and the names. */
    locale?: string;
    /** The zone today is decided in (an IANA name). */
    timeZone?: string;
    /** The instant that is now, for tests and demos; the clock when not given. */
    now?: number | string;
}
