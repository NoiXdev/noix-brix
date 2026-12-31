// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { DialogEdge } from './dialogEdges';
import type { DialogFocusElement, DialogFullscreenBelow, DialogInitialFocus } from './dialogPhone';
import type { DialogSize } from './dialogSizes';
import type { PortalTarget } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface DialogProps {
    /** Whether the dialog is open. */
    open: boolean;
    /** The heading, and the dialog's accessible name. */
    title?: string;
    /** Read out by a screen reader and not drawn. */
    description?: string;
    class?: HTMLAttributes['class'];
    /** The close button's accessible name. Defaults to the `close` label of the contract. */
    closeLabel?: string;
    /**
     * Keeps the dialog open on Escape and on a click outside, for content a slip must not lose.
     * The X and the caller's own buttons still close it.
     */
    persistent?: boolean;
    /**
     * Draws no close button. Escape and a press outside still close it: pair it with
     * `persistent` for a dialog that must be answered with its own buttons.
     */
    hideClose?: boolean;
    // | step   | class                      | width                           |
    // | ------ | -------------------------- | ------------------------------- |
    // | `sm`   | `max-w-sm`                 | 384px                           |
    // | `md`   | `max-w-md`                 | 448px                           |
    // | `lg`   | `max-w-2xl` (the default)  | 672px                           |
    // | `wide` | `max-w-4xl`                | 896px                           |
    // | `xl`   | `max-w-5xl`                | 1024px                          |
    // | `full` | `max-w-[calc(100vw-2rem)]` | the viewport less a 16px gutter |

    /**
     * The panel's width, a named step of `DIALOG_SIZES`; the surface owns it. Left out, it is
     * `lg`. Width only: there is no height prop.
     *
     * `sm` is at most 384px wide, `md` 448px, `lg` 672px, `wide` 896px and `xl` 1024px; `full` is at most the
     * viewport less a 16px gutter. Below its step's limit the panel takes 95% of the viewport's
     * width.
     *
     * The names are this package's, not Tailwind's: `sm` and `md` match Tailwind's own, but `lg`
     * is `2xl` and `xl` is `5xl`, so do not read a step as the Tailwind class of the same name.
     */
    size?: DialogSize;
    // The edges and their rules are in `dialogEdges.ts`.

    /**
     * Draws the panel from an edge instead of the middle: a slide-over is `'end'`, the trailing
     * edge. Forwarded to the surface, which owns the geometry; absent is the centred dialog, and
     * that is not the same as `'end'`. A size step governs a side panel and a top or bottom one
     * ignores it.
     */
    edge?: DialogEdge;
    /**
     * Below this breakpoint the dialog fills the screen: edge to edge, `100dvh` (which follows
     * the browser's bars, not the on-screen keyboard), no radius, the header and the footer clear
     * of the safe area. Above it the centred card, unchanged. Ignored with `edge` or `sheet`.
     */
    fullscreenBelow?: DialogFullscreenBelow;
    /**
     * Draws the dialog as a bottom sheet, a phone part: full width at every viewport, a handle
     * above the header, an 18px top radius, at most `85dvh` tall. It takes the bottom edge, so
     * `edge` is ignored beside it, and `size` is dropped, with a development warning.
     */
    sheet?: boolean;
    /**
     * Draws the sheet's handle row. `false` drops it: the grid takes no row for it and the panel
     * keeps its ordinary top padding, and everything else of the sheet stays. Ignored without
     * `sheet`.
     */
    sheetHandle?: boolean;
    /**
     * Where the focus starts as the dialog opens: `close`, `panel` or `first-field`, or an element
     * of your own, by a template ref or a getter (`DialogFocusElement`): a footer's Cancel, so that
     * Enter does nothing by surprise. An element that is missing, outside the dialog or disabled
     * gives the panel. Absent, the engine's first focusable, which is the close button when it is
     * drawn.
     */
    initialFocus?: DialogInitialFocus | DialogFocusElement;
    /**
     * Where the dialog is drawn: a selector, an element, or `null` for in place, where it is
     * declared. Forwarded to the surface; unset, the provided target, else `document.body`. See
     * `DialogSurface`.
     */
    portalTarget?: PortalTarget;
    /**
     * Asks "Discard changes?" before Escape, a press outside or the close button closes the
     * dialog; only "Discard" then asks to close. A close the caller makes itself is never asked
     * about. With `persistent`, Escape and a press outside do nothing and the close button asks.
     */
    confirmDiscard?: boolean;
}

export interface DialogSurfaceProps {
    /** Whether the dialog is open. */
    open: boolean;
    class?: HTMLAttributes['class'];
    /**
     * Keeps the dialog open on Escape and on a click outside, for content a slip must not lose.
     * A control of the caller's own still closes it.
     */
    persistent?: boolean;
    /**
     * Names a surface that draws no heading of its own, as a visually hidden title.
     * A surface whose slot renders its own `DialogTitle` needs none.
     */
    label?: string;
    /**
     * Says whether anything in this surface describes it. Reka generates an
     * `aria-describedby` id on every dialog; the default keeps it, so a surface that draws a
     * description is linked without being asked. A surface that draws none passes `false`,
     * which clears the id and with it reka's "Missing `Description`" warning.
     */
    described?: boolean;
    /**
     * The panel's width, as a named step of `DIALOG_SIZES`. Width only: the panel's maximum
     * height is fixed and there is no height prop. The default is `lg`.
     * A caller's own `class` still wins over the step. A top or bottom edge is
     * full width and ignores it, with a development warning; cap such a sheet with
     * `class="max-w-md"` instead.
     */
    size?: DialogSize;
    // The edges and their rules are in `dialogEdges.ts`.

    /**
     * Draws the panel from an edge instead of the middle. Absent is the centred dialog, which
     * is not the same as `'end'`. The size step governs a side panel (`start`, `end`) and is
     * ignored by a top or bottom one.
     */
    edge?: DialogEdge;
    /**
     * Below this breakpoint the panel fills the screen: edge to edge, `100dvh` (which follows
     * the browser's bars, not the on-screen keyboard), no radius. Above it the centred card,
     * unchanged. Ignored with `edge` or `sheet`.
     */
    fullscreenBelow?: DialogFullscreenBelow;
    /**
     * Draws the panel as a bottom sheet, a phone part: full width at every viewport, a handle,
     * an 18px top radius, at most `85dvh` tall. It takes the bottom edge, so `edge` is ignored
     * beside it, and `size` is dropped, with a development warning.
     */
    sheet?: boolean;
    /**
     * Draws the sheet's handle row. `false` drops it, and everything else of the sheet stays.
     * Ignored without `sheet`.
     */
    sheetHandle?: boolean;
    /**
     * Where the focus starts: the close button (here, the panel), the panel itself, or the
     * first field a person can see and focus, else the panel. Or an element of your own, by a template ref
     * or a getter (`DialogFocusElement`), else the panel. Absent, the engine's first focusable.
     */
    initialFocus?: DialogInitialFocus | DialogFocusElement;
    /**
     * Where the dialog, its scrim with it, is drawn: a selector, an element, or `null` for in place, where it is
     * declared. Unset, the provided target (`createPortalTarget`, `providePortalTarget`), else
     * `document.body`. Give a selector under server rendering, where no element exists yet. Inside a
     * target the stacking layers rank the overlays against one another, and against the rest of the
     * page only if the target is not inside a lower stacking context; in place, an ancestor with
     * `overflow: hidden` clips it.
     */
    portalTarget?: PortalTarget;
}
