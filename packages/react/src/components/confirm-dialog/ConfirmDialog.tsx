import { CONFIRM_DIALOG_LABELS } from '@noix-dev/brix-core';
import {
    Fragment,
    type ReactNode,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import { createConfirmGuard } from '../../lib/confirmGuard';
import { useFamilyLabels } from '../../lib/familyLabels';
import { hasContent } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { Skeleton } from '../empty-state';
import { InfoIcon } from '../icon';
import type { DialogProps } from '../dialog/Dialog';

export type ConfirmDialogProps = Omit<
    DialogProps,
    // A composing family reads the provided portal target only (`PortalTargetProvider`).
    | 'portalTarget'
    | 'title'
    | 'description'
    | 'footer'
    | 'children'
    | 'persistent'
    | 'hideClose'
    | 'closeIcon'
    | 'closeLabel'
    | 'size'
    | 'edge'
    // The phone forms are the plain dialog's; this one draws as it always has.
    | 'fullscreenBelow'
    | 'sheet'
    | 'sheetHandle'
    | 'initialFocus'
    // The discard question is the plain dialog's; this one is answered with its own buttons.
    | 'confirmDiscard'
    | 'onDiscard'
> & {
    /**
     * The question, as a question: "Delete the repair job?" A string, or phrasing elements (break
     * points in a long name); it is read twice where nothing else describes the dialog, so no
     * `id`, `ref`, control or stateful component.
     */
    title: ReactNode;
    /**
     * What is acted on, named. Never "this item". A string, or phrasing elements: break points
     * (`<wbr>`) in a long name.
     */
    subject?: ReactNode;
    /** One line on what happens. */
    description?: string;
    /**
     * The description with inline markup such as `<strong>`, in place of `description`. Phrasing
     * elements only, drawn twice (in the box and in the hidden description): no `id`, `ref`,
     * control or stateful component. Children that draw nothing count as absent.
     */
    children?: ReactNode;
    /**
     * A consequence the title cannot carry, set off in its own band. A string, or phrasing
     * elements, which are drawn more than once (in the band, in the hidden description and, after
     * `pending`, in the live region): no `id`, `ref`, control or stateful component.
     */
    warning?: ReactNode;
    /**
     * Neutral advice after the warning: one paragraph for a string, one per string for a list,
     * behind an info glyph. Empty strings and an empty list draw nothing.
     */
    note?: string | readonly string[];
    /**
     * Says the note, politely, each time its words change while the dialog is open. It is silent on
     * opening, where the note is part of the description. Off by default: a fixed note needs none.
     */
    announceNote?: boolean;
    /** Defaults to the `confirm` label of the contract. */
    confirmLabel?: string;
    /** Defaults to the `cancel` label of the contract. */
    cancelLabel?: string;
    /** `danger` paints the confirm button destructive and makes the dialog an alert dialog. */
    tone?: 'default' | 'danger';
    /**
     * A request the confirmation started is running. The confirm button turns busy (`Button`'s
     * `loading`: a spinner, `aria-busy` and `aria-disabled`, focusable, at full strength) and
     * refuses a second press; it is not natively disabled, so match it with `[data-loading]` or
     * `[aria-busy=true]`, not `:disabled`. Cancel is disabled, and Escape and a press outside do
     * nothing, unless `cancelWhileBusy` is set.
     */
    busy?: boolean;
    /**
     * While `busy`, Cancel stays live and Escape and a press outside close the dialog again, each
     * asking for `false` as Cancel does when nothing runs. The confirm button stays busy. The
     * caller abandons the request when the dialog closes. Off by default.
     */
    cancelWhileBusy?: boolean;
    /**
     * What confirming affects is still being looked up. The confirm button is held (`Button`'s
     * `disabledReason`: focusable, never natively disabled) and says why, `onConfirm` is not
     * called, and a placeholder stands in the warning's place, over a `warning` already given.
     * Cancel, Escape and a press outside stay live. `busy` beside it wins.
     */
    pending?: boolean;
    /** Why the button is held while `pending`. Defaults to the `confirmPending` label. */
    pendingLabel?: string;
    /** A refusal from the server. Shown in place; the dialog stays open. */
    error?: string | null;
    /**
     * While `busy`: a fraction from 0 to 1 draws a measured bar, `null` an indeterminate one,
     * `undefined` no line. Out of range is clamped; `NaN` is indeterminate.
     */
    progress?: number | null;
    /** Text under the bar, for "12 of 38". Only drawn with a `progress`. */
    progressLabel?: string;
    /** The reader pressed the confirming button. Called with no argument, once per press. */
    onConfirm?: () => void;
};

const PENDING = 'border-border rounded-[10px] border px-2.5 py-1.5 text-xs';
const NOTE =
    'text-muted-foreground grid grid-cols-[14px_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs leading-[1.45]';
const NOTE_GLYPH = 'row-span-full mt-0.5 size-3.5';
const NOTE_LINE = 'col-start-2';

/** Whether a node is drawn: a string when it is not empty, any other node when it holds content. */
const drawn = (node: ReactNode): boolean =>
    typeof node === 'string' ? node !== '' : hasContent(node);

/** The drawn parts one after another with a space between: one string where each is a string. */
function spoken(parts: ReactNode[]): ReactNode {
    const said = parts.filter(drawn);
    if (said.every((part) => typeof part === 'string')) return said.join(' ');
    return said.map((part, index) => (
        <Fragment key={index}>
            {index > 0 ? ' ' : null}
            {part}
        </Fragment>
    ));
}

/**
 * The one question asked before something that is hard to take back.
 *
 * Deleting and changing a record's state both go through it, which is why the tone is a prop
 * rather than two components: the shape of the question is the same, only the colour of the
 * answer differs.
 *
 * `open` in, `onOpenChange` out (or `defaultOpen` and its own state). Cancel, Escape and a press
 * outside ask for `false`; the confirming button calls `onConfirm` and asks for nothing else.
 * It does not close itself on confirm. The caller does, once the server has agreed: a refusal
 * ("this job still has parts on order") has to be able to keep the dialog open and say so,
 * with the reader's decision still on screen. `error` is where that refusal is shown.
 *
 * A DOUBLE PRESS. A press of either button that reports shuts out the next one for 500 ms
 * (`CONFIRM_GUARD_MS`), or until the dialog closes or is opened again, whichever comes first. Two
 * presses in one tick are one report because the caller's `busy` cannot lock the buttons between
 * them (React draws after the tick), and a real double click is one report whatever the parent
 * draws in between: a redraw does not end the window. Cancel is held the same way, since two
 * presses on it asked to close twice (probed in the Vue family). The two buttons share one window,
 * so a Cancel pressed within it after a Confirm that reported does nothing; Escape and a press
 * outside still close. After the window a press reports again even if nothing changed, so the
 * buttons are never dead; anything that has to hold longer is the caller's `busy`. A refusal that
 * comes back within the window does not end it either, so a retry pressed then is not heard; the
 * button reports again once the 500 ms are over. The window is a timestamp comparison, so nothing
 * runs after unmount. The one exception is `cancelWhileBusy` while busy: there Cancel is how the
 * reader abandons the request a Confirm started, so it ends the window and reports at once; a
 * second Cancel inside the new window is still one report.
 *
 * COMPOSITION. This is `Dialog` and nothing else: the overlay, the portal, the focus trap and
 * the stacking are its, and a `className` or any other attribute passed here reaches its panel.
 * Three of its props are used on purpose.
 *
 * - `hideClose` — the dialog is answered with its own two buttons, so there is no cross.
 * - `persistent`, **while `busy`** — Escape and a press outside must not dismiss a dialog whose
 *   action is in flight, because the refusal that might come back would have nowhere to show.
 *   When nothing is running they still dismiss it, which is the same as Cancel. With
 *   `cancelWhileBusy` the dialog is not persistent while busy either: Cancel, Escape and a press
 *   outside all ask for `false`, and abandoning the request is the caller's.
 * - `role="alertdialog"` when `tone` is `danger`: a destructive confirmation interrupts, and an
 *   alert dialog is announced as one. It is written after the consumer's attributes, so it wins
 *   over a `role` passed here. A neutral confirmation passes no role at all and keeps the
 *   engine's `dialog`, so a consumer's own `role` stands there.
 *
 * BUSY. While `busy` the confirm button is `Button`'s `loading`, not natively disabled: it carries
 * `aria-busy`, `aria-disabled` and `data-loading`, draws a spinner before its label, stays
 * focusable and at full strength, and refuses every press, so the focus of the reader who pressed
 * it stays on it. A caller that found the busy button with `:disabled`, `[disabled]` or
 * `toBeDisabled()` finds nothing now: it matches `[data-loading]`, `[aria-busy=true]` or
 * `toHaveAttribute('aria-disabled', 'true')` instead. Cancel is natively disabled while busy,
 * unless `cancelWhileBusy` keeps it live.
 *
 * PENDING. `pending` says that what confirming affects is still being looked up. The confirm button
 * is then `Button`'s `disabledReason` with `pendingLabel` (else the `confirmPending` label, which a
 * blank `pendingLabel` gives as well): faded, `aria-disabled`, focusable, described by the reason,
 * and it refuses every press and key, so `onConfirm` is never called. Two `Skeleton` lines in a hairline box
 * stand where the warning goes, in the warning's own box, so a warning of two lines takes the same
 * height; they stand still under reduced motion. A `warning` given beside `pending` waits: it may
 * be the last answer's, so it is neither drawn nor read until `pending` ends. The dialog's
 * screen-reader description says the reason in the warning's place, so it never reads a consequence
 * that is empty or stale. Then the warning takes the place and a polite live region, there since
 * the lookup began, says it once; without a warning the placeholder goes and nothing is said.
 * Cancel, Escape and a press outside stay live and the focus does not move.
 * - The moment the answer lands opens a window of its own for the confirm button: a press within
 *   `CONFIRM_GUARD_MS` of it is not reported, because it was aimed at the held button and would
 *   answer a warning nobody has read. Cancel is not held by it, and a refused press opens none.
 * - `busy` wins: a request is running, so the reader has confirmed already, and the dialog is drawn
 *   as without `pending`. An `error` is drawn beside the placeholder as ever.
 *
 * FOCUS. Enter must not delete. The engine hands the focus to the first focusable element of
 * the content when it opens; here that event is cancelled and the focus goes to Cancel, the way
 * out. That does not depend on where the buttons sit in the markup: reordering the footer cannot
 * make the destructive button the default. A consumer's `onOpenAutoFocus` runs first and the
 * dialog's own handler always runs after it.
 *
 * AFTER A REFUSAL. When `busy` ends while the dialog is open and an `error` is set, or an `error`
 * arrives later, before the dialog closes or turns busy again, the focus stays where it is if it is
 * anywhere inside the dialog, and moves to the confirm button when it has fallen outside it (to the
 * body, after a browser blurred a disabled Cancel) or onto the panel itself, where a focus trap
 * puts a focus it lost. The reader can try again or Tab to Cancel. A `busy` that ends with no
 * `error` moves nothing: the caller closes the dialog then.
 *
 * COLOUR. Everything here is a role, measured against the panel (`--popover`), which in dark is
 * *lighter* than the page, so no figure taken against `--background` applies:
 * - the warning band is `--destructive` at full strength as its edge (4.90-6.86:1 against the
 *   panel; the source's pale edge, and a halved one, measure 1.5-2.1:1) around a 10% wash of the
 *   same role carrying `--destructive-on-wash` ink (5.42-6.17:1). The wash is 10% in both
 *   modes: 20% would pull the ink to 3.83-4.91:1 in dark;
 * - the refusal is `--destructive` text on the bare panel (4.90-6.86:1);
 * - the subject sits in a `--muted` tint inside a `--border` hairline, which is decoration
 *   (1.23-1.37:1) around text that carries the information (`--foreground`, 13.5-19.3:1).
 * - the destructive button is `Button`'s own `destructive-solid` variant with no colour of its own,
 *   so it looks the same here as on a page: `--destructive-foreground` (`--background` where a
 *   theme leaves it unbound) on a solid `--destructive`, 4.90-7.50:1, and 5.81-8.04:1 under the
 *   pointer, where the fill mixes toward `--foreground`.
 * - the progress line is `--primary` on a `--muted` track, 4px high, and the label under it is
 *   `--muted-foreground` text; the bar is a graphic (3:1), the label is the text.
 * No `dark:` utility is written in this file; the roles already flip.
 *
 * PROGRESS. While `busy`, a `progress` that is not `undefined` draws a line after the description,
 * subject, warning, note and refusal and before the buttons: a `role="progressbar"` (0 to 100, named by
 * the dialog's title through `aria-label`, because the engine generates the title's id and does
 * not hand it out) and, when `progressLabel` is given, that text under it, also as
 * `aria-valuetext`. A fraction below 0 reads as 0 and above 1 as 1; `null` and `NaN` are
 * indeterminate, a bar that sweeps and stands still under `prefers-reduced-motion`, with no
 * `aria-valuenow`. Nothing closes or confirms by itself when it reaches 1: that stays the caller's.
 *
 * NOTE. `note` is advice that is neither the one-line `description` nor a consequence of
 * confirming: "if you do not recognise this device, change your password". A string draws one
 * paragraph, a list one paragraph per string (empty strings draw nothing, and so does an empty
 * list), all in `data-slot="confirm-dialog-note"`, after the warning and before the refusal:
 * what happens, to what, what it costs, what to know, what went wrong. It is neutral in every
 * `tone`: the description's own `--muted-foreground` on the panel at the warning's 12px
 * (5.51:1 at worst, kingfisher light) behind a 14px info glyph in the same ink, which is
 * decoration (`aria-hidden`; 5.49:1 against the panel at worst) and says "an aside" to a sighted
 * reader. Neither is a new pairing in the contract. The dialog's screen-reader description is the
 * description, the warning and the note, in the order drawn, else the title, because the focus
 * lands on Cancel and nothing in the body is read unless the reader moves through it; that
 * describes the warning for the first time too. A note is not live,
 * unless `announceNote` is set: a polite region, there and empty from the opening on, then says the
 * whole note each time its words change while the dialog is open.
 *
 * DESCRIPTION WITH MARKUP. `children` take the place of `description` when they are given, for a
 * sentence that names what it acts on in bold ("<strong>Front desk tablet</strong> is signed out
 * right away."). They are drawn in the same box: a `<p>` in the description's `--muted-foreground`
 * at 14px, which the caller's markup inherits, so it is not a new look and needs no pairing of its
 * own. They join the dialog's screen-reader description as `description` does, followed by the
 * warning and the note, which is why they are drawn twice: once in the box and once inside the
 * hidden description. They must therefore hold phrasing elements only, a `<strong>`, an `<em>` or a
 * `<code>`, never a block (the box is a `<p>`), and no `id`, no `ref`, no control and no component
 * with state or side effects: each would exist twice. Children that draw nothing (`null`, `false`,
 * an empty string or an empty list) count as absent: no empty box is drawn, and the description
 * falls back as without it. `note` keeps its own place below them, the plain-text aside behind its
 * glyph.
 *
 * TITLE, SUBJECT AND WARNING WITH ELEMENTS. Each takes phrasing elements as well as a string, for a
 * name that needs break points (`<wbr>`) or a part in bold, in the same box and ink; one that draws
 * nothing counts as absent. A string title names the progress line through `aria-label`, an
 * element through `aria-labelledby` and an id of its own inside the heading. A warning is drawn in
 * the band, in the hidden description and, after `pending`, in the live region, so the children's
 * rule (no `id`, `ref`, control or state) is its rule too.
 */
export function ConfirmDialog({
    open,
    defaultOpen = false,
    onOpenChange,
    title,
    subject,
    description,
    children,
    warning,
    note,
    announceNote,
    confirmLabel,
    cancelLabel,
    tone = 'default',
    busy,
    cancelWhileBusy,
    pending,
    pendingLabel,
    error,
    progress,
    progressLabel,
    onConfirm,
    onOpenAutoFocus,
    ...rest
}: ConfirmDialogProps) {
    const labels = useFamilyLabels(CONFIRM_DIALOG_LABELS);
    const cancel = useRef<HTMLButtonElement>(null);
    const confirmButton = useRef<HTMLButtonElement>(null);

    // Whether the button is held: a lookup is running, and no request is.
    const held = !!pending && !busy;
    // Why it is held. A blank text is none, and would leave the button live.
    const heldReason = pendingLabel?.trim() ? pendingLabel : labels.confirmPending;
    // What is read in the warning's place: the reason while held, never the last answer's warning.
    const consequence = held ? heldReason : warning;

    const noteLines = (typeof note === 'string' ? [note] : (note ?? [])).filter(
        (line) => line !== '',
    );
    // What a screen reader hears on opening: the description, the warning and the note, as drawn.
    // Children that draw nothing count as absent, as `Dialog` counts an empty heading.
    const hasChildren =
        children !== undefined &&
        children !== null &&
        typeof children !== 'boolean' &&
        children !== '' &&
        !(Array.isArray(children) && children.length === 0);
    const spokenAfterChildren = spoken([consequence, ...noteLines]);
    const spokenDescription = hasChildren ? (
        <>
            {children}
            {typeof spokenAfterChildren !== 'string' ? (
                <> {spokenAfterChildren}</>
            ) : spokenAfterChildren ? (
                ` ${spokenAfterChildren}`
            ) : null}
        </>
    ) : (
        spoken([description, consequence, ...noteLines]) || title
    );
    // An element title is named by reference, because the engine keeps the heading's own id.
    const titleId = useId();
    const titleIsElement = typeof title !== 'string' && hasContent(title);

    const percent =
        progress === undefined || progress === null || Number.isNaN(progress)
            ? null
            : Math.round(Math.min(1, Math.max(0, progress)) * 100);

    const [guard] = useState(createConfirmGuard);
    // The confirm button's own window, opened when an answer lands (PENDING).
    const [landed] = useState(createConfirmGuard);

    // Whether the window that is open, if one is, was opened by a Confirm. It is cleared where the
    // window ends early and when Cancel reports; after the 500 ms it may stay set, which is
    // harmless, because all it does is let Cancel release a window that has already ended.
    const confirmOpenedWindow = useRef(false);

    function answer(report: () => void): void {
        if (guard.take()) report();
    }

    function confirmPress(): void {
        if (held || !landed.take()) return;
        landed.release();
        answer(() => {
            confirmOpenedWindow.current = true;
            onConfirm?.();
        });
    }

    // Cancel, which under `cancelWhileBusy` abandons a running request inside a Confirm's window.
    function cancelPress(): void {
        if (busy && cancelWhileBusy && confirmOpenedWindow.current) guard.release();
        answer(() => {
            confirmOpenedWindow.current = false;
            setCurrent(false);
        });
    }

    const [current, setCurrent] = useControllableState<boolean>({
        value: open,
        defaultValue: defaultOpen,
        onChange: onOpenChange,
    });

    // Closing, and opening again, end the window early.
    useEffect(() => {
        guard.release();
        landed.release();
        confirmOpenedWindow.current = false;
    }, [guard, landed, current]);

    // An answer that lands holds the confirm button for a moment longer. In a layout effect, so no
    // press comes between the button turning live and the window.
    const wasHeldBefore = useRef(held);
    useLayoutEffect(() => {
        const was = wasHeldBefore.current;
        wasHeldBefore.current = held;
        if (was === held) return;
        landed.release();
        if (was && !busy) landed.take();
    }, [landed, held, busy]);

    // Whether the button has been held since the dialog opened. The live region is drawn from then
    // on, so it is there, and empty, before the warning it says.
    const [wasHeld, setWasHeld] = useState(false);
    const drawLive = current && (wasHeld || held);
    if (drawLive !== wasHeld) setWasHeld(drawLive);

    // What the note's live region says: the note from its first change since the dialog opened.
    const noteText = noteLines.join(' ');
    const [noteSaid, setNoteSaid] = useState({ open: false, text: '', said: '' });
    if (noteSaid.open !== current || noteSaid.text !== noteText) {
        setNoteSaid({
            open: current,
            text: noteText,
            said: current && noteSaid.open ? noteText : '',
        });
    }

    // After a refusal the focus returns to the confirm button when it fell out of the dialog. The
    // refusal is pending from the moment `busy` ends while the dialog is open until an `error` is
    // set, or until the dialog closes or turns busy again, so an `error` set a render after `busy`
    // ends still counts. Read after the commit, so the button is no longer busy when it takes the
    // focus.
    const wasBusy = useRef(busy);
    const refusalPending = useRef(false);
    useEffect(() => {
        const was = wasBusy.current;
        wasBusy.current = busy;
        if (busy || !current) {
            refusalPending.current = false;
            return;
        }
        if (was) refusalPending.current = true;
        if (!refusalPending.current || !error) return;
        refusalPending.current = false;
        const button = confirmButton.current;
        if (!button) return;
        const panel = button.closest('[role="dialog"], [role="alertdialog"]');
        const active = document.activeElement;
        if (active && active !== document.body && active !== panel && panel?.contains(active))
            return;
        button.focus();
    }, [busy, current, error]);

    function focusTheWayOut(event: Event): void {
        onOpenAutoFocus?.(event);
        event.preventDefault();
        cancel.current?.focus();
    }

    return (
        <Dialog
            {...rest}
            {...(tone === 'danger' ? { role: 'alertdialog' } : {})}
            open={current}
            onOpenChange={setCurrent}
            title={titleIsElement ? <span id={titleId}>{title}</span> : title}
            description={spokenDescription}
            persistent={busy && !cancelWhileBusy}
            hideClose
            size="md"
            onOpenAutoFocus={focusTheWayOut}
            footer={
                <>
                    <Button
                        ref={cancel}
                        type="button"
                        variant="outline"
                        data-testid="confirm-dialog-cancel"
                        disabled={busy && !cancelWhileBusy}
                        onClick={cancelPress}
                    >
                        {cancelLabel ?? labels.cancel}
                    </Button>
                    <Button
                        ref={confirmButton}
                        type="button"
                        variant={tone === 'danger' ? 'destructive-solid' : 'default'}
                        data-testid="confirm-dialog-confirm"
                        loading={busy}
                        disabledReason={held ? heldReason : undefined}
                        onClick={confirmPress}
                    >
                        {confirmLabel ?? labels.confirm}
                    </Button>
                </>
            }
        >
            <div className="flex flex-col gap-2.5">
                {hasChildren || description ? (
                    <p className="text-muted-foreground text-sm">
                        {hasChildren ? children : description}
                    </p>
                ) : null}
                {drawn(subject) ? (
                    <p
                        data-testid="confirm-dialog-subject"
                        className="border-border bg-muted/30 rounded-[10px] border px-2.5 py-2 text-sm font-semibold"
                    >
                        {subject}
                    </p>
                ) : null}
                {held ? (
                    <div data-slot="confirm-dialog-pending" className={PENDING}>
                        <Skeleton lines={2} width="88%" />
                    </div>
                ) : drawn(warning) ? (
                    <p
                        data-testid="confirm-dialog-warning"
                        className="border-destructive bg-destructive/10 text-destructive-on-wash rounded-[10px] border px-2.5 py-1.5 text-xs"
                    >
                        {warning}
                    </p>
                ) : null}
                {wasHeld ? (
                    <span role="status" aria-live="polite" className="sr-only">
                        {held ? '' : warning}
                    </span>
                ) : null}
                {noteLines.length > 0 ? (
                    <div data-slot="confirm-dialog-note" className={NOTE}>
                        <InfoIcon className={NOTE_GLYPH} />
                        {noteLines.map((line, index) => (
                            <p key={index} className={NOTE_LINE}>
                                {line}
                            </p>
                        ))}
                    </div>
                ) : null}
                {announceNote ? (
                    <span role="status" aria-live="polite" className="sr-only">
                        {noteSaid.said}
                    </span>
                ) : null}
                {error ? (
                    <p
                        role="alert"
                        data-testid="confirm-dialog-error"
                        className="text-destructive text-xs"
                    >
                        {error}
                    </p>
                ) : null}
                {busy && progress !== undefined ? (
                    <div className="flex flex-col gap-1.5">
                        <span
                            data-slot="confirm-progress"
                            role="progressbar"
                            aria-label={typeof title === 'string' ? title : undefined}
                            aria-labelledby={titleIsElement ? titleId : undefined}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={percent ?? undefined}
                            aria-valuetext={progressLabel}
                            className="bg-muted relative block h-1 w-full overflow-hidden rounded-full"
                        >
                            {percent === null ? (
                                <span className="bg-primary animate-table-progress absolute inset-y-0 left-0 w-1/3 rounded-full motion-reduce:translate-x-full motion-reduce:animate-none" />
                            ) : (
                                <span
                                    className="bg-primary block h-full rounded-full"
                                    style={{ width: `${percent}%` }}
                                />
                            )}
                        </span>
                        {progressLabel ? (
                            <p
                                data-testid="confirm-progress-label"
                                className="text-muted-foreground text-xs tabular-nums"
                            >
                                {progressLabel}
                            </p>
                        ) : null}
                    </div>
                ) : null}
            </div>
        </Dialog>
    );
}
