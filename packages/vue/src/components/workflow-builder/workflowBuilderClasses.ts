/*
 * The workflow builder's class strings (stage 24, `docs/design/stage-24-workflow-builder.html`).
 * The outline restates the sortable tree's row strings by value, the kind tile the badge's
 * neutral and info tones, the run's marks the status dot's fills, and the canvas stage 23's card,
 * connectors and the location map's zoom plate, so that every pairing they draw is an entry
 * already (invariant 3) and `parity:check` compares each string in this family. The React family
 * restates every string.
 */

/** The builder: its head, the callout, the presentation and the side panel, in one column. */
export const WORKFLOW_BUILDER = 'grid gap-3';

/** The head: the title, the Outline and Canvas switch, Undo and Redo and the problems badge. */
export const WORKFLOW_HEAD = 'flex flex-wrap items-center gap-2';

/** The head's title. */
export const WORKFLOW_TITLE = 'me-auto min-w-0 truncate text-base font-semibold text-foreground';

/** The head's switch, hidden below the builder's `compactBelow`, where only the outline is drawn. */
export const WORKFLOW_SWITCH_COMPACT = 'max-md:hidden';

/** The outline or the canvas beside the side panel; under `md` the panel goes below. */
export const WORKFLOW_BODY = 'grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_360px]';

/** The body with no panel open. */
export const WORKFLOW_BODY_ALONE = 'md:grid-cols-1';

/** The outline's and the canvas's box, by the surface the builder sits on. */
export const WORKFLOW_SURFACE = {
    card: 'rounded-xl bg-card p-2 ring-1 ring-foreground/10',
    page: '',
} as const;

/** The outline: the sortable tree's column of 1px-gapped rows (`SORTABLE_TREE`). */
export const WORKFLOW_OUTLINE = 'relative grid gap-px';

/**
 * A row: the sortable tree's (`SORTABLE_TREE_ROW`) at 48px, so a title and a summary line fit; the
 * table density makes it 56, 44 or 36px and the touch size 52 (the tokens' `density.css` and
 * `control-size.css`). Its focus ring is inset, because the rows sit edge to edge with a 1px gap.
 */
export const WORKFLOW_ROW =
    'group/sortable-tree-row relative flex min-h-12 items-center gap-1.5 rounded-lg pe-1 text-sm text-foreground outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/** The selected row (`SORTABLE_TREE_ROW_SELECTED`). */
export const WORKFLOW_ROW_SELECTED =
    'bg-muted hover:bg-muted before:absolute before:inset-y-0 before:start-0 before:w-[3px] before:rounded-s-lg before:bg-primary before:content-[""]';

/** The "into" mark under a pointer drag (`SORTABLE_TREE_ROW_DROP`). */
export const WORKFLOW_ROW_DROP =
    'bg-primary/10 hover:bg-primary/10 outline-2 outline-dashed outline-primary -outline-offset-2';

/** The row a keyboard carries (`SORTABLE_TREE_ROW_LIFTED`). */
export const WORKFLOW_ROW_LIFTED =
    'relative z-10 shadow-[inset_0_0_0_2px_var(--primary),0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/** A step turned off: its content fades to 50%, its buttons keep their strength. */
export const WORKFLOW_ROW_OFF = '*:not-data-[slot=workflow-actions]:opacity-50';

/** The row a pointer drags, left where it was: a ghost at 40% (`SORTABLE_TREE_GHOST`). */
export const WORKFLOW_GHOST = 'opacity-40';

/** The handle (`SORTABLE_TREE_HANDLE`): `aria-hidden`, a pointer target only. */
export const WORKFLOW_HANDLE =
    'grid h-7 w-5 shrink-0 cursor-grab touch-manipulation place-items-center rounded-[5px] text-muted-foreground select-none [-webkit-touch-callout:none]';

/** The handle's place on a row that is not lifted, so the tiles line up. */
export const WORKFLOW_HANDLE_SPACER = 'h-7 w-5 shrink-0';

/** The grip's own size (`SORTABLE_TREE_GLYPH`). */
export const WORKFLOW_GLYPH = 'size-3.5';

/** The chevron (`SORTABLE_TREE_TOGGLE`). */
export const WORKFLOW_TOGGLE =
    'inline-grid size-4 shrink-0 place-items-center rounded-[4px] text-muted-foreground hover:text-foreground';
export const WORKFLOW_TOGGLE_GLYPH = 'inline-flex transition-transform duration-150';
export const WORKFLOW_TOGGLE_OPEN = 'rotate-90';
export const WORKFLOW_TOGGLE_SHUT = 'rtl:rotate-180';
export const WORKFLOW_TOGGLE_SPACER = 'size-4 shrink-0';

