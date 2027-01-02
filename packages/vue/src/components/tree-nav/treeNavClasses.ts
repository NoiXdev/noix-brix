/*
 * The tree navigation's class strings (stage 11, `docs/design/stage-11-tree-nav.html`). A row is the
 * navigation row: it reads nav's own constants (`../nav/navClasses`), so the two cannot drift, and
 * adds only what a tree row draws beyond them. The React family restates every string.
 */

/** The tree, a column of 1px-gapped rows as the navigation column's. */
export const TREE_NAV = 'grid grid-cols-[minmax(0,1fr)] gap-px';

/**
 * A row's own additions to the navigation row: the group the count and the kebab read their hover
 * and focus from, and the hover fill kept while the row's menu is open.
 */
export const TREE_NAV_ROW = 'group/tree-nav-row data-[menu-open]:bg-sidebar-accent';

/** A disabled row fades whole, as every disabled control does; it stays focusable. */
export const TREE_NAV_ROW_DISABLED = 'opacity-50';

/**
 * The drop mark, while something dragged from elsewhere is over the row and the row takes it: a
 * 10% `--primary` wash inside a 2px dashed `--primary` edge drawn inset. The wash replaces the
 * hover fill under the pointer that drags. Every figure is a contract entry (invariant 3).
 */
export const TREE_NAV_ROW_DROP =
    'bg-primary/10 hover:bg-primary/10 outline-2 outline-dashed outline-primary -outline-offset-2';

/**
 * The chevron's box at the row's start, a pointer target inside the treeitem and hidden from
 * assistive technology. `--muted-foreground` at full strength against the column and a filled row,
 * both entries.
 */
export const TREE_NAV_TOGGLE =
    'inline-grid size-[15px] shrink-0 place-items-center -me-1 rounded-[4px] text-muted-foreground hover:text-foreground';
/**
 * A tree that selects gives its chevron button a 24px hit area round the 15px glyph, drawn by
 * nothing: an empty box 4.5px past each edge.
 */
export const TREE_NAV_TOGGLE_TARGET =
    'relative after:absolute after:-inset-[4.5px] after:content-[""]';
/** The turning span inside the toggle: right in a shut folder (left in a right-to-left page), down open. */
export const TREE_NAV_TOGGLE_GLYPH = 'inline-flex transition-transform duration-150';
export const TREE_NAV_TOGGLE_OPEN = 'rotate-90';
export const TREE_NAV_TOGGLE_SHUT = 'rtl:rotate-180';
/** The empty box a leaf keeps in the toggle's place, so the names line up. */
export const TREE_NAV_TOGGLE_SPACER = 'size-[15px] shrink-0 -me-1';

/*
 * Folders that load their children (stage 15, `docs/design/stage-15-tree-lazy.html`). Every ink is
 * an existing contract entry but one, the spinner on a drop-marked folder (invariant 3).
 */

/**
 * The spinner a folder that waits for its children draws in the chevron's place: `Spinner` as
 * shipped, filling the toggle's box (15px, 20px at the touch size) in the toggle's own
 * `--muted-foreground`.
 */
export const TREE_NAV_TOGGLE_SPINNER = 'size-full';

/**
 * The failed row one level under a folder whose load failed: a navigation row grown to two lines,
 * its parts at the top. The touch size's nested-row rule gives it at least 44px.
 */
export const TREE_NAV_FAILED = 'h-auto min-h-[28px] items-start py-[5px]';
/** The failed row's glyph, in the icon's box: `--destructive` at full strength, no rest fade. */
export const TREE_NAV_FAILED_GLYPH = 'mt-px text-destructive';
/** The failed row's two lines, which wrap: the words in the row's own ink, then "Try again". */
export const TREE_NAV_FAILED_WORDS = 'grid gap-px whitespace-normal leading-[1.3]';
/** "Try again": `--primary-on-wash` at 600, underlined under the pointer. */
export const TREE_NAV_FAILED_RETRY =
    'font-semibold text-primary-on-wash underline-offset-2 group-hover/tree-nav-row:underline';

/** An unread folder's name. */
export const TREE_NAV_LABEL_STRONG = 'font-bold';

