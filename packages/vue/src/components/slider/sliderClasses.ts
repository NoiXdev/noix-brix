/**
 * The parts of a `Slider`, from the approved stage 8 page (look A). The React package holds the
 * same strings in its own `sliderClasses.ts`, and `pnpm parity:check` fails on a difference.
 *
 * The thumb's size and the track's thickness are two custom properties on the root, so the track,
 * the thumbs, the marker, the ticks and the marker's caption share one position formula: a
 * thumb's centre runs from half a thumb in from the start to half a thumb in from the end, as the
 * engine keeps a thumb inside its bounds. The touch control size sets the two properties
 * (`control-size.css`).
 */

/** The root: FormField's `gap-1.5`, the 16px thumb and the 4px track. */
export const SLIDER =
    'grid min-w-0 gap-1.5 [--brix-slider-thumb:1rem] [--brix-slider-track:0.25rem]';

/** A disabled slider: the recipe's shared fade, on the whole slider. */
export const SLIDER_DISABLED = 'opacity-50';

/**
 * The value in a row of its own, used outside a `FormField`; inside one it is drawn at the end of
 * the field's label line instead. The label line's value look, at the end of the row.
 */
export const SLIDER_VALUE =
    'text-end text-sm leading-none font-semibold text-foreground tabular-nums';

/**
 * The control row: 20px, so a 16px thumb and its 2px focus gap fit. The whole row is pressable.
 */
export const SLIDER_CONTROL =
    'relative flex h-5 w-full cursor-pointer touch-none items-center select-none data-dragging:cursor-grabbing';

/** The control row with ticks: 8px more for the ticks under the track. */
export const SLIDER_CONTROL_TICKS = 'h-7';

/** The control row of a disabled slider. */
export const SLIDER_CONTROL_DISABLED = 'cursor-not-allowed';

/** The track: `--muted`, rounded, the filled part clipped to it. */
export const SLIDER_TRACK =
    'relative h-(--brix-slider-track) grow overflow-hidden rounded-full bg-muted';

/** The filled part, `--primary` on the track: the toast's bar on its track. */
export const SLIDER_RANGE = 'absolute h-full bg-primary';

/**
 * The thumb: a `--background` face with a 2px `--primary` edge drawn inside it. Its focus ring is
 * the recipe's, outset with the gap.
 */
export const SLIDER_THUMB =
    'block size-(--brix-slider-thumb) rounded-full bg-background inset-ring-2 inset-ring-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * A thumb that takes the pointer: a 4px wash of `--primary` round it under the pointer, and a 6px
 * one while it is dragged. Both are decoration; dragging by pointer draws no focus ring.
 */
export const SLIDER_THUMB_ACTIVE =
    'cursor-pointer hover:ring-4 hover:ring-primary/15 data-dragging:cursor-grabbing data-dragging:ring-6 data-dragging:ring-primary/20';

/** The thumb of a disabled slider: no wash, the not-allowed pointer. */
export const SLIDER_THUMB_DISABLED = 'cursor-not-allowed';

/**
 * An invalid thumb: its edge in `--destructive` at full strength and the 3px halo pair. The
 * focus ring is restated one variant deeper, in both modes, so it outranks the halo whatever the
 * order Tailwind emits them in, with its gap; a dragged invalid thumb keeps the halo's colour at the dragged
 * wash's width.
 */
export const SLIDER_THUMB_INVALID =
    'aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring aria-invalid:data-dragging:ring-destructive/20 dark:aria-invalid:data-dragging:ring-destructive/40';

/** The marker: a 2 x 12px tick across the track in `--muted-foreground`, under the thumb. */
export const SLIDER_MARKER =
    'pointer-events-none absolute top-1/2 h-3 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-[1px] bg-muted-foreground';

/** A step tick: 1 x 5px in `--muted-foreground`, 3px under the track. */
export const SLIDER_TICK =
    'pointer-events-none absolute top-[calc(50%+var(--brix-slider-track,0.25rem)/2+3px)] h-[5px] w-px -translate-x-1/2 bg-muted-foreground';

/** The line under the track for the end labels and the marker's caption: 12px, 16px high. */
export const SLIDER_BOUNDS = 'relative h-4 text-xs leading-4 text-muted-foreground tabular-nums';

