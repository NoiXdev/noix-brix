// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { DateFormatPattern, WeekStart } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface DateRangePickerProps {
    /** The start of the range as ISO `'YYYY-MM-DD'`, or `''` for an open start. */
    from: string;
    /** The end of the range as ISO `'YYYY-MM-DD'`, or `''` for an open end. */
    to: string;
    /** Greys the field out; it cannot be typed into and the calendar does not open. */
    disabled?: boolean;
    /**
     * The language (a BCP 47 tag) of the calendar's names and of `format="locale"`; when not
     * given, the provided language (`createUiLanguage`), else the document's `<html lang>` once
     * the field has mounted, German when that is empty or refused.
     */
    locale?: string;
    /**
     * The order and separator each end is typed and shown in, or `'locale'` for the one the
     * language writes; `'DD.MM.YYYY'` when not given.
     */
    format?: 'locale' | DateFormatPattern;
    /**
     * The calendar's first column and the first day of "This week", or `'locale'` for the
     * language's own; Monday when not given.
     */
    weekStart?: WeekStart;
    /**
     * The IANA zone whose date is today: the calendar's ring, the presets and the one the open
     * calendar marks, and the century of a typed two-digit year. The browser's own zone when not
     * given; a zone the browser does not know is the browser's own too, with a development
     * warning.
     */
    timeZone?: string;
    class?: HTMLAttributes['class'];
}
