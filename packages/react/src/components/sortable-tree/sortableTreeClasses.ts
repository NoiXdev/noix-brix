/*
 * The sortable tree's class strings (stage 20, `docs/design/stage-20-sortable-tree.html`). Every
 * string restates a shipped part's look for a row on page ground: the sortable list's handle, drop
 * line, hint bar, empty line and refusal line, the tree navigation's chevron, drop mark and lifted
 * row, and the message list's selected row. Every pairing they draw is a contract entry
 * (invariant 3). The React family restates every string.
 */

/** The tree: a column of 1px-gapped rows, the place the drop line and the copy are drawn in. */
export const SORTABLE_TREE = 'relative grid gap-px';

/**
 * A row. Its indent is written on the row as `padding-inline-start` (`sortableTreeIndent`): 20px a
 * level from a 4px start, the level less one capped at `indentLimit`; its focus ring is inset, because the rows sit edge to edge with a 1px gap.
 * The touch size makes it 44px (`control-size.css`).
 */
export const SORTABLE_TREE_ROW =
    'group/sortable-tree-row relative flex min-h-9 items-center gap-1.5 rounded-lg pe-1 text-sm text-foreground outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/**
 * The selected row: the message list's active row (`MESSAGE_LIST_ROW_ACTIVE`), the opaque `--muted`
 * and a 3px `--primary` bar at its start, with the row's radius on the bar.
 */
export const SORTABLE_TREE_ROW_SELECTED =
    'bg-muted hover:bg-muted before:absolute before:inset-y-0 before:start-0 before:w-[3px] before:rounded-s-lg before:bg-primary before:content-[""]';

/**
 * The "into" mark, while a pointer drag would put the dragged row into this one: the tree
 * navigation's drop mark (`TREE_NAV_ROW_DROP`), a 10% `--primary` wash inside a 2px dashed
 * `--primary` edge drawn inset. It replaces the hover and the selection fill.
 */
export const SORTABLE_TREE_ROW_DROP =
    'bg-primary/10 hover:bg-primary/10 outline-2 outline-dashed outline-primary -outline-offset-2';

/**
 * The row a keyboard carries: the tree navigation's lifted row (`TREE_NAV_ROW_LIFTED`), a 2px inset
 * `--primary` edge and the lifted shadow. The inset focus ring paints over the edge.
 */
export const SORTABLE_TREE_ROW_LIFTED =
    'relative z-10 shadow-[inset_0_0_0_2px_var(--primary),0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/** The row a pointer drags, left where it was with what it shows: a ghost at 40%. */
export const SORTABLE_TREE_GHOST = 'opacity-40';

/** A disabled row fades whole, as every disabled control does; it stays focusable. */
export const SORTABLE_TREE_ROW_DISABLED = 'opacity-50';

/** A row drawn at its new place while the caller's answer waits. */
export const SORTABLE_TREE_ROW_BUSY = 'cursor-progress';

/**
 * The handle: the sortable list's (`SORTABLE_HANDLE`) less its focus ring and 4px narrower, because
 * it is `aria-hidden` and no tab stop. A pointer drags by it, and by nothing else on the row.
 */
export const SORTABLE_TREE_HANDLE =
    'grid h-7 w-5 shrink-0 cursor-grab touch-manipulation place-items-center rounded-[5px] text-muted-foreground select-none [-webkit-touch-callout:none]';

/** The lock in the handle's place on a row that cannot be lifted (`SORTABLE_FIXED`, 20px wide). */
export const SORTABLE_TREE_FIXED = 'grid h-7 w-5 shrink-0 place-items-center text-muted-foreground';

/** The grip's and the lock's own size. */
export const SORTABLE_TREE_GLYPH = 'size-3.5';

/** The chevron: the tree navigation's (`TREE_NAV_TOGGLE`) at 16px, a pointer target. */
export const SORTABLE_TREE_TOGGLE =
    'inline-grid size-4 shrink-0 place-items-center rounded-[4px] text-muted-foreground hover:text-foreground';
/** The turning span inside the chevron: right when shut (left in a right-to-left page), down open. */
export const SORTABLE_TREE_TOGGLE_GLYPH = 'inline-flex transition-transform duration-150';
export const SORTABLE_TREE_TOGGLE_OPEN = 'rotate-90';
export const SORTABLE_TREE_TOGGLE_SHUT = 'rtl:rotate-180';
/** The empty box a leaf keeps in the chevron's place, so the labels line up. */
export const SORTABLE_TREE_TOGGLE_SPACER = 'size-4 shrink-0';

