/**
 * The field's root: a container the row of boxes queries, so a field in a narrow column stacks
 * its boxes on a wide screen too.
 */
export const LOCATION_FIELD = '@container/location-field grid min-w-0 gap-2';

/** The two boxes, side by side, stacked under 22rem of the field's own width. */
export const LOCATION_FIELD_ROW = 'grid grid-cols-2 gap-2 @max-[22rem]/location-field:grid-cols-1';

/**
 * A box: the duration field's `FIELD_BOX`, restated byte for byte (its edge, ground, ring, invalid
 * edge and halo, and its disabled fade). The other component package holds the same string, and
 * `pnpm parity:check` fails on a difference.
 */
export const LOCATION_FIELD_BOX =
    'dark:bg-input/30 border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive aria-invalid:focus-within:border-destructive aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring dark:aria-invalid:focus-within:ring-ring has-[input:disabled]:bg-input/50 dark:has-[input:disabled]:bg-input/80 flex h-8 w-full min-w-0 items-center gap-1.5 rounded-lg border bg-transparent px-2.5 text-base tabular-nums transition-colors focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3 md:text-sm has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50';

/** A read-only box: the tag input's dashed edge. */
export const LOCATION_FIELD_BOX_READONLY = 'border-dashed';

/** The number inside a box: no edge of its own, at the end, in tabular figures. */
export const LOCATION_FIELD_INPUT =
    'min-w-0 flex-1 bg-transparent text-end outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed';

/** The short name at the start of a box and the degree sign at its end, hidden from assistive technology. */
export const LOCATION_FIELD_ADORNMENT = 'shrink-0 text-muted-foreground';

/** The buttons under the boxes, which wrap on a narrow field. */
export const LOCATION_FIELD_ACTIONS = 'flex flex-wrap items-center gap-1.5';

/** A line under the boxes that says what the field did: a rounding, a paste, a located fix. */
export const LOCATION_FIELD_STATUS = 'text-muted-foreground flex items-start gap-1.5 text-xs';

/** The status line when the browser could not find the position. */
export const LOCATION_FIELD_STATUS_ERROR = 'text-destructive';

/** The glyph at the start of a status line. */
export const LOCATION_FIELD_STATUS_ICON = 'mt-px size-3.5 shrink-0';

/** The inline map's box: `isolate`, so nothing a map library stacks inside rises past an overlay. */
export const LOCATION_FIELD_MAP = 'isolate min-w-0';

/** The map dialog's body: the boxes, their lines and the map, one under another. */
export const LOCATION_FIELD_DIALOG_BODY = 'grid gap-2.5';

/** A refusal's message under the boxes in the map dialog. */
export const LOCATION_FIELD_DIALOG_ERROR = 'text-destructive text-sm';

/** The map dialog's two footer buttons on a phone's bottom sheet, sharing its width. */
export const LOCATION_FIELD_SHEET_BUTTON = 'flex-1';
