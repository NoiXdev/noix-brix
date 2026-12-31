import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DIALOG_LABELS, focusDialogTarget } from '@noix-dev/brix-core';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { useFamilyLabels } from '../../lib/familyLabels';
import { PortalTargetProvider } from '../../portalTarget';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button';
// A cycle, deliberately: `ConfirmDialog` is a `Dialog`. Neither module reads the other while it is
// evaluated, only while it renders, so the import order does not matter.
import { ConfirmDialog } from '../confirm-dialog/ConfirmDialog';
import { XIcon } from '../icon';
import { DIALOG_SAFE_AREA_FOOTER, DIALOG_SAFE_AREA_TOP } from './dialogEdges';
import { dialogFocusMode, useDialogFullscreen } from './dialogPhone';
import { DialogSurface, type DialogSurfaceProps } from './DialogSurface';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type DialogProps = Omit<
    DialogSurfaceProps,
    'label' | 'described' | 'title' | 'open' | 'defaultOpen' | 'onOpenChange'
> & {
    /** Whether the dialog is open. Give it and the caller owns it; leave it out and it keeps its own. */
    open?: boolean;
    /** Whether the dialog starts open while it keeps its own state. */
    defaultOpen?: boolean;
    /** Every request to open or close, with the state asked for: a dismissal asks for `false`. */
    onOpenChange?: (open: boolean) => void;
    /** The heading, and the dialog's accessible name: a string, or a node that holds more (a glyph beside the words). */
    title?: ReactNode;
    /** Read out by a screen reader and not drawn: a string, or a node. */
    description?: ReactNode;
    /** The row under the body, set off by a rule. Not drawn when it is not given. */
    footer?: ReactNode;
    // A node prop in place of a slot, ADR 0013.

    /** The close button's glyph, in place of the package's cross. */
    closeIcon?: ReactNode;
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
    /**
     * Asks "Discard changes?" before Escape, a press outside or the close button closes the
     * dialog; only "Discard" then asks to close. A close the caller makes itself is never asked
     * about. With `persistent`, Escape and a press outside do nothing and the close button asks.
     */
    confirmDiscard?: boolean;
    /**
     * With `confirmDiscard`: the reader answered "Discard". Called with no argument, before the
     * `onOpenChange(false)` that asks to close.
     */
    onDiscard?: () => void;
};

/** A node prop that was passed: what a Vue slot's presence says. `false` is "not passed". */
const given = (node: ReactNode): boolean => node !== undefined && node !== null && node !== false;

