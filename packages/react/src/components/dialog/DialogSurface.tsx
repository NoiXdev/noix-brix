import { useEffect, useLayoutEffect, useRef, type ComponentPropsWithRef, type Ref } from 'react';
import {
    focusDialogTarget,
    returnFocusTo,
    takeFocusReturn,
    watchOutsidePresses,
    type OutsidePresses,
    type PortalTarget,
} from '@noix-dev/brix-core';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { useComposedRef } from '../../lib/Slot';
import { boundaryFor, drawPortal, usePortalPlace } from '../../lib/portalTarget';
import { useControllableState } from '../../lib/useControllableState';
import { holdEscape } from '../../lib/useEscapeGuard';
import {
    DIALOG_EDGE_TRANSITION,
    DIALOG_EDGES,
    DIALOG_FULLSCREEN,
    DIALOG_SURFACE_SAFE_AREA_TOP,
    DIALOG_HANDLE,
    DIALOG_HANDLE_ROW,
    DIALOG_SHEET,
    edgeTakesWidth,
    type DialogEdge,
} from './dialogEdges';
import {
    useDialogFullscreen,
    dialogFocusMode,
    type DialogFocusElement,
    type DialogFullscreenBelow,
    type DialogInitialFocus,
} from './dialogPhone';
import { DEFAULT_DIALOG_SIZE, DIALOG_SIZES, type DialogSize } from './dialogSizes';
import { TOAST_HOST_ATTRIBUTE } from './toastHost';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

type ContentProps = ComponentPropsWithRef<typeof DialogPrimitive.Content>;

export type DialogSurfaceProps = Omit<ContentProps, 'asChild' | 'forceMount'> & {
    /** Whether the surface is open. Give it and the caller owns it; leave it out and it keeps its own. */
    open?: boolean;
    /** Whether the surface starts open while it keeps its own state. */
    defaultOpen?: boolean;
    /** Every request to open or close, with the state asked for: a dismissal asks for `false`. */
    onOpenChange?: (open: boolean) => void;
    /**
     * Keeps the dialog open on Escape and on a click outside, for content a slip must not lose.
     * A control of the caller's own still closes it.
     */
    persistent?: boolean;
    /**
     * Names a surface that draws no heading of its own, as a visually hidden title.
     * A surface whose children render a title of their own needs none.
     */
    label?: string;
    // Kept for the Vue surface's contract; the engine here has no id to clear (ADR 0023).

    /**
     * Says whether anything in this surface describes it. A drawn description is linked by
     * itself and no id is made when there is none, so `false` changes nothing here. A caller's
     * own `aria-describedby` is kept whatever this says.
     */
    described?: boolean;
    /**
     * The panel's width, as a named step of `DIALOG_SIZES`. Width only: the panel's maximum
     * height is fixed and there is no height prop. The default is `lg`.
     * A caller's own `className` still wins over the step. A top or bottom edge is
     * full width and ignores it, with a development warning; cap such a sheet with
     * `className="max-w-md"` instead.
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
     * first field a person can see and focus, else the panel. Or an element of your own, by a ref object
     * or a getter (`DialogFocusElement`), else the panel. Absent, the engine's first focusable.
     */
    initialFocus?: DialogInitialFocus | DialogFocusElement;
    /**
     * Where the dialog, its scrim with it, is drawn: a selector, an element, or `null` for in place, where it is
     * declared. Unset, the provided target (`PortalTargetProvider`), else `document.body`. A selector
     * is looked up once the tree is on the page; one that matches nothing draws nothing, with a
     * development warning. Inside a target the stacking layers rank the overlays against one another,
     * and against the rest of the page only if the target is not inside a lower stacking context; in
     * place, an ancestor with `overflow: hidden` clips it.
     */
    portalTarget?: PortalTarget;
};

/** What the engine writes on the content element, which a consumer's prop must not replace. */
const CONTENT_STATE = ['data-state', 'tabIndex'];

/**
 * Names the engine writes and a consumer may set on purpose (a `role="alertdialog"`, its own
 * `aria-describedby`). A key present with the value `undefined` still overrides in a spread, so
 * `role={cond ? 'alertdialog' : undefined}` would erase `role="dialog"`: an `undefined` one is
 * dropped and the engine's value stands.
 */
