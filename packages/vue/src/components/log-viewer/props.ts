// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { LogLine } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface LogViewerProps {
    /** The log, oldest first. */
    lines: LogLine[];
    /** The log's name, read by assistive technology. */
    label: string;
    /** Draws the line numbers. */
    lineNumbers?: boolean;
    /** Draws the time column, when any line carries a time. */
    timestamps?: boolean;
    /** Decodes ANSI colour, weight and underline codes; others are removed from the text. */
    ansi?: boolean;
    /** The log's own `aria-live`: `off` (written out) or `polite`. */
    live?: 'off' | 'polite';
    /** Draws the search field, its count and its two buttons. */
    search?: boolean;
    /** The toolbar's copy-all and download buttons. */
    actions?: ('copy' | 'download')[];
    /** The downloaded file's name. */
    downloadName?: string;
    /** The time zone a time is printed in; the runtime's when not given. */
    timeZone?: string;
    /** The locale a time is printed in; the runtime's when not given. */
    locale?: string;
    /**
     * The tallest the log's scrolling box grows, any CSS length (`20rem`, `60vh`); 18rem, about 14
     * lines, when not given. It has to bound the box: with `none`, or a percentage of a parent
     * without a height of its own, nothing scrolls, so there is no tail to follow and a log over
     * 2 000 lines draws every row.
     */
    maxHeight?: string;
    class?: HTMLAttributes['class'];
}
