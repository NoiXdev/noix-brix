// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { DateFormatPattern, WeekStart } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface DatePickerProps {
    /** The date as ISO `'YYYY-MM-DD'`, or `''` for none. */
    modelValue: string;
    /**
     * The earliest date that can be typed or picked, as a plain ISO date `'YYYY-MM-DD'`; no
     * limit when empty. A `min` after `max` leaves no date to accept. A bound in another
     * form is still enforced, but a refusal then says the date is invalid.
     */
    min?: string;
    /**
     * The latest date that can be typed or picked, as a plain ISO date `'YYYY-MM-DD'`; no
     * limit when empty. A `min` after `max` leaves no date to accept. A bound in another
     * form is still enforced, but a refusal then says the date is invalid.
     */
    max?: string;
    /** Greys the field out; it cannot be typed into and the calendar does not open. */
    disabled?: boolean;
    /**
     * The language (a BCP 47 tag) of the calendar's names and of `format="locale"`; when not
     * given, the provided language (`createUiLanguage`), else the document's `<html lang>` once
     * the field has mounted, German when that is empty or refused.
     */
    locale?: string;
    /**
     * The order and separator a date is typed and shown in, or `'locale'` for the one the
     * language writes; `'DD.MM.YYYY'` when not given.
     */
    format?: 'locale' | DateFormatPattern;
    /** The calendar's first column, or `'locale'` for the language's own; Monday when not given. */
    weekStart?: WeekStart;
    /**
     * The IANA zone whose date is today: the calendar's ring and Today button, the century of a
     * typed two-digit year. The browser's own zone when not given; a zone the browser does
     * not know is the browser's own too, with a development warning.
     */
    timeZone?: string;
    class?: HTMLAttributes['class'];
}

export interface UntilDatePickerProps {
    /** The date as ISO `'YYYY-MM-DD'`, or `''` for none. */
    modelValue: string;
    /**
     * Whether the period has no end: the field shows the `dateToday` label and the date
     * stays empty.
     */
    openEnd: boolean;
    /** Overrides the `dateOpenEnd` label. */
    openEndLabel?: string;
    /** The earliest date that can be typed or picked, as ISO; no limit when empty. */
    min?: string;
    /** The latest date that can be typed or picked, as ISO; no limit when empty. */
    max?: string;
    /** Greys the field and the open-end button out. */
    disabled?: boolean;
    /** The field's language (see `DatePicker`). */
    locale?: string;
    /** The field's typed and shown format (see `DatePicker`). */
    format?: 'locale' | DateFormatPattern;
    /** The calendar's first column (see `DatePicker`). */
    weekStart?: WeekStart;
    /**
     * The IANA zone whose date is today in the field's calendar (see `DatePicker`); the
     * browser's own when not given or not known, the latter with a development warning.
     */
    timeZone?: string;
    class?: HTMLAttributes['class'];
}