const CONSUMER_OPTIONAL = ['role', 'id', 'aria-labelledby', 'aria-describedby'];

// An edge the map does not know (a dynamic `edge="right"`) falls back to the centred dialog rather
// than leaving a `fixed` box with no insets.
const CENTRED = 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2';
const known = (edge: DialogEdge | undefined): boolean => !!edge && edge in DIALOG_EDGES;

// One class set: the sheet, else the full-screen form, else the edge or the centred card.
function geometry(
    sheet: boolean | undefined,
    fullscreen: boolean,
    edge: DialogEdge | undefined,
    size: DialogSize | undefined,
): (string | undefined)[] {
    if (sheet) return [DIALOG_SHEET, DIALOG_EDGE_TRANSITION];
    if (fullscreen) return [DIALOG_FULLSCREEN, DIALOG_SURFACE_SAFE_AREA_TOP];
    return [
        known(edge) ? DIALOG_EDGES[edge!] : CENTRED,
        known(edge) ? DIALOG_EDGE_TRANSITION : undefined,
        !known(edge) || edgeTakesWidth(edge!)
            ? DIALOG_SIZES[size ?? DEFAULT_DIALOG_SIZE]
            : undefined,
    ];
}

/**
 * The overlay composition with nothing on it: a panel over a scrim, and no padding, no grid, no
 * gap, no header row and no close button. `Dialog` is this plus its chrome; a surface that wants
 * none of that — a command window, which is a search field and a list and has no heading — mounts
 * this and draws what it wants. `open` in, `onOpenChange` out, and no trigger.
 *
 * **This is the overlay composition the rest of the package builds on**: the engine's dialog root
 * around a portal holding an overlay and a content element. With no portal target
 * (`portalTarget`, or one provided with `PortalTargetProvider`) the surface lands as a child of
 * `document.body`, which is also the only place the playground's contrast walk can see it. In
 * place (`null`) the scrim and the panel are drawn where the surface is declared; they are
 * `fixed`, so an ancestor with a transform or a filter becomes what they are placed against. The engine stacks layers itself: with two dialogs open, Escape and an
 * outside press reach the innermost only — `Dialog.test.tsx` drives both rather than assuming
 * them. A popup that is not modal, opened from inside the surface, takes a press outside by the
 * surface's own rule (PRESS OUTSIDE below).
 *
 * ESCAPE. An Escape pressed inside the open surface is claimed (the engine cancels it from the
 * document's capture phase, ahead of any listener on the document) and closes the surface alone:
 * a container of the application's own that closes on a `document` keydown and skips a cancelled
 * key stays open. A consumer's `onEscapeKeyDown` still hears it first and can keep the surface
 * open with `preventDefault()`, which leaves the key cancelled, as `persistent` does. A layer
 * above the surface (a dialog opened from inside it, a tooltip) takes its own Escape first. A held
 * Escape closes the surface and nothing round it: its repeats are swallowed until the key is up.
 *
 * PRESS OUTSIDE. A press outside the panel (the scrim) closes the surface, unless a control
 * inside it holds an open popup then and the press shuts it: a picker's panel or list, a menu, a
 * select. That popup is the topmost layer and takes the press alone, so it closes and the
 * surface, and what was typed in it, stays; the next press closes the surface. The engine tells
 * every layer about a press outside it, not only the topmost, so the surface reads, as the
 * pointer goes down, which controls say they hold an open popup (`aria-expanded` on a combobox or
 * on a control that names a popup; a disclosure is not one), holds itself open, and once the
 * press is over closes after all if none of them shut (core's `watchOutsidePresses`): a field
 * whose results are the surface's own content, a command window's, does not keep it open. The
 * close then asks with `onOpenChange` as the engine's would. A toast and `persistent` keep it
 * open as before.
 *
 * FOCUS goes back to whatever held it when the surface opened. The engine hands it back to its
 * own trigger part and to nothing else, and this surface has no trigger, so the surface records
 * the focused element as it opens and restores it as it closes. A caller's `onCloseAutoFocus`
 * runs first; one that calls `preventDefault()` keeps the focus wherever it puts it.
 *
 * FOCUS FROM A MENU ROW. The recorded element may have left the document by the time the surface
 * closes: a menu row whose action opens the dialog is taken away with its menu. A menu holds its
 * trigger as a row is chosen (`@noix-dev/brix-core`'s `focusReturn`); the surface takes it as it
 * opens and, when the recorded element is gone, returns the focus there instead. The surface
 * knows nothing about menus: it takes whatever was held in the task it opened in. A detached
 * element is never focused; with the trigger gone too, the focus ends on `body`. A caller's
 * `onCloseAutoFocus` that prevents the default still decides alone. Two things differ from the
 * Vue surface: this one always moves the focus on close, where the Vue surface keeps reka's rule
 * and leaves a focus the user has already moved out of the dialog where it is; and this one also
 * falls back when the opener is still in the document but cannot take the focus (disabled
 * meanwhile), where the Vue surface falls back only when the opener has gone.
 *
 * COLOUR. The panel is `--popover`: the role for a surface that floats over the page. It is
 * the same colour as `--card` in all six theme/mode pairs, so the choice moves no pixel and
 * is made on meaning. It is **not** `--background`, and that matters in dark, where the
 * popover is lighter than the page: every figure for text inside the panel is taken against
 * the panel.
 *
 * THE SCRIM is a fixed swatch, deliberately. `bg-black/40` is the one fixed-palette utility
 * left in this family: a scrim's whole job is to darken whatever is behind it, and black is
 * the end of the scale in both modes. There is no `--overlay` role, and no pair in the gate
 * could express one — a pair is ink on a ground, and a scrim is neither. No scrim colour at any
 * alpha separates a dark panel from a dark page by 3:1 (black itself tops out at 1.26), so the
 * role would be a colour nothing can check that changes nothing in dark.
 *
 * NAME IT. The engine names a dialog from a title it finds in the content, and a surface with no
 * heading has none. Give it a `label`, drawn as a visually hidden title; a surface that has
 * neither is announced as "dialog" and nothing else. (`Dialog` warns about this in development;
 * the surface does not, because it cannot see a title nested inside a component of yours.)
 *
 * DESCRIPTION. The engine writes `aria-describedby` only while a description part is drawn in
 * the content, and generates no id otherwise, so there is nothing dangling and nothing to warn
 * about. A consumer's own `aria-describedby` is never erased; the engine joins it to a drawn
 * description's id. A surface that describes itself with *visible* text links it with its own
 * `aria-describedby`.
 *
 * ROLE. A consumer's `role="alertdialog"` replaces the engine's `role="dialog"`: the engine
 * spreads the content props after its own, and `Dialog.test.tsx` mounts it, on the surface and
 * on `Dialog`, to prove it. There is no `role` prop. `data-state` and the panel's
 * `tabIndex` (`-1`, written by the engine's focus scope) are the engine's and a consumer value
 * for either is dropped.
 *
 * EVENTS stop at the portal. React hands an event along the component tree, so a press or a key
 * on the scrim or in the panel would reach every React handler above the surface, although the
 * portal puts neither inside them in the DOM. Both end React's dispatch at themselves
 * (`lib/portalBoundary.ts`, ADR 0024), as the Vue surface's teleported content reaches no
 * listener above it. A handler given to the surface lands on the panel and still runs, first;
 * the native event goes on to `document`. Drawn in place (`portalTarget={null}`, or a provided
 * `null`) there is no portal and no boundary: the scrim and the panel are inside the component in
 * the page too, and a handler above hears them, as a Vue listener above an in-place surface does.
 *
 * `className` reaches the panel only; the overlay takes none. It merges after the surface's own
 * classes, so a caller's `max-w-sm` wins over the `size` step's width. `size` names the width
 * (see `dialogSizes.ts`); it is the one axis the surface takes.
 *
 * ON A PHONE. `fullscreenBelow` draws the panel edge to edge below a breakpoint and the centred
 * card above it; `sheet` draws it from the bottom with a handle and a `85dvh` cap. Both are
 * opt-in and their rules are in `dialogEdges.ts`. `initialFocus` names where the focus starts
 * (core's `focusDialogTarget`); on the surface, which draws no close button, `close` is the panel;
 * an element of the caller's own is named as on `Dialog`.
 * Without it the engine's own choice stands and no handler is installed for it.
 */