/**
 * A modal panel over a scrim: a title, a body that scrolls, an optional footer row and a close
 * button. `open` in, `onOpenChange` out (or `defaultOpen` and its own state), and it has no
 * trigger of its own, so the opener is whatever the caller already has; the focus goes back to
 * it on close.
 *
 * It is `DialogSurface` plus its chrome: the surface owns the overlay composition, the colour,
 * the scrim, `persistent`, the toast-host exception, the focus return and the role, and its
 * docblock carries what was measured about each. `Dialog` contributes the grid, the gap and the
 * padding through the surface's `className`, so the content element is one element and carries
 * the same classes it always has. With neither a heading nor a close button there is nothing for
 * a header row to hold, so it is not drawn and the grid has two rows instead of three.
 *
 * AN EDGE IS A MODE OF THIS SAME COMPONENT. `edge` draws the panel against a side or the top or
 * bottom of the viewport instead of the middle, so a slide-over is a `Dialog` with `edge="end"`:
 * the same title, body and footer, the same props, the same events, and the header row, the
 * scrolling body and the footer are untouched. This component adds no geometry for it; it only
 * hands the prop to the surface. The two switches keep their meanings from an edge, too:
 * `hideClose` still removes only the close button, and `persistent` still holds the panel open
 * against Escape and a press outside while the close button keeps working.
 *
 * ON A PHONE, two opt-in forms, handed to the surface like `edge`: `fullscreenBelow` fills the
 * screen below a breakpoint (header, body and footer stay the grid's rows, the body scrolls
 * between them; the header clears the top safe area), and `sheet` draws a bottom sheet with a
 * handle above the header. In either, the footer adds the bottom safe area. The footer row is the
 * shipped end-aligned row that wraps. `initialFocus` names where the focus starts: `close` (the
 * close button, else the panel), `panel`, or `first-field` (the first field in the body a person
 * can see and focus, by core's rule, else the panel), or an element of the caller's own by
 * a ref object or a getter, a button in the footer say, else the panel. Absent, the
 * engine's own choice stands, which is the close button when it is drawn. A caller's
 * `onOpenAutoFocus` that prevents the default still wins.
 *
 * The close glyph is `closeIcon`, a node prop (ADR 0013). `null` or `false` draws the cross, as
 * the Vue `close-icon` slot falls back to it when it renders nothing.
 *
 * THE ACCESSIBLE NAME has two routes, and one must resolve or the dialog is announced as
 * "dialog" and nothing else (a warning says so in development):
 *   - `title`, a string or a node that holds more than a string (a glyph beside the words);
 *   - an `aria-label`, for a dialog that shows no heading. It reaches the content element and is
 *     also passed to the surface as its `label`, drawn as a visually hidden title. **If a
 *     `title` is also given, the label is ignored**: the visible heading names the dialog.
 *
 * ASKING BEFORE DISCARDING. `confirmDiscard` is for a dialog that holds input a dismissal would
 * lose. While it is true, Escape, a press outside and the close button do not ask to close: they
 * open a `ConfirmDialog` in the danger tone over this one, "Discard changes?", whose words are the
 * `dialogDiscardTitle`, `dialogDiscardKeep` and `dialogDiscardConfirm` labels of the contract.
 * "Keep editing" holds the focus as it opens, and it is what Escape and a press outside mean
 * there: the question goes and the focus goes back to where it was in this dialog. "Discard"
 * calls `onDiscard` and then `onOpenChange(false)`, in that order, and closes a dialog that keeps
 * its own state (`defaultOpen`); the focus returns where this dialog's own close returns it. A
 * close the caller makes itself (its Save or Cancel setting `open` to false) is never asked about.
 * With `persistent`, Escape and a press outside still do nothing, and the close button asks. The
 * question is drawn only while the prop is true, so a dialog without it renders exactly what it
 * rendered before.
 *
 * `hideClose` drops the close button for a dialog that must be answered with its own buttons.
 * It does not stop Escape or a press outside from closing it: a confirm dialog wants
 * `hideClose` **and** `persistent`.
 *
 * `aria-describedby`: a consumer's own value is kept, never erased, and it replaces the link to
 * `description` rather than joining it, as the Vue dialog's does; the description is then drawn
 * but not linked.
 *
 * `className` reaches the panel only; the overlay takes none.
 *
 * `label` AND `described` ARE NOT PROPS HERE. They are the surface's, and the dialog sets both
 * itself (from `aria-label` and from its description). Use `aria-label` to name a dialog that
 * shows no heading.
 */
