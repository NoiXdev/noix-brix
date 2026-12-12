/**
 * The edges a dialog's surface can be drawn from. Four, and each is a position plus the resting
 * transform that places the panel against that edge. The width is not here: a side panel takes
 * its width from the size step (`dialogSizes.ts`), and a top or bottom panel takes none.
 *
 * AN ABSENT EDGE IS THE CENTRED DIALOG, AND THAT IS NOT THE SAME AS `'end'`. `DEFAULT_DIALOG_EDGE`
 * is the trailing edge, and it applies only once a caller asks for an edge at all (a `Dialog`
 * switched into a slide-over without saying which side). A surface given no `edge` at all is the
 * dialog this package has always drawn, in the middle of the screen. Seven dialogs are mounted
 * inside this package with no `edge`; if absence meant "trailing", all seven would move off the
 * centre in one change.
 *
 * `start` AND `end` ARE LOGICAL, NOT LEFT AND RIGHT. They are written with `start-0` / `end-0`
 * and the entry offset is mirrored with `rtl:`, so a right-to-left document puts a `start`
 * panel on the right without a second map. `top` and `bottom` are physical because the block
 * axis does not flip with the writing direction.
 *
 * A SIZE STEP GOVERNS A SIDE PANEL AND IS IGNORED BY A TOP OR BOTTOM ONE. This slice adds no
 * height axis. Tailwind's named `max-w-*` scale has no `max-h-*` twin, so a parallel named height
 * map would be invented rather than derived, which is what the size scale's own rule forbids.
 * A top or bottom panel is full width and as tall as its content, under the surface's existing
 * `max-h-[90vh]`. `edgeTakesWidth` is the one place that says which edges those are.
 *
 * THE ENTRY IS A TRANSFORM AND NEVER AN OPACITY. The panel slides from its edge through the
 * `starting:` variant, which sets the offset the first frame is drawn at. No opacity utility
 * enters this file or the surface: an opacity animation is read by the playground's contrast
 * walk as a half-faded surface, which `menu/menuClasses.ts` records and is why the menu panels
 * animate nothing at all. Only the entry moves; the surface unmounts on close. The transition
 * tokens are the edge's own (`DIALOG_EDGE_TRANSITION`), so a centred dialog carries none.
 *
 * NO `h-full` ON A SIDE PANEL. A `fixed` box with `inset-y-0` and an auto height already fills the
 * viewport, and `h-full` is a different merge group from `top-*`: a caller pushing the panel below
 * a top bar would leave `h-full` standing, drop `bottom`, and run the footer off-screen. `mx-auto`
 * on a top or bottom panel is inert with `inset-x-0` and an auto width, and centres the sheet the
 * moment a caller caps it with `max-w-*`.
 *
 * BROWSER FLOOR. This is the package's first use of `@starting-style` (the `starting:` variant).
 * A browser without it drops the at-rule and draws the panel at rest: no animation, no broken
 * layout.
 */
export type DialogEdge = 'start' | 'end' | 'top' | 'bottom';

/** The position and resting transform each edge draws. Width is the size step's job. */
export const DIALOG_EDGES = {
    start:
        'inset-y-0 start-0 max-h-none w-[95vw] rounded-none ' +
        'starting:-translate-x-full rtl:starting:translate-x-full',
    end:
        'inset-y-0 end-0 max-h-none w-[95vw] rounded-none ' +
        'starting:translate-x-full rtl:starting:-translate-x-full',
    top: 'inset-x-0 top-0 mx-auto w-full rounded-t-none starting:-translate-y-full',
    bottom: 'inset-x-0 bottom-0 mx-auto w-full rounded-b-none starting:translate-y-full',
} as const satisfies Record<DialogEdge, string>;

/** The transition an edge panel enters with. Transform only, never opacity; reduced motion drops it. */
export const DIALOG_EDGE_TRANSITION =
    'transition-transform duration-200 ease-out motion-reduce:transition-none';

/** The edge a panel takes once a caller asks for one: the trailing edge. */
export const DEFAULT_DIALOG_EDGE: DialogEdge = 'end';

/** True where the edge is a side, and the size step therefore governs. */
export function edgeTakesWidth(edge: DialogEdge): boolean {
    return edge !== 'top' && edge !== 'bottom';
}

/**
 * The two phone forms (`fullscreenBelow`, `sheet`). Both are opt-in: a dialog that names neither
 * draws the centred card or its edge exactly as before.
 *
 * FULL SCREEN replaces the centred position and the size step below a breakpoint, edge to edge:
 * `100dvh`, which follows the browser's own bars as they show and hide, no radius and no ring,
 * because a ring around the whole screen is a frame around nothing. It is a replacement class set
 * and not an override, so the centring transform is cancelled here (`translate-*-0`). `dvh` does
 * NOT follow the on-screen keyboard: Safari on iOS never resizes the layout viewport for it, and
 * Chrome on Android has not since version 108 unless the page opts in (`interactive-widget`), so
 * the keyboard can cover the footer of a full-screen form (`docs/residuals.md`). Its header clears
 * the top safe area (`DIALOG_SAFE_AREA_TOP`), as its footer clears the bottom one.
 *
 * THE SHEET is the bottom edge made into a phone part: full width at every viewport, so it is
 * meant for a phone and the size step does not apply to it (a `size` beside it is dropped, with a
 * development warning), an 18px top radius, a cap of `85dvh`, and a handle row above the content. The handle is decoration (`aria-hidden`): the close button,
 * Escape and the scrim close a sheet, and a drag does nothing. `sheetHandle: false` drops the
 * handle row: a `Dialog` then takes the grid rows and the top padding of a dialog without one,
 * and the rest of the sheet stays; without `sheet` it changes nothing. It takes the edge's own
 * entry transition. `sheet` implies the bottom edge, so `edge` is ignored beside it.
 *
 * The footer of a `Dialog` in either form adds the bottom safe area, so its buttons clear a
 * phone's home indicator. The bare surface draws no footer and adds no bottom inset; in the
 * full-screen form it takes the top safe area as its padding (`DIALOG_SURFACE_SAFE_AREA_TOP`),
 * which a `Dialog`'s own top padding replaces.
 */
export const DIALOG_FULLSCREEN =
    'inset-0 h-[100dvh] max-h-none w-full max-w-none translate-x-0 translate-y-0 rounded-none ring-0';

/** The sheet's position, cap and shape; the entry is `DIALOG_EDGE_TRANSITION`. */
export const DIALOG_SHEET =
    'inset-x-0 bottom-0 mx-auto max-h-[85dvh] w-full rounded-t-[18px] rounded-b-none starting:translate-y-full';

/** The row that holds the sheet's handle, above everything the panel draws. */
export const DIALOG_HANDLE_ROW = 'grid place-items-center pt-2.5 pb-1';

/** The handle itself: 40 by 4px in `--border`, the date field's own. */
export const DIALOG_HANDLE = 'bg-border h-1 w-10 rounded-full';

/** What a `Dialog`'s footer adds in a phone form: the bottom safe area. */
export const DIALOG_SAFE_AREA_FOOTER = 'pb-[calc(0.75rem+env(safe-area-inset-bottom))]';

/** What a `Dialog` adds in its full-screen form: the top safe area, so its header clears a notch. */
export const DIALOG_SAFE_AREA_TOP = 'pt-[max(1.5rem,env(safe-area-inset-top))]';

/** What a bare surface adds in its full-screen form: the top safe area, as its only padding. */
export const DIALOG_SURFACE_SAFE_AREA_TOP = 'pt-[env(safe-area-inset-top)]';
