export { Dialog } from './Dialog';
export type { DialogProps } from './Dialog';
/**
 * The overlay composition `Dialog` is built on, published so a surface that wants none of the
 * dialog's chrome — no padding, no heading, no close button — can mount it and draw its own.
 * `Dialog` composes this; it keeps nothing private beneath it.
 */
export { DialogSurface } from './DialogSurface';
export type { DialogSurfaceProps } from './DialogSurface';
export { TOAST_HOST_ATTRIBUTE } from './toastHost';
export { DEFAULT_DIALOG_SIZE, DIALOG_SIZES } from './dialogSizes';
export type { DialogSize } from './dialogSizes';
export { DEFAULT_DIALOG_EDGE, DIALOG_EDGES, edgeTakesWidth } from './dialogEdges';
export type { DialogEdge } from './dialogEdges';
export type { DialogFocusElement, DialogFullscreenBelow, DialogInitialFocus } from './dialogPhone';