export function Dialog({
    open,
    defaultOpen = false,
    onOpenChange,
    title,
    description,
    footer,
    closeIcon,
    closeLabel,
    hideClose,
    className,
    children,
    initialFocus,
    onOpenAutoFocus,
    sheetHandle = true,
    confirmDiscard,
    onDiscard,
    ...consumer
}: DialogProps) {
    const labels = useFamilyLabels(DIALOG_LABELS);
    // The surface's own two, which the dialog sets itself; a value that arrives anyway is dropped.
    const rest: Record<string, unknown> = { ...consumer };
    delete rest.label;
    delete rest.described;

    const [current, setCurrent] = useControllableState<boolean>({
        value: open,
        defaultValue: defaultOpen,
        onChange: onOpenChange,
    });

    // With `confirmDiscard`, a dismissal the surface reports (Escape, a press outside, the close
    // button) opens the question instead of asking to close. The surface reports nothing when the
    // caller sets `open` itself, which is why such a close is never asked about.
    const [asking, setAsking] = useState(false);
    // A dialog that closes takes its question with it, so a later open starts without one.
    if (asking && !current) setAsking(false);
    // A question the caller withdraws (`confirmDiscard` turned false while it was open) is gone,
    // not set aside: turned true again, nothing is asked until the next dismissal.
    if (asking && !confirmDiscard) setAsking(false);
    const discarding = useRef(false);

    function onSurfaceOpenChange(next: boolean): void {
        if (!next && confirmDiscard) {
            setAsking(true);
            return;
        }
        setCurrent(next);
    }

    function discard(): void {
        discarding.current = true;
        setAsking(false);
        onDiscard?.();
        setCurrent(false);
    }

    // The question and this dialog close together on Discard. Left alone, the question would hand
    // the focus back into this dialog as it goes, and the focus would be lost with it; held here,
    // the focus goes where this dialog's own close sends it. Keep editing, and a Discard the caller
    // answered by keeping this dialog open, leave the question's return alone.
    const openNow = useRef(current);
    useEffect(() => {
        openNow.current = current;
    });
    function onQuestionClosed(event: Event): void {
        const closing = discarding.current && !openNow.current;
        discarding.current = false;
        if (closing) event.preventDefault();
    }

    const sheet = rest.sheet === true;
    const hasHandle = sheet && sheetHandle;
    const fullscreen = useDialogFullscreen({
        fullscreenBelow: consumer.fullscreenBelow,
        edge: consumer.edge,
        sheet,
    });
    const bodyRef = useRef<HTMLDivElement | null>(null);
    const closeRef = useRef<HTMLButtonElement | null>(null);

    // The caller's listener runs first; one that prevents the default has placed the focus itself.
    function onOpen(event: Event): void {
        onOpenAutoFocus?.(event);
        if (initialFocus === undefined || event.defaultPrevented) return;
        const panel = event.target;
        if (!(panel instanceof HTMLElement)) return;
        event.preventDefault();
        focusDialogTarget(dialogFocusMode(initialFocus), {
            panel,
            body: bodyRef.current,
            close: closeRef.current,
        });
    }

    const ariaLabelValue = rest['aria-label'];
    const ariaLabel =
        typeof ariaLabelValue === 'string' && ariaLabelValue.trim() !== '' ? ariaLabelValue : null;
    const hasHeading = given(title) && title !== '';
    const hasDescription = given(description);
    const hasHeader = hasHeading || !hideClose;
    const isNamed = hasHeading || ariaLabel !== null;
    // A consumer's own `aria-describedby` replaces the link (see the docblock), so the
    // description is drawn as a plain element the engine does not register.
    // A value, not the key's presence: `aria-describedby={hint ? id : undefined}` with no hint
    // leaves the description linked.
    const Description = rest['aria-describedby'] !== undefined ? 'p' : DialogPrimitive.Description;

    // Same register as the Vue dialog's warning. It looks again after a grace period instead of
    // at the moment of opening, so a title that arrives later (loaded from an API) does not
    // provoke a false alarm, and it is dropped if the dialog closes or unmounts first. The guard
    // is `process.env.NODE_ENV`, which every bundler of a React application defines (React reads
    // it itself), so a consumer's production build stays silent. It is deliberately not Vite's
    // own environment object, which a bundler other than Vite leaves undefined.
    const named = useRef({ open: current, isNamed });
    useEffect(() => {
        named.current = { open: current, isNamed };
    });
    useEffect(() => {
        if (!current || process.env.NODE_ENV === 'production') return;
        const timer = setTimeout(() => {
            if (named.current.open && !named.current.isNamed) {
                console.warn(
                    'Warning: `Dialog` requires a title for the component to be accessible for screen reader users.\n\n' +
                        'Give it a `title` or an `aria-label` attribute.',
                );
            }
        }, NAME_GRACE_MS);
        return () => clearTimeout(timer);
    }, [current]);

    const surface = (
        <DialogSurface
            {...rest}
            sheetHandle={sheetHandle}
            open={current}
            onOpenChange={onSurfaceOpenChange}
            described={hasDescription}
            label={hasHeading ? undefined : (ariaLabel ?? undefined)}
            onOpenAutoFocus={initialFocus === undefined ? onOpenAutoFocus : onOpen}
            className={cn(
                'grid gap-4 p-6',
                rows(hasHandle, hasHeader),
                hasHandle && 'pt-0',
                fullscreen && DIALOG_SAFE_AREA_TOP,
                className,
            )}
        >
            {hasHeader ? (
                <div className="flex items-start justify-between gap-4">
                    {hasHeading ? (
                        <DialogPrimitive.Title className="text-primary text-lg font-bold tracking-tight">
                            {title}
                        </DialogPrimitive.Title>
                    ) : null}
                    {/* `Button` is the recipe's own site for the focus ring (full strength, on a
                        `--background` gap), so the close button inherits it rather than
                        restating it. */}
                    {!hideClose ? (
                        <DialogPrimitive.Close asChild>
                            <Button
                                ref={closeRef}
                                variant="ghost"
                                size="icon-sm"
                                className="text-muted-foreground ml-auto shrink-0"
                                aria-label={closeLabel ?? labels.close}
                                data-testid="dialog-close"
                            >
                                {given(closeIcon) ? closeIcon : <XIcon />}
                            </Button>
                        </DialogPrimitive.Close>
                    ) : null}
                </div>
            ) : null}
            {/* Screen-reader-only description: supplies an accessible description without
                altering the visuals. It sits outside the header row, so a dialog without one
                draws no row for it. */}
            {hasDescription ? <Description className="sr-only">{description}</Description> : null}
            {/* The scrolling body clips in both axes (a scrolling axis makes the other clip too),
                so it owes the focus ring's 4px the way the scrolling tab list does: `p-1` for the
                ring, an equal `-m-1` so nothing moves. A field in a dialog is the ordinary case —
                the "form inside a dialog" demo is one — and before this was paid its ring was
                cut on all four sides, measured on the playground. The panel's own `p-6` and the
                grid's `gap-4` absorb the negative margin, so no edge moves. */}
            <div ref={bodyRef} className="-m-1 min-h-0 overflow-y-auto p-1">
                {children}
            </div>
            {given(footer) ? (
                <div
                    data-testid="dialog-footer"
                    className={cn(
                        'border-border flex flex-wrap items-center justify-end gap-2 border-t pt-4',
                        (sheet || fullscreen) && DIALOG_SAFE_AREA_FOOTER,
                    )}
                >
                    {footer}
                </div>
            ) : null}
        </DialogSurface>
    );
    if (!confirmDiscard) return surface;

    // Drawn beside this dialog rather than inside it, so that no React event from the question
    // reaches this dialog's handlers. The engine stacks it over this one all the same: Escape and a
    // press outside reach the question only while it is open. It is portalled like any dialog, at
    // the same layer (ADR 0018), and drawn after this one, so it lies on top. It is drawn where
    // this dialog is: the dialog's own `portalTarget` is provided to the question, and left unset
    // nothing is provided, so both read the provided target.
    const questionDialog = (
        <ConfirmDialog
            open={asking && current}
            onOpenChange={setAsking}
            tone="danger"
            title={labels.dialogDiscardTitle}
            cancelLabel={labels.dialogDiscardKeep}
            confirmLabel={labels.dialogDiscardConfirm}
            onConfirm={discard}
            onCloseAutoFocus={onQuestionClosed}
        />
    );
    return (
        <>
            {surface}
            {consumer.portalTarget === undefined ? (
                questionDialog
            ) : (
                <PortalTargetProvider target={consumer.portalTarget}>
                    {questionDialog}
                </PortalTargetProvider>
            )}
        </>
    );
}

const NAME_GRACE_MS = 1500;

// A sheet's handle row comes first, above the header, so it takes one more `auto` row; the panel's
// top padding is the handle row's own (`pt-0`), so the handle sits at the sheet's top edge. A sheet
// without its handle takes the rows and the padding of a dialog without one.
// Written out in full, because a class built from pieces never compiles.
function rows(hasHandle: boolean, hasHeader: boolean): string {
    if (hasHandle) {
        return hasHeader
            ? 'grid-rows-[auto_auto_minmax(0,1fr)_auto]'
            : 'grid-rows-[auto_minmax(0,1fr)_auto]';
    }
    return hasHeader ? 'grid-rows-[auto_minmax(0,1fr)_auto]' : 'grid-rows-[minmax(0,1fr)_auto]';
}
