/**
 * The map's box: the page's `relative isolate overflow-hidden rounded-lg border border-border`,
 * 16rem tall unless a class says otherwise, on the `--muted` ground the loading state shows, with
 * the recipe's outset focus ring. `isolate` is the whole answer to the overlays: nothing the map
 * library stacks inside can rise past a dialog, a menu or a toast.
 */
export const LOCATION_MAP =
    'relative isolate h-64 min-w-0 overflow-hidden rounded-lg border border-border bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * The box while a press, a drag or a key can set the point: a crosshair, over the map too. The
 * library's sheet gives its element a grab hand while it can be panned (`.leaflet-grab`, and
 * `.leaflet-dragging .leaflet-grab` while it is), an unlayered rule on that element itself, so the
 * box tells it to inherit with an important utility, the one weight that wins over an unlayered
 * rule. The rule is the box's, not the canvas's: the canvas's class is never rewritten, because the
 * library keeps classes of its own on it. A read-only map, which only pans, keeps the hands.
 */
export const LOCATION_MAP_INTERACTIVE = 'cursor-crosshair [&_.leaflet-grab]:cursor-[inherit]!';

/** The box while the marker is dragged. */
export const LOCATION_MAP_DRAGGING = 'cursor-grabbing';

/** The box while the map is disabled: the recipe's fade. */
export const LOCATION_MAP_DISABLED = 'cursor-not-allowed opacity-50';

/**
 * The element the map library draws its tiles into, under everything the family draws. The
 * library's own stylesheet, which the door imports, places and sizes its panes and tiles, hides a
 * tile until it has loaded, takes a finger's scrolling while its handlers are on and clips the
 * element; the family adds only `isolate`, so a tile blends against nothing but the tiles and the
 * library's pane z-indexes (up to 1000) stay inside this element, and the box's `isolate` keeps
 * them under the page's overlays.
 *
 * That stylesheet is unlayered, so a rule of it outranks a utility on the same property however
 * specific the utility is. Its `.leaflet-container` paints a fixed light grey (`#ddd`) that would
 * stand in place of the box's `--muted` until the tiles arrive, in dark mode too, so the
 * background is cleared with an important utility, the one weight that wins over an unlayered
 * rule. The library's own controls, attribution, popups and markers are never created, so none
 * of its other painted rules reaches anything here. The class is static: the library adds classes
 * of its own to this element, which a rewritten class would take away.
 */
export const LOCATION_MAP_CANVAS = 'absolute inset-0 isolate bg-transparent!';

/**
 * The marker: the family's own pin, its tip on the point. A `--primary` body with a
 * `--primary-foreground` dot, a 2px `--background` edge and a 1px `--foreground` hairline outside
 * it, so one of the two edges always stands off a tile.
 */
export const LOCATION_MAP_MARKER =
    'absolute h-10 w-[30px] -translate-x-1/2 -translate-y-full touch-none select-none';

/** The marker while a pointer can pick it up. */
export const LOCATION_MAP_MARKER_MOVABLE = 'cursor-grab';

/** The marker while it is dragged: lifted 8px off its point. */
export const LOCATION_MAP_MARKER_LIFTED = '-translate-y-[calc(100%+8px)] cursor-grabbing';

/** The marker that only shows a point: the pointer passes through it to the map. */
export const LOCATION_MAP_MARKER_FIXED = 'pointer-events-none';

/** The pin's drawing. */
export const LOCATION_MAP_PIN = 'block size-full overflow-visible';

/** The pin's outer hairline. */
export const LOCATION_MAP_PIN_HAIRLINE = 'fill-none stroke-foreground stroke-6';

/** The pin's body inside its 2px edge. */
export const LOCATION_MAP_PIN_BODY = 'fill-primary stroke-background stroke-4';

/** The dot in the pin's head. */
export const LOCATION_MAP_PIN_DOT = 'fill-primary-foreground';

/** The shadow under a lifted pin. */
export const LOCATION_MAP_SHADOW =
    'pointer-events-none absolute h-[5px] w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground/35';

/** The 2px cross on the exact point under a lifted pin. */
export const LOCATION_MAP_CROSS =
    'pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 fill-none stroke-foreground stroke-2';

/** The zoom buttons' plate: opaque `--background`, because a translucent fill has no ground over imagery. */
export const LOCATION_MAP_ZOOM_PLATE =
    'absolute end-2 top-2 grid rounded-lg border border-border bg-background shadow-sm';

/**
 * A zoom button: 32px, `--foreground` on the plate, `--muted` under the pointer, the recipe's ring.
 * At the end of the range it is `aria-disabled` and stays focusable, so its ink is halved rather
 * than the button (an element's opacity would halve its ring too). Under a disabled map it is
 * natively disabled and takes the box's one fade.
 */
export const LOCATION_MAP_ZOOM =
    'grid size-8 place-items-center text-foreground outline-none first:rounded-t-[inherit] last:rounded-b-[inherit] not-first:border-t not-first:border-border hover:bg-muted focus-visible:relative focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed aria-disabled:cursor-not-allowed aria-disabled:text-foreground/50 aria-disabled:hover:bg-transparent [&_svg]:size-4';

/**
 * The attribution at the box's bottom end: 11px `--foreground` on an 85% `--background` plate.
 * Its 4px of padding below is the room an outset ring on a link needs inside the box's clip.
 */
export const LOCATION_MAP_ATTRIBUTION =
    'absolute end-0 bottom-0 max-w-[85%] rounded-ss-md bg-background/85 px-[7px] py-1 text-[11px] leading-4 text-foreground';

/** A link in the attribution: the text's own ink, underlined, with the recipe's ring. */
export const LOCATION_MAP_ATTRIBUTION_LINK =
    'rounded-xs text-foreground underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * The loading and failed states, over the whole box: `--foreground` on the box's `--muted`,
 * because `--muted-foreground` there read 4.35 in one theme until kingfisher light
 * moved its ink on 2026-12-25 (5.05 now).
 */
export const LOCATION_MAP_STATUS =
    'absolute inset-0 grid place-content-center justify-items-center gap-2 bg-muted p-4 text-center text-[13px] text-foreground';

/** The glyph in a state. */
export const LOCATION_MAP_STATUS_ICON = 'size-5';

/** The spinner while loading. */
export const LOCATION_MAP_SPINNER = 'size-5 animate-spin motion-reduce:animate-none';

/**
 * The line over the map in a dialog while it has no point: the field's status line's look, the
 * secondary ink on the dialog's panel.
 */
export const LOCATION_MAP_EMPTY = 'text-muted-foreground text-xs';
