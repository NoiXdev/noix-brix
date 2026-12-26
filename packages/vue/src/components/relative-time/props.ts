// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface RelativeTimeProps {
    /** The moment to word. A value that does not parse to a time is printed as it is. */
    datetime: Date | number | string;
    /**
     * The moment to measure from. Given, it is used as is and the instance starts no clock;
     * left out, the shared clock supplies it.
     */
    now?: Date | number | string;
    /**
     * BCP 47 tag. Left out: the provided language, else the document's `lang`, else the
     * runtime's.
     */
    locale?: string;
    /** IANA zone for the exact and absolute text and the day count. Default: the runtime's. */
    timeZone?: string;
    /** Milliseconds of distance, either direction, from which the date is drawn instead. */
    absoluteAfter?: number;
    /** Options for the absolute date. Default: the medium date style, no time. */
    absoluteFormat?: Intl.DateTimeFormatOptions;
    /** Options for the exact time in the tooltip. Default: long date, short time. */
    exactFormat?: Intl.DateTimeFormatOptions;
    /** Whether the element is a tab stop. Turn it off where a row already opens the record. */
    focusable?: boolean;
}
