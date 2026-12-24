import { SESSION_LABELS } from '@noix-dev/brix-core';
import { useEffect, useRef, useState } from 'react';
import type { HTMLAttributes, ReactNode, SyntheticEvent } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import {
    SESSION_WARNING_MS,
    formatRemaining,
    type SessionEndReason,
    type SessionPhase,
} from '../../sessionMonitor';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { CircleAlertIcon, CircleCheckIcon, TriangleAlertIcon } from '../icon';
import { Spinner } from '../spinner';

/**
 * The attributes the ended dialog's panel takes: the element's, less the `role` and the `title`
 * the dialog writes, and the `children` that are the body.
 */
type EndedAttributes = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'role' | 'title'>;

export interface SessionDialogsProps extends EndedAttributes {
    /**
     * The monitor's phase, which alone opens the dialogs: `warning` the warning, `ended` the
     * notice, `stopped` and `active` nothing.
     */
    phase: SessionPhase;
    /** Milliseconds until the client deadline; the warning counts it down. */
    remainingMs: number;
    /** Why the session ended; picks the ended dialog's body. */
    reason: SessionEndReason | null;
    /**
     * A request is in flight: the stay request in the warning, the application's sign-in in the
     * ended dialog. The primary turns busy and the other button unavailable.
     */
    busy?: boolean;
    /**
     * The warning window the monitor was given, so the bar measures it. `SESSION_WARNING_MS`
     * when absent or not a finite number of zero or more, as the monitor reads it; 0 draws an
     * empty bar.
     */
    warningMs?: number;
    /** Replaces the ended dialog's reason sentence, for an end the three reasons do not name. */
    endedText?: string;
    /**
     * Replaces `endedAgainTitle`, the success state's name, in the dialog and in what is said
     * aloud. A blank string counts as absent.
     */
    endedAgainTitle?: string;
    /**
     * Replaces `endedAgainText`, the success state's sentence, in the dialog and in what is
     * said aloud (so a caller can say what was kept). A blank string counts as absent.
     */
    endedAgainText?: string;
    /** The reader chose to stay signed in. */
    onStay?: () => void;
    /** The reader chose to sign out now. */
    onLogout?: () => void;
    /** The reader asked to sign in again after the session ended. */
    onSignIn?: () => void;
    /** The ended dialog's body, under the reason: typically the application's sign-in form. */
    children?: ReactNode;
    /** The id of a form in the body: the primary then submits it and calls no `onSignIn`. */
    signInForm?: string;
    /** The person signed in again in place: with phase `active`, the success state stays open. */
    signedInAgain?: boolean;
    /** A `confirmExpiry` question is out: the warning shows the checking line. */
    checking?: boolean;
    /** Draws no sign-out button, in the warning or beside a body. */
    hideLogout?: boolean;
    /**
     * A sentence for a request the warning started that failed, such as the sign-out: drawn
     * under the countdown as an alert while the warning is open. Blank or absent draws nothing.
     */
    error?: string;
    /** The reader closed the success state after signing in again. */
    onAcknowledge?: () => void;
}

