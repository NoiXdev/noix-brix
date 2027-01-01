import type { BreakpointName } from '@noix-dev/brix-core';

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

/**
 * The Add button's place: as wide as its label and never wider than the line it is on, so a long
 * label wraps inside it.
 */
export const RR_ADD = 'min-w-0 max-w-full';

/**
 * The Add button over `Button`'s `sm` string. A one-line label keeps the 28px box, because the
 * minimum holds it: the line with this padding and the two edges is under it. `wrap-anywhere` and
 * not `break-words`, because only the first lowers the least width of a label with no space in it,
 * and the label is a flex item that would otherwise hold the button open.
 */
export const RR_ADD_BUTTON =
    'h-auto min-h-7 max-w-full py-0.5 text-start whitespace-normal wrap-anywhere';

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

/** A stacked row's copy: its lines at the top, because its buttons are not drawn. */
export const RR_COPY_STACKED = 'content-start';

/** The copy's grip, where the handle is in a row. */
export const RR_COPY_GRIP = 'grid h-8 w-6 place-items-center text-muted-foreground';

/** The field's root with `stackBelow`: the container its rows query, as wide as its place. */
export const RR_CONTAINER = '@container/repeatable-rows w-full min-w-0';

/** A field's message on the row's second line, under its control. */
export const RR_ERROR_LINE = 'row-start-2';

/** The parts of a row `rowsStack` gives classes for. */
export type RowsStackPart =
    | 'head'
    | 'row'
    | 'handle'
    | 'number'
    | 'numberBesideHandle'
    | 'cells'
    | 'label'
    | 'blank'
    | 'message'
    | 'details'
    | 'move'
    | 'remove';

/**
 * The classes that stack a row below a width of the field itself (core's `BREAKPOINTS`). The
 * row's own parts name their line (`--rr-line`); the caller's cells name none, so the grid drops
 * each into the next line left free. That is why a column without a message still draws its
 * `blank` line: an empty line would take the next cell. `--rr-columns` and `--rr-column` are the
 * wide row's position, properties because an inline value would outrank the stacked one.
 */
