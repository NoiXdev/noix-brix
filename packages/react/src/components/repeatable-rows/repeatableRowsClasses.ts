/**
 * The repeatable rows' class strings, restated in both packages so `parity:check` holds them
 * equal. The header and every row are one grid template, set inline from the columns.
 */

export const RR_ROOT = 'grid gap-2';

/** The view switch's place, at the top of the field's end. */
export const RR_TOP = 'flex justify-end';

/** The same line with the visible label at its start; the switch wraps under a long one. */
export const RR_TOP_LABELLED = 'flex flex-wrap items-center gap-x-2.5 gap-y-1.5';

/** The view switch at the end of the line it shares with the label. */
export const RR_TOP_SWITCH = 'ms-auto';

/** The visible label, a `Label`; it fades with a disabled field, as a form field's does. */
export const RR_LABEL = 'min-w-0';

export const RR_LABEL_DISABLED = 'opacity-50';

/** The header and a row: one grid template, the controls aligned at their tops. */
export const RR_GRID = 'grid items-start gap-2';

export const RR_HEAD = 'text-xs font-semibold text-muted-foreground';

/** Lets the caller's controls be the row's grid items. */
export const RR_CELLS = 'contents';

/**
 * The handle; a pointer drags the row by it, with the grab cursor, no text selected, no callout on
 * a long press and `touch-action: manipulation` (ADR 0028).
 */
export const RR_HANDLE =
    'h-8 w-6 cursor-grab touch-manipulation p-0 text-muted-foreground select-none [-webkit-touch-callout:none]';

export const RR_ICON = 'size-4';

/** The move buttons, the sortable list's pair, centred on the row's 32px controls. */
export const RR_MOVE = 'flex h-8 items-center gap-0.5';

/**
 * The fixed tracks around the columns. Each reads a custom property `control-size.css` sets at
 * the touch size, where the buttons in them are 48px; the fallback is the normal size.
 */
export const RR_TRACK = {
    handle: 'var(--brix-rows-handle, 1.5rem)',
    move: 'var(--brix-rows-move, 3.125rem)',
    remove: 'var(--brix-rows-remove, 2rem)',
} as const;

/** The details line under a row's cells; a row whose details draw nothing adds no line. */
export const RR_DETAILS = 'empty:hidden';

/** A field's message, under its control, or a row's, under the whole row. */
export const RR_ERROR = 'text-[12.5px] text-destructive';

export const RR_FOOT = 'flex flex-wrap items-center gap-3';

export const RR_COUNT = 'text-[12.5px] text-muted-foreground';

export const RR_EMPTY =
    'grid justify-items-start gap-2.5 rounded-[10px] border border-dashed border-border p-[18px] text-[13px] text-muted-foreground';

export const RR_TEXT = 'font-mono text-[12.5px] leading-relaxed';

export const RR_TEXT_ERROR = 'text-destructive text-sm';

/** The rows while a pointer drags one of them: the copy is placed in them. */
export const RR_DRAGGING = 'relative';

/** The dragged row, left where it was while a pointer drags it: a ghost at 40%. */
export const RR_ROW_GHOST = 'opacity-40';

/** The row the drop line is drawn on, which places it. */
export const RR_ROW_LINE = 'relative';

/** The drop line, the sortable list's: 2px of `--primary` with a dot at its start. */
export const RR_DROP =
    'pointer-events-none absolute inset-x-1 z-10 h-0.5 rounded-[1px] bg-primary before:absolute before:-start-1 before:-top-[3px] before:size-2 before:rounded-full before:bg-primary';

/** Which edge of a row the line is drawn on, in the middle of the 8px gap between two rows. */
export const RR_DROP_EDGE = {
    before: '-top-[5px]',
    after: '-bottom-[5px]',
} as const;

/** The copy of the dragged row that follows the pointer, drawn as the sortable list's lifted row. */
export const RR_COPY =
    'pointer-events-none absolute z-10 rounded-lg bg-card ring-2 ring-primary shadow-[0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/** The copy's grip, where the handle is in a row. */
export const RR_COPY_GRIP = 'grid h-8 w-6 place-items-center text-muted-foreground';
