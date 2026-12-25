/*
 * The tree diagram's class strings (stage 23, B, `docs/design/stage-23-gantt-tree-diagram.html`).
 * Every string restates a shipped part's look: `Card`'s hairline and shadow, the presence face, the
 * badge's neutral tone, the status dot's fills, the location map's zoom plate, the breadcrumbs'
 * trail, the sortable tree's drop mark, hint bar and refusal line, and the tree navigation's
 * spinner and lifted row. Every pairing they draw is a contract entry already (invariant 3). The
 * React family restates every string.
 *
 * The zoom never scales a ring: a node's box is placed and sized at the zoom, and only its content
 * is scaled (`TREE_DIAGRAM_NODE_INNER`), so the focus, selected and current rings keep the recipe's
 * 2px at every zoom. A connector keeps its 1.5px by `vector-effect: non-scaling-stroke`. The box
 * takes its height from the caller's class.
 */

/** The family's root: the head, the box and the lines under it, in a column. */
export const TREE_DIAGRAM = 'grid min-w-0';

/**
 * The head: the label or the trail, the filter, its count and step buttons, and "Levels".
 */
export const TREE_DIAGRAM_HEAD = 'mb-2 flex flex-wrap items-center gap-2';

/** The tree's name in the head, when it is shown from its true root. */
export const TREE_DIAGRAM_TITLE_HEAD = 'me-auto text-sm font-bold text-foreground';

/** The filter's count beside it, said politely as it changes. */
export const TREE_DIAGRAM_COUNT = 'text-[11px] text-muted-foreground tabular-nums';

/** The filter field's width in the head. */
export const TREE_DIAGRAM_FIND = 'w-56 max-w-full';

/** The wrapper the zoom plate and the minimap stand over the box in. */
export const TREE_DIAGRAM_WRAP = 'relative min-w-0';

/**
 * The box: it scrolls on both axes and pays the outset ring's 4px (`p-1`). A drag on its empty
 * canvas pans; one finger scrolls it natively and two pinch it (`touch-pan-x touch-pan-y` leaves
 * the pinch to the diagram). It is written `dir="ltr"` and always scrolls left to right: the layout
 * is mirrored in core for a right-to-left page, and the canvas inside takes the page's direction.
 * It is never shorter than 272px (`min-h-68`): the zoom plate's four buttons at its top end corner
 * (141px with its inset) and the minimap at its bottom end corner (120px) stand clear of each other.
 */
export const TREE_DIAGRAM_BOX =
    'relative min-h-68 touch-pan-x touch-pan-y overflow-auto rounded-xl p-1 ring-1 ring-border cursor-grab active:cursor-grabbing';

/** The box while a pointer drag hovers where the node cannot go (its own branch). */
export const TREE_DIAGRAM_BOX_REFUSED = 'cursor-not-allowed active:cursor-not-allowed';

/** The canvas: every place drawn at the zoom, which the box scrolls over. */
export const TREE_DIAGRAM_CANVAS = 'relative';

/** The connectors' layer, under the cards. */
export const TREE_DIAGRAM_LINKS = 'pointer-events-none absolute top-0 left-0 overflow-visible';

/** A connector: 1.5px `--muted-foreground` at every zoom. */
export const TREE_DIAGRAM_LINK =
    'fill-none stroke-muted-foreground stroke-[1.5] [vector-effect:non-scaling-stroke]';

/** A connector on a selected node's path to the root: 2px `--primary`. */
export const TREE_DIAGRAM_LINK_PATH = 'stroke-primary stroke-2';

/** The recipe's outset focus ring, at 2px whatever the zoom. */
const RING =
    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * A card: 200×64 at zoom 1 (its size is written on it at the zoom), `--card` set off by `Card`'s
 * 10% `--foreground` hairline and shadow, a 4px start edge in its tone, and the recipe's outset
 * ring. Its content is in `TREE_DIAGRAM_NODE_INNER`.
 */
export const TREE_DIAGRAM_NODE = `absolute block cursor-default rounded-xl border-s-4 border-s-transparent bg-card text-start text-card-foreground shadow-sm ring-1 ring-foreground/10 select-none ${RING}`;

/** A pill: 150×32 at zoom 1, the title and the tone's dot. */
export const TREE_DIAGRAM_PILL = `absolute block cursor-default rounded-full bg-card text-start text-card-foreground shadow-sm ring-1 ring-foreground/10 select-none ${RING}`;

/** A caller's template: the card's box and look, its content the `node` slot's. */
export const TREE_DIAGRAM_CUSTOM = `absolute block cursor-default overflow-hidden rounded-xl bg-card text-start text-card-foreground shadow-sm ring-1 ring-foreground/10 select-none ${RING}`;