/** The lower end label, at the track's start. */
export const SLIDER_BOUND_MIN = 'absolute left-0';

/** The upper end label, at the track's end. */
export const SLIDER_BOUND_MAX = 'absolute right-0';

/** An end label the marker's caption would cover: kept in place for measuring, not drawn. */
export const SLIDER_BOUND_COVERED = 'invisible';

/**
 * The marker's caption: centred under the marker, or held to the row's start or end where
 * centring would take it past the track (core's `sliderCaptionPlace`).
 */
export const SLIDER_CAPTION = 'absolute whitespace-nowrap';

/** A caption centred under its marker, whose `left` the marker's formula gives. */
export const SLIDER_CAPTION_CENTER = '-translate-x-1/2';

/** A caption held to the row's start edge, logical so that it holds in a right-to-left page. */
export const SLIDER_CAPTION_START = 'start-0';

/** A caption held to the row's end edge. */
export const SLIDER_CAPTION_END = 'end-0';

/* ---- The number field (`editable`), from the approved #242 page (N-1 A to N-8 A) ------------- */

/**
 * An editable slider's root, a grid: the control and its number field on one line, 12px apart,
 * and the end labels on the next, under the track's column only, so a marker's caption keeps its
 * place under the marker. One field after the track for one thumb; a range takes
 * `SLIDER_EDITABLE_RANGE`.
 */
export const SLIDER_EDITABLE = 'grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5';

/** A range's grid: "From" before the track, "To" after it. */
export const SLIDER_EDITABLE_RANGE = 'grid-cols-[auto_minmax(0,1fr)_auto]';

/** The end labels of an editable range, under the track's column, between the two fields. */
export const SLIDER_BOUNDS_RANGE = 'col-start-2';

/**
 * The number field's box, restated from `Input`: 32px, the resting `--muted-foreground` edge, a
 * transparent ground with a 30% `--input` wash in dark, 16px type that drops to 14px from `md` up
 * with tabular figures, the recipe's outset focus ring with its gap, and the full-strength
 * `--destructive` edge with its halo while invalid, the focus ring restated one variant deeper so
 * it outranks the halo in both modes. It takes no fade of its own: a disabled slider fades whole.
 */
export const SLIDER_FIELD =
    'dark:bg-input/30 border-muted-foreground focus-within:ring-ring focus-within:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive rounded-lg border bg-transparent transition-colors focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3 aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring aria-invalid:focus-within:ring-offset-2 aria-invalid:focus-within:ring-offset-background dark:aria-invalid:focus-within:ring-ring inline-flex h-8 min-w-0 flex-none items-center gap-1 px-2.5 text-base text-foreground tabular-nums md:text-sm';

/** The edge's second focus cue, `Input`'s `border-ring`; left off an invalid field. */
export const SLIDER_FIELD_FOCUS_EDGE = 'focus-within:border-ring';

/** The field of a disabled slider: the not-allowed pointer. */
export const SLIDER_FIELD_DISABLED = 'cursor-not-allowed';

/**
 * The text input inside the box: no edge of its own, the number at the end. Its width is the
 * longest number the slider can take, in `ch`, as an inline style (core's `sliderFieldChars`).
 */
export const SLIDER_FIELD_INPUT =
    'min-w-0 flex-none bg-transparent text-end outline-none disabled:cursor-not-allowed';

/** The unit after the number, in `--muted-foreground`; hidden from assistive technology. */
export const SLIDER_FIELD_UNIT = 'flex-none text-muted-foreground';

/** The unit again, for assistive technology only: the field's description names it. */
export const SLIDER_FIELD_UNIT_SPOKEN = 'sr-only';

/** The field's error outside a `FormField`, in the field's error look, under the row. */
export const SLIDER_ERROR = 'col-span-full text-sm text-destructive';

/** The CSS `left` of a mark at `position` (0 to 1) along the track, in the thumbs' formula. */
export function sliderLeft(position: number): string {
    return `calc(var(--brix-slider-thumb, 1rem) / 2 + (100% - var(--brix-slider-thumb, 1rem)) * ${position})`;
}