/**
 * The caller's content at a row's end (the `row-end` slot), after the label and the count and before
 * the kebab: a flex item that keeps its own width, so the label (`min-w-0 flex-1 truncate`) is what
 * gives way and is cut short, and the kebab is never pushed out. It adds no look of its own.
 */
export const TREE_NAV_ROW_END = 'inline-flex shrink-0 items-center';

/** The count gives its place to the kebab while the row is hovered, focused or its menu is open. */
export const TREE_NAV_COUNT_YIELDS =
    'group-hover/tree-nav-row:hidden group-focus-visible/tree-nav-row:hidden group-data-[menu-open]/tree-nav-row:hidden';

/**
 * The kebab, in the count's place on hover, on keyboard focus and while the menu is open. It is
 * `aria-hidden` and no tab stop: the keyboard opens the menu with Shift+F10 or the ContextMenu key.
 */
export const TREE_NAV_MORE =
    'ms-auto hidden h-5 w-[22px] shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground group-hover/tree-nav-row:grid group-focus-visible/tree-nav-row:grid group-data-[menu-open]/tree-nav-row:grid [&>svg]:size-4';
/** On a screen with no hover the current row draws its kebab always, after its count. */
export const TREE_NAV_MORE_NO_HOVER = '[@media(hover:none)]:grid';
export const TREE_NAV_MORE_AFTER_COUNT = 'ms-0.5';

/** A section's heading: the navigation section's band, as a button when it can be shut. */
export const TREE_NAV_SECTION_HEAD =
    'group/tree-nav-head flex w-full items-center gap-1.5 rounded-md px-2 pt-[11px] pb-1 text-start';
/**
 * The collapsible heading's focus ring is inset, flush in the column as the navigation row's is:
 * an outset ring and its gap clip at the column's edge.
 */
export const TREE_NAV_SECTION_BUTTON =
    'cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';
export const TREE_NAV_SECTION_TITLE_HOVER = 'group-hover/tree-nav-head:text-foreground';
export const TREE_NAV_SECTION_CARET =
    'inline-grid size-3 shrink-0 place-items-center text-muted-foreground group-hover/tree-nav-head:text-foreground';

/*
 * Moving the tree's own rows (`movable`, the page's T3). The carried row, the ghost, the drop line
 * and the hint bar are the sortable list's looks, restated here for a row of the column.
 */

/**
 * The carried row, lifted: a 2px `--primary` edge drawn inset (an inset shadow, so the column does
 * not clip it and it is not counted as a focus ring) and the sortable list's lifted shadow. A
 * keyboard carry keeps the focus on the row, whose inset focus ring paints over the edge.
 */
export const TREE_NAV_ROW_LIFTED =
    'relative z-10 shadow-[inset_0_0_0_2px_var(--primary),0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/** The item a pointer drags, left where it was with its open sub-tree: a ghost at 40%. */
export const TREE_NAV_GHOST = 'opacity-40';

/** The tree while a pointer drags one of its rows: the copy is placed in it. */
export const TREE_NAV_DRAGGING = 'relative';

/** The item the drop line is drawn on: the line is placed against its edge. */
export const TREE_NAV_ITEM_LINE = 'relative';

/** The drop line: 2px of `--primary` with a dot at its start, indented with its item. */
export const TREE_NAV_DROP =
    'pointer-events-none absolute inset-x-1 z-10 h-0.5 rounded-[1px] bg-primary before:absolute before:-start-1 before:-top-[3px] before:size-2 before:rounded-full before:bg-primary';

/** Which edge of an item the drop line is drawn on: before the item, or after all it shows. */
export const TREE_NAV_DROP_EDGE = {
    before: '-top-px',
    after: '-bottom-px',
} as const;

/** The copy of the dragged row that follows the pointer, on the column's ground. */
export const TREE_NAV_COPY = 'pointer-events-none absolute rounded-md bg-sidebar';

/** The hint bar under the tree while a row is carried by keyboard. */
export const TREE_NAV_HINT =
    'mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-2 text-[12px] text-muted-foreground';

/** One key and its word in the hint bar. */
export const TREE_NAV_HINT_GROUP = 'inline-flex items-center gap-1.5';
