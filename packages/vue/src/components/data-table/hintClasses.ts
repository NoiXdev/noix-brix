// The class strings of a column head's hint (`DataTableColumn.hint`), issue #267's approved page
// (`docs/design/issue-267-column-hint.html`). Private to the family: `SortableHead` draws them.
// Every ink is a contract entry already: the glyph is the head's `--muted-foreground` at rest on
// the page, a card and the sort button's 50% `--muted` hover wash, and `--foreground` on that wash
// under the pointer or while its tooltip is open; its inset ring is `--ring` on the same grounds.

/**
 * The hint's own button: 24px, the head's ink, the sort button's hover, and the look of the hover
 * while its tooltip is open (the shell writes `data-state` on its trigger). It takes the pointer in
 * a layer that otherwise lets it through, so the rest of a sortable head still sorts. Its ring is
 * the control-state recipe's inset form, for the reason `SortableHead` gives its own: the table's
 * box scrolls sideways and clips an outset ring at the first and the last column.
 */
export const HINT_BUTTON =
    'text-muted-foreground hover:bg-muted/50 hover:text-foreground data-[state=delayed-open]:bg-muted/50 data-[state=delayed-open]:text-foreground data-[state=instant-open]:bg-muted/50 data-[state=instant-open]:text-foreground focus-visible:ring-ring pointer-events-auto inline-grid size-6 flex-none place-items-center rounded-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset';

/** The info glyph inside it, 14px. */
export const HINT_ICON = 'size-3.5';

/** A plain head with a hint: its label and the hint's button in one run. */
export const HINT_PLAIN = 'inline-flex items-center gap-1 align-middle';

/**
 * A sortable head with a hint, as two layers in one grid cell: the sort button, which fills the
 * cell and keeps a gap the size of the hint's button between its label and its mark, and over it
 * the hint layer, which repeats the label and the mark invisibly so that the hint's button lands in
 * that gap. The layer lets the pointer through everywhere but on the button.
 */
export const HINT_LAYERS = 'grid *:col-start-1 *:row-start-1';

/** The gap the sort button keeps for the hint's button: the button's width, and nothing drawn. */
export const HINT_GAP = 'w-6 flex-none';

/** The hint layer: the sort button's own run, padding and gaps, taking no pointer of its own. */
export const HINT_LAYER = 'pointer-events-none flex items-center gap-1 px-2.5';

/** A copy of the label, the chosen sort or the mark in the hint layer: its room, never seen. */
export const HINT_COPY = 'invisible';