/** The kind tile: the neutral badge's ground, 28px, its glyph at 16px. */
export const WORKFLOW_TILE =
    'grid size-7 shrink-0 place-items-center rounded-[7px] bg-muted text-foreground [&>svg]:size-4';

/** The trigger's tile: the info tone's wash and ink (`stateToneClasses.info`). */
export const WORKFLOW_TILE_TRIGGER = 'bg-info/10 text-info-on-wash';

/** A step with a problem: a 3px `--destructive` edge inside its tile, at its inline start. */
export const WORKFLOW_TILE_PROBLEM =
    'shadow-[inset_3px_0_0_var(--destructive)] rtl:shadow-[inset_-3px_0_0_var(--destructive)]';

/** The title and the summary under it, which give way and are cut short. */
export const WORKFLOW_TEXT = 'grid min-w-0 flex-1 leading-tight';

/** The title. */
export const WORKFLOW_LABEL = 'truncate';

/** The summary line (`SORTABLE_TREE_META`), `--foreground` on a selected or a marked row. */
export const WORKFLOW_META =
    'truncate text-xs text-muted-foreground tabular-nums group-data-selected/sortable-tree-row:text-foreground group-data-drop/sortable-tree-row:text-foreground';

/** A problem on the summary line: plain `--destructive` on the card, so the tone is not alone. */
export const WORKFLOW_META_PROBLEM = 'font-semibold text-destructive';

/** A row's badges. */
export const WORKFLOW_BADGES = 'flex shrink-0 items-center gap-1';

/** A run's mark beside a step's status words: the status dot's 7px dot (`STATUS_DOT_DOT`). */
export const WORKFLOW_RUN_DOT = 'size-[7px] shrink-0 rounded-full';

/** A run's fills, the status dot's (`stateToneDotClasses`), and a skipped step's hollow ring. */
export const WORKFLOW_RUN_TONE = {
    done: 'bg-success',
    running: 'bg-info',
    waiting: 'bg-warning',
    failed: 'bg-destructive',
    skipped: 'bg-transparent shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]',
} as const;

/** A run's words after the summary. */
export const WORKFLOW_RUN = 'inline-flex shrink-0 items-center gap-1.5 text-xs text-foreground';

/** The row's buttons (`SORTABLE_TREE_ACTIONS`), folded into the kebab below `sm`. */
export const WORKFLOW_ACTIONS = 'flex shrink-0 items-center gap-0.5';
export const WORKFLOW_ACTIONS_FOLD = 'max-sm:hidden [@media(hover:none)]:hidden';

/** One of the row's buttons (`SORTABLE_TREE_ACTION`): `aria-hidden`, mirrored in the row's menu. */
export const WORKFLOW_ACTION =
    'grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground group-data-selected/sortable-tree-row:hover:bg-transparent disabled:opacity-50 [&>svg]:size-4';

/** The kebab (`SORTABLE_TREE_MORE`). */
export const WORKFLOW_MORE =
    'hidden size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground group-data-selected/sortable-tree-row:hover:bg-transparent max-sm:grid [@media(hover:none)]:grid [&>svg]:size-4';

/** An "Add a step" row's words: `--primary-on-wash`, underlined under the pointer. */
export const WORKFLOW_ADD =
    'flex min-h-8 items-center gap-1.5 text-[12.5px] font-semibold text-primary-on-wash hover:underline';

/** A row's indent at `depth`: 20px a level from a 4px start (`sortableTreeIndent`). */
export const workflowIndent = (depth: number): string => `${4 + depth * 20}px`;

/** The drop line's start at `depth`, 8px past the row's indent (`sortableTreeLineStart`). */
export const workflowLineStart = (depth: number): string => `${8 + depth * 20}px`;

/** The drop line (`SORTABLE_TREE_DROP`). */
export const WORKFLOW_DROP =
    'pointer-events-none absolute end-1 z-10 h-0.5 rounded-[1px] bg-primary before:absolute before:-start-1 before:-top-[3px] before:size-2 before:rounded-full before:bg-primary';
export const WORKFLOW_DROP_EDGE = { before: '-top-px', after: '-bottom-px' } as const;

/** The copy that follows the pointer (`SORTABLE_TREE_COPY`), on the builder's ground. */
export const WORKFLOW_COPY = 'pointer-events-none absolute rounded-lg';
export const WORKFLOW_COPY_SURFACE = { page: 'bg-background', card: 'bg-card' } as const;

/** The hint bar under the outline while a step is carried (`SORTABLE_TREE_HINT`). */
export const WORKFLOW_HINT =
    'mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-muted-foreground';
export const WORKFLOW_HINT_GROUP = 'inline-flex items-center gap-1.5';