export function rowsStack(below: BreakpointName): Record<RowsStackPart, string> {
    switch (below) {
        case 'sm':
            return {
                head: '@max-[640px]/repeatable-rows:hidden',
                row: '[grid-template-columns:var(--rr-columns,none)] @max-[640px]/repeatable-rows:[grid-template-columns:auto_minmax(0,1fr)_auto] @max-[640px]/repeatable-rows:gap-0 @max-[640px]/repeatable-rows:rounded-[10px] @max-[640px]/repeatable-rows:border @max-[640px]/repeatable-rows:border-border @max-[640px]/repeatable-rows:px-3 @max-[640px]/repeatable-rows:pt-2 @max-[640px]/repeatable-rows:pb-2.5',
                handle: '@max-[640px]/repeatable-rows:col-start-1 @max-[640px]/repeatable-rows:row-start-1',
                number: 'hidden self-center text-[length:var(--brix-rows-number,12.5px)] font-semibold @max-[640px]/repeatable-rows:block @max-[640px]/repeatable-rows:row-start-1 @max-[640px]/repeatable-rows:[grid-column:1/-1]',
                numberBesideHandle: 'ps-1 @max-[640px]/repeatable-rows:[grid-column:2/-1]',
                cells: '@max-[640px]/repeatable-rows:*:col-span-full',
                label: 'hidden text-[length:var(--brix-rows-cell-label,0.75rem)] font-semibold text-muted-foreground @max-[640px]/repeatable-rows:block @max-[640px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[640px]/repeatable-rows:col-span-full @max-[640px]/repeatable-rows:pt-2 @max-[640px]/repeatable-rows:pb-1',
                blank: 'hidden @max-[640px]/repeatable-rows:block @max-[640px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[640px]/repeatable-rows:col-span-full',
                message:
                    '[grid-column:var(--rr-column,auto)] @max-[640px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[640px]/repeatable-rows:col-span-full @max-[640px]/repeatable-rows:pt-1 @max-[640px]/repeatable-rows:text-[length:var(--brix-rows-message,12.5px)]',
                details:
                    '[grid-column:var(--rr-column,auto)] @max-[640px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[640px]/repeatable-rows:col-span-full @max-[640px]/repeatable-rows:pt-2',
                move: '@max-[640px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[640px]/repeatable-rows:[grid-column:1/3] @max-[640px]/repeatable-rows:mt-2 @max-[640px]/repeatable-rows:justify-self-start',
                remove: '@max-[640px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[640px]/repeatable-rows:col-start-3 @max-[640px]/repeatable-rows:mt-2 @max-[640px]/repeatable-rows:justify-self-end',
            };
        case 'md':
            return {
                head: '@max-[768px]/repeatable-rows:hidden',
                row: '[grid-template-columns:var(--rr-columns,none)] @max-[768px]/repeatable-rows:[grid-template-columns:auto_minmax(0,1fr)_auto] @max-[768px]/repeatable-rows:gap-0 @max-[768px]/repeatable-rows:rounded-[10px] @max-[768px]/repeatable-rows:border @max-[768px]/repeatable-rows:border-border @max-[768px]/repeatable-rows:px-3 @max-[768px]/repeatable-rows:pt-2 @max-[768px]/repeatable-rows:pb-2.5',
                handle: '@max-[768px]/repeatable-rows:col-start-1 @max-[768px]/repeatable-rows:row-start-1',
                number: 'hidden self-center text-[length:var(--brix-rows-number,12.5px)] font-semibold @max-[768px]/repeatable-rows:block @max-[768px]/repeatable-rows:row-start-1 @max-[768px]/repeatable-rows:[grid-column:1/-1]',
                numberBesideHandle: 'ps-1 @max-[768px]/repeatable-rows:[grid-column:2/-1]',
                cells: '@max-[768px]/repeatable-rows:*:col-span-full',
                label: 'hidden text-[length:var(--brix-rows-cell-label,0.75rem)] font-semibold text-muted-foreground @max-[768px]/repeatable-rows:block @max-[768px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[768px]/repeatable-rows:col-span-full @max-[768px]/repeatable-rows:pt-2 @max-[768px]/repeatable-rows:pb-1',
                blank: 'hidden @max-[768px]/repeatable-rows:block @max-[768px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[768px]/repeatable-rows:col-span-full',
                message:
                    '[grid-column:var(--rr-column,auto)] @max-[768px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[768px]/repeatable-rows:col-span-full @max-[768px]/repeatable-rows:pt-1 @max-[768px]/repeatable-rows:text-[length:var(--brix-rows-message,12.5px)]',
                details:
                    '[grid-column:var(--rr-column,auto)] @max-[768px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[768px]/repeatable-rows:col-span-full @max-[768px]/repeatable-rows:pt-2',
                move: '@max-[768px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[768px]/repeatable-rows:[grid-column:1/3] @max-[768px]/repeatable-rows:mt-2 @max-[768px]/repeatable-rows:justify-self-start',
                remove: '@max-[768px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[768px]/repeatable-rows:col-start-3 @max-[768px]/repeatable-rows:mt-2 @max-[768px]/repeatable-rows:justify-self-end',
            };
        case 'lg':
            return {
                head: '@max-[1024px]/repeatable-rows:hidden',
                row: '[grid-template-columns:var(--rr-columns,none)] @max-[1024px]/repeatable-rows:[grid-template-columns:auto_minmax(0,1fr)_auto] @max-[1024px]/repeatable-rows:gap-0 @max-[1024px]/repeatable-rows:rounded-[10px] @max-[1024px]/repeatable-rows:border @max-[1024px]/repeatable-rows:border-border @max-[1024px]/repeatable-rows:px-3 @max-[1024px]/repeatable-rows:pt-2 @max-[1024px]/repeatable-rows:pb-2.5',
                handle: '@max-[1024px]/repeatable-rows:col-start-1 @max-[1024px]/repeatable-rows:row-start-1',
                number: 'hidden self-center text-[length:var(--brix-rows-number,12.5px)] font-semibold @max-[1024px]/repeatable-rows:block @max-[1024px]/repeatable-rows:row-start-1 @max-[1024px]/repeatable-rows:[grid-column:1/-1]',
                numberBesideHandle: 'ps-1 @max-[1024px]/repeatable-rows:[grid-column:2/-1]',
                cells: '@max-[1024px]/repeatable-rows:*:col-span-full',
                label: 'hidden text-[length:var(--brix-rows-cell-label,0.75rem)] font-semibold text-muted-foreground @max-[1024px]/repeatable-rows:block @max-[1024px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1024px]/repeatable-rows:col-span-full @max-[1024px]/repeatable-rows:pt-2 @max-[1024px]/repeatable-rows:pb-1',
                blank: 'hidden @max-[1024px]/repeatable-rows:block @max-[1024px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1024px]/repeatable-rows:col-span-full',
                message:
                    '[grid-column:var(--rr-column,auto)] @max-[1024px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1024px]/repeatable-rows:col-span-full @max-[1024px]/repeatable-rows:pt-1 @max-[1024px]/repeatable-rows:text-[length:var(--brix-rows-message,12.5px)]',
                details:
                    '[grid-column:var(--rr-column,auto)] @max-[1024px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1024px]/repeatable-rows:col-span-full @max-[1024px]/repeatable-rows:pt-2',
                move: '@max-[1024px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1024px]/repeatable-rows:[grid-column:1/3] @max-[1024px]/repeatable-rows:mt-2 @max-[1024px]/repeatable-rows:justify-self-start',
                remove: '@max-[1024px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1024px]/repeatable-rows:col-start-3 @max-[1024px]/repeatable-rows:mt-2 @max-[1024px]/repeatable-rows:justify-self-end',
            };
        case 'xl':
            return {
                head: '@max-[1280px]/repeatable-rows:hidden',
                row: '[grid-template-columns:var(--rr-columns,none)] @max-[1280px]/repeatable-rows:[grid-template-columns:auto_minmax(0,1fr)_auto] @max-[1280px]/repeatable-rows:gap-0 @max-[1280px]/repeatable-rows:rounded-[10px] @max-[1280px]/repeatable-rows:border @max-[1280px]/repeatable-rows:border-border @max-[1280px]/repeatable-rows:px-3 @max-[1280px]/repeatable-rows:pt-2 @max-[1280px]/repeatable-rows:pb-2.5',
                handle: '@max-[1280px]/repeatable-rows:col-start-1 @max-[1280px]/repeatable-rows:row-start-1',
                number: 'hidden self-center text-[length:var(--brix-rows-number,12.5px)] font-semibold @max-[1280px]/repeatable-rows:block @max-[1280px]/repeatable-rows:row-start-1 @max-[1280px]/repeatable-rows:[grid-column:1/-1]',
                numberBesideHandle: 'ps-1 @max-[1280px]/repeatable-rows:[grid-column:2/-1]',
                cells: '@max-[1280px]/repeatable-rows:*:col-span-full',
                label: 'hidden text-[length:var(--brix-rows-cell-label,0.75rem)] font-semibold text-muted-foreground @max-[1280px]/repeatable-rows:block @max-[1280px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1280px]/repeatable-rows:col-span-full @max-[1280px]/repeatable-rows:pt-2 @max-[1280px]/repeatable-rows:pb-1',
                blank: 'hidden @max-[1280px]/repeatable-rows:block @max-[1280px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1280px]/repeatable-rows:col-span-full',
                message:
                    '[grid-column:var(--rr-column,auto)] @max-[1280px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1280px]/repeatable-rows:col-span-full @max-[1280px]/repeatable-rows:pt-1 @max-[1280px]/repeatable-rows:text-[length:var(--brix-rows-message,12.5px)]',
                details:
                    '[grid-column:var(--rr-column,auto)] @max-[1280px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1280px]/repeatable-rows:col-span-full @max-[1280px]/repeatable-rows:pt-2',
                move: '@max-[1280px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1280px]/repeatable-rows:[grid-column:1/3] @max-[1280px]/repeatable-rows:mt-2 @max-[1280px]/repeatable-rows:justify-self-start',
                remove: '@max-[1280px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1280px]/repeatable-rows:col-start-3 @max-[1280px]/repeatable-rows:mt-2 @max-[1280px]/repeatable-rows:justify-self-end',
            };
        case '2xl':
            return {
                head: '@max-[1536px]/repeatable-rows:hidden',
                row: '[grid-template-columns:var(--rr-columns,none)] @max-[1536px]/repeatable-rows:[grid-template-columns:auto_minmax(0,1fr)_auto] @max-[1536px]/repeatable-rows:gap-0 @max-[1536px]/repeatable-rows:rounded-[10px] @max-[1536px]/repeatable-rows:border @max-[1536px]/repeatable-rows:border-border @max-[1536px]/repeatable-rows:px-3 @max-[1536px]/repeatable-rows:pt-2 @max-[1536px]/repeatable-rows:pb-2.5',
                handle: '@max-[1536px]/repeatable-rows:col-start-1 @max-[1536px]/repeatable-rows:row-start-1',
                number: 'hidden self-center text-[length:var(--brix-rows-number,12.5px)] font-semibold @max-[1536px]/repeatable-rows:block @max-[1536px]/repeatable-rows:row-start-1 @max-[1536px]/repeatable-rows:[grid-column:1/-1]',
                numberBesideHandle: 'ps-1 @max-[1536px]/repeatable-rows:[grid-column:2/-1]',
                cells: '@max-[1536px]/repeatable-rows:*:col-span-full',
                label: 'hidden text-[length:var(--brix-rows-cell-label,0.75rem)] font-semibold text-muted-foreground @max-[1536px]/repeatable-rows:block @max-[1536px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1536px]/repeatable-rows:col-span-full @max-[1536px]/repeatable-rows:pt-2 @max-[1536px]/repeatable-rows:pb-1',
                blank: 'hidden @max-[1536px]/repeatable-rows:block @max-[1536px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1536px]/repeatable-rows:col-span-full',
                message:
                    '[grid-column:var(--rr-column,auto)] @max-[1536px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1536px]/repeatable-rows:col-span-full @max-[1536px]/repeatable-rows:pt-1 @max-[1536px]/repeatable-rows:text-[length:var(--brix-rows-message,12.5px)]',
                details:
                    '[grid-column:var(--rr-column,auto)] @max-[1536px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1536px]/repeatable-rows:col-span-full @max-[1536px]/repeatable-rows:pt-2',
                move: '@max-[1536px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1536px]/repeatable-rows:[grid-column:1/3] @max-[1536px]/repeatable-rows:mt-2 @max-[1536px]/repeatable-rows:justify-self-start',
                remove: '@max-[1536px]/repeatable-rows:[grid-row:var(--rr-line,auto)] @max-[1536px]/repeatable-rows:col-start-3 @max-[1536px]/repeatable-rows:mt-2 @max-[1536px]/repeatable-rows:justify-self-end',
            };
    }
}
