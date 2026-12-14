/**
 * The QR code's class strings and its two fixed colours.
 *
 * The colours are the one place a component writes a raw colour, and on purpose (ADR 0036): a
 * scanner reads dark modules on a light ground, and many cannot read the inverse, so the code
 * follows neither the mode nor the theme. No role is fixed across them, so neither is a role.
 * The class strings write the two values literally, because Tailwind compiles only what it reads.
 */

/** The modules' ink: near black, 18.90:1 on the plate in every theme and mode. Not a role. */
export const QR_INK = '#0E1117';

/** The plate, which is the quiet zone: white in both modes. Not a role. */
export const QR_PLATE = '#FFFFFF';

/** The plate: rounded at the theme's radius, with a card's hairline edge. Sized by `style`. */
export const QR_PLATE_CLASS =
    'relative block shrink-0 overflow-hidden rounded-lg bg-[#FFFFFF] ring-1 ring-foreground/10';

/** The themed ground (`placeholder="themed"`) drawn in roles until there is a code. */
export const QR_THEMED_CLASS =
    'relative block shrink-0 overflow-hidden rounded-lg border border-dashed border-border bg-muted/40';

/** The skeleton on the plate: the module ink at 8% over the plate, with the skeleton's pulse. */
export const QR_SKELETON_PLATE =
    'absolute inset-[12.12%] rounded-[4px] bg-[color-mix(in_oklab,#0E1117_8%,#FFFFFF)] motion-safe:animate-pulse';

/** The skeleton on the themed ground: the shipped skeleton's `--muted` and pulse. */
export const QR_SKELETON_THEMED =
    'absolute inset-[12.12%] rounded-[4px] bg-muted motion-safe:animate-pulse';

/** A sentence and its glyph, centred on the plate, in the module ink. */
export const QR_MESSAGE_PLATE =
    'absolute inset-[12.12%] grid place-content-center justify-items-center gap-1.5 text-center text-xs leading-[1.35] text-[#0E1117]';

/** A sentence and its glyph, centred on the themed ground, in `--muted-foreground`. */
export const QR_MESSAGE_THEMED =
    'absolute inset-[10%] grid place-content-center justify-items-center gap-1.5 text-center text-xs leading-[1.35] text-muted-foreground';

/** The message's glyph. */
export const QR_GLYPH = 'size-[18px]';

/** The code's svg, filling the plate. */
export const QR_SVG = 'block size-full';

/**
 * The loading sentence on the plate, for a screen reader only, in the module ink: nothing paints
 * it, but a contrast walk reads it, and the page's own ink is light on the plate in dark mode.
 */
export const QR_SR_ONLY_PLATE = 'sr-only text-[#0E1117]';

/** The loading sentence on the themed ground, in the ink that ground's message is drawn in. */
export const QR_SR_ONLY_THEMED = 'sr-only text-muted-foreground';