/** The line under the outline when a drop was refused, for 6 seconds (`SORTABLE_TREE_REFUSAL`). */
export const WORKFLOW_REFUSAL = 'mt-1 px-1 text-[12.5px] text-destructive';

/**
 * The canvas's hint bar and refusal line while a block is carried, held at the frame's start and
 * foot as it scrolls, on the canvas's own `--background`.
 */
export const WORKFLOW_CANVAS_FOOT =
    'sticky start-0 bottom-0 w-fit max-w-full bg-background px-2 pb-2';

/** The canvas's scrolling frame: stage 23's canvas box, which clips and pans. */
export const WORKFLOW_CANVAS =
    'relative h-[560px] overflow-auto rounded-xl bg-background outline-none';

/** The canvas's drawing, every place drawn at the zoom (nothing scaled but a block's content). */
export const WORKFLOW_CANVAS_PLANE = 'relative';

/** The connectors' drawing under the blocks. */
export const WORKFLOW_LINES = 'pointer-events-none absolute inset-0 overflow-visible';

/** A connector: 1.5px `--muted-foreground`, the same width at every zoom. */
export const WORKFLOW_LINE =
    'fill-none stroke-muted-foreground stroke-[1.5] [vector-effect:non-scaling-stroke]';

/** A run's taken path, a 2px `--primary` line, and a branch not taken, dashed at full strength. */
export const WORKFLOW_LINE_TAKEN = 'stroke-primary stroke-2';
export const WORKFLOW_LINE_UNTAKEN = '[stroke-dasharray:4_4]';

/**
 * A block: stage 23's card, placed and sized at the zoom (232×60 at 100%), the card's hairline and
 * shadow, and the outset focus ring, because the blocks stand apart. The ring is 2px at every zoom,
 * as the tree diagram's is: only the content inside (`WORKFLOW_BLOCK_INNER`) is scaled.
 */
export const WORKFLOW_BLOCK =
    'absolute block rounded-xl bg-card ring-1 ring-foreground/10 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** A block's content at 232×60, scaled by the zoom from its inline start. */
export const WORKFLOW_BLOCK_INNER =
    'flex h-15 w-58 items-center gap-2.5 px-3 origin-top-left rtl:origin-top-right';

/** The selected block: a 2px `--primary` ring. */
export const WORKFLOW_BLOCK_SELECTED = 'ring-2 ring-primary';

/** A block with a problem: a 4px `--destructive` start edge. */
export const WORKFLOW_BLOCK_PROBLEM = 'border-s-4 border-destructive';

/** A block turned off: its content at 50%. */
export const WORKFLOW_BLOCK_OFF = '*:opacity-50';

/** A block a pointer moves: above the others. */
export const WORKFLOW_BLOCK_MOVING = 'z-10 cursor-grabbing';

/**
 * A block the keyboard carries: the outline's lifted row (`WORKFLOW_ROW_LIFTED`), a 2px inset
 * `--primary` edge (`--primary` against `--card`, the stepper's entry) and its lift shadow, above
 * the others. The outset focus ring the carried block holds is drawn outside it.
 */
export const WORKFLOW_BLOCK_LIFTED =
    'z-10 shadow-[inset_0_0_0_2px_var(--primary),0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/**
 * A branch's label on its connector: the neutral badge at the connector's start. Its `left` is
 * physical and already mirrored in a right-to-left page (`sx`), so it is centred there by the same
 * `-translate-x-1/2` and never by a mirrored one.
 */
export const WORKFLOW_BRANCH_LABEL =
    'absolute -translate-x-1/2 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * A connector's "+": a 20px `--background` circle inside a 1px `--muted-foreground` edge, the
 * page's drawing, and a 24px hit area round it (a pseudo-element 2px past each side), the target
 * size WCAG 2.5.8 asks for. Centred on its physical, mirrored `left` as the branch label is.
 */
export const WORKFLOW_PLUS =
    'absolute grid size-5 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-background text-foreground ring-1 ring-inset ring-muted-foreground after:absolute after:-inset-0.5 after:rounded-full';

/**
 * The place a carried block would land (the page's `.slot`): the data table's drop mark over the
 * page, a 10% `--primary` wash inside a 2px dashed `--primary` edge drawn inset, its words
 * `--foreground` on the wash (the sixty-ninth of `pairs`, the hundred-and-seventeenth and
 * hundred-and-nineteenth of `indicators`). Centred on the connector it would land on, by its physical,
 * mirrored `left`. Its words are a span of their own (`WORKFLOW_SLOT_TEXT`), so a long name ends
 * in an ellipsis rather than overflowing.
 */
export const WORKFLOW_SLOT =
    'pointer-events-none absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[10px] bg-[color-mix(in_srgb,var(--primary)_10%,var(--background))] px-2 text-xs font-semibold text-foreground outline-2 -outline-offset-2 outline-dashed outline-primary';