/**
 * The two dialogs of a session's life, driven by the monitor's phase: a warning while the
 * client deadline is two minutes away, and a notice once the session has ended. State enters by
 * props and leaves by callbacks: the component owns no timer and no open flag, so the phase is the
 * only thing that can open or close either dialog, and it cannot drift from it.
 * `useSessionMonitor` is how an application reads the monitor's three values for it.
 *
 * The ownership rule is ADR 0017.
 *
 * - `warning` opens the warning: a countdown, a bar that follows it, and two answers, `onStay`
 *   and `onLogout`;
 * - `ended` opens the notice, whose body names why (`reason`: inactivity, expiry, or a sign-out
 *   in another window; no reason at all reads as inactivity) and whose one answer is `onSignIn`;
 * - `stopped` and `active` draw nothing. The two are never open together.
 *
 * `busy` is a request in flight: the primary turns busy (`Button`'s `loading`, a spinner and
 * `aria-disabled`, still focusable). In the warning it is the stay request and the other button is
 * disabled. In the ended dialog it is the application's sign-in ("signing in"): the primary is
 * busy and refuses a second press, so a body's form is not submitted twice, and "Sign out" is
 * unavailable (`aria-disabled`, faded to `opacity-50`, still focusable, its press ignored). Nothing
 * closes either dialog, busy or not: Escape and a press outside do nothing.
 *
 * SIGNING IN AGAIN IN PLACE. The ended dialog takes a body (`children`), drawn under the reason in
 * the text column: typically the application's own sign-in form. With a body the footer draws
 * "Sign out" (`endedSignOut`, calls `onLogout`) beside the primary, unless `hideLogout`.
 * `signInForm` names a form in the body: the primary is then `type="submit"` with `form` set to
 * it, so pressing it submits the application's form, and `onSignIn` is not called. On open, focus
 * goes to the first enabled field in the body, else to the primary. Once the application has
 * signed the person in again (the monitor's `reauthenticated()`), pass `signedInAgain`: while it
 * is true and the phase is `active` the same dialog stays open in its success state, with the
 * success tile, `endedAgainTitle` as its name, `endedAgainText`, and one "Close" button with
 * focus, which calls `onAcknowledge` (call the monitor's `acknowledge()`). The props of the same
 * names replace those two catalogue words in this state only, in the dialog and in what is said
 * aloud, as `endedText` replaces the reason sentence; a blank one is absent.
 *
 * CHECKING. `checking` (the monitor's `confirming`) swaps the warning's countdown and bar for a
 * 14px spinner and `warningChecking`, which also becomes the dialog's description; both buttons
 * are disabled, so focus moves to the panel (also when the warning opens already checking), and
 * back to "Stay signed in" when `checking` ends with the warning still open. The line is said once,
 * as the description the focused panel reads; it carries no live region of its own. When `checking`
 * ends with the warning still at zero, the check failed (a rejection, or the monitor's
 * `confirmTimeoutMs` ran out; an `expired` answer keeps the monitor `confirming` through the
 * logout it starts, so the warning stays checking until it ends): the buttons are usable again and `warningCheckFailed` is drawn under
 * the countdown and said through a polite status region, mounted empty when the check starts and
 * kept while the warning is open, so its words arrive into a region that was already there.
 * `hideLogout` draws the warning with "Stay signed in" alone (a kiosk's short warning).
 *
 * ERROR. `error` is the application's own sentence for a request the warning started that
 * failed (the sign-out above all, which has no other place to say so). While the warning is open
 * and the string is not blank it is drawn under the countdown as `role="alert"` in
 * `--destructive`, the failed check's line, and is announced as it appears. The caller clears it
 * (an empty or absent `error`) with the next attempt; it is not drawn in the ended dialog. It
 * changes no label, description, focus or button.
 *
 * SAID ALOUD. The success state's title and text are also said through a status region in the
 * ended dialog, mounted empty while the dialog holds a body, because a moved focus inside one
 * dialog does not read its changed name again.
 *
 * It renders two dialogs side by side and takes no attributes beyond its props: the Vue family
 * renders two roots, where a fallthrough attribute lands on neither.
 *
 * COMPOSITION. Each is `Dialog` and nothing else, the way `ConfirmDialog` composes it: the
 * overlay, the portal, the focus trap and the stacking are its. `hideClose` and `persistent`
 * together, because Escape and a press outside must not dismiss a dialog that is answered with
 * its own buttons, and `role="alertdialog"` because both interrupt. Neither dialog is handed an
 * `onOpenChange`: nothing it could ask for would be honoured, because the phase is the caller's.
 *
 * FOCUS. The ended dialog has one button, which the engine focuses on its own. The warning's
 * focus opens on staying signed in, the safe answer to a dialog that appears while someone is
 * typing; the engine's own default would take the first button, which is the sign-out. The event
 * is cancelled and the focus placed, so reordering the footer cannot make signing out the
 * default.
 *
 * ATTRIBUTES. The attributes you pass land on the ended dialog's panel, the one that holds your
 * body; the warning takes none, so an `id` never names two elements while one dialog closes and
 * the other opens. Its `role` and `title` are the component's own.
 *
 * COLOUR. Roles only, no `dark:` branch. The tone rides in a 44px tile: a 10% `--warning` wash
 * with `--warning-on-wash` ink for the warning, the same shape in `--primary` for the ended
 * dialog. The panel is `--popover`, lighter than the page in dark; the tile's glyph is not text
 * and the words are `--foreground` and `--muted-foreground`, so no text rests on a wash here.
 * The bar is a tint and a fill of `--warning` with nothing read on it (the number beside it is
 * the reading).
 */