/**
 * A node's content, laid out at zoom 1 and scaled by `transform` from the top left of the box's
 * padding edge, so only the content follows the zoom. Physical on purpose: the box's size is.
 */
export const TREE_DIAGRAM_NODE_INNER =
    'absolute top-0 left-0 flex origin-top-left items-center gap-2.5 px-3';
export const TREE_DIAGRAM_PILL_INNER =
    'absolute top-0 left-0 flex origin-top-left items-center gap-2 px-3.5';
export const TREE_DIAGRAM_CUSTOM_INNER =
    'absolute top-0 left-0 flex origin-top-left items-center px-3';

/** A card's start edge in its tone: the status dot's fills. */
export const TREE_DIAGRAM_EDGE = {
    neutral: 'border-s-muted-foreground',
    info: 'border-s-info',
    success: 'border-s-success',
    warning: 'border-s-warning',
    danger: 'border-s-destructive',
} as const;

/** A pill's dot. */
export const TREE_DIAGRAM_DOT = 'size-[7px] shrink-0 rounded-full';

/** A selected node: a 2px `--primary` ring at every zoom; it wins over the current hit's. */
export const TREE_DIAGRAM_NODE_SELECTED = 'ring-2 ring-primary';

/** The filter's current hit: a 2px `--warning` ring at every zoom. */
export const TREE_DIAGRAM_CURRENT = 'ring-2 ring-warning';

/** A disabled node fades whole, as every disabled control does; it stays focusable. */
export const TREE_DIAGRAM_NODE_DISABLED = 'opacity-50';

/** A node drawn at its new place while the caller's answer waits. */
export const TREE_DIAGRAM_NODE_BUSY = 'cursor-progress';

/**
 * The "into" mark, while a pointer drag would put the dragged node into this one: the sortable
 * tree's drop mark over `--card`, a 10% `--primary` wash inside a 2px dashed `--primary` edge.
 */
export const TREE_DIAGRAM_NODE_INTO =
    'bg-[color-mix(in_srgb,var(--primary)_10%,var(--card))] outline-2 outline-dashed outline-primary -outline-offset-2';

/** The node a keyboard carries: the tree navigation's lifted edge and shadow. */
export const TREE_DIAGRAM_NODE_LIFTED =
    'z-10 shadow-[inset_0_0_0_2px_var(--primary),0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/** The node a pointer drags, and its branch, left where they were: ghosts at 40%. */
export const TREE_DIAGRAM_GHOST = 'opacity-40';

/** The drop line in the gap between two siblings while a pointer drags. */
export const TREE_DIAGRAM_DROP_LINE = 'pointer-events-none absolute rounded-full bg-primary';

/** The copy of the dragged card that follows the pointer. */
export const TREE_DIAGRAM_COPY = 'pointer-events-none absolute top-0 left-0 z-10';

/** The two lines of a card. */
export const TREE_DIAGRAM_TEXT = 'grid min-w-0 gap-px';
export const TREE_DIAGRAM_TITLE = 'truncate text-[13px] font-semibold text-foreground';
/** The second line: `--foreground` under the "into" mark (muted it reads 4.65, kingfisher light). */
export const TREE_DIAGRAM_DETAIL =
    'truncate text-[11.5px] text-muted-foreground group-data-drop/tree-node:text-foreground';

/** The presence face, at 32px. */
export const TREE_DIAGRAM_FACE =
    'relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-[linear-gradient(135deg,var(--primary),color-mix(in_oklab,var(--primary)_65%,var(--brand-alt)))] text-xs font-bold leading-none text-primary-foreground';
export const TREE_DIAGRAM_FACE_PICTURE = 'absolute inset-0 size-full object-cover';

/** An icon on a 32px `--muted` tile. */
export const TREE_DIAGRAM_ICON =
    'grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground [&>svg]:size-4';

/** A matched stretch of a title or a second line: its own ink, bold, underlined in `--warning`. */
export const TREE_DIAGRAM_HIT =
    'bg-transparent font-bold text-inherit underline decoration-warning decoration-2 underline-offset-2';

/** The stub of a shut branch, drawn as a connector. */
export const TREE_DIAGRAM_STUB = TREE_DIAGRAM_LINK;

/**
 * The count on a shut branch's stub: the neutral badge, centred on the stub's end. A pointer
 * target for the same toggle, `aria-hidden` and no tab stop.
 */
export const TREE_DIAGRAM_MORE =
    'absolute inline-flex -translate-1/2 cursor-pointer items-center rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap text-foreground';

/** The tree navigation's spinner in the count's place while a branch loads. */
export const TREE_DIAGRAM_LOADING =
    'absolute grid size-5 -translate-1/2 place-items-center text-muted-foreground';

