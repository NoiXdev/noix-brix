// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { DateFormatPattern, WeekStart } from '@noix-dev/brix-core';

export interface DateTimePickerProps {
    /** The moment in the form `model` names, or the empty value for none. */
    modelValue: string | null;
    /** The id of the inner text input, so a `<label for>` can name it. */
    id?: string;
    /**
     * `'instant'`: the model is an ISO 8601 instant, shown in `time-zone`. `'wall'`: it is a
     * wall time, `'YYYY-MM-DDTHH:MM'`, with no zone.
     */
    model?: 'instant' | 'wall';
    /** The IANA zone the field shows and takes an instant in; the browser's own when not given. */
    timeZone?: string;
    /**
     * The earliest moment that can be chosen, in the model's form, or a date alone for the
     * start of that day in the field's zone; `''` for none.
     */
    min?: string;
    /**
     * The latest moment that can be chosen, in the model's form, or a date alone for the end
     * of that day (23:59) in the field's zone; `''` for none.
     */
    max?: string;
    /**
     * The time a day takes when it is picked or typed alone over an empty field,
     * `'HH:MM'`; 09:00 when not given. Over a field that holds a value, the day keeps
     * that value's time.
     */
    defaultTime?: string;
    /** What a cleared field emits: `null`, or `''`. */
    emptyValue?: null | '';
    /**
     * The language (a BCP 47 tag) of the calendar's names and of `format="locale"`; when not
     * given, the provided language (`createUiLanguage`), else the document's `<html lang>` once
     * the field has mounted, German when that is empty or refused.
     */
    locale?: string;
    /**
     * The order and separator the date part is typed and shown in, or `'locale'` for the one
     * the language writes; `'DD.MM.YYYY'` when not given.
     */
    format?: 'locale' | DateFormatPattern;
    /** The calendar's first column, or `'locale'` for the language's own; Monday when not given. */
    weekStart?: WeekStart;
    /**
     * Whether the box names the zone the time is shown in: `'auto'` when it is not the reader's
     * own (under any spelling of it), `'always'` (the reader's own zone when none is given), or
     * `'never'`. A wall time has no zone and never shows one.
     */
    showTimeZone?: 'auto' | 'always' | 'never';
    class?: string;
}
