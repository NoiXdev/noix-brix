/**
 * The attribute a toast host puts on its viewport, `data-toast-host`, so that a press inside a
 * toast does not dismiss an open dialog.
 *
 * It lets a dialog tell "pressed inside a toast" from "pressed outside the dialog". Imported by
 * the toast family: do not retype the string.
 *
 * Why it exists: a toast sits outside the dialog's DOM, so reaching for its close button or
 * link while a dialog is open is, to the dialog engine, an outside interaction, and would dismiss
 * the dialog and throw away whatever the user had typed into it. The dialog reads
 * `closest('[data-toast-host]')` off the original event's target, so pointer presses and focus
 * moving into the toast are both covered.
 *
 * Two things the toast host has to know:
 * - its viewport must stack above the panel's `z-50`, or it is drawn under the scrim it is
 *   meant to be reachable over;
 * - `Dialog`'s `class` prop reaches the panel only. The overlay takes none, so nothing a
 *   consumer passes can restyle or raise it.
 */
export const TOAST_HOST_ATTRIBUTE = 'data-toast-host';