/** A load that failed: a card whose words are `--destructive`, its "Try again" the link's ink. */
export const TREE_DIAGRAM_FAILED_TEXT = 'truncate text-[13px] font-semibold text-destructive';
export const TREE_DIAGRAM_RETRY =
    'truncate text-[11.5px] font-semibold text-primary-on-wash underline underline-offset-2';

/** The zoom plate: the location map's, at the box's top end, over it. */
export const TREE_DIAGRAM_ZOOM_PLATE =
    'absolute end-2 top-2 z-10 grid rounded-lg border border-border bg-background shadow-sm';

/** The zoom plate and the minimap on a card (`surface="card"`): the card's ground. */
export const TREE_DIAGRAM_ON_CARD = 'bg-card';

/** A zoom button: the location map's (`LOCATION_MAP_ZOOM`). */
export const TREE_DIAGRAM_ZOOM =
    'grid size-8 place-items-center text-foreground outline-none first:rounded-t-[inherit] last:rounded-b-[inherit] not-first:border-t not-first:border-border hover:bg-muted focus-visible:relative focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed aria-disabled:cursor-not-allowed aria-disabled:text-foreground/50 aria-disabled:hover:bg-transparent [&_svg]:size-4';

/**
 * The minimap, offered and off: a picture of the whole tree in the box's bottom end corner, at most
 * 160×100 inside its 6px padding (`box-content`, so the padding adds to the picture's size).
 */
export const TREE_DIAGRAM_MINIMAP =
    'absolute end-2 bottom-2 z-10 box-content cursor-pointer rounded-lg bg-background p-1.5 ring-1 ring-border';
export const TREE_DIAGRAM_MINIMAP_NODE = 'fill-muted';
export const TREE_DIAGRAM_MINIMAP_VIEW = 'fill-none stroke-primary stroke-[1.5]';

/** The trail back to the true root: the breadcrumbs' look, its crumbs buttons. */
export const TREE_DIAGRAM_TRAIL = 'me-auto min-w-0';
export const TREE_DIAGRAM_TRAIL_LIST =
    'm-0 flex min-w-0 list-none items-center gap-0.5 p-0 text-[13px]';
export const TREE_DIAGRAM_TRAIL_ITEM = 'flex min-w-0 items-center gap-0.5';
export const TREE_DIAGRAM_TRAIL_LINK =
    'max-w-[16ch] truncate rounded-[5px] px-[5px] py-0.5 text-muted-foreground no-underline underline-offset-[3px] hover:text-foreground hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
export const TREE_DIAGRAM_TRAIL_CURRENT = 'truncate px-[5px] py-0.5 font-semibold text-foreground';
export const TREE_DIAGRAM_TRAIL_SEPARATOR = 'inline-flex shrink-0 text-muted-foreground opacity-60';

/**
 * The outline under `compactBelow`: the sortable tree's rows at 44px, edge to edge, so their focus
 * ring is inset. Its indent is written on the row (`treeDiagramIndent`).
 */
export const TREE_DIAGRAM_OUTLINE = 'grid gap-px p-1';
export const TREE_DIAGRAM_OUTLINE_ROW =
    'group/tree-node flex min-h-11 cursor-default items-center gap-2 rounded-lg pe-2 text-start outline-none select-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';
/** A selected row: the opaque `--muted`, its second line turned `--foreground` (5.05 muted). */
export const TREE_DIAGRAM_OUTLINE_SELECTED = 'bg-muted';
/** The row's two lines, with the tone as its start edge. */
export const TREE_DIAGRAM_OUTLINE_TEXT = 'grid min-w-0 flex-1 border-s-4 border-s-transparent ps-2';
export const TREE_DIAGRAM_OUTLINE_DETAIL =
    'truncate text-xs text-muted-foreground group-data-selected/tree-node:text-foreground group-data-drop/tree-node:text-foreground';
/** The count at a shut row's end. */
export const TREE_DIAGRAM_OUTLINE_MORE =
    'inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap text-foreground';

/** An outline row's indent at `depth` (its level less one): 20px a level from a 4px start. */
export const treeDiagramIndent = (depth: number): string => `${4 + depth * 20}px`;

/** The hint bar under the box while a node is carried by keyboard (`SORTABLE_HINT`). */
export const TREE_DIAGRAM_HINT =
    'mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-muted-foreground';
export const TREE_DIAGRAM_HINT_GROUP = 'inline-flex items-center gap-1.5';

/** The line under the box when the caller refused a move, for 6 seconds. */
export const TREE_DIAGRAM_REFUSAL = 'mt-1 px-1 text-[12.5px] text-destructive';

/** An empty tree's one line. */
export const TREE_DIAGRAM_EMPTY =
    'grid min-h-10 place-items-center rounded-lg border border-dashed border-border px-3 py-2 text-[12.5px] text-muted-foreground';
