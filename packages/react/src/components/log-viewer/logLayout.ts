/**
 * The window's arithmetic, restated in the React family. A line is `h-5`; a heading is `h-7` with
 * `mt-1.5 mb-0.5`, so it takes 36px of the scroller; `py-2` puts 8px before the first row.
 */
export const LOG_LINE_HEIGHT = 20;
export const LOG_HEADING_HEIGHT = 36;
export const LOG_PADDING = 8;
/** Above this many lines only the rows in view and the overscan are mounted. */
export const LOG_WINDOW_FROM = 2000;
export const LOG_OVERSCAN = 50;
/** The most hits a search keeps: past it the count reads "of 10000+". */
export const LOG_HIT_LIMIT = 10_000;
