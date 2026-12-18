/**
 * The progress bar's own strings. The head, the label, the readout, the share, the track and the
 * fill are the meter's (`../meter/meterBarClasses`), and the tone fills the badge's
 * (`stateToneDotClasses`); `ProgressBar.shared.test.tsx` holds both to the approved page's strings.
 */

/** The root: a one-column grid that may shrink inside a row. */
export const PROGRESS_BAR = 'grid min-w-0';
/** The row that holds the track and the readout after it. */
export const PROGRESS_BAR_END_ROW = 'flex items-center gap-2';
/** The track in that row takes the room the readout leaves. */
export const PROGRESS_BAR_END_TRACK = 'flex-1';
/** The readout after the bar: the toast's inline percentage, kept on one line. */
export const PROGRESS_BAR_END_READOUT =
    'text-muted-foreground text-xs font-semibold whitespace-nowrap tabular-nums';
/** The toast's and the confirm dialog's sweep, stopped in the middle under reduced motion. */
export const PROGRESS_BAR_SWEEP =
    'animate-table-progress absolute inset-y-0 left-0 w-1/3 rounded-full motion-reduce:translate-x-full motion-reduce:animate-none';
/** The second line: one line, cut with an ellipsis, its whole text in `title`. */
export const PROGRESS_BAR_DETAIL = 'text-muted-foreground mt-1.25 truncate text-[12.5px]';
/** The status line an opt-in announcement is written into. */
export const PROGRESS_BAR_STATUS = 'sr-only';