export function DialogSurface({
    open,
    defaultOpen = false,
    onOpenChange,
    className,
    persistent,
    label,
    size,
    edge,
    fullscreenBelow,
    sheet,
    sheetHandle = true,
    initialFocus,
    portalTarget,
    onOpenAutoFocus,
    onCloseAutoFocus,
    onInteractOutside: consumerInteractOutside,
    onEscapeKeyDown: consumerEscapeKeyDown,
    children,
    ...consumer
}: DialogSurfaceProps) {
    // The engine spreads a consumer's props over its own state attribute, so it never reaches it.
    const rest: Record<string, unknown> = { ...consumer };
    for (const name of CONTENT_STATE) delete rest[name];
    for (const name of CONSUMER_OPTIONAL) if (rest[name] === undefined) delete rest[name];
    // `described` has nothing to clear in this engine (see the prop's note): it is a prop, so it
    // never reaches the element as an attribute.
    delete rest.described;

    const [current, setCurrent] = useControllableState<boolean>({
        value: open,
        defaultValue: defaultOpen,
        onChange: onOpenChange,
    });

    // The element that held the focus when the surface opened. A layout effect runs before the
    // engine's focus scope moves the focus in (that is an ordinary effect), so this reads the
    // opener and never the surface's own first control.
    // `body` is not an opener: recorded, it would take the focus and shut out the fallback.
    // The fallback is what a menu held for this task (see FOCUS FROM A MENU ROW above).
    const returnTo = useRef<HTMLElement | null>(null);
    const fallback = useRef<HTMLElement | null>(null);
    useLayoutEffect(() => {
        if (current) {
            const active = document.activeElement;
            returnTo.current =
                active instanceof HTMLElement && active !== document.body ? active : null;
            // StrictMode runs this twice on a mount; the second take finds nothing and must not
            // erase the first. The close clears it.
            const held = takeFocusReturn();
            if (held !== null) fallback.current = held;
        }
    }, [current]);

    // A press outside while a control inside the panel holds an open popup is the popup's: the
    // engine closes the popup from it, and the dialog stays (PRESS OUTSIDE in the docblock). The
    // controls are read as the pointer goes down, ahead of the engine (core's
    // `watchOutsidePresses`), only while the surface is open.
    const panelRef = useRef<HTMLElement | null>(null);
    const panelRefs = useComposedRef(rest.ref as Ref<HTMLElement> | undefined, panelRef);
    const presses = useRef<OutsidePresses | null>(null);
    useEffect(() => {
        if (!current) return;
        const watched = watchOutsidePresses(document, () => panelRef.current);
        presses.current = watched;
        return () => {
            watched.stop();
            if (presses.current === watched) presses.current = null;
        };
    }, [current]);

    // The toast stack sits outside the dialog (see the toast host). Reaching for a toast's close
    // button or link while a dialog is open is not "clicking outside": it must not dismiss the
    // dialog and lose its input. The toast host marks itself with `TOAST_HOST_ATTRIBUTE`.
    function onInteractOutside(
        event: Parameters<NonNullable<ContentProps['onInteractOutside']>>[0],
    ) {
        consumerInteractOutside?.(event);
        const detail = (event as CustomEvent<{ originalEvent?: Event }>).detail;
        const target = detail?.originalEvent?.target ?? event.target;
        if (
            persistent ||
            (target instanceof Element && target.closest(`[${TOAST_HOST_ATTRIBUTE}]`) !== null) ||
            // Held for an open popup: the surface closes itself afterwards if the popup did not shut.
            // A consumer's `onPointerDownOutside` or `onInteractOutside` ran first; its veto stands.
            (!event.defaultPrevented &&
                presses.current?.hold(detail?.originalEvent, () => setCurrent(false)))
        ) {
            event.preventDefault();
        }
    }

    function onEscapeKeyDown(event: KeyboardEvent): void {
        consumerEscapeKeyDown?.(event);
        if (persistent) {
            event.preventDefault();
        }
        // The engine closes the surface on a key nobody cancelled. A held Escape closes one
        // layer: its repeats go to whatever has the focus then and are swallowed until the key is
        // up (`holdEscape`), so a container round the surface does not close on them.
        if (!event.defaultPrevented) holdEscape();
    }

    // The caller's listener runs first; one that prevents the default has placed the focus itself.
    // Without `initialFocus` the caller's listener is handed over as it was, and nothing is added.
    function onOpen(event: Event): void {
        onOpenAutoFocus?.(event);
        if (initialFocus === undefined || event.defaultPrevented) return;
        const panel = event.target;
        if (!(panel instanceof HTMLElement)) return;
        event.preventDefault();
        focusDialogTarget(dialogFocusMode(initialFocus), { panel });
    }

    function onClose(event: Event): void {
        onCloseAutoFocus?.(event);
        const targets = [returnTo.current, fallback.current];
        returnTo.current = null;
        fallback.current = null;
        if (event.defaultPrevented) return;
        // Taken over from the engine, whose own handler would focus its (absent) trigger part.
        event.preventDefault();
        if (returnFocusTo(targets) === null) {
            document.body.focus({ preventScroll: true });
        }
    }

    // A block edge is full width, so the size step has nothing to govern and is dropped. That is
    // the right behaviour, but silence plus an obvious override that misfires is a dead end, so
    // say so in development. The guard is `process.env.NODE_ENV`, like `Dialog`'s name check.
    // A sheet is full width at every viewport too, so a size beside it is dropped the same way.
    const sizeIgnored =
        current && size !== undefined && (!!sheet || (!!edge && !edgeTakesWidth(edge)));
    const fullscreen = useDialogFullscreen({ fullscreenBelow, edge, sheet });
    const place = usePortalPlace(portalTarget);
    useEffect(() => {
        if (sizeIgnored && process.env.NODE_ENV !== 'production') {
            const where = sheet ? 'a sheet' : `a \`${edge}\` edge`;
            console.warn(
                `Warning: \`size\` has no effect on ${where}, which is full width. ` +
                    'Cap it with a class such as `max-w-md` instead.',
            );
        }
        // Once per change of the condition, as the Vue surface's watcher.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sizeIgnored]);

    // The scrim and the panel are two children of the portal, which draws each through a portal
    // of its own; in place they are drawn as they are.
    const overlay = (
        // The one fixed-palette colour left in this family; see the note above.
        <DialogPrimitive.Overlay
            data-testid="dialog-overlay"
            {...boundaryFor(place)}
            className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm"
        />
    );
    const panel = (
        <DialogPrimitive.Content
            {...rest}
            {...boundaryFor(place, rest)}
            ref={panelRefs}
            className={cn(
                'fixed z-50 max-h-[90vh] w-[95vw]',
                'bg-popover text-popover-foreground ring-foreground/10 rounded-2xl shadow-xl ring-1 focus:outline-none',
                ...geometry(sheet, fullscreen, edge, size),
                className,
            )}
            onOpenAutoFocus={initialFocus === undefined ? onOpenAutoFocus : onOpen}
            onCloseAutoFocus={onClose}
            onInteractOutside={onInteractOutside}
            onEscapeKeyDown={onEscapeKeyDown}
        >
            {sheet && sheetHandle ? (
                <div aria-hidden="true" className={DIALOG_HANDLE_ROW}>
                    <div className={DIALOG_HANDLE} />
                </div>
            ) : null}
            {label ? (
                <DialogPrimitive.Title className="sr-only">{label}</DialogPrimitive.Title>
            ) : null}
            {children}
        </DialogPrimitive.Content>
    );

    return (
        <DialogPrimitive.Root open={current} onOpenChange={setCurrent}>
            {drawPortal(
                place,
                <>
                    {overlay}
                    {panel}
                </>,
                (container) => (
                    <DialogPrimitive.Portal container={container}>
                        {overlay}
                        {panel}
                    </DialogPrimitive.Portal>
                ),
            )}
        </DialogPrimitive.Root>
    );
}