export const WORKFLOW_SLOT_TEXT = 'max-w-full min-w-0 truncate';

/** The zoom plate (`LOCATION_MAP_ZOOM_PLATE`) and its buttons (`LOCATION_MAP_ZOOM`). */
export const WORKFLOW_ZOOM_PLATE =
    'absolute end-2 top-2 grid rounded-lg border border-border bg-background shadow-sm';
export const WORKFLOW_ZOOM =
    'grid size-8 place-items-center text-foreground outline-none first:rounded-t-[inherit] last:rounded-b-[inherit] not-first:border-t not-first:border-border hover:bg-muted focus-visible:relative focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed aria-disabled:cursor-not-allowed aria-disabled:text-foreground/50 aria-disabled:hover:bg-transparent [&_svg]:size-4';

/** The side panel: a 360px card beside the outline or the canvas. */
export const WORKFLOW_PANEL = 'grid gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/10';

/** The panel inside the phone's sheet, which is the card: the fields alone, no card of their own. */
export const WORKFLOW_PANEL_BARE = 'grid gap-3';

/** The panel's head: its title and the close button. */
export const WORKFLOW_PANEL_HEAD = 'flex items-center gap-2';

/** The panel's title. */
export const WORKFLOW_PANEL_TITLE =
    'me-auto min-w-0 truncate text-sm font-semibold text-foreground';

/** A field of the panel: its label above its control. */
export const WORKFLOW_FIELD = 'grid grid-cols-[minmax(0,1fr)] gap-1.5';

/** A field's label. */
export const WORKFLOW_FIELD_LABEL = 'text-xs font-medium text-foreground';

/** A duration's two parts side by side. */
export const WORKFLOW_DURATION = 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2';

/** A field's problem: plain `--destructive` on the card. */
export const WORKFLOW_FIELD_ERROR = 'text-xs text-destructive';

/**
 * A reference with a problem, kept as a chip in the danger tone (the page's `.dchip.bad`): the
 * 10% `--destructive` wash drawn opaque over the panel's `--card`, so it reads on the eleventh of
 * `pairs` (`--destructive-on-wash` on that wash over a card) and never on the field box's wash.
 */
export const WORKFLOW_DATA_STALE =
    'inline-flex w-fit items-center gap-1 rounded-md bg-[color-mix(in_srgb,var(--destructive)_10%,var(--card))] px-1.5 py-px text-xs font-medium text-destructive-on-wash [&_svg]:size-3';

/** A template's tokens, drawn below its text. */
export const WORKFLOW_TOKENS = 'flex flex-wrap gap-1';

/**
 * A token as a chip (the page's `.dchip`): `--foreground` on an opaque `--muted`, the neutral
 * tone's pair (the twenty-fourth of `pairs`).
 */
export const WORKFLOW_TOKEN =
    'inline-flex w-fit items-center gap-1 rounded-md bg-muted px-1.5 py-px text-xs font-medium text-foreground';

/** The same chip in the phone's sheet, whose ground is `--popover`. */
export const WORKFLOW_DATA_STALE_SHEET =
    'inline-flex w-fit items-center gap-1 rounded-md bg-[color-mix(in_srgb,var(--destructive)_10%,var(--popover))] px-1.5 py-px text-xs font-medium text-destructive-on-wash [&_svg]:size-3';

/** The panel's foot: the Off switch and Delete. */
export const WORKFLOW_PANEL_FOOT = 'flex flex-wrap items-center justify-between gap-2';

/** The callout's problem links. */
export const WORKFLOW_PROBLEM_LIST = 'mt-1 grid gap-0.5';
export const WORKFLOW_PROBLEM_LINK =
    'rounded-sm text-start underline underline-offset-2 outline-none hover:no-underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** An empty workflow's line under the outline. */
export const WORKFLOW_EMPTY = 'px-1 py-2 text-[12.5px] text-muted-foreground';

/**
 * The "Add a step" menu's search field, above its rows: inside the menu panel, which scrolls, so
 * it takes the inset ring with no gap, the recipe's third kind (a control inside a popover panel).
 */
export const WORKFLOW_ADD_SEARCH =
    'mb-1 h-8 text-[12.5px] focus-visible:ring-inset focus-visible:ring-offset-0';
/** A row of the menu: its name, and the entry's second line at its end. */
export const WORKFLOW_ADD_ROW = 'justify-between gap-4';
/** What the menu says when the search matches no row (`OPTION_EMPTY`), on `--popover`. */
export const WORKFLOW_ADD_EMPTY = 'px-2 py-1.5 text-xs text-muted-foreground';
