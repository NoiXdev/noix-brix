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