export function SessionDialogs({
    phase,
    remainingMs,
    reason,
    busy,
    warningMs = SESSION_WARNING_MS,
    endedText: givenEndedText,
    endedAgainTitle: givenAgainTitle,
    endedAgainText: givenAgainText,
    onStay,
    onLogout,
    onSignIn,
    children,
    signInForm,
    signedInAgain,
    checking,
    hideLogout,
    error,
    onAcknowledge,
    ...rest
}: SessionDialogsProps) {
    const labels = useFamilyLabels(SESSION_LABELS);
    const stay = useRef<HTMLButtonElement>(null);
    const acknowledgeButton = useRef<HTMLButtonElement>(null);
    const endedBody = useRef<HTMLDivElement>(null);
    const warningBody = useRef<HTMLDivElement>(null);
    // The success state: signed in again while the clock runs.
    const again = signedInAgain === true && phase === 'active';
    const body = children !== undefined && children !== null && children !== false;

    // On open: Close in the success state, else the body's first enabled field, else the engine's.
    function focusEnded(event: Event | SyntheticEvent): void {
        if (again) {
            event.preventDefault();
            acknowledgeButton.current?.focus();
            return;
        }
        const field = endedBody.current?.querySelector<HTMLElement>(
            'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])',
        );
        if (field) {
            event.preventDefault();
            field.focus();
        }
    }

    // The dialog that was ended stays open as it turns into the success state: no open to hook.
    const wasAgain = useRef(again);
    useEffect(() => {
        if (again && !wasAgain.current) acknowledgeButton.current?.focus();
        wasAgain.current = again;
    }, [again]);

    // The check at zero ended with the warning still at zero: it failed or timed out. A check that
    // started while this warning was open keeps its status region from then on. Both are adjusted
    // while rendering, from the previous `checking`, so no effect sets state.
    const isChecking = checking === true;
    const [checkingBefore, setCheckingBefore] = useState(isChecking);
    const [checkFailed, setCheckFailed] = useState(false);
    const [checkedOnce, setCheckedOnce] = useState(isChecking);
    if (isChecking !== checkingBefore) {
        setCheckingBefore(isChecking);
        if (!isChecking && phase === 'warning' && remainingMs <= 0) setCheckFailed(true);
    }
    if (checkFailed && (isChecking || phase !== 'warning' || remainingMs > 0)) {
        setCheckFailed(false);
    }
    if (isChecking && phase === 'warning' && !checkedOnce) setCheckedOnce(true);
    if (phase !== 'warning' && checkedOnce) setCheckedOnce(false);
    // The success state's words arrive a task after the region that says them.
    const [againSaid, setAgainSaid] = useState(false);
    if (!again && againSaid) setAgainSaid(false);
    useEffect(() => {
        if (!again) return undefined;
        const timer = setTimeout(() => setAgainSaid(true), 0);
        return () => clearTimeout(timer);
    }, [again]);

    const wasChecking = useRef(checking === true);
    useEffect(() => {
        const now = checking === true;
        if (now !== wasChecking.current && phase === 'warning') {
            if (now) warningBody.current?.closest<HTMLElement>('[role="alertdialog"]')?.focus();
            else stay.current?.focus();
        }
        wasChecking.current = now;
    }, [checking, phase]);

    function focusStay(event: Event): void {
        event.preventDefault();
        if (checking) {
            // Both buttons are disabled: the panel holds the focus, as when the check starts later.
            (event.currentTarget as HTMLElement | null)?.focus();
            return;
        }
        stay.current?.focus();
    }

    const countdown = formatRemaining(remainingMs);
    // The window as the monitor reads it: an invalid value is the default, and 0 an empty bar.
    const span = Number.isFinite(warningMs) && warningMs >= 0 ? warningMs : SESSION_WARNING_MS;
    const barPercent = span > 0 ? Math.min(100, Math.max(0, (remainingMs / span) * 100)) : 0;
    // The success state's words: the caller's, unless blank, else the catalogue's.
    const againTitle = givenAgainTitle?.trim() || labels.endedAgainTitle;
    const againText = givenAgainText?.trim() || labels.endedAgainText;
    const endedText =
        givenEndedText !== undefined
            ? givenEndedText
            : reason === 'expired'
              ? labels.endedExpired
              : reason === 'elsewhere'
                ? labels.endedElsewhere
                : labels.endedIdle;

    return (
        <>
            <Dialog
                open={phase === 'warning'}
                title={labels.warningTitle}
                description={checking ? labels.warningChecking : labels.warningText}
                persistent
                hideClose
                role="alertdialog"
                data-testid="session-warning"
                size="md"
                onOpenAutoFocus={focusStay}
                footer={
                    <>
                        {hideLogout ? null : (
                            <Button
                                type="button"
                                variant="outline"
                                data-testid="session-logout"
                                disabled={busy || checking}
                                onClick={() => onLogout?.()}
                            >
                                {labels.warningLogout}
                            </Button>
                        )}
                        <Button
                            ref={stay}
                            type="button"
                            data-testid="session-stay"
                            loading={busy}
                            disabled={checking}
                            onClick={() => onStay?.()}
                        >
                            {labels.warningStay}
                        </Button>
                    </>
                }
            >
                <div ref={warningBody} className="flex items-start gap-3">
                    <span
                        data-testid="session-warning-tile"
                        className="bg-warning/10 text-warning-on-wash flex size-11 shrink-0 items-center justify-center rounded-xl"
                    >
                        <TriangleAlertIcon className="size-5" />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                        <p className="text-muted-foreground text-sm">{labels.warningText}</p>
                        {checking ? (
                            <p data-testid="session-checking" className="flex items-center gap-2">
                                <Spinner size="sm" className="text-primary" />
                                <span className="text-muted-foreground text-sm">
                                    {labels.warningChecking}
                                </span>
                            </p>
                        ) : (
                            <>
                                <p
                                    data-testid="session-countdown"
                                    className="text-foreground text-2xl font-semibold tabular-nums"
                                >
                                    {countdown}
                                </p>
                                <div
                                    className="bg-warning/10 h-1.5 overflow-hidden rounded-full"
                                    aria-hidden="true"
                                >
                                    <div
                                        data-testid="session-countdown-bar"
                                        className="bg-warning h-full rounded-full"
                                        style={{ width: `${barPercent}%` }}
                                    />
                                </div>
                            </>
                        )}
                        {checkFailed ? (
                            <p
                                data-testid="session-check-failed"
                                aria-hidden="true"
                                className="text-destructive text-sm"
                            >
                                {labels.warningCheckFailed}
                            </p>
                        ) : null}
                        {error?.trim() ? (
                            <p
                                role="alert"
                                data-testid="session-error"
                                className="text-destructive text-sm"
                            >
                                {error}
                            </p>
                        ) : null}
                        {checkedOnce ? (
                            <p role="status" className="sr-only">
                                {checkFailed ? labels.warningCheckFailed : ''}
                            </p>
                        ) : null}
                    </div>
                </div>
            </Dialog>

            <Dialog
                {...rest}
                open={phase === 'ended' || again}
                title={again ? againTitle : labels.endedTitle}
                description={again ? againText : endedText}
                persistent
                hideClose
                role="alertdialog"
                data-testid="session-ended"
                size="md"
                onOpenAutoFocus={focusEnded}
                footer={
                    again ? (
                        <Button
                            ref={acknowledgeButton}
                            type="button"
                            data-testid="session-acknowledge"
                            onClick={() => onAcknowledge?.()}
                        >
                            {labels.close}
                        </Button>
                    ) : (
                        <>
                            {body && !hideLogout ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    data-testid="session-ended-logout"
                                    aria-disabled={busy ? 'true' : undefined}
                                    className={busy ? 'opacity-50' : undefined}
                                    onClick={() => {
                                        // Unavailable while signing in: the press is ignored.
                                        if (!busy) onLogout?.();
                                    }}
                                >
                                    {labels.endedSignOut}
                                </Button>
                            ) : null}
                            <Button
                                type={signInForm !== undefined ? 'submit' : 'button'}
                                form={signInForm}
                                data-testid="session-sign-in"
                                loading={busy}
                                onClick={() => {
                                    if (signInForm === undefined) onSignIn?.();
                                }}
                            >
                                {labels.endedSignIn}
                            </Button>
                        </>
                    )
                }
            >
                <div className="flex items-start gap-3">
                    {body || again ? (
                        <p role="status" className="sr-only">
                            {againSaid && again ? `${againTitle}. ${againText}` : ''}
                        </p>
                    ) : null}
                    {again ? (
                        <span
                            data-testid="session-ended-tile"
                            className="bg-success/10 text-success-on-wash flex size-11 shrink-0 items-center justify-center rounded-xl"
                        >
                            <CircleCheckIcon className="size-5" />
                        </span>
                    ) : (
                        <span
                            data-testid="session-ended-tile"
                            className="bg-primary/10 text-primary-on-wash flex size-11 shrink-0 items-center justify-center rounded-xl"
                        >
                            <CircleAlertIcon className="size-5" />
                        </span>
                    )}
                    {body && !again ? (
                        <div ref={endedBody} className="grid min-w-0 flex-1 gap-2.5">
                            <p
                                data-testid="session-ended-reason"
                                className="text-muted-foreground text-sm"
                            >
                                {endedText}
                            </p>
                            {children}
                        </div>
                    ) : (
                        <p
                            data-testid="session-ended-reason"
                            className="text-muted-foreground text-sm"
                        >
                            {again ? againText : endedText}
                        </p>
                    )}
                </div>
            </Dialog>
        </>
    );
}
