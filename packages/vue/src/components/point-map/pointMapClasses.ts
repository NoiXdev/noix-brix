/**
 * The point map's own class strings. The box, the canvas, the pin's hairline, the zoom plate and
 * its buttons, the attribution and the loading and failed states are the location map's strings as
 * they ship, imported from `../location-map/locationMapClasses`, so the two maps never drift.
 */

/**
 * The layer the markers are drawn in: no size of its own, at the box's top left, so the markers'
 * places are pixels from there, and isolated, so an open marker rises above the others and never
 * above the popup, the zoom plate or the attribution drawn after it.
 */
export const POINT_MAP_MARKERS = 'absolute top-0 left-0 isolate';

/** A marker: the location map's pin as a 30 x 40 button, its tip on the point. */
export const POINT_MAP_MARKER =
    'absolute h-10 w-[30px] -translate-x-1/2 -translate-y-full touch-none select-none cursor-pointer outline-none';

/**
 * The marker's focus ring: the recipe's 2px `--ring` outside a 2px `--background` gap, drawn by a
 * 32px circle round the pin's head rather than round the button's box, which takes the pin's point.
 */
export const POINT_MAP_MARKER_FOCUS =
    'after:pointer-events-none after:absolute after:-top-px after:-left-px after:size-8 after:rounded-full focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-offset-2 focus-visible:after:ring-offset-background';

/** The marker whose popup is open: above the other markers, and its pin a little larger. */
export const POINT_MAP_MARKER_OPEN = 'z-10 [&_svg]:origin-bottom [&_svg]:scale-115';

/** The pin's body inside its 2px `--background` edge; the tone's fill is added to it. */
export const POINT_MAP_PIN_BODY = 'stroke-background stroke-4';

/**
 * The body's fill per semantic tone, the status dot's fills (`stateToneDotClasses`) as SVG fills,
 * and `fill-primary` for a point with no tone, the location map's pin.
 */
export const POINT_MAP_PIN_FILL = {
    neutral: 'fill-muted-foreground',
    info: 'fill-info',
    success: 'fill-success',
    warning: 'fill-warning',
    danger: 'fill-destructive',
} as const;

/** The body of a point with no tone: the location map's primary pin. */
export const POINT_MAP_PIN_FILL_NONE = 'fill-primary';

/** The body of a colour tone: the derived mark, read from the inline properties `colourToneStyle` writes. */
export const POINT_MAP_PIN_FILL_COLOUR =
    'fill-(color:--brix-tone-mark) dark:fill-(color:--brix-tone-mark-dark)';

/** A state tone's glyph in the head, stroked in `--background`. */
export const POINT_MAP_PIN_GLYPH = 'fill-none stroke-background stroke-[2.2]';

/** The filled part of a glyph (a bang's dot, an i's dot), and a colour tone's plain dot. */
export const POINT_MAP_PIN_GLYPH_DOT = 'fill-background';

/** The dot in the head of a point with no tone, the location map's. */
export const POINT_MAP_PIN_DOT = 'fill-primary-foreground';

/**
 * The popup: the chart readout's panel look on `--popover`, but not pointer-transparent, 224px
 * wide, drawn above its marker's head (its bottom 50px over the point).
 */
export const POINT_MAP_POPUP =
    'absolute z-20 grid w-56 -translate-x-1/2 -translate-y-[calc(100%+50px)] gap-1.5 rounded-lg bg-popover px-3 pt-2.5 pb-3 text-[12.5px] leading-[1.4] text-popover-foreground shadow-[0_4px_12px_color-mix(in_oklab,var(--foreground)_14%,transparent)] ring-1 ring-foreground/10';

/** The popup's head: the point's label and the close button. */
export const POINT_MAP_POPUP_HEAD = 'flex items-start gap-1.5';

/** The point's label in the popup. */
export const POINT_MAP_POPUP_TITLE = 'flex-1 text-[13px] font-semibold';

/**
 * The popup's close button: 24px, its glyph in `--muted-foreground` and `--foreground` under the
 * pointer (no fill: the muted ink on `--muted` is under 4.5 in one theme), the recipe's ring.
 */
export const POINT_MAP_POPUP_CLOSE =
    '-me-1.5 -mt-1 grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:size-3.5';

/** The popup's status line: the status dot and its word, in `--muted-foreground`. */
export const POINT_MAP_POPUP_STATUS = 'flex items-center gap-1.5 text-muted-foreground';

/** The status line's dot: the status dot's 7px fill, in the point's tone. */
export const POINT_MAP_POPUP_DOT = 'size-[7px] shrink-0 rounded-full';

/**
 * What the caller draws in the popup: its links take `--primary-on-wash`, underlined, with the
 * recipe's ring, unless the caller styles them.
 */
export const POINT_MAP_POPUP_BODY =
    'grid gap-1 [&_a]:rounded-xs [&_a]:font-semibold [&_a]:text-primary-on-wash [&_a]:underline [&_a]:underline-offset-2 [&_a]:outline-none [&_a]:focus-visible:ring-2 [&_a]:focus-visible:ring-ring [&_a]:focus-visible:ring-offset-2 [&_a]:focus-visible:ring-offset-background';

/** The line a map with no points shows: `--foreground` on an opaque `--background` plate. */
export const POINT_MAP_EMPTY =
    'absolute top-1/2 left-1/2 grid max-w-[80%] -translate-x-1/2 -translate-y-1/2 justify-items-center gap-1.5 rounded-lg bg-background px-3.5 py-2.5 text-center text-[13px] text-foreground ring-1 ring-border';

/** The pin glyph on the empty plate. */
export const POINT_MAP_EMPTY_ICON = 'size-[18px] text-muted-foreground';
