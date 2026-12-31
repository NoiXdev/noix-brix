/*
 * The tile grid's class strings. Each package restates them, and `parity:check` holds the two
 * copies equal.
 */

/** The root: the tiles, what stands below them, and the states without tiles. */
export const TILE_GRID = 'relative flex min-w-0 flex-col gap-3 outline-none';

/**
 * The box a windowed grid scrolls in. It clips, so it pays the 4px a tile's focus ring and its gap
 * ask for, on every side, and the equal negative margin keeps the tiles where they were.
 */
export const TILE_GRID_BOX =
    '-m-1 flex min-w-0 flex-col gap-3 overflow-y-auto p-1 [overflow-anchor:none]';

/** The sections, one below the other, with the gap the lines have. */
export const TILE_GRID_SECTIONS = 'grid grid-cols-[minmax(0,1fr)] gap-3';

/** A section's tiles; the columns are written inline, from `minTileWidth`. */
export const TILE_GRID_SECTION = 'grid gap-3';

/** A group's heading: the table's group band, across the whole line. */
export const TILE_GRID_BAND =
    'bg-primary/5 text-foreground col-span-full flex min-w-0 items-baseline gap-2 rounded-lg px-3 py-1.5 text-[13px] font-semibold';

/** The group's name, one line. */
export const TILE_GRID_BAND_NAME = 'min-w-0 truncate';

/** How many tiles the group holds. */
export const TILE_GRID_BAND_COUNT = 'shrink-0 font-normal tabular-nums';

/** What stands for the lines that are not drawn. */
export const TILE_GRID_SPACER = 'col-span-full';

/** A tile: a card with the picture set in by 8px, so that no edge lies on it. */
export const TILE =
    'bg-card text-card-foreground ring-foreground/10 focus-visible:ring-ring focus-visible:ring-offset-background relative flex min-w-0 flex-col rounded-[14px] p-2 text-start ring-1 outline-none focus-visible:ring-2 focus-visible:ring-offset-2';

/** The table card's wash, under the pointer and while the tile's menu is open. */
export const TILE_HOVER =
    'hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] data-[menu-open]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';

/** A tile a plain press opens. */
export const TILE_OPENS = 'cursor-pointer';

/** A chosen tile: a 2px `--primary` edge over the tile's own, which moves nothing. */
export const TILE_CHOSEN =
    "after:border-primary after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border-2 after:content-['']";

/**
 * The current tile: the table's current row, an opaque `--muted` and the 3px bar at the start. The
 * bar ends 5px in and the text begins 12px in, on every tile alike (`TILE_TEXT`).
 */
export const TILE_CURRENT =
    "bg-muted hover:bg-muted data-[menu-open]:bg-muted before:bg-primary before:pointer-events-none before:absolute before:inset-y-3 before:start-0.5 before:w-[3px] before:rounded-[2px] before:content-['']";

/** A tile that takes what is dragged over it. */
export const TILE_DROP =
    "bg-[color-mix(in_srgb,var(--primary)_10%,var(--card))] hover:bg-[color-mix(in_srgb,var(--primary)_10%,var(--card))] data-[menu-open]:bg-[color-mix(in_srgb,var(--primary)_10%,var(--card))] after:border-primary after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:border-2 after:border-dashed after:content-['']";

/** The tiles a drag carries. */
export const TILE_DRAGGED = 'opacity-40';

/** The tile's one cell. */
export const TILE_CELL = 'flex min-w-0 flex-1 flex-col gap-2';

/** The picture and the box on it. */
export const TILE_PICTURE = 'relative';

/**
 * The picture's box; its ratio is written inline, the same for every tile. The picture takes no
 * pointer of its own, so a press, a right press and a drag on it are the tile's.
 */
export const TILE_PREVIEW =
    'bg-muted text-muted-foreground grid w-full place-items-center overflow-hidden rounded-lg [&_img]:pointer-events-none [&>svg]:size-11';

/** The selection box's plate: opaque, because nothing is read on a picture. */
export const TILE_PLATE =
    'bg-background absolute start-1.5 top-1.5 grid size-7 cursor-pointer place-items-center rounded-lg';

/** The words and the menu button. */
export const TILE_FOOT = 'flex min-h-7 min-w-0 items-center gap-1';

/** The words. The 4px at the start keep them clear of the current tile's bar, on every tile. */
export const TILE_TEXT = 'min-w-0 flex-1 ps-1';

/** The title: one line, cut with an ellipsis. */
export const TILE_TITLE = 'block truncate text-[13.5px] leading-[1.35] font-semibold';

/** The title as a link. */
export const TILE_LINK = 'text-inherit no-underline underline-offset-[3px] hover:underline';

/** The second line, which keeps its place when a tile has none, so all lines are equally tall. */
export const TILE_SECONDARY =
    'text-muted-foreground block min-h-[1.35em] truncate text-[12.5px] leading-[1.35]';

/** The second line on a drop target, where the muted ink is no entry. */
export const TILE_SECONDARY_DROP = 'text-foreground';

/** The menu button. */
export const TILE_MENU =
    'text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background grid h-7 w-6 shrink-0 place-items-center rounded-md text-lg leading-none outline-none focus-visible:ring-2 focus-visible:ring-offset-2';

/** A shape in a tile's place, of a tile's size. */
export const TILE_SHAPE =
    'bg-card ring-foreground/10 flex min-w-0 flex-col gap-2 rounded-[14px] p-2 ring-1';

/** A shape's words. */
export const TILE_SHAPE_LINE = 'bg-muted block h-2.5 rounded-[5px]';

/** One line of shapes, however many columns there are: the lines below the first have no height. */
export const TILE_SHAPES_LINE = 'auto-rows-[0px] grid-rows-[auto] gap-y-0 overflow-hidden p-px';

/** The line below the tiles while more are on their way. */
export const TILE_GRID_MORE =
    'text-muted-foreground flex items-center justify-center gap-2 text-sm';

/** The line below the tiles when the rest could not be loaded. */
export const TILE_GRID_ERROR =
    'text-destructive flex flex-wrap items-center justify-center gap-2 text-sm';

/** The always-present line that says the grid is loading. */
export const TILE_GRID_STATUS = 'sr-only';

/** The chip the engine pictures under the pointer, the data table's (`DRAG_PREVIEW`). */
export const TILE_DRAG_PREVIEW =
    'pointer-events-none fixed start-0 -top-[1000px] inline-flex items-center gap-2 rounded-lg bg-popover py-1.5 ps-2 pe-2.5 text-[12.5px] font-semibold whitespace-nowrap text-popover-foreground ring-1 ring-foreground/10 shadow-[0_6px_16px_-4px_color-mix(in_oklab,var(--foreground)_22%,transparent)]';

/** The chip's count, drawn only for more than one. */
export const TILE_DRAG_PREVIEW_COUNT =
    'inline-grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] tabular-nums text-primary-foreground';
