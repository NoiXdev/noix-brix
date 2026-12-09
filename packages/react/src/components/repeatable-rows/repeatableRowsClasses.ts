/**
 * The repeatable rows' class strings, restated in both packages so `parity:check` holds them
 * equal. The header and every row are one grid template, set inline from the columns.
 */

export const RR_ROOT = 'grid gap-2';

/** The view switch's place, at the top of the field's end. */
export const RR_TOP = 'flex justify-end';

/** The header and a row: one grid template, the controls aligned at their tops. */
export const RR_GRID = 'grid items-start gap-2';

export const RR_HEAD = 'text-xs font-semibold text-muted-foreground';

/** Lets the caller's controls be the row's grid items. */
export const RR_CELLS = 'contents';

export const RR_HANDLE = 'h-8 w-6 p-0 text-muted-foreground';

export const RR_ICON = 'size-4';

/** A field's message, under its control, or a row's, under the whole row. */
export const RR_ERROR = 'text-[12.5px] text-destructive';

export const RR_FOOT = 'flex flex-wrap items-center gap-3';

export const RR_COUNT = 'text-[12.5px] text-muted-foreground';

export const RR_EMPTY =
    'grid justify-items-start gap-2.5 rounded-[10px] border border-dashed border-border p-[18px] text-[13px] text-muted-foreground';

export const RR_TEXT = 'font-mono text-[12.5px] leading-relaxed';

export const RR_TEXT_ERROR = 'text-destructive text-sm';