/** The label, which is what gives way and is cut short. */
export const SORTABLE_TREE_LABEL = 'min-w-0 flex-1 truncate';

/**
 * The quiet second value: `--muted-foreground`, turning `--foreground` on a selected or a marked
 * row, where `--muted-foreground` read 4.34 and 4.00 in kingfisher light (5.05 and 4.65 since
 * that theme's ink moved on 2026-12-25).
 */
export const SORTABLE_TREE_META =
    'shrink-0 text-xs text-muted-foreground tabular-nums group-data-selected/sortable-tree-row:text-foreground group-data-drop/sortable-tree-row:text-foreground';

/** The caller's content at a row's end (the `row-end` slot), a box that keeps its width. */
export const SORTABLE_TREE_ROW_END = 'inline-flex shrink-0 items-center';

/** The row's buttons, folded into the kebab below `sm` and where there is no hover. */
export const SORTABLE_TREE_ACTIONS = 'flex shrink-0 items-center gap-0.5';
export const SORTABLE_TREE_ACTIONS_FOLD = 'max-sm:hidden [@media(hover:none)]:hidden';

/**
 * One of the row's buttons: `aria-hidden`, no tab stop, a pointer target mirrored in the row's
 * menu. `--muted-foreground` at rest, `--foreground` on its `--muted` fill under the pointer, and no
 * fill of its own on a selected row, whose `--muted` it would match. 36px at the touch size.
 */
export const SORTABLE_TREE_ACTION =
    'grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground group-data-selected/sortable-tree-row:hover:bg-transparent disabled:opacity-50 [&>svg]:size-4';
/** A danger action: `--destructive` only on its own hovered `--muted` fill. */
export const SORTABLE_TREE_ACTION_DANGER = 'hover:text-destructive';

/**
 * The kebab at the row's end below `sm` and where there is no hover, which opens the row's menu:
 * `aria-hidden`, no tab stop, a pointer target, as the tree navigation's.
 */
export const SORTABLE_TREE_MORE =
    'hidden size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground group-data-selected/sortable-tree-row:hover:bg-transparent max-sm:grid [@media(hover:none)]:grid [&>svg]:size-4';

/** The shipped Spinner in the actions' place while the caller's answer waits. */
export const SORTABLE_TREE_SPIN = 'grid size-7 shrink-0 place-items-center';

/**
 * The drop line: the sortable list's (`SORTABLE_DROP`), its start written inline at the place's
 * depth (`sortableTreeLineStart`). It is drawn on the row it is placed against, on one of its edges.
 */
/** A row's indent at `depth` (the level less one, capped): 20px a level from a 4px start. */
export const sortableTreeIndent = (depth: number): string => `${4 + depth * 20}px`;

/** The drop line's start at the place's `depth`: 8px past the row's indent, under its label. */
export const sortableTreeLineStart = (depth: number): string => `${8 + depth * 20}px`;

export const SORTABLE_TREE_DROP =
    'pointer-events-none absolute end-1 z-10 h-0.5 rounded-[1px] bg-primary before:absolute before:-start-1 before:-top-[3px] before:size-2 before:rounded-full before:bg-primary';

/** Which edge of a row the drop line is drawn on: before the row, or after it. */
export const SORTABLE_TREE_DROP_EDGE = {
    before: '-top-px',
    after: '-bottom-px',
} as const;

/** The copy of the dragged row that follows the pointer, on the tree's own ground. */
export const SORTABLE_TREE_COPY = 'pointer-events-none absolute rounded-lg';

/** The copy's ground, by the surface the tree sits on. */
export const SORTABLE_TREE_COPY_SURFACE = {
    page: 'bg-background',
    card: 'bg-card',
    popover: 'bg-popover',
} as const;

/** The hint bar under the tree while a row is carried by keyboard (`SORTABLE_HINT`). */
export const SORTABLE_TREE_HINT =
    'mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-muted-foreground';

/** One key and its word in the hint bar (`SORTABLE_HINT_GROUP`). */
export const SORTABLE_TREE_HINT_GROUP = 'inline-flex items-center gap-1.5';

/** The line under the tree when the caller refused a move, for 6 seconds (`SORTABLE_REFUSAL`). */
export const SORTABLE_TREE_REFUSAL = 'mt-1 px-1 text-[12.5px] text-destructive';

/** An empty tree's one line (`SORTABLE_EMPTY`). */
export const SORTABLE_TREE_EMPTY =
    'grid min-h-10 place-items-center rounded-lg border border-dashed border-border px-3 py-2 text-[12.5px] text-muted-foreground';
